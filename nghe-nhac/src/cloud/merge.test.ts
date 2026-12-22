import type { Song } from '@/db/songsRepo';

import type { CloudSong } from './cloudApi';
import { findTwins, planLyrics, planSongs } from './merge';

function song(id: string, changes: Partial<Song> = {}): Song {
  return {
    id,
    title: `Bài ${id}`,
    artist: null,
    albumTag: null,
    durationSec: 200,
    filePath: `music/${id}.mp3`,
    coverPath: null,
    originalName: `${id}.mp3`,
    fileSize: 1000,
    isFavorite: false,
    color: null,
    addedAt: 1,
    updatedAt: 1,
    isDownloaded: true,
    inCloud: true,
    ...changes,
  };
}

function online(id: string, changes: Partial<CloudSong> = {}): CloudSong {
  const { isDownloaded: _isDownloaded, inCloud: _inCloud, ...details } = song(id);
  return { ...details, ...changes };
}

const ids = (songs: readonly { id: string }[]) => songs.map((item) => item.id);

describe('planSongs', () => {
  it('has nothing to do when both sides are the same', () => {
    const plan = planSongs([song('a')], [online('a')]);
    expect(Object.values(plan).every((list) => list.length === 0)).toBe(true);
  });

  it('lists online songs that are not on this phone yet, with their covers', () => {
    const plan = planSongs([], [online('a', { coverPath: 'covers/a.jpg' }), online('b')]);
    expect(ids(plan.addLocal)).toEqual(['a', 'b']);
    expect(ids(plan.covers)).toEqual(['a']);
  });

  it('uploads songs that exist only on this phone', () => {
    const plan = planSongs([song('a', { inCloud: false })], []);
    expect(ids(plan.upload)).toEqual(['a']);
  });

  it('keeps the newest details, whichever side they are on', () => {
    const plan = planSongs(
      [song('here', { updatedAt: 9 }), song('there', { updatedAt: 1 })],
      [online('here', { updatedAt: 5 }), online('there', { updatedAt: 5 })],
    );
    expect(ids(plan.pushDetails)).toEqual(['here']);
    expect(ids(plan.updateLocal)).toEqual(['there']);
  });

  it('notes a song that turned out to be online already', () => {
    const plan = planSongs([song('a', { inCloud: false })], [online('a')]);
    expect(plan.markOnline).toEqual(['a']);
    expect(plan.upload).toEqual([]);
  });

  it('never drops the only copy: a song gone online is sent again if its file is here', () => {
    const plan = planSongs([song('file'), song('no-file', { isDownloaded: false })], []);
    expect(ids(plan.upload)).toEqual(['file']);
    expect(plan.markOffline).toEqual(['file']);
    expect(ids(plan.removeLocal)).toEqual(['no-file']);
  });

  it('fetches a cover that is still missing here', () => {
    const plan = planSongs([song('a')], [online('a', { coverPath: 'covers/a.jpg' })]);
    expect(ids(plan.covers)).toEqual(['a']);
  });
});

describe('findTwins', () => {
  const twinIds = (local: Song[], cloud: CloudSong[]) =>
    findTwins(local, cloud).map(({ here, online: there }) => [here.id, there.id]);

  it('pairs the same file added separately on two phones', () => {
    const file = { originalName: 'x.mp3', fileSize: 77 };
    expect(twinIds([song('here', { ...file, inCloud: false })], [online('there', file)])).toEqual([
      ['here', 'there'],
    ]);
  });

  it('leaves songs alone that are online already, are only listed here, or are other files', () => {
    const file = { originalName: 'x.mp3', fileSize: 77 };
    expect(twinIds([song('a', file)], [online('a', file), online('b', file)])).toEqual([]);
    expect(twinIds([song('here', { ...file, isDownloaded: false })], [online('b', file)])).toEqual([]);
    expect(twinIds([song('here', file)], [online('b', { ...file, fileSize: 78 })])).toEqual([]);
  });

  it('uses every song once', () => {
    const file = { originalName: 'x.mp3', fileSize: 77 };
    expect(twinIds([song('here', file)], [online('b', file), online('c', file)])).toHaveLength(1);
  });
});

describe('planLyrics', () => {
  const version = (songId: string, source: 'lrclib' | 'manual' | 'none', updatedAt: number) => ({
    songId,
    source,
    updatedAt,
  });

  it('sends lyrics that are only here and fetches lyrics that are only online', () => {
    expect(planLyrics([version('a', 'lrclib', 1)], [version('b', 'manual', 1)])).toEqual({
      push: ['a'],
      pull: ['b'],
    });
  });

  it('never sends the note that nothing was found', () => {
    expect(planLyrics([version('a', 'none', 9)], [])).toEqual({ push: [], pull: [] });
    expect(planLyrics([version('a', 'none', 9)], [version('a', 'lrclib', 1)])).toEqual({
      push: [],
      pull: ['a'],
    });
  });

  it('keeps lyrics the user made over lyrics found automatically, even when those are newer', () => {
    expect(planLyrics([version('a', 'lrclib', 9)], [version('a', 'manual', 1)])).toEqual({
      push: [],
      pull: ['a'],
    });
    expect(planLyrics([version('a', 'manual', 1)], [version('a', 'lrclib', 9)])).toEqual({
      push: ['a'],
      pull: [],
    });
  });

  it('keeps the newest of two versions from the same source', () => {
    expect(planLyrics([version('a', 'manual', 2)], [version('a', 'manual', 1)]).push).toEqual(['a']);
    expect(planLyrics([version('a', 'manual', 1)], [version('a', 'manual', 2)]).pull).toEqual(['a']);
    expect(planLyrics([version('a', 'manual', 1)], [version('a', 'manual', 1)])).toEqual({
      push: [],
      pull: [],
    });
  });
});
