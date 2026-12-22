// The one audio player of the app. It wraps an expo-audio playlist created outside React,
// so the native playlist keeps advancing songs on its own, and mirrors its state into
// usePlayerStore for the screens.
import {
  createAudioPlaylist,
  setAudioModeAsync,
  type AudioMetadata,
  type AudioPlaylist,
  type AudioPlaylistStatus,
} from 'expo-audio';
import { Platform } from 'react-native';

import type { Song } from '@/db/songsRepo';
import { libraryUri } from '@/library/paths';
import { findSong, useLibraryStore } from '@/stores/libraryStore';
import { EMPTY_QUEUE, selectCurrentSongId, usePlayerStore } from '@/stores/playerStore';
import { UNKNOWN_ARTIST } from '@/utils/names';

import { noCoverUri } from './noCover';
import {
  continueWith,
  createQueue,
  filterQueue,
  isQueueOf,
  isWholeList,
  previousAction,
  rearrange,
  type Queue,
} from './queue';
import { canPlay, findSources } from './sources';

const LOOP_MODES = { off: 'none', all: 'all', one: 'single' } as const;
const NEXT_REPEAT = { off: 'all', all: 'one', one: 'off' } as const;
const NOT_AVAILABLE = 'Không tìm thấy file nhạc của bài này.';
/** After a seek, ignore positions reported for this long so the slider does not jump back. */
const SEEK_SETTLE_MS = 700;
/** While a new list is being filled, the player passes by other songs for at most this long. */
const FILL_MS = 2000;
/** A song that waits longer than this for its link is shown as waiting in the list. */
const SHOW_WAITING_MS = 200;
/** This close to its end, a song counts as ended. */
const END_SEC = 0.5;
/** A player that gives up on online songs is replaced at once, but not more often than this. */
const RECOVER_AGAIN_MS = 10_000;
/** A stored duration closer than this to the player's value is kept as is. */
const DURATION_TOLERANCE_SEC = 1;
/** What the lock screen shows of a song. */
const LOCK_SCREEN_DETAILS = ['title', 'artist', 'albumTag', 'coverPath'] as const;

let playlist: AudioPlaylist | null = null;
/** A player that gave up; it keeps the lock screen until the next one has taken over. */
let retired: AudioPlaylist | null = null;
let recoveredAt = 0;
let lockScreenActive = false;
let ignorePositionUntil = 0;
/** Where the songs of the queue play from: a file on this phone or a link. */
let sources: ReadonlyMap<string, string> = new Map();
/** The song that a list being filled starts with; until the player gets there it names others. */
let filling: { index: number; until: number } | null = null;
/** Whether the current song has loaded since its turn came. */
let hasLoaded = false;
/** Where to start the current song once it has loaded. */
let startPosition: number | null = null;
/** Counts the commands: finding links takes time, and only the latest command goes through. */
let latestCommand = 0;

/** Starts a new command; those still under way give up. */
function newCommand(): number {
  if (usePlayerStore.getState().preparingId !== null) {
    usePlayerStore.setState({ preparingId: null });
  }
  return ++latestCommand;
}

/** Sets up the audio session and the playlist. Safe to call more than once. */
export async function initPlayer(): Promise<void> {
  if (playlist) {
    return;
  }
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix', // required for lock screen controls
  });
  useLibraryStore.subscribe(({ songs }, previous) => followDetails(songs, previous.songs));
  playlist = createPlayer();
}

function createPlayer(): AudioPlaylist {
  // 250 ms keeps the slider and the lyrics in step with the music.
  const created = createAudioPlaylist({ updateInterval: 250 });
  // Reports arrive late, after commands that were given in the meantime. So they only say when
  // to look, and the state is read from the player itself.
  created.addListener('playlistStatusUpdate', ({ didJustFinish }) => {
    if (created === playlist) {
      handleStatus(created.currentStatus, didJustFinish);
    }
  });
  return created;
}

/**
 * On Android the player gives up for good when a song cannot be loaded (a lost connection, a
 * broken file): it is then neither loading nor loaded, and only a new player plays again.
 */
function hasGivenUp({ isBuffering, isLoaded }: AudioPlaylistStatus): boolean {
  return Platform.OS === 'android' && !isBuffering && !isLoaded;
}

function replacePlayer(old: AudioPlaylist): AudioPlaylist {
  dismissRetired();
  retired = old;
  playlist = createPlayer();
  playlist.volume = old.volume;
  lockScreenActive = false;
  return playlist;
}

