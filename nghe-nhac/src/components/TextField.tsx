import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode, Ref } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { colors, radius } from '@/theme';

import { ClearButton } from './ClearButton';
import type { IconName } from './IconButton';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'children'> {
  icon: IconName;
  ref?: Ref<TextInputInstance>;
  /** Offers a button that empties the field. */
  canClear?: boolean;
  /** A button at the end of the field. */
  children?: ReactNode;
}

/** A line of text to type, with an icon in front of it. */
export function TextField({ icon, canClear = false, children, ...input }: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Ionicons name={icon} size={20} color={colors.textSecondary} />
      <TextInput
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        {...input}
        style={styles.input}
      />
      {canClear && input.value ? <ClearButton onPress={() => input.onChangeText?.('')} /> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingLeft: 14,
    paddingRight: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 16,
    paddingVertical: 14,
  },
});
