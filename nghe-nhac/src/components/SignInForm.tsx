import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from 'react-native';

import {
  cancelSignIn,
  moveSongsToNewAccount,
  signIn,
  signUp,
  type SignInOutcome,
} from '@/cloud/account';
import { useAccountStore } from '@/stores/accountStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { colors, gradients, radius, shadows } from '@/theme';
import { successFeedback, tapFeedback } from '@/utils/haptics';
import { errorMessage } from '@/utils/showError';

import { ButtonGradient } from './ButtonGradient';
import { IconButton } from './IconButton';
import { PressableScale } from './PressableScale';
import { SegmentedControl } from './SegmentedControl';
import { TextField } from './TextField';

type Mode = 'signIn' | 'signUp';

const MODES = [
  { key: 'signIn', label: 'Đăng nhập' },
  { key: 'signUp', label: 'Đăng ký' },
] as const;
const MIN_PASSWORD_LENGTH = 8;

interface Message {
  tone: 'info' | 'error';
  text: string;
}

function findMistake(mode: Mode, email: string, password: string): string | null {
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return 'Hãy nhập đúng địa chỉ email, ví dụ ten@gmail.com.';
  }
  if (!password) {
    return 'Hãy nhập mật khẩu.';
  }
  if (mode === 'signUp' && password.length < MIN_PASSWORD_LENGTH) {
    return `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`;
  }
  return null;
}

/** Sign in or sign up with an email and a password. */
export function SignInForm() {
  const notice = useAccountStore((state) => state.notice);
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(
    notice ? { tone: 'info', text: notice } : null,
  );
  const passwordRef = useRef<TextInputInstance>(null);
  const isSignUp = mode === 'signUp';

  async function submit() {
    const address = email.trim();
    const mistake = findMistake(mode, address, password);
    if (mistake) {
      setMessage({ tone: 'error', text: mistake });
      return;
    }
    Keyboard.dismiss();
    tapFeedback();
    setIsBusy(true);
    setMessage(null);
    try {
      const outcome = await (isSignUp ? signUp : signIn)(address, password);
      handleOutcome(outcome, address);
    } catch (error) {
      setMessage({ tone: 'error', text: errorMessage(error) });
    }
    setIsBusy(false);
  }

  function handleOutcome(outcome: SignInOutcome, address: string) {
    if (outcome === 'signedIn') {
      successFeedback(); // the screen now shows the account
    } else if (outcome === 'otherOwner') {
      askWhereSongsGo(address);
    } else {
      setMode('signIn');
      setMessage({
        tone: 'info',
        text: `Đã gửi thư xác nhận tới ${address}. Hãy mở thư, bấm vào đường dẫn trong đó, rồi quay lại đây bấm Đăng nhập.`,
      });
    }
  }

  function askWhereSongsGo(address: string) {
    const count = useLibraryStore.getState().songs.filter((song) => song.isDownloaded).length;
    const run = (action: () => Promise<void>) => {
      action().catch((error: unknown) => setMessage({ tone: 'error', text: errorMessage(error) }));
    };
    Alert.alert(
      'Máy này có nhạc của tài khoản khác',
      `Đưa ${count} bài đang có trong máy vào tài khoản ${address}?`,
      [
        { text: 'Không, hủy đăng nhập', style: 'cancel', onPress: () => run(cancelSignIn) },
        { text: 'Đưa vào tài khoản này', onPress: () => run(moveSongsToNewAccount) },
      ],
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.intro}>
        <View style={styles.iconCircle}>
          <Ionicons name="cloud-done-outline" size={34} color={colors.primary} />
        </View>
        <Text style={styles.title}>Đổi máy vẫn còn nhạc</Text>
        <Text style={styles.text}>
          Nhạc, bài yêu thích và lời được cất trong kho online của bạn. Sang máy khác, đăng nhập đúng
          tài khoản là thấy lại đủ.
        </Text>
      </View>

      <SegmentedControl
        options={MODES}
        value={mode}
        onChange={(next) => {
          setMode(next);
          setMessage(null);
        }}
      />

      <TextField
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

      <TextField
        ref={passwordRef}
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={() => void submit()}
        placeholder={isSignUp ? `Mật khẩu (từ ${MIN_PASSWORD_LENGTH} ký tự)` : 'Mật khẩu'}
        accessibilityLabel="Mật khẩu"
        secureTextEntry={!isPasswordVisible}
        // Not 'new-password' when signing up: iOS would fill in a password the user never sees.
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        editable={!isBusy}
      >
        <IconButton
          name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
          label={isPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          color={colors.textSecondary}
          size={20}
          onPress={() => setIsPasswordVisible((visible) => !visible)}
        />
      </TextField>

      {message ? <MessageBox message={message} /> : null}

      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ disabled: isBusy, busy: isBusy }}
        onPress={() => void submit()}
        disabled={isBusy}
        pressedScale={0.97}
        style={[styles.submit, isBusy && styles.submitBusy]}
      >
        <ButtonGradient />
        {isBusy ? <ActivityIndicator color={colors.text} /> : null}
        <Text style={styles.submitLabel}>{isSignUp ? 'Tạo tài khoản' : 'Đăng nhập'}</Text>
      </PressableScale>

      <Text style={styles.hint}>
        {isSignUp
          ? 'Hãy ghi lại mật khẩu ở nơi an toàn: app chưa có nút quên mật khẩu.'
          : 'Chưa có tài khoản? Bấm Đăng ký ở phía trên.'}
      </Text>
    </View>
  );
}

function MessageBox({ message: { tone, text } }: { message: Message }) {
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
  container: {
    gap: 14,
  },
  intro: {
    alignItems: 'center',
    gap: 8,
    paddingBottom: 8,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  text: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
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
  submit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: gradients.button[0],
    backgroundColor: gradients.button[2],
    ...shadows.glow,
  },
  submitBusy: {
    opacity: 0.7,
  },
  submitLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
