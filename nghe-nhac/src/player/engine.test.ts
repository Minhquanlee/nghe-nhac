import type { AudioPlaylistStatus } from 'expo-audio';
import { Platform } from 'react-native';

import type { Song } from '@/db/songsRepo';
import { makeAccount } from '@/stores/__fixtures__/makeAccount';
import { useAccountStore } from '@/stores/accountStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { useNetworkStore } from '@/stores/networkStore';
import { EMPTY_QUEUE, usePlayerStore } from '@/stores/playerStore';

import {
  changeRepeat,
  dropSongs,
  initPlayer,
  isStreaming,
  playAll,
  playFromList,
  playNext,
  playSongs,
  recoverStream,
  seekTo,
  skipBrokenSong,
  stopIfStreaming,
  togglePlay,
  toggleShuffle,
} from './engine';
import { estimatePosition } from './position';

const mockGetLinks = jest.fn(
  async (paths: string[]) => new Map(paths.map((path) => [path, `https://cloud/${path}`])),
);

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlaylist: () =>
    (mockPlayer = mockPlatform.OS === 'android' ? new MockAndroidPlayer() : new MockPlayer()),
}));
jest.mock('expo-network', () => ({}));
jest.mock('@/db/database', () => ({ getDatabase: jest.fn() }));
jest.mock('@/library/importer', () => ({}));
jest.mock('@/library/paths', () => ({ libraryUri: (path: string) => `file:///${path}` }));
jest.mock('./noCover', () => ({ noCoverUri: () => 'file:///no-cover.png' }));
jest.mock('@/cloud/currentCloud', () => ({
  streamUrls: { get: (paths: string[]) => mockGetLinks(paths) },
}));

const mockPlatform = Platform;

type Listener = (event: unknown) => void;

/**
 * Behaves like the iOS playlist: its state can be read at any time, but its reports reach the
 * app later, one for every step of filling the list.
 */
class MockPlayer {
  sources: { uri?: string; name?: string }[] = [];
  index = 0;
  loaded = false;
  waiting = false;
  playing = false;
  time = 0;
  loop = 'none';
  volume = 1;
  seeks: number[] = [];
  private listeners = new Map<string, Listener>();
  private reports: [string, unknown][] = [];

  get trackCount() {
    return this.sources.length;
  }
  get isLoaded() {
    return this.loaded;
  }
  get currentStatus() {
    return {
      currentIndex: this.index,
      trackCount: this.trackCount,
      currentTime: this.time,
      duration: this.loaded ? 200 : 0,
      playing: this.playing,
      isBuffering: !this.playing && (this.waiting || !this.loaded),
      isLoaded: this.loaded,
      didJustFinish: false,
    } as AudioPlaylistStatus;
  }
  addListener(event: string, listener: Listener) {
    this.listeners.set(event, listener);
  }
  clear() {
    this.sources = [];
    this.index = 0;
    this.stop();
    this.report();
  }
  add(source: { uri?: string }) {
    this.sources = [...this.sources, source];
    this.report();
  }
  skipTo(index: number) {
    this.stop();
    this.report();
    const previousIndex = this.index;
    this.index = index;
    if (previousIndex !== index) {
      this.reports.push(['trackChanged', { previousIndex, currentIndex: index }]);
    }
    this.report();
  }
  play() {
    if (this.sources[this.index]) {
      this.waiting = !this.loaded;
      this.playing = this.loaded;
    }
  }
  pause() {
    this.playing = false;
    this.waiting = false;
  }
  next() {
    if (this.index < this.trackCount - 1) {
      this.skipTo(this.index + 1);
    }
  }
  previous() {
    this.skipTo(this.index - 1);
  }
  remove(index: number) {
    if (index <= this.index) {
      throw new Error('iOS starts the current song again');
    }
    this.sources = this.sources.filter((_, i) => i !== index);
    this.report();
  }
  destroy = jest.fn();
  release = jest.fn();
  seekTo(seconds: number) {
    if (!this.loaded) {
      throw new Error('iOS crashes when a song that is still loading has to seek');
    }
    this.seeks.push(seconds);
    this.time = seconds;
    this.report();
  }
  setActiveForLockScreen = jest.fn();
  updateLockScreenMetadata = jest.fn();

