import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text } from 'react-native';

import { colors, gradients, radius, shadows } from '@/theme';

import { ButtonGradient } from './ButtonGradient';
import type { IconName } from './IconButton';
import { PressableScale } from './PressableScale';

interface ActionButtonProps {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Filled with green, or dark with a thin outline. */
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}

/** Rounded button with an icon and a label; buttons in one row share the width. */
export function ActionButton({
  label,
  icon,
  onPress,
  variant = 'primary',
  disabled = false,
}: ActionButtonProps) {
  const isPrimary = variant === 'primary';
  const foreground = isPrimary ? colors.text : colors.icon;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      containerStyle={styles.container}
      style={[
        styles.button,
        isPrimary ? styles.primary : styles.secondary,
        disabled && styles.disabled,
      ]}
    >
      {isPrimary ? <ButtonGradient /> : null}
      <Ionicons name={icon} size={18} color={foreground} />
      <Text style={[styles.label, { color: foreground }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 16,
  },
  primary: {
    backgroundColor: gradients.button[2],
    borderColor: gradients.button[0],
    ...shadows.glow,
  },
  secondary: {
    backgroundColor: colors.card,
    borderColor: colors.border,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
  },
});
