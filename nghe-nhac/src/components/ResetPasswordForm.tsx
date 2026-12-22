import { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  Platform,
  StyleSheet,
  View,
  type TextInputInstance,
} from 'react-native';

import {
  findEmailMistake,
  findPasswordMistake,
  MIN_PASSWORD_LENGTH,
} from '@/cloud/credentials';
import {
  cancelPasswordReset,
  checkPasswordCode,
  sendPasswordCode,
  setNewPassword,
} from '@/cloud/passwordReset';
import { successFeedback, tapFeedback } from '@/utils/haptics';
import { errorMessage, showError } from '@/utils/showError';

import { askWhereSongsGo } from './askWhereSongsGo';
import { FormIntro } from './FormIntro';
import type { IconName } from './IconButton';
import { MessageBox } from './MessageBox';
import { PasswordField } from './PasswordField';
import { SubmitButton } from './SubmitButton';
import { TextButton } from './TextButton';
import { TextField } from './TextField';

type Step = 'email' | 'code' | 'password';

const INTROS: Record<Step, { icon: IconName; title: string; text: (email: string) => string }> = {
  email: {
    icon: 'key-outline',
    title: 'Quên mật khẩu?',
    text: () =>
      'Nhập email bạn đã dùng để đăng ký. App sẽ gửi một mã số tới đó để bạn đặt mật khẩu mới.',
  },
  code: {
    icon: 'mail-open-outline',
    title: 'Xem hộp thư của bạn',
    text: (email) =>
      `Nếu ${email} đã có tài khoản, mã số sẽ tới trong ít phút. Chưa thấy thì tìm cả trong mục Thư rác.`,
  },
  password: {
    icon: 'lock-open-outline',
    title: 'Đặt mật khẩu mới',
    text: () => 'Mã đúng rồi. Từ giờ bạn đăng nhập bằng mật khẩu mới này.',
  },
};
const BUTTONS: Record<Step, string> = {
  email: 'Gửi mã',
  code: 'Tiếp tục',
  password: 'Lưu và đăng nhập',
};
/** Supabase sends at most one mail a minute to the same address. */
const RESEND_AFTER_SEC = 60;
/** The keyboard of the step before goes away first, or Android takes the new one away with it. */
const KEYBOARD_AFTER_MS = 300;

interface ResetPasswordFormProps {
  /** What was already typed into the form before. */
  startEmail: string;
  /** Goes back to signing in. */
  onClose: () => void;
}

/** A new password in three steps: the email address, the code sent there, the password. */
export function ResetPasswordForm({ startEmail, onClose }: ResetPasswordFormProps) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(startEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [mistake, setMistake] = useState<string | null>(null);
  const [waitSec, setWaitSec] = useState(0);
  const fieldRef = useRef<TextInputInstance>(null);
  const address = email.trim();
  const { icon, title, text } = INTROS[step];

  useEffect(() => {
    const timer = setTimeout(() => fieldRef.current?.focus(), KEYBOARD_AFTER_MS);
    return () => clearTimeout(timer);
  }, [step]);

  useEffect(() => {
    if (Platform.OS === 'android') {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => back.remove();
    }
  }, [onClose]);

  useEffect(
    () => () => {
      cancelPasswordReset().catch(() => undefined);
    },
    [],
  );

  const isWaiting = waitSec > 0;
  useEffect(() => {
    if (isWaiting) {
      const timer = setInterval(() => setWaitSec((seconds) => Math.max(seconds - 1, 0)), 1000);
      return () => clearInterval(timer);
    }
  }, [isWaiting]);

  /** Does the work of one step, or tells why it did not work. */
  async function run(findMistake: () => string | null, work: () => Promise<void>) {
    const found = findMistake();
    setMistake(found);
    if (found) {
      return;
    }
    tapFeedback();
    setIsBusy(true);
    try {
      await work();
    } catch (error) {
      setMistake(errorMessage(error));
    }
    setIsBusy(false);
  }

  const sendCode = () =>
    run(
      () => findEmailMistake(address),
      async () => {
        await sendPasswordCode(address);
        setWaitSec(RESEND_AFTER_SEC);
        setCode('');
        setStep('code');
      },
    );

  const checkCode = () =>
    run(
      () => (code ? null : 'Hãy nhập mã số trong thư.'),
      async () => {
        await checkPasswordCode(address, code);
        setStep('password');
      },
    );

  const savePassword = () =>
    run(
      () => findPasswordMistake(password),
      async () => {
        Keyboard.dismiss();
        const outcome = await setNewPassword(password);
        successFeedback(); // the screen now shows the account
        if (outcome === 'otherOwner') {
          onClose();
          askWhereSongsGo(address, (error) => showError('Chưa đăng nhập được', error));
        }
      },
    );

  const submit = { email: sendCode, code: checkCode, password: savePassword }[step];

  return (
    <View style={styles.container}>
      <FormIntro icon={icon} title={title} text={text(address)} />

      {step === 'email' ? (
        <TextField
          key="email"
          ref={fieldRef}
          icon="mail-outline"
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={() => void submit()}
          placeholder="Email"
          accessibilityLabel="Email"
          keyboardType="email-address"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="send"
          editable={!isBusy}
        />
      ) : step === 'code' ? (
        <TextField
          key="code"
          ref={fieldRef}
          icon="keypad-outline"
          value={code}
          onChangeText={(typed) => setCode(typed.replace(/\D/g, ''))}
          onSubmitEditing={() => void submit()}
          placeholder="Mã số trong thư"
          accessibilityLabel="Mã số trong thư"
          keyboardType="number-pad"
          inputAccessoryViewButtonLabel="Xong" // iPhone number pads have no key for it
          autoComplete="one-time-code"
          maxLength={10}
          returnKeyType="done"
          editable={!isBusy}
        />
      ) : (
        <PasswordField
          key="password"
          ref={fieldRef}
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => void submit()}
          placeholder={`Mật khẩu mới (từ ${MIN_PASSWORD_LENGTH} ký tự)`}
          accessibilityLabel="Mật khẩu mới"
          editable={!isBusy}
        />
      )}

      {mistake ? <MessageBox message={{ tone: 'error', text: mistake }} /> : null}

      <SubmitButton label={BUTTONS[step]} isBusy={isBusy} onPress={() => void submit()} />

      <View style={styles.links}>
        {step === 'code' ? (
          <TextButton
            label={isWaiting ? `Gửi lại mã sau ${waitSec} giây` : 'Gửi lại mã'}
            disabled={isBusy || isWaiting}
            onPress={() => void sendCode()}
          />
        ) : null}
        <TextButton label="Quay lại đăng nhập" disabled={isBusy} onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  links: {
    alignItems: 'center',
    gap: 2,
  },
});
