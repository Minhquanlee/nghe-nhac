import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme';

import { IconButton } from './IconButton';
import { PressableScale } from './PressableScale';

interface HeaderAction {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

export interface ModalHeaderProps {
  title: string;
  subtitle?: string;
  /** Closes with "Xong": what was changed on the screen is already saved. */
  isDone?: boolean;
  /** A button that stays in reach, however long the content is and with the keyboard open. */
  action?: HeaderAction;
}

/** Title and close button of a screen that slides over the others. */
export function ModalHeader({ title, subtitle, isDone = false, action }: ModalHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.text}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action ? <HeaderButton {...action} /> : null}
      {isDone ? (
        <HeaderButton label="Xong" onPress={() => router.back()} />
      ) : (
        <IconButton name="close" label="Đóng" onPress={() => router.back()} />
      )}
    </View>
  );
}

function HeaderButton({ label, onPress, disabled = false }: HeaderAction) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={[styles.button, disabled && styles.buttonDisabled]}
    >
      <Text style={styles.buttonLabel}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  text: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  button: {
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonLabel: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