  protected stop() {
    this.loaded = false;
    this.playing = false;
    this.waiting = false;
    this.time = 0;
  }

  // ---- What happens in the phone ----

  report(changes: Partial<AudioPlaylistStatus> = {}) {
    this.reports.push(['playlistStatusUpdate', { ...this.currentStatus, ...changes }]);
  }
  /** Delivers everything reported so far to the app. */
  deliver() {
    for (const [event, payload] of this.reports.splice(0)) {
      this.listeners.get(event)?.(payload);
    }
  }
  /** The song has loaded; it starts when the app asked for it. */
  load() {
    this.loaded = true;
    this.playing = this.waiting;
    this.waiting = false;
    this.report();
    this.deliver();
  }
  hear(seconds: number) {
    this.time = seconds;
    this.report();
    this.deliver();
  }
  runDry() {
    this.playing = false;
    this.waiting = true;
    this.report();
    this.deliver();
  }
  /** When the reports get to the app, nothing is loaded any more. */
  finishList() {
    this.time = 200;
    this.report(); // the last position, still on its way when the song ends
    this.playing = false;
    this.report({ didJustFinish: true });
    this.stop();
    this.report();
  }
  /** The last song ends: the report gets to the app while the player still says that it plays. */
  endSong() {
    this.time = 200;
    this.report({ playing: false, didJustFinish: true });
    this.deliver();
  }
  /** The player has no song any more, but still wants to play. */
  letGo() {
    this.stop();
    this.waiting = true;
    this.report();
    this.deliver();
  }
}

/** What is different with ExoPlayer on Android. */
class MockAndroidPlayer extends MockPlayer {
  broken = false;
  /** "Playing" while a song loads is what was the case before. */
  playedBefore = false;

  get currentStatus() {
    const hasEnded = this.trackCount === 0;
    const isBuffering = !this.broken && !hasEnded && !this.loaded;
    return {
      ...super.currentStatus,
      isLoaded: this.loaded || (hasEnded && !this.broken),
      isBuffering,
      playing: isBuffering ? this.playedBefore : this.playing,
    } as AudioPlaylistStatus;
  }
  clear() {
    this.sources = [];
    this.index = 0;
    this.stop();
    this.report({ didJustFinish: true });
  }
  load() {
    this.playedBefore = this.waiting;
    super.load();
  }
  giveUp() {
    this.stop();
    this.broken = true;
    this.report();
    this.deliver();
  }
}

let mockPlayer: MockPlayer;

function song(id: string, isDownloaded = true): Song {
  return {
    id,
    title: `Bài ${id}`,
    artist: null,
    albumTag: null,
    durationSec: 200,
    filePath: `music/${id}.mp3`,
    coverPath: null,
    originalName: `${id}.mp3`,
    fileSize: 1,
    isFavorite: false,
    color: null,
    addedAt: 1,
    updatedAt: 1,
    isDownloaded,
    inCloud: true,
  };
}

const [a, b, c, d] = [song('a'), song('b', false), song('c'), song('d', false)];
const songs = [a, b, c, d];
const player = () => usePlayerStore.getState();
const currentId = () => player().queue.order[player().queue.index];

beforeEach(async () => {
  await initPlayer();
  mockPlayer.clear();
  mockPlayer.deliver();
  mockPlayer.seeks = [];
  mockGetLinks.mockClear();
  usePlayerStore.setState({
    queue: EMPTY_QUEUE,
    repeat: 'off',
    isPlaying: false,
    isBuffering: false,
    currentTime: 0,
  });
  useLibraryStore.setState({ songs });
  useAccountStore.setState({ account: makeAccount() });
  useNetworkStore.setState({ isOnline: true, isWifi: true });
});