function dismissRetired(): void {
  retired?.destroy();
  retired?.release();
  retired = null;
}

// ---- Starting music ----
// These commands resolve to true when their music is on, or to false when a newer command took
// their place. They fail with an explanation for the user when the song cannot be played.

/**
 * Plays a list from the beginning of one of its songs, or of the first one that can be played.
 * Songs that cannot be played now (online, without a connection) are left out. Without
 * `shuffle`, the list is shuffled when the one before it was.
 */
export async function playSongs(
  songs: Song[],
  startId?: string,
  shuffle?: boolean,
): Promise<boolean> {
  const command = newCommand();
  const first = songs.find((song) => (startId ? song.id === startId : canPlay(song)));
  const showWaiting = setTimeout(() => {
    if (command === latestCommand) {
      usePlayerStore.setState({ preparingId: first?.id ?? null });
    }
  }, SHOW_WAITING_MS);
  const { uris, problem } = await findSources(songs, first);
  clearTimeout(showWaiting);
  if (command !== latestCommand) {
    return false;
  }
  newCommand(); // the wait is over

  // A song may have been deleted during the wait.
  const ids = songs.map((song) => song.id).filter((id) => uris.has(id) && findSong(id));
  const firstId = startId ?? ids[0];
  if (firstId === undefined || !ids.includes(firstId)) {
    throw new Error(problem ?? NOT_AVAILABLE);
  }
  const { queue } = usePlayerStore.getState();
  startQueue(createQueue(ids, firstId, shuffle ?? queue.shuffle), uris);
  return true;
}

/** Plays a whole list: in its order from the first song, or shuffled from any song. */
export function playAll(songs: Song[], shuffle: boolean): Promise<boolean> {
  const playable = songs.filter(canPlay);
  const first = shuffle ? playable[Math.floor(Math.random() * playable.length)] : undefined;
  return playSongs(songs, first?.id, shuffle);
}

/**
 * For tapping a song in a list. The song that is already on keeps its place (and resumes when
 * paused); any other song starts from the beginning.
 */
export async function playFromList(songs: Song[], songId: string): Promise<boolean> {
  const state = usePlayerStore.getState();
  const isThisList = (list: Song[]) => isQueueOf(state.queue, list.map((song) => song.id));
  const isOn = selectCurrentSongId(state) === songId;
  if (isOn && (isThisList(songs) || isThisList(songs.filter(canPlay)))) {
    return state.isPlaying || resume();
  }
  return playSongs(songs, songId);
}

export async function togglePlay(): Promise<boolean> {
  if (usePlayerStore.getState().isPlaying) {
    pausePlayback();
    return true;
  }
  return resume();
}

async function resume(): Promise<boolean> {
  const player = playlist;
  if (!player || usePlayerStore.getState().queue.order.length === 0) {
    return false;
  }
  if (player.isLoaded) {
    newCommand();
    player.play();
    usePlayerStore.setState({ isPlaying: true, positionUpdatedAt: Date.now() });
    return true;
  }
  // The list had ended, or the connection was lost: the player needs its songs again.
  usePlayerStore.setState({ isPlaying: true, isBuffering: true });
  try {
    return await reloadQueue(false);
  } catch (error) {
    pausePlayback();
    throw error;
  }
}

/**
 * For an online song that stays silent: loads it again, or moves on to the next song that can
 * be played. Without any, the music pauses.
 */
export async function recoverStream(): Promise<void> {
  try {
    await reloadQueue(true);
  } catch {
    pausePlayback(); // pressing play tells why
  }
}

/** Fills the player again with the songs of the queue that can be played now. */
async function reloadQueue(mayMoveOn: boolean): Promise<boolean> {
  const command = newCommand();
  const { original } = usePlayerStore.getState().queue;
  const songs = original.map(findSong).filter((song): song is Song => song !== undefined);
  const { uris, problem } = await findSources(songs, currentSong());
  if (command !== latestCommand) {
    return false;
  }
  const { queue } = usePlayerStore.getState();
  const left = filterQueue(queue, (id) => uris.has(id));
  const isSameSong = left?.order[left.index] === queue.order[queue.index];
  if (!left || (!isSameSong && !mayMoveOn)) {
    throw new Error(problem ?? NOT_AVAILABLE);
  }
  startQueue(left, uris, { position: isSameSong ? placeInSong() : 0 });
  return true;
}

function currentSong(): Song | undefined {
  return findSong(selectCurrentSongId(usePlayerStore.getState()));
}

