import { router } from 'expo-router';
import { Alert } from 'react-native';

import type { Song } from '@/db/songsRepo';
import { chooseSongCover } from '@/library/covers';
import { deleteSong, deletionWarning } from '@/library/deleteSong';
import { useAccountStore } from '@/stores/accountStore';
import { useAlbumStore } from '@/stores/albumStore';
import { successFeedback } from '@/utils/haptics';
import { UNKNOWN_ARTIST } from '@/utils/names';
import { showError } from '@/utils/showError';

import { Cover } from './Cover';
import { MenuSheet, type MenuAction } from './MenuSheet';

interface SongMenuProps {
  song: Song;
  /** The album the song is shown in, if any. */
  albumId?: string;
  onClosed: () => void;
}

/** Everything that can be done with a song. */
export function SongMenu({ song, albumId, onClosed }: SongMenuProps) {
  const params = { songId: song.id };
  const actions: MenuAction[] = [
    {
      label: 'Thêm vào album',
      icon: 'albums-outline',
      run: () => router.navigate({ pathname: '/song/add-to-album', params }),
    },
    ...(albumId
      ? [
          {
            label: 'Bỏ khỏi album này',
            icon: 'remove-circle-outline',
            run: () => void removeFromAlbum(song.id, albumId),
          } as const,
        ]
      : []),
    {
      label: 'Sửa tên bài hát',
      icon: 'create-outline',
      run: () => router.navigate({ pathname: '/song/[songId]', params }),
    },
    {
      label: 'Đổi ảnh bìa',
      icon: 'image-outline',
      run: () => void changeCover(song.id),
    },
    {
      label: 'Thêm hoặc sửa lời',
      icon: 'chatbubble-ellipses-outline',
      run: () => router.navigate({ pathname: '/lyrics/[songId]', params }),
    },
    {
      label: 'Xóa bài hát',
      icon: 'trash-outline',
      isDestructive: true,
      run: () => confirmDeletion(song),
    },
  ];
  return (
    <MenuSheet
      picture={<Cover coverPath={song.coverPath} size={52} radius={12} />}
      title={song.title}
      subtitle={song.artist ?? UNKNOWN_ARTIST}
      actions={actions}
      onClosed={onClosed}
    />
  );
}

async function removeFromAlbum(songId: string, albumId: string): Promise<void> {
  try {
    await useAlbumStore
      .getState()
      .changeSongs(albumId, (songIds) => songIds.filter((id) => id !== songId));
  } catch (error) {
    showError('Chưa bỏ được bài khỏi album', error);
  }
}

async function changeCover(songId: string): Promise<void> {
  try {
    if (await chooseSongCover(songId)) {
      successFeedback();
    }
  } catch (error) {
    showError('Không đổi được ảnh bìa', error);
  }
}

function confirmDeletion(song: Song): void {
  const isSignedIn = useAccountStore.getState().account !== null;
  Alert.alert(`Xóa “${song.title}”?`, deletionWarning(song, isSignedIn), [
    { text: 'Giữ lại', style: 'cancel' },
    {
      text: 'Xóa',
      style: 'destructive',
      onPress: () => {
        deleteSong(song).catch((error: unknown) => showError('Chưa xóa được bài hát', error));
      },
    },
  ]);
}