describe('playing a list', () => {
  it('plays files from the phone and other songs from the online library', async () => {
    expect(await playSongs(songs, 'c')).toBe(true);
    expect(mockPlayer.sources.map((source) => source.uri)).toEqual([
      'file:///music/a.mp3',
      'https://cloud/music/b.mp3',
      'file:///music/c.mp3',
      'https://cloud/music/d.mp3',
    ]);
    expect(currentId()).toBe('c');
  });

  it('never passes by another song while the list is being filled', async () => {
    const seen = new Set<string | undefined>();
    const stop = usePlayerStore.subscribe(() => seen.add(currentId()));
    await playSongs(songs, 'c');
    mockPlayer.deliver();
    mockPlayer.load();
    stop();
    expect([...seen]).toEqual(['c']);
    expect(player().isPlaying).toBe(true);
  });

  it('ignores late reports about the list that played before', async () => {
    await playSongs([a, c], 'a');
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.time = 150;
    mockPlayer.report(); // on its way when the user taps another song
    await playSongs([c, a], 'c');
    mockPlayer.deliver();
    expect(player()).toMatchObject({ currentTime: 0, isPlaying: true });
  });

  it('shows music as playing while an online song loads, and keeps the lyrics waiting', async () => {
    await playSongs(songs, 'b');
    mockPlayer.deliver();
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: true });
    expect(estimatePosition()).toBe(0);
    mockPlayer.load();
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: false });
  });

  it('stays paused when the user pauses during loading', async () => {
    await playSongs(songs, 'b');
    mockPlayer.deliver();
    await togglePlay();
    mockPlayer.load();
    expect(player().isPlaying).toBe(false);
  });

  it('keeps playing when skipping from a song that was still loading', async () => {
    await playSongs(songs, 'b');
    mockPlayer.deliver();
    playNext();
    mockPlayer.deliver();
    mockPlayer.load();
    expect(currentId()).toBe('c');
    expect(player().isPlaying).toBe(true);
  });

  it('starts the last tapped song when links for an earlier one arrive late', async () => {
    let answer = () => {};
    mockGetLinks.mockImplementationOnce(
      () => new Promise((resolve) => (answer = () => resolve(new Map([['music/b.mp3', 'https://late']])))),
    );
    jest.useFakeTimers();
    const first = playSongs([b], 'b');
    expect(await playSongs([a], 'a')).toBe(true);
    await jest.advanceTimersByTimeAsync(1000);
    expect(player().preparingId).toBeNull();
    answer();
    expect(await first).toBe(false);
    expect(currentId()).toBe('a');
    jest.useRealTimers();
  });

  it('does not let a song on the phone wait for the links of other songs', async () => {
    jest.useFakeTimers();
    mockGetLinks.mockImplementationOnce(() => new Promise(() => {}));
    const command = playSongs(songs, 'c');
    expect(player().preparingId).toBeNull();
    await jest.advanceTimersByTimeAsync(300);
    expect(player().preparingId).toBe('c'); // the list shows that something is happening
    await jest.advanceTimersByTimeAsync(2000);
    expect(await command).toBe(true);
    expect(player()).toMatchObject({ preparingId: null, queue: { order: ['a', 'c'], index: 1 } });
    jest.useRealTimers();
  });

  it('stops at the end of the list and starts its last song again on play', async () => {
    await playSongs([a, c], 'c');
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.finishList();
    mockPlayer.deliver();
    expect(player()).toMatchObject({ isPlaying: false, isBuffering: false, currentTime: 0 });
    await togglePlay();
    mockPlayer.deliver();
    mockPlayer.load();
    expect(currentId()).toBe('c');
    expect(mockPlayer.playing).toBe(true);
    expect(player()).toMatchObject({ isPlaying: true, currentTime: 0 });
  });

  it('does not take the end of the list before for the end of the new one', async () => {
    await playSongs([a, c], 'c');
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.finishList(); // on its way when the user taps another song
    await playSongs([b], 'b');
    mockPlayer.deliver();
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: true, currentTime: 0 });
  });
});