/** Where the current song goes on: at its beginning again when it had ended. */
function placeInSong(): number {
  return isAtEnd() ? 0 : usePlayerStore.getState().currentTime;
}

function isAtEnd(): boolean {
  const { currentTime, duration } = usePlayerStore.getState();
  return duration > 0 && currentTime >= duration - END_SEC;
}

/** True when the music stops after the current song. */
function isLastSong(): boolean {
  const { queue, repeat } = usePlayerStore.getState();
  return repeat === 'off' && queue.index === queue.order.length - 1;
}

interface StartOptions {
  /** Seconds into the current song. */
  position?: number;
  /** False leaves the music paused. */
  play?: boolean;
}

/** Fills the player with a queue, at its current song. */
function startQueue(
  queue: Queue,
  uris: ReadonlyMap<string, string>,
  { position = 0, play = true }: StartOptions = {},
): void {
  if (!playlist) {
    return;
  }
  const player = hasGivenUp(playlist.currentStatus) ? replacePlayer(playlist) : playlist;
  sources = uris;
  player.clear();
  addToPlayer(player, queue.order);
  player.loop = LOOP_MODES[usePlayerStore.getState().repeat];
  player.skipTo(queue.index);
  if (play && position === 0) {
    player.play(); // otherwise once it is at its position, see handleStatus()
  }

  ignorePositionUntil = 0;
  filling = { index: queue.index, until: Date.now() + FILL_MS };
  hasLoaded = false;
  startPosition = position > 0 ? position : null;
  const current = findSong(queue.order[queue.index]);
  usePlayerStore.setState({
    queue,
    isPlaying: play,
    isBuffering: play,
    currentTime: position,
    positionUpdatedAt: Date.now(),
    duration: current?.durationSec ?? 0,
  });
  showOnLockScreen(current);
}

function addToPlayer(player: AudioPlaylist, songIds: readonly string[]): void {
  for (const id of songIds) {
    player.add({ uri: sources.get(id), name: findSong(id)?.title });
  }
}

/** True when the current song plays from the online library. */
export function isStreaming(): boolean {
  const currentId = selectCurrentSongId(usePlayerStore.getState());
  return currentId !== undefined && sources.get(currentId)?.startsWith('http') === true;
}

// ---- Other commands ----

/** Pauses (never resumes); used by the sleep timer. */
export function pausePlayback(): void {
  const player = playlist;
  if (!player) {
    return;
  }
  newCommand();
  player.pause();
  usePlayerStore.setState({ isPlaying: false, isBuffering: false });
}

/** Empties the player when some of its songs are only online, before those leave the list. */
export function stopIfStreaming(): void {
  const { original } = usePlayerStore.getState().queue;
  if (original.some((id) => findSong(id)?.isDownloaded === false)) {
    emptyPlayer();
  }
}

/**
 * Takes songs out of the list being played, for example before they are deleted. When the
 * current song is one of them, the next one that is left takes its place.
 */
export function dropSongs(songIds: ReadonlySet<string>): void {
  const { queue, isPlaying } = usePlayerStore.getState();
  if (!queue.original.some((id) => songIds.has(id))) {
    return;
  }
  const left = filterQueue(queue, (id) => !songIds.has(id));
  if (!left) {
    emptyPlayer();
  } else if (left.order[left.index] !== queue.order[queue.index]) {
    startQueue(left, sources, { play: isPlaying });
  } else if (left.index !== queue.index) {
    refill(left);
  } else {
    // Only songs that come later: the current one plays on.
    removeFromPlayer((index) => index > queue.index && songIds.has(queue.order[index]));
    usePlayerStore.setState({ queue: left });
  }
}

/**
 * Goes on with the next song when the file of the current one cannot be played. Returns the
 * song that was left out, or undefined when it has loaded after all.
 */
export function skipBrokenSong(): Song | undefined {
  const song = currentSong();
  if (!song || playlist?.isLoaded) {
    return undefined;
  }
  if (Platform.OS === 'ios' && hasLoaded && isLastSong()) {
    rewindList(); // it has played, so it is not broken: the end of the list went unnoticed
    return undefined;
  }
  dropSongs(new Set([song.id]));
  return song;
}

/** Fills the player again without leaving the place in the current song. */
function refill(queue: Queue): void {
  const { isPlaying } = usePlayerStore.getState();
  startQueue(queue, sources, { position: placeInSong(), play: isPlaying });
}

