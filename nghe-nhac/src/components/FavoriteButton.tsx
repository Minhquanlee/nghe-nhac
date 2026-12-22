import type { Song } from '@/db/songsRepo';
import { useLibraryStore } from '@/stores/libraryStore';
import { colors, onColor, type Surface } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';
import { showError } from '@/utils/showError';

import { IconButton } from './IconButton';

interface FavoriteButtonProps {
  song: Song;
  size?: number;
  surface?: Surface;
}

/** Heart that adds the song to Yêu thích or removes it. */
export function FavoriteButton({ song, size = 22, surface = 'app' }: FavoriteButtonProps) {
  function toggle() {
    selectionFeedback();
    useLibraryStore
      .getState()
      .toggleFavorite(song.id)
      .catch((error: unknown) => showError('Không lưu được', error));
  }

  let color: string = song.isFavorite ? colors.primary : colors.icon;
  if (surface === 'color') {
    color = song.isFavorite ? onColor.text : onColor.textSecondary;
  }

  return (
    <IconButton
      name={song.isFavorite ? 'heart' : 'heart-outline'}
      label={song.isFavorite ? 'Bỏ khỏi Yêu thích' : 'Thêm vào Yêu thích'}
      color={color}
      size={size}
      onPress={toggle}
    />
  );
}
