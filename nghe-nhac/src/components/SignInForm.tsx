import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { signIn, signUp, type SignInOutcome } from '@/cloud/account';
import {
  findEmailMistake,
  findPasswordMistake,
  MIN_PASSWORD_LENGTH,
} from '@/cloud/credentials';
import { useAccountStore } from '@/stores/accountStore';
import { colors } from '@/theme';
import { successFeedback, tapFeedback } from '@/utils/haptics';
import { errorMessage } from '@/utils/showError';

import { askWhereSongsGo } from './askWhereSongsGo';
import { FormIntro } from './FormIntro';
import { MessageBox, type Message } from './MessageBox';
import { PasswordField } from './PasswordField';
import { ResetPasswordForm } from './ResetPasswordForm';
import { SegmentedControl } from './SegmentedControl';
import { SubmitButton } from './SubmitButton';
import { TextButton } from './TextButton';
import { TextField } from './TextField';

type Mode = 'signIn' | 'signUp';

const MODES = [
  { key: 'signIn', label: 'Đăng nhập' },
  { key: 'signUp', label: 'Đăng ký' },
] as const;

/** Sign in or sign up with an email and a password. */
export function SignInForm() {
  const notice = useAccountStore((state) => state.notice);
  const [mode, setMode] = useState<Mode>('signIn');
  const [isResetting, setIsResetting] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(
    notice ? { tone: 'info', text: notice } : null,
  );
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const isSignUp = mode === 'signUp';
  const address = email.trim();

  function findMistake(): string | null {
    if (isSignUp) {
      return (
        (name.trim() ? null : 'Hãy nhập tên của bạn.') ??
        findEmailMistake(address) ??
        findPasswordMistake(password)
      );
    }
    // An old password is only right or wrong, whatever its length.
    return findEmailMistake(address) ?? (password ? null : findPasswordMistake(password));
  }

  async function submit() {
    const mistake = findMistake();
    if (mistake) {
      setMessage({ tone: 'error', text: mistake });
      return;
    }
    Keyboard.dismiss();
    tapFeedback();
    setIsBusy(true);
    setMessage(null);
    try {
      handleOutcome(
        await (isSignUp ? signUp(address, password, name.trim()) : signIn(address, password)),
      );
    } catch (error) {
      showFailure(error);
    }
    setIsBusy(false);
  }

  function handleOutcome(outcome: SignInOutcome) {
    if (outcome === 'signedIn') {
      successFeedback(); // the screen now shows the account
    } else if (outcome === 'otherOwner') {
      askWhereSongsGo(address, showFailure);
    } else {
      setMode('signIn');
      setMessage({
        tone: 'info',
        text: `Đã gửi thư xác nhận tới ${address}. Hãy mở thư, bấm vào đường dẫn trong đó, rồi quay lại đây bấm Đăng nhập.`,
      });
    }
  }

  function showFailure(error: unknown) {
    setMessage({ tone: 'error', text: errorMessage(error) });
  }

  if (isResetting) {
    return <ResetPasswordForm startEmail={address} onClose={() => setIsResetting(false)} />;
  }
  return (
    <View style={styles.container}>
      <SegmentedControl
        options={MODES}
        value={mode}
        onChange={(next) => {
          setMode(next);
          setMessage(null);
        }}
      />

      {/* Signing up has one field more: without the introduction they all stay above the keyboard. */}
      {isSignUp ? null : (
        <FormIntro
          icon="cloud-done-outline"
          title="Đổi máy vẫn còn nhạc"
          text="Nhạc, bài yêu thích và lời được cất trong kho online của bạn. Sang máy khác, đăng nhập đúng tài khoản là thấy lại đủ."
        />
      )}

      {isSignUp ? (
        <TextField
          icon="person-outline"
          value={name}
          onChangeText={setName}
          onSubmitEditing={() => emailRef.current?.focus()}
          placeholder="Tên của bạn"
          accessibilityLabel="Tên của bạn"
          autoComplete="name"
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={40}
          returnKeyType="next"
          submitBehavior="submit"
          editable={!isBusy}
        />
      ) : null}

      <TextField
        ref={emailRef}
        icon="mail-outline"
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={() => passwordRef.current?.focus()}
        placeholder="Email"
        accessibilityLabel="Email"
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        submitBehavior="submit"
        editable={!isBusy}
      />

      <PasswordField
        ref={passwordRef}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={() => void submit()}
        placeholder={isSignUp ? `Mật khẩu (từ ${MIN_PASSWORD_LENGTH} ký tự)` : 'Mật khẩu'}
        accessibilityLabel="Mật khẩu"
        editable={!isBusy}
      />

      {message ? <MessageBox message={message} /> : null}

      <SubmitButton
        label={isSignUp ? 'Tạo tài khoản' : 'Đăng nhập'}
        isBusy={isBusy}
        onPress={() => void submit()}
      />

      {isSignUp ? (
        <Text style={styles.hint}>
          Hãy dùng email thật của bạn: nếu quên mật khẩu, mã lấy lại sẽ được gửi về đó.
        </Text>
      ) : (
        <TextButton
          label="Quên mật khẩu?"
          disabled={isBusy}
          onPress={() => {
            setMessage(null);
            setIsResetting(true);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
