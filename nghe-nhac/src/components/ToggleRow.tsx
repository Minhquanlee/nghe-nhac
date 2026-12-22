import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

interface ToggleRowProps {
  id: string;
  picture: ReactNode;
  title: string;
  subtitle: string;
  selected: boolean;
  onToggle: (id: string) => void;
}

/** A song or an album to tick. A tap takes effect at once. */
function ToggleRowView({ id, picture, title, subtitle, selected, onToggle }: ToggleRowProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`${title}, ${subtitle}`}
      accessibilityState={{ checked: selected }}
      onPress={() => onToggle(id)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {picture}
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Ionicons
        name={selected ? 'checkmark-circle' : 'add-circle-outline'}
        size={28}
        color={selected ? colors.primary : colors.icon}
      />
    </Pressable>
  );
}

export const ToggleRow = memo(ToggleRowView);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 14,
  },
  pressed: {
    backgroundColor: colors.cardPressed,
  },
  text: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