describe('the end of the list on an iPhone', () => {
  const hasStopped = { isPlaying: false, isBuffering: false, currentTime: 0 };

  it('is noticed while the player still says that it plays', async () => {
    await listenTo([a, c], 'c');
    mockPlayer.endSong();
    expect(player()).toMatchObject({ isPlaying: false, isBuffering: false });
    mockPlayer.letGo();
    expect(player()).toMatchObject(hasStopped);
    expect(player().queue).toMatchObject({ order: ['a', 'c'], index: 1 });
  });

  it('is noticed when only the song has gone', async () => {
    await listenTo([a, c], 'c');
    mockPlayer.hear(199.8);
    mockPlayer.letGo();
    expect(player()).toMatchObject(hasStopped);
    expect(player().queue).toMatchObject({ order: ['a', 'c'], index: 1 });
  });

  it('leaves the last song ready for the play button on the lock screen', async () => {
    await listenTo([a, c], 'c');
    mockPlayer.endSong();
    mockPlayer.letGo();
    mockPlayer.deliver();
    mockPlayer.load();
    expect(mockPlayer).toMatchObject({ trackCount: 2, index: 1, playing: false });
    expect(player()).toMatchObject(hasStopped);

    mockPlayer.play();
    mockPlayer.hear(1);
    expect(player()).toMatchObject({ isPlaying: true, currentTime: 1 });
    mockPlayer.endSong();
    mockPlayer.letGo();
    expect(player()).toMatchObject(hasStopped); // the second time as well
  });

  it('is not an online song that got lost on the way', async () => {
    await listenTo([a, b], 'b');
    mockPlayer.letGo();
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: true, currentTime: 50 });
    mockPlayer.playing = true; // so it says for a moment, without a song
    mockPlayer.report();
    mockPlayer.deliver();
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: true, currentTime: 50 });
  });

  it('does not come when the list repeats', async () => {
    await listenTo([c], 'c');
    changeRepeat();
    mockPlayer.hear(200);
    mockPlayer.letGo(); // for a moment, until the song starts again
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: true });
  });
});

describe('tapping the song that is already on', () => {
  it('leaves the music alone, also when online songs of the list are out of reach', async () => {
    await playFromList(songs, 'a');
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.hear(50);
    useNetworkStore.setState({ isOnline: false });
    expect(await playFromList(songs, 'a')).toBe(true);
    expect(player().currentTime).toBe(50);

    await playSongs(songs, 'c'); // offline: only a and c
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.hear(30);
    expect(await playFromList(songs, 'c')).toBe(true);
    expect(player().currentTime).toBe(30);
  });
});

describe('the lock screen', () => {
  it('follows a new name of the song that is on, and nothing else', async () => {
    await playSongs([a, c], 'a');
    const shown = mockPlayer.updateLockScreenMetadata;
    shown.mockClear();

    useLibraryStore.setState({ songs: songs.map((item) => ({ ...item, isFavorite: true })) });
    useLibraryStore.setState({ songs: [{ ...c, title: 'Tên khác' }, a] });
    expect(shown).not.toHaveBeenCalled();

    useLibraryStore.setState({ songs: [{ ...a, title: 'Tên mới', artist: 'Ca sĩ' }, c] });
    expect(shown).toHaveBeenCalledTimes(1);
    expect(shown).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Tên mới', artist: 'Ca sĩ' }),
    );
  });

  it('always has a picture: the cover of the song, or the one of the app', async () => {
    const withCover = { ...a, coverPath: 'covers/a.jpg' };
    useLibraryStore.setState({ songs: [withCover, c] });
    await playSongs([c], 'c'); // from here on the lock screen only gets new details
    const shown = mockPlayer.updateLockScreenMetadata;

    await playSongs([withCover, c], 'a');
    expect(shown).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Bài a', artworkUrl: 'file:///covers/a.jpg' }),
    );

    mockPlayer.load();
    await playNext();
    mockPlayer.deliver();
    expect(shown).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Bài c', artworkUrl: 'file:///no-cover.png' }),
    );
  });
});

