import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, type ComponentProps } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { colors } from '@/theme';

import { PressableScale } from './PressableScale';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Room around a button that also reacts to a touch: little at the sides, where others may be. */
export const HIT_SLOP = { top: 10, bottom: 10, left: 4, right: 4 };

/** Whatever a button hears within this time belongs to the same touch. */
const SAME_TOUCH_MS = 1000;

interface IconButtonProps {
  name: IconName;
  /** Read by VoiceOver. */
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  /**
   * For a button that leaves a screen, at its left edge. In tests on a simulated iPhone the system
   * sometimes took an ordinary tap away from it after a fifth of a second (a cancelled touch), and
   * nothing happened. Why is not known. On the iPhone it therefore acts as the finger comes down.
   */
  isAtEdge?: boolean;
  size?: number;
  color?: string;
  disabled?: boolean;
}

export function IconButton({
  name,
  label,
  onPress,
  onLongPress,
  isAtEdge = false,
  size = 26,
  color = colors.text,
  disabled = false,
}: IconButtonProps) {
  const lastRun = useRef(0);
  const actsAtOnce = isAtEdge && Platform.OS === 'ios';

  function runOnce() {
    if (Date.now() - lastRun.current > SAME_TOUCH_MS) {
      lastRun.current = Date.now();
      onPress();
    }
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={actsAtOnce ? runOnce : undefined}
      onPress={actsAtOnce ? runOnce : onPress} // also without a finger, from VoiceOver
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={HIT_SLOP}
      pressedScale={0.85}
      style={styles.button}
    >
      <Ionicons name={name} size={size} color={disabled ? colors.textMuted : color} />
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
