import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme';

export interface Message {
  tone: 'info' | 'error';
  text: string;
}

/** What went wrong, or what to do next, close to the button that was tapped. */
export function MessageBox({ message: { tone, text } }: { message: Message }) {
  const isError = tone === 'error';
  const color = isError ? colors.danger : colors.primary;
  return (
    <View accessibilityRole="alert" style={[styles.message, isError && styles.messageError]}>
      <Ionicons
        name={isError ? 'alert-circle-outline' : 'information-circle-outline'}
        size={20}
        color={color}
      />
      <Text style={[styles.messageText, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  message: {
    flexDirection: 'row',
    gap: 8,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    padding: 12,
  },
  messageError: {
    backgroundColor: colors.dangerSoft,
  },
  messageText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
});
