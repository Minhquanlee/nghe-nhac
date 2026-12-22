// Adding music, with a message about how it went.
import { Alert, AppState } from 'react-native';

import { useAlbumStore } from '@/stores/albumStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { successFeedback } from '@/utils/haptics';
import { showError } from '@/utils/showError';

import { formatImportSummary, type ImportCounts } from './importSummary';
import { HAS_INBOX } from './inbox';

let inboxCheck: Promise<void> | null = null;

/** Opens the Files picker and adds the chosen songs. */
export function importPickedMusic(): Promise<void> {
  return tellAbout(useLibraryStore.getState().importFromPicker);
}

/** Adds the music from the folder "Nhac moi", if there is any. */
export function importInbox(): Promise<void> {
  inboxCheck ??= tellAbout(useLibraryStore.getState().importFromInbox).finally(() => {
    inboxCheck = null;
  });
  return inboxCheck;
}

/** Looks into the folder "Nhac moi" now and whenever the app is opened again. */
export function startInboxWatch(): void {
  if (!HAS_INBOX) {
    return;
  }
  void importInbox();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void importInbox();
    }
  });
}

async function tellAbout(importSongs: () => Promise<ImportCounts | null>): Promise<void> {
  try {
    const counts = await importSongs();
    if (counts) {
      await useAlbumStore.getState().load(); // some may have got songs
      if (counts.imported > 0) {
        successFeedback();
      }
      Alert.alert('Thêm nhạc', formatImportSummary(counts));
    }
  } catch (error) {
    showError('Không thêm được nhạc', error);
  }
}
