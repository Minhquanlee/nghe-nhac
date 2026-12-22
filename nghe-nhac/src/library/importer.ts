// Copies picked music files into the library, reads their tags and saves them in the database.
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File, FileMode, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { hasSongWithNameAndSize, insertSong } from '@/db/songsRepo';

import { sortIntoAlbums } from './autoAlbums';
import { deleteQuietly } from './files';
import { estimateDurationSec, isMp3, parseId3, readTagSize } from './id3';
import type { ImportCounts } from './importSummary';
import { isMp4, readMp4 } from './mp4';
import { coverExtension, titleFromFileName } from './names';
import { libraryUri } from './paths';
import type { SongTags } from './tags';

/** A file to import: where it is now, its original name and its size if known. */
export interface ImportSource {
  uri: string;
  name: string;
  size?: number;
  /** The file itself, not a copy: it stays where it is when it cannot be imported. */
  isOriginal?: boolean;
}

interface Metadata {
  /** What the file really is, whatever its name says: the player goes by the extension. */
  format: 'mp3' | 'm4a';
  tags: SongTags;
  durationSec: number | null;
}

/**
 * MP3, and M4A as sold by the iTunes Store. Android apps name these types in many ways, so there
 * all music is offered and the content of the file decides.
 */
const MUSIC_TYPES =
  Platform.OS === 'android' ? ['audio/*'] : ['audio/mpeg', 'audio/mp4', 'audio/x-m4a'];
/** Tags larger than this (huge embedded pictures) are only read in part. */
const MAX_TAG_BYTES = 16 * 1024 * 1024;
/** Bytes read after the tag to find the first MPEG frame. */
const AUDIO_PROBE_BYTES = 128 * 1024;

/** Opens the Files picker for music. Returns null when the user cancels. */
export async function pickMusicFiles(): Promise<ImportSource[] | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: MUSIC_TYPES,
    multiple: true,
    // On Android the picker would copy (from Google Drive: download) all the files at once, and
    // the app would hang meanwhile. There importFromOtherApp() copies them one by one.
    copyToCacheDirectory: Platform.OS !== 'android',
  });
  if (result.canceled) {
    return null;
  }
  return result.assets.map((asset) => ({ uri: asset.uri, name: asset.name, size: asset.size }));
}

/** Imports the files one by one; a file that fails does not stop the others. */
export async function importFiles(
  database: SQLiteDatabase,
  sources: ImportSource[],
  onProgress?: (done: number) => void,
): Promise<ImportCounts> {
  const newIds = new Set<string>();
  const failed: ImportCounts['failed'] = [];
  for (let i = 0; i < sources.length; i++) {
    const source = sources[i];
    try {
      const id = await importOne(database, source);
      if (id) {
        newIds.add(id);
      }
    } catch (error) {
      failed.push({ name: source.name, reason: describeError(error) });
    }
    onProgress?.(i + 1);
  }
  return {
    imported: newIds.size,
    duplicates: sources.length - newIds.size - failed.length,
    failed,
    albums: await sortIntoAlbums(database, newIds),
  };
}

/** Android: a file that still belongs to another app. It may only be read, never moved or deleted. */
function isInOtherApp(source: ImportSource): boolean {
  return source.uri.startsWith('content:');
}

/** Copies the file, unless the song is in the library already, and imports the copy. */
async function importFromOtherApp(
  database: SQLiteDatabase,
  { uri, name, size }: ImportSource,
): Promise<string | null> {
  if (size !== undefined && (await hasSongWithNameAndSize(database, name, size))) {
    return null;
  }
  const copy = new File(Paths.cache, Crypto.randomUUID());
  try {
    await new File(uri).copy(copy);
  } catch (error) {
    deleteQuietly(copy);
    throw error;
  }
  return importOne(database, { uri: copy.uri, name });
}

/** Returns the id of the new song, or null when it is in the library already. */
async function importOne(database: SQLiteDatabase, source: ImportSource): Promise<string | null> {
  if (isInOtherApp(source)) {
    return importFromOtherApp(database, source);
  }
  const musicFile = new File(source.uri);
  const size = source.size ?? musicFile.size;
  if (await hasSongWithNameAndSize(database, source.name, size)) {
    deleteQuietly(musicFile);
    return null;
  }

  const id = Crypto.randomUUID();
  let coverFile: File | null = null;
  try {
    const { format, tags, durationSec } = await readMetadata(musicFile, size);
    const filePath = `music/${id}.${format}`;
    await musicFile.move(new File(libraryUri(filePath)));

    let coverPath: string | null = null;
    if (tags.cover) {
      coverPath = `covers/${id}.${coverExtension(tags.cover.mime)}`;
      coverFile = new File(libraryUri(coverPath));
      coverFile.create({ overwrite: true });
      await coverFile.write(tags.cover.data);
    }

    const now = Date.now();
    await insertSong(database, {
      id,
      title: tags.title ?? titleFromFileName(source.name),
      artist: tags.artist ?? null,
      albumTag: tags.album ?? null,
      durationSec,
      filePath,
      coverPath,
      originalName: source.name,
      fileSize: size,
      isFavorite: false,
      color: null,
      addedAt: now,
      updatedAt: now,
      isDownloaded: true,
      inCloud: false,
    });
    return id;
  } catch (error) {
    if (!source.isOriginal) {
      deleteQuietly(musicFile); // wherever it is by now
    } else if (musicFile.uri !== source.uri) {
      await musicFile.move(new File(source.uri));
    }
    if (coverFile) {
      deleteQuietly(coverFile);
    }
    throw error;
  }
}

/** Reads the tags and the length without loading the whole file. */
async function readMetadata(file: File, size: number): Promise<Metadata> {
  const handle = file.open(FileMode.ReadOnly);
  const read = async (offset: number, length: number): Promise<Uint8Array> => {
    const available = Math.min(length, size - offset);
    if (available <= 0) {
      return new Uint8Array(0);
    }
    handle.offset = offset;
    return handle.readBytes(available);
  };

  try {
    if (isMp4(await read(0, 8))) {
      const { durationSec, ...tags } = await readMp4(read, size);
      return { format: 'm4a', tags, durationSec };
    }
    const tagSize = readTagSize(await read(0, 10));
    let audioStart = tagSize;
    for (let more = tagSize; more > 0; audioStart += more) {
      more = readTagSize(await read(audioStart, 10)); // some files have several tags
    }
    const probe = await read(audioStart, AUDIO_PROBE_BYTES);
    if (!isMp3(probe)) {
      throw new Error('File này không phải nhạc MP3 hoặc M4A.');
    }
    const tags = parseId3(await read(0, Math.min(tagSize, MAX_TAG_BYTES)));
    return { format: 'mp3', tags, durationSec: estimateDurationSec(probe, size - audioStart) };
  } finally {
    handle.close();
  }
}

function describeError(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Lỗi không rõ';
}
