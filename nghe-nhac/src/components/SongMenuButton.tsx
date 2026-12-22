import { useState } from 'react';

import type { Song } from '@/db/songsRepo';
import { colors, onColor, type Surface } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';

import { IconButton } from './IconButton';
import { SongMenu } from './SongMenu';

interface SongMenuButtonProps {
  song: Song;
  /** The album the song is shown in, if any. */
  albumId?: string;
  size?: number;
  surface?: Surface;
}

/** Three dots that open the list of things to do with a song. */
export function SongMenuButton({ song, albumId, size = 22, surface = 'app' }: SongMenuButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <IconButton
        name="ellipsis-horizontal"
        label={`Tùy chọn cho ${song.title}`}
        color={surface === 'color' ? onColor.text : colors.icon}
        size={size}
        onPress={() => {
          selectionFeedback();
          setIsOpen(true);
        }}
      />
      {isOpen ? <SongMenu song={song} albumId={albumId} onClosed={() => setIsOpen(false)} /> : null}
    </>
  );
}