/** Takes entries after the current song out of the player, which goes unnoticed. */
function removeFromPlayer(isGone: (index: number) => boolean): void {
  for (let i = usePlayerStore.getState().queue.order.length - 1; i >= 0; i--) {
    if (isGone(i)) {
      playlist?.remove(i);
    }
  }
}

function emptyPlayer(): void {
  pausePlayback();
  playlist?.clear();
  playlist?.setActiveForLockScreen(false);
  lockScreenActive = false;
  filling = null;
  startPosition = null;
  hasLoaded = false;
  usePlayerStore.setState(({ queue }) => ({
    queue: { ...EMPTY_QUEUE, shuffle: queue.shuffle },
    currentTime: 0,
    duration: 0,
  }));
}

/** Turns shuffle on or off. The current song plays on; what comes after it changes. */
export function toggleShuffle(): void {
  const player = playlist;
  const { queue, repeat } = usePlayerStore.getState();
  const next = rearrange(queue, !queue.shuffle);
  if (!player || queue.order.length === 0) {
    usePlayerStore.setState({ queue: next });
  } else if (repeat === 'all' || !player.isLoaded) {
    refill(next); // starting over has to give every song again
  } else {
    const changed = continueWith(queue, next);
    removeFromPlayer((index) => index > queue.index);
    addToPlayer(player, changed.order.slice(queue.index + 1));
    usePlayerStore.setState({ queue: changed });
  }
}

/** Goes from no repeat to repeating the list, then the song, and back. */
export function changeRepeat(): void {
  const { queue, repeat } = usePlayerStore.getState();
  const next = NEXT_REPEAT[repeat];
  usePlayerStore.setState({ repeat: next });
  if (playlist) {
    playlist.loop = LOOP_MODES[next];
  }
  if (next === 'all' && !isWholeList(queue)) {
    refill(rearrange(queue, queue.shuffle));
  }
}

/** Volume from 0 to 1; used by the sleep timer to fade out. */
export function setPlayerVolume(volume: number): void {
  const player = playlist;
  if (!player) {
    return;
  }
  const clamped = Math.min(Math.max(volume, 0), 1);
  if (Math.abs(player.volume - clamped) > 0.005) {
    player.volume = clamped;
  }
}

export function playNext(): void {
  filling = null;
  playlist?.next();
  keepPlaying();
}

export function playPrevious(): void {
  const player = playlist;
  if (!player) {
    return;
  }
  const { currentTime, queue, repeat } = usePlayerStore.getState();
  const atFirstSong = queue.index === 0 && repeat !== 'all';
  if (previousAction(currentTime) === 'restart' || atFirstSong) {
    seekTo(0);
    return;
  }
  filling = null;
  player.previous();
  keepPlaying();
}

/** Leaving a song that was still loading stops the player, although the user wants music. */
function keepPlaying(): void {
  if (usePlayerStore.getState().isPlaying) {
    playlist?.play();
  }
}

export function seekTo(seconds: number): void {
  const player = playlist;
  if (!player) {
    return;
  }
  const { duration } = usePlayerStore.getState();
  const target = Math.max(0, duration > 0 ? Math.min(seconds, duration) : seconds);
  ignorePositionUntil = Date.now() + SEEK_SETTLE_MS;
  usePlayerStore.setState({ currentTime: target, positionUpdatedAt: Date.now() });
  if (player.isLoaded) {
    void player.seekTo(target);
  } else {
    startPosition = target; // iOS cannot seek in a song that is still loading
  }
}

export function seekBy(deltaSeconds: number): void {
  seekTo(usePlayerStore.getState().currentTime + deltaSeconds);
}

// ---- What the player reports ----

/**
 * Brings the store up to date with the state of the player right now. `reportsEnd` comes from
 * the report: the last song of the list has ended.
 */
