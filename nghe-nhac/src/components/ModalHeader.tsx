import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme';

import { IconButton } from './IconButton';
import { PressableScale } from './PressableScale';

export interface ModalHeaderProps {
  title: string;
  subtitle?: string;
  /** Closes with "Xong": what was changed on the screen is already saved. */
  isDone?: boolean;
}

/** Title and close button of a screen that slides over the others. */
export function ModalHeader({ title, subtitle, isDone = false }: ModalHeaderProps) {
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
      {isDone ? (
        <PressableScale
          accessibilityRole="button"
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.done}
        >
          <Text style={styles.doneLabel}>Xong</Text>
        </PressableScale>
      ) : (
        <IconButton name="close" label="Đóng" onPress={() => router.back()} />
      )}
    </View>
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
  done: {
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  doneLabel: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