describe('without a connection or an account', () => {
  it('plays what is on the phone and says why an online song does not play', async () => {
    useNetworkStore.setState({ isOnline: false });
    await playSongs(songs, 'a');
    expect(player().queue.order).toEqual(['a', 'c']);
    await expect(playSongs(songs, 'b')).rejects.toThrow('không có mạng');
    expect(currentId()).toBe('a'); // the music that was on is not touched
    await playSongs([b, c]); // "play all" starts with the first song it can play
    expect(currentId()).toBe('c');

    useAccountStore.setState({ account: null });
    await expect(playSongs(songs, 'b')).rejects.toThrow('đăng nhập');
    expect(mockGetLinks).not.toHaveBeenCalled();
  });

  it('continues an online song where it stopped once the connection is back', async () => {
    await playSongs(songs, 'b');
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.hear(80);
    mockPlayer.runDry();
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: true });
    await recoverStream();
    mockPlayer.deliver();
    expect(player()).toMatchObject({ currentTime: 80, isPlaying: true, isBuffering: true });
    expect(mockPlayer.waiting).toBe(false); // starting now would let the beginning be heard
    mockPlayer.load();
    mockPlayer.deliver();
    expect(currentId()).toBe('b');
    expect(mockPlayer.seeks).toEqual([80]);
    expect(player()).toMatchObject({ currentTime: 80, isPlaying: true, isBuffering: false });
  });

  it('stays paused when the user pauses while the connection is being restored', async () => {
    await playSongs(songs, 'b');
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.hear(80);
    mockPlayer.runDry();
    let answer = () => {};
    mockGetLinks.mockImplementationOnce(
      (paths) => new Promise((resolve) => (answer = () => resolve(new Map(paths.map((p) => [p, 'https://x']))))),
    );
    const recovery = recoverStream();
    await togglePlay();
    answer();
    await recovery;
    expect(player()).toMatchObject({ isPlaying: false, currentTime: 80 });
  });

  it('moves on to the next downloaded song, or stops when there is none', async () => {
    await playSongs(songs, 'b');
    mockPlayer.deliver();
    useNetworkStore.setState({ isOnline: false });
    await recoverStream();
    expect(player().queue.order).toEqual(['a', 'c']);
    expect(currentId()).toBe('c');

    useNetworkStore.setState({ isOnline: true });
    await playSongs(songs, 'd');
    mockPlayer.deliver();
    useNetworkStore.setState({ isOnline: false });
    await recoverStream();
    expect(player().isPlaying).toBe(false);
    await expect(togglePlay()).rejects.toThrow('không có mạng');
    expect(player().isPlaying).toBe(false);
    expect(currentId()).toBe('d');
  });

  it('seeks in a song that is still loading once it has loaded', async () => {
    await playSongs([b], 'b');
    mockPlayer.deliver();
    seekTo(42);
    expect(mockPlayer.seeks).toEqual([]);
    mockPlayer.load();
    mockPlayer.deliver();
    expect(mockPlayer.seeks).toEqual([42]);
    expect(player()).toMatchObject({ currentTime: 42, isPlaying: true });
  });

  it('knows which songs come from the online library', async () => {
    await playSongs(songs, 'a');
    expect(isStreaming()).toBe(false);
    playNext();
    mockPlayer.deliver();
    expect(isStreaming()).toBe(true);
  });
});

/** Plays a list until the given song is heard, 50 seconds into it. */
async function listenTo(list: Song[], id: string) {
  await playSongs(list, id);
  mockPlayer.deliver();
  mockPlayer.load();
  mockPlayer.hear(50);
}

const names = () => mockPlayer.sources.map((source) => source.name?.replace('Bài ', '')).join('');

