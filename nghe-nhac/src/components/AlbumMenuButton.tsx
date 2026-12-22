import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { downloadSongs } from '@/cloud/downloads';
import type { Album } from '@/db/albumsRepo';
import type { AlbumWithSongs } from '@/library/albumSongs';
import { chooseAlbumCover } from '@/library/covers';
import { useAccountStore } from '@/stores/accountStore';
import { useAlbumStore } from '@/stores/albumStore';
import { onColor } from '@/theme';
import { selectionFeedback, successFeedback } from '@/utils/haptics';
import { showError } from '@/utils/showError';
import { describeSongs } from '@/utils/time';

import { AlbumCover } from './AlbumCover';
import { IconButton } from './IconButton';
import { MenuSheet, type MenuAction } from './MenuSheet';

/** Three dots that open the list of things to do with an album. */
export function AlbumMenuButton({ album, songs }: AlbumWithSongs) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <IconButton
        name="ellipsis-horizontal"
        label={`Tùy chọn cho album ${album.name}`}
        color={onColor.text}
        onPress={() => {
          selectionFeedback();
          setIsOpen(true);
        }}
      />
      {isOpen ? <AlbumMenu album={album} songs={songs} onClosed={() => setIsOpen(false)} /> : null}
    </>
  );
}

function AlbumMenu({ album, songs, onClosed }: AlbumWithSongs & { onClosed: () => void }) {
  const isSignedIn = useAccountStore((state) => state.account !== null);
  const params = { albumId: album.id };
  const onlyOnline = isSignedIn ? songs.filter((song) => !song.isDownloaded) : [];
  const actions: MenuAction[] = [
    {
      label: 'Thêm bài hát',
      icon: 'add-circle-outline',
      run: () => router.navigate({ pathname: '/album/add-songs', params }),
    },
    ...(songs.length > 1
      ? [
          {
            label: 'Sắp xếp bài hát',
            icon: 'swap-vertical-outline',
            run: () => router.navigate({ pathname: '/album/order', params }),
          } as const,
        ]
      : []),
    {
      label: 'Đổi tên album',
      icon: 'create-outline',
      run: () => router.navigate({ pathname: '/album/name', params }),
    },
    {
      label: 'Đổi ảnh album',
      icon: 'image-outline',
      run: () => void changeCover(album.id),
    },
    ...(onlyOnline.length > 0
      ? [
          {
            label: `Tải ${onlyOnline.length} bài về máy`,
            icon: 'arrow-down-circle-outline',
            run: () => downloadSongs(onlyOnline),
          } as const,
        ]
      : []),
    {
      label: 'Xóa album',
      icon: 'trash-outline',
      isDestructive: true,
      run: () => confirmDeletion(album, isSignedIn),
    },
  ];
  return (
    <MenuSheet
      picture={<AlbumCover album={album} songs={songs} size={52} radius={12} />}
      title={album.name}
      subtitle={describeSongs(songs)}
      actions={actions}
      onClosed={onClosed}
    />
  );
}

async function changeCover(albumId: string): Promise<void> {
  try {
    if (await chooseAlbumCover(albumId)) {
      successFeedback();
    }
  } catch (error) {
    showError('Không đổi được ảnh album', error);
  }
}

function confirmDeletion(album: Album, isSignedIn: boolean): void {
  const elsewhere = isSignedIn ? ' Album cũng mất trên các máy khác của bạn.' : '';
  Alert.alert(
    `Xóa album “${album.name}”?`,
    `Các bài hát trong album vẫn còn trong app.${elsewhere}`,
    [
      { text: 'Giữ lại', style: 'cancel' },
      {
        text: 'Xóa album',
        style: 'destructive',
        onPress: () => {
          useAlbumStore
            .getState()
            .removeAlbum(album.id)
            .catch((error: unknown) => showError('Chưa xóa được album', error));
        },
      },
    ],
  );
}
