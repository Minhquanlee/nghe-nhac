import { StyleSheet, Text } from 'react-native';

import { colors } from '@/theme';

import { PressableScale } from './PressableScale';

interface TextButtonProps {
  label: string;
  onPress: () => void;
  tone?: 'normal' | 'danger';
  disabled?: boolean;
}

/** A button that is only a few words, for what matters less than the button beside it. */
export function TextButton({ label, onPress, tone = 'normal', disabled = false }: TextButtonProps) {
  const color = tone === 'danger' ? colors.danger : colors.primary;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={styles.button}
    >
      <Text style={[styles.label, { color: disabled ? colors.textSecondary : color }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
});
