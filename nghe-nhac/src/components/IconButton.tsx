import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { colors } from '@/theme';

import { PressableScale } from './PressableScale';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Room around a button that also reacts to a touch: little at the sides, where others may be. */
export const HIT_SLOP = { top: 10, bottom: 10, left: 4, right: 4 };

interface IconButtonProps {
  name: IconName;
  /** Read by VoiceOver. */
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  size?: number;
  color?: string;
  disabled?: boolean;
}

export function IconButton({
  name,
  label,
  onPress,
  onLongPress,
  size = 26,
  color = colors.text,
  disabled = false,
}: IconButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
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
