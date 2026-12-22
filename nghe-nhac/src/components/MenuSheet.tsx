import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';

import { BottomSheet } from './BottomSheet';
import type { IconName } from './IconButton';

export interface MenuAction {
  label: string;
  icon: IconName;
  /** Runs once the menu is gone, so it can open something else. */
  run: () => void;
  isDestructive?: boolean;
}

interface MenuSheetProps {
  /** What the actions are about. */
  picture: ReactNode;
  title: string;
  subtitle: string;
  actions: readonly MenuAction[];
  /** The menu is gone: stop rendering it. */
  onClosed: () => void;
}

/** List of things to do with a song or an album. It is open as long as it is rendered. */
export function MenuSheet({ picture, title, subtitle, actions, onClosed }: MenuSheetProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [chosen, setChosen] = useState<MenuAction | null>(null);

  function choose(action: MenuAction) {
    if (isOpen) {
      selectionFeedback();
      setChosen(action);
      setIsOpen(false);
    }
  }

  return (
    <BottomSheet
      visible={isOpen}
      closeLabel="Đóng danh sách tùy chọn"
      onClose={() => setIsOpen(false)}
      onClosed={() => {
        onClosed();
        chosen?.run();
      }}
    >
      <View style={styles.header}>
        {picture}
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </View>
      <View>
        {actions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={() => choose(action)}
            style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
          >
            <Ionicons
              name={action.icon}
              size={23}
              color={action.isDestructive ? colors.danger : colors.primary}
            />
            <Text style={[styles.label, action.isDestructive && styles.destructive]}>
              {action.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerText: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    paddingVertical: 14,
    borderRadius: radius.md,
  },
  actionPressed: {
    backgroundColor: colors.cardPressed,
  },
  label: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  destructive: {
    color: colors.danger,
  },
});
