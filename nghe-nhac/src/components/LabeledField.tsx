import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

import { TextField, type TextFieldProps } from './TextField';

interface LabeledFieldProps extends TextFieldProps {
  /** Stays above the field, also when something has been typed. */
  label: string;
  hint?: string;
}

export function LabeledField({ label, hint, ...field }: LabeledFieldProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextField accessibilityLabel={label} {...field} />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
});