describe('shuffle and repeat', () => {
  const [e, f] = [song('e'), song('f')];
  const list = [a, c, e, f];

  beforeEach(() => useLibraryStore.setState({ songs: list }));

  it('changes what comes next while the current song plays on', async () => {
    await listenTo(list, 'c');
    toggleShuffle();
    mockPlayer.deliver();
    expect(player()).toMatchObject({ currentTime: 50, isPlaying: true, queue: { shuffle: true, index: 1 } });
    expect(names().slice(0, 2)).toBe('ac');
    expect([...names().slice(2)].sort()).toEqual(['a', 'e', 'f']); // all the others come
    expect(names()).toBe(player().queue.order.join(''));

    toggleShuffle();
    mockPlayer.deliver();
    expect(names()).toBe('acef');
    expect(mockPlayer.seeks).toEqual([]);
    expect(player()).toMatchObject({ currentTime: 50, isPlaying: true, queue: { shuffle: false } });
  });

  it('gives the whole list again when it repeats', async () => {
    toggleShuffle(); // before anything plays: for the next list
    await listenTo(list, 'e');
    expect(player().queue).toMatchObject({ shuffle: true, index: 0 });
    toggleShuffle();
    expect(names()).toBe('ef'); // the end of the list
    changeRepeat();
    expect(player().repeat).toBe('all');
    expect(mockPlayer.loop).toBe('all');
    expect(names()).toBe('acef');
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.deliver();
    expect(player()).toMatchObject({ currentTime: 50, isPlaying: true, queue: { index: 2 } });
    expect(currentId()).toBe('e');

    changeRepeat();
    expect(mockPlayer.loop).toBe('single');
    changeRepeat();
    expect(mockPlayer.loop).toBe('none');
  });

  it('stays paused when the order changes', async () => {
    await listenTo(list, 'e');
    await togglePlay();
    usePlayerStore.setState({ repeat: 'all' });
    toggleShuffle();
    expect([...names()].sort().join('')).toBe('acef'); // every song once, to start over
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.deliver();
    expect(player()).toMatchObject({ isPlaying: false, isBuffering: false, currentTime: 50 });
    expect(mockPlayer.playing).toBe(false);
    expect(currentId()).toBe('e');
  });

  it('plays a whole list in its order, or shuffled from any song', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.6);
    await playAll(list, true);
    expect(currentId()).toBe('e');
    expect(player().queue.shuffle).toBe(true);
    await playAll(list, false);
    expect(names()).toBe('acef');
    expect(player().queue).toMatchObject({ shuffle: false, index: 0 });
    jest.restoreAllMocks();
  });
});

describe('deleting songs', () => {
  const drop = (...ids: string[]) => dropSongs(new Set(ids));

  it('leaves the music alone when they come later', async () => {
    await listenTo(songs, 'b');
    drop('c', 'd', 'unknown');
    expect(names()).toBe('ab');
    expect(player().queue).toMatchObject({ original: ['a', 'b'], order: ['a', 'b'], index: 1 });
    expect(player()).toMatchObject({ currentTime: 50, isPlaying: true, isBuffering: false });
  });

  it('goes on at the same place when they came before', async () => {
    await listenTo(songs, 'c');
    drop('a');
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.deliver();
    expect(names()).toBe('bcd');
    expect(currentId()).toBe('c');
    expect(player()).toMatchObject({ currentTime: 50, isPlaying: true });
  });

  it('moves on to the next song when the current one goes', async () => {
    await listenTo(songs, 'b');
    drop('b');
    mockPlayer.deliver();
    mockPlayer.load();
    expect(currentId()).toBe('c');
    expect(player()).toMatchObject({ currentTime: 0, isPlaying: true });

    await togglePlay();
    drop('c');
    mockPlayer.deliver();
    mockPlayer.load();
    expect(currentId()).toBe('d');
    expect(player().isPlaying).toBe(false);
    expect(mockPlayer.playing).toBe(false);
  });

  it('empties the player when nothing is left to play', async () => {
    await listenTo(songs, 'd');
    drop('d');
    expect(player()).toMatchObject({ queue: EMPTY_QUEUE, isPlaying: false, currentTime: 0 });
    expect(mockPlayer.trackCount).toBe(0);
  });
});

