import { useState } from 'react';

import { colors } from '@/theme';

import { IconButton } from './IconButton';
import { TextField, type TextFieldProps } from './TextField';

type PasswordFieldProps = Omit<TextFieldProps, 'icon' | 'children' | 'secureTextEntry'>;

/** A line to type a password into, with a button that shows what was typed. */
export function PasswordField(props: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <TextField
      icon="lock-closed-outline"
      secureTextEntry={!isVisible}
      // Not 'new-password' for a new one: iOS would fill in a password the user never sees.
      autoComplete="current-password"
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="go"
      {...props}
    >
      <IconButton
        name={isVisible ? 'eye-off-outline' : 'eye-outline'}
        label={isVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        color={colors.textSecondary}
        size={20}
        onPress={() => setIsVisible((visible) => !visible)}
      />
    </TextField>
  );
}
