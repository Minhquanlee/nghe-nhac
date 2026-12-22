import type { Song } from '@/db/songsRepo';
import { playAll } from '@/player/engine';
import { withExplanation } from '@/player/explain';
import { tapFeedback } from '@/utils/haptics';

import { ActionButton } from './ActionButton';

/** Two buttons that play a whole list: in its order, or shuffled. */
export function PlayAllButtons({ songs }: { songs: Song[] }) {
  function play(shuffle: boolean) {
    tapFeedback();
    void withExplanation(playAll(songs, shuffle));
  }

  return (
    <>
      <ActionButton label="Phát" icon="play" onPress={() => play(false)} />
      <ActionButton
        label="Ngẫu nhiên"
        icon="shuffle"
        variant="secondary"
        onPress={() => play(true)}
      />
    </>
  );
}