describe('skipBrokenSong', () => {
  it('goes on with the next song, but leaves alone a song that has loaded', async () => {
    await listenTo(songs, 'a');
    expect(skipBrokenSong()).toBeUndefined();
    playNext();
    mockPlayer.deliver();
    expect(player().isBuffering).toBe(true); // for ever: the player does not report the problem
    expect(skipBrokenSong()?.id).toBe('b');
    mockPlayer.deliver();
    mockPlayer.load();
    expect(currentId()).toBe('c');
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: false });
    expect(player().queue.original).toEqual(['a', 'c', 'd']);
  });

  it('does not take the last song for a broken one after it has played', async () => {
    await listenTo([a, c], 'c');
    mockPlayer.letGo(); // at its end, which comes sooner than its file says
    expect(player().isBuffering).toBe(true);
    expect(skipBrokenSong()).toBeUndefined();
    expect(player()).toMatchObject({ isPlaying: false, isBuffering: false, currentTime: 0 });
    expect(player().queue).toMatchObject({ order: ['a', 'c'], index: 1 });
  });
});

describe('stopIfStreaming', () => {
  it('empties the player only when an online song is in the list', async () => {
    await playSongs([a, c], 'a');
    stopIfStreaming();
    expect(player().queue.order).toEqual(['a', 'c']);
    await playSongs(songs, 'a');
    stopIfStreaming();
    expect(player()).toMatchObject({ queue: EMPTY_QUEUE, isPlaying: false });
    expect(mockPlayer.trackCount).toBe(0);
  });
});

describe('on Android', () => {
  const android = () => mockPlayer as MockAndroidPlayer;

  beforeAll(async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(mockPlayer, 'currentStatus', 'get').mockReturnValue({} as AudioPlaylistStatus);
    await playSongs([a], 'a'); // the player of the other tests has "given up": here is another
  });
  afterAll(() => jest.restoreAllMocks());

  it('does not take emptying the list for the end of the music', async () => {
    await listenTo([a, c], 'a');
    mockPlayer.report(); // on its way when the user taps another song
    await playSongs([c], 'c');
    mockPlayer.loaded = true; // it loads before the reports arrive
    mockPlayer.playing = true;
    const seen = new Set<boolean>();
    const stop = usePlayerStore.subscribe((state) => seen.add(state.isPlaying));
    mockPlayer.deliver();
    stop();
    expect([...seen]).toEqual([true]);
  });

  it('stops at the end of the list, where the song stays loaded', async () => {
    await listenTo([a, c], 'c');
    mockPlayer.playing = false;
    mockPlayer.report({ didJustFinish: true });
    mockPlayer.deliver();
    expect(player()).toMatchObject({ isPlaying: false, isBuffering: false, currentTime: 200 });
    expect(player().queue).toMatchObject({ order: ['a', 'c'], index: 1 });
  });

  it('stays paused when the user pauses while a song loads', async () => {
    await listenTo([b], 'b');
    mockPlayer.loaded = false; // the connection is slow
    mockPlayer.report();
    mockPlayer.deliver();
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: true, currentTime: 50 });
    await togglePlay();
    mockPlayer.report();
    mockPlayer.deliver();
    expect(player()).toMatchObject({ isPlaying: false, isBuffering: false });
  });

  it('plays on with a new player when the old one gave up on an online song', async () => {
    await listenTo([a, b], 'b');
    const old = android();
    old.giveUp();
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: true, currentTime: 50 });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(mockPlayer).not.toBe(old);
    expect(old.release).not.toHaveBeenCalled(); // it still holds the lock screen
    expect(mockPlayer.setActiveForLockScreen).toHaveBeenCalledTimes(1);
    mockPlayer.deliver();
    mockPlayer.load();
    mockPlayer.deliver();
    expect(old.release).toHaveBeenCalledTimes(1);
    expect(currentId()).toBe('b');
    expect(player()).toMatchObject({ isPlaying: true, isBuffering: false, currentTime: 50 });

    const next = android();
    next.giveUp(); // again, right away: this time it waits
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(mockPlayer).toBe(next);
  });
});
