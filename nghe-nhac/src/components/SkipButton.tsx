import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet } from 'react-native';

import { seekBy } from '@/player/engine';
import { onColor } from '@/theme';
import { tapFeedback } from '@/utils/haptics';

import { PressableScale } from './PressableScale';

const SKIP_SECONDS = 10;

interface SkipButtonProps {
  direction: 'back' | 'forward';
  size?: number;
}

/** Circular-arrow button with "10" inside that jumps 10 seconds back or forward. */
export function SkipButton({ direction, size = 30 }: SkipButtonProps) {
  const isBack = direction === 'back';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={isBack ? `Lùi ${SKIP_SECONDS} giây` : `Tới ${SKIP_SECONDS} giây`}
      onPress={() => {
        tapFeedback();
        seekBy(isBack ? -SKIP_SECONDS : SKIP_SECONDS);
      }}
      hitSlop={10}
      pressedScale={0.85}
      style={styles.button}
    >
      <MaterialIcons
        name={isBack ? 'replay-10' : 'forward-10'}
        size={size}
        color={onColor.text}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
