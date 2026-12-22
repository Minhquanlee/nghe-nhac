import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { togglePlay } from '@/player/engine';
import { withExplanation } from '@/player/explain';
import { usePlayerStore } from '@/stores/playerStore';
import { onColor } from '@/theme';
import { tapFeedback } from '@/utils/haptics';

import { PressableScale } from './PressableScale';

/** Songs on this phone start faster than this, so the loading sign never flashes for them. */
const SHOW_LOADING_AFTER_MS = 400;

interface PlayButtonProps {
  isPlaying: boolean;
  size: number;
  /** Color of the icon. */
  color: string;
  /** Color of the button around it. */
  fill?: string;
}

/** Round play/pause button. */
export function PlayButton({ isPlaying, size, color, fill = onColor.button }: PlayButtonProps) {
  const isLoading = useIsLoading();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? 'Tạm dừng' : 'Phát'}
      onPress={() => {
        tapFeedback();
        void withExplanation(togglePlay());
      }}
      pressedScale={0.9}
      style={[
        styles.button,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: fill },
      ]}
    >
      {isLoading ? (
        <ActivityIndicator size={size > 50 ? 'large' : 'small'} color={color} />
      ) : (
        <Ionicons
          name={isPlaying ? 'pause' : 'play'}
          size={Math.round(size * 0.5)}
          color={color}
          // The play triangle looks centred when nudged right.
          style={isPlaying ? undefined : { marginLeft: Math.round(size * 0.06) }}
        />
      )}
    </PressableScale>
  );
}

/** True when an online song has been loading for a moment. */
function useIsLoading(): boolean {
  const isBuffering = usePlayerStore((state) => state.isBuffering);
  const [isLong, setIsLong] = useState(false);

  useEffect(() => {
    if (!isBuffering) {
      return;
    }
    const timer = setTimeout(() => setIsLong(true), SHOW_LOADING_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setIsLong(false);
    };
  }, [isBuffering]);

  return isBuffering && isLong;
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
