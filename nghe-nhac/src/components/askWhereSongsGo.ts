import { Alert } from 'react-native';

import { cancelSignIn, moveSongsToNewAccount } from '@/cloud/account';
import { useLibraryStore } from '@/stores/libraryStore';

/** Somebody signed in on a phone with songs of another account: asks what to do with them. */
export function askWhereSongsGo(email: string, onError: (error: unknown) => void): void {
  const count = useLibraryStore.getState().songs.filter((song) => song.isDownloaded).length;
  const run = (action: () => Promise<void>) => {
    action().catch(onError);
  };
  Alert.alert(
    'Máy này có nhạc của tài khoản khác',
    `Đưa ${count} bài đang có trong máy vào tài khoản ${email}?`,
    [
      { text: 'Không, hủy đăng nhập', style: 'cancel', onPress: () => run(cancelSignIn) },
      { text: 'Đưa vào tài khoản này', onPress: () => run(moveSongsToNewAccount) },
    ],
  );
}