function handleStatus(status: AudioPlaylistStatus, reportsEnd: boolean): void {
  if (retired && status.isLoaded) {
    dismissRetired();
  }
  if (filling && status.currentIndex !== filling.index && Date.now() < filling.until) {
    return; // not at the first song yet
  }
  filling = null;
  followTrack(status.currentIndex);

  if (hasListEnded(status, reportsEnd)) {
    if (status.isLoaded) {
      const { currentTime, duration } = usePlayerStore.getState();
      usePlayerStore.setState({
        isPlaying: false,
        isBuffering: false,
        currentTime: duration || currentTime,
      });
    } else {
      rewindList();
    }
    return;
  }

  hasLoaded ||= status.isLoaded;
  if (status.isLoaded && startPosition !== null) {
    const target = startPosition;
    startPosition = null;
    seekTo(target);
    keepPlaying();
    return; // the seek is reported right away
  }

  // While a song is still loading, the player does not say what the user chose: keep that. The
  // position stands still meanwhile, or is about to move to where the user seeks.
  const isLoading = status.isBuffering || !status.isLoaded;
  const isPlaying = isLoading ? usePlayerStore.getState().isPlaying : status.playing;
  const isMoving = !isLoading && Date.now() >= ignorePositionUntil;
  usePlayerStore.setState({
    isPlaying,
    isBuffering: isPlaying && isLoading,
    ...(isMoving ? { currentTime: status.currentTime, positionUpdatedAt: Date.now() } : {}),
    ...(status.duration > 0 ? { duration: status.duration } : {}),
  });
  if (status.isLoaded && status.duration > 0) {
    rememberDuration(status.currentIndex, status.duration);
  }
  if (isPlaying && hasGivenUp(status) && isStreaming()) {
    recoverAtOnce();
  }
}

/**
 * Whether the last song has ended. Android reports emptying the list as its end too: the end is
 * real when the song had loaded and nothing plays or is about to. An iPhone may go on saying that
 * it plays when it reports the end, and lets go of the song a moment later.
 */
function hasListEnded(status: AudioPlaylistStatus, reportsEnd: boolean): boolean {
  if (!hasLoaded || startPosition !== null) {
    return false;
  }
  if (Platform.OS === 'ios') {
    return reportsEnd || (!status.isLoaded && isLastSong() && isAtEnd());
  }
  return reportsEnd && !status.playing;
}

/**
 * Gives an iPhone the songs again that it has let go of at the end of the list, with the last one
 * paused at its beginning. Otherwise the play button on the lock screen would do nothing.
 */
function rewindList(): void {
  startQueue(usePlayerStore.getState().queue, sources, { play: false });
}

/** Waiting for a player that gave up is no use, and with the screen off nothing else helps. */
function recoverAtOnce(): void {
  if (Date.now() - recoveredAt > RECOVER_AGAIN_MS) {
    recoveredAt = Date.now();
    void recoverStream();
  }
}

/** Shows the song the player has moved on to. */
function followTrack(index: number): void {
  const { queue } = usePlayerStore.getState();
  if (index === queue.index || index < 0 || index >= queue.order.length) {
    return;
  }
  startPosition = null;
  hasLoaded = false;
  ignorePositionUntil = 0;
  const song = findSong(queue.order[index]);
  usePlayerStore.setState({
    queue: { ...queue, index },
    currentTime: 0,
    positionUpdatedAt: Date.now(),
    duration: song?.durationSec ?? 0,
  });
  showOnLockScreen(song);
}

/** Saves the exact length the player reports when the stored estimate is missing or off. */
function rememberDuration(index: number, duration: number): void {
  const song = findSong(usePlayerStore.getState().queue.order[index]);
  if (!song) {
    return;
  }
  const { durationSec } = song;
  // While streaming, the player itself can only estimate.
  const isGoodEnough =
    durationSec !== null &&
    (isStreaming() || Math.abs(durationSec - duration) < DURATION_TOLERANCE_SEC);
  if (isGoodEnough) {
    return;
  }
  useLibraryStore
    .getState()
    .saveDuration(song.id, duration)
    .catch(() => {
      // The estimate stays; the next play tries again.
    });
}

// ---- Lock screen ----

/** Shows a new name of the song that is on, or its cover once that has arrived. */
function followDetails(songs: readonly Song[], before: readonly Song[]): void {
  const currentId = selectCurrentSongId(usePlayerStore.getState());
  const isCurrent = (song: Song) => song.id === currentId;
  const song = songs.find(isCurrent);
  const old = before.find(isCurrent);
  if (song && old && LOCK_SCREEN_DETAILS.some((detail) => song[detail] !== old[detail])) {
    showOnLockScreen(song);
  }
}

function showOnLockScreen(song: Song | undefined): void {
  const player = playlist;
  if (!player || !song) {
    return;
  }
  const metadata: AudioMetadata = {
    title: song.title,
    artist: song.artist ?? UNKNOWN_ARTIST,
    albumTitle: song.albumTag ?? undefined,
    artworkUrl: song.coverPath ? libraryUri(song.coverPath) : noCoverUri(),
  };
  if (lockScreenActive) {
    player.updateLockScreenMetadata(metadata);
    return;
  }
  player.setActiveForLockScreen(true, metadata, { showNextTrack: true, showPreviousTrack: true });
  lockScreenActive = true;
}
