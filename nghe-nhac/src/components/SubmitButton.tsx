import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { colors, gradients, radius, shadows } from '@/theme';

import { ButtonGradient } from './ButtonGradient';
import { PressableScale } from './PressableScale';

interface SubmitButtonProps {
  label: string;
  isBusy: boolean;
  onPress: () => void;
}

/** The wide button at the end of a form. It turns while the form is being sent. */
export function SubmitButton({ label, isBusy, onPress }: SubmitButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: isBusy, busy: isBusy }}
      onPress={onPress}
      disabled={isBusy}
      pressedScale={0.97}
      style={[styles.submit, isBusy && styles.submitBusy]}
    >
      <ButtonGradient />
      {isBusy ? <ActivityIndicator color={colors.text} /> : null}
      <Text style={styles.submitLabel}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  submit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: gradients.button[0],
    backgroundColor: gradients.button[2],
    ...shadows.glow,
  },
  submitBusy: {
    opacity: 0.7,
  },
  submitLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
});
