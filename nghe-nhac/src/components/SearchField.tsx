import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radius } from '@/theme';

import { ClearButton } from './ClearButton';

interface SearchFieldProps extends Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
}

/** Rounded field to search in a list, with a button that empties it. */
export function SearchField({ value, onChangeText, ...input }: SearchFieldProps) {
  return (
    <View style={styles.field}>
      <Ionicons name="search" size={18} color={colors.textSecondary} />
      <TextInput
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.primary}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        accessibilityLabel={input.placeholder}
        {...input}
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
      />
      {value ? <ClearButton onPress={() => onChangeText('')} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingLeft: 14,
    paddingRight: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    color: colors.text,
    fontSize: 16,
    paddingVertical: 0,
  },
});
