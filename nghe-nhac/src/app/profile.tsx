// The user's own picture, name and a few details.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';

import { chooseAvatar, removeAvatar, saveProfile } from '@/cloud/myProfile';
import {
  formatTypedDate,
  parseBirthday,
  parsePhone,
  showBirthday,
  type Profile,
} from '@/cloud/profile';
import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { LabeledField } from '@/components/LabeledField';
import { MessageBox } from '@/components/MessageBox';
import { ModalScreen } from '@/components/ModalScreen';
import { PressableScale } from '@/components/PressableScale';
import { TextButton } from '@/components/TextButton';
import { useAccountStore, type Account } from '@/stores/accountStore';
import { colors } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { errorMessage, showError } from '@/utils/showError';

const PICTURE_SIZE = 112;

export default function ProfileScreen() {
  const account = useAccountStore((state) => state.account);
  if (account) {
    return <ProfileForm account={account} />;
  }
  return (
    <ModalScreen title="Hồ sơ">
      <EmptyState
        icon="person-circle-outline"
        title="Bạn chưa đăng nhập"
        text="Đăng nhập rồi thì đổi được ảnh, tên và thông tin của bạn ở đây."
      />
    </ModalScreen>
  );
}

function ProfileForm({ account }: { account: Account }) {
  const { profile } = account;
  const [name, setName] = useState(profile.name ?? '');
  const [birthday, setBirthday] = useState(showBirthday(profile.birthday));
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [mistake, setMistake] = useState<string | null>(null);
  const isChanged =
    name.trim() !== (profile.name ?? '') ||
    birthday !== showBirthday(profile.birthday) ||
    phone.trim() !== (profile.phone ?? '');

  async function save() {
    const typed: Partial<Profile> = {
      name: name.trim() || null,
      birthday: parseBirthday(birthday),
      phone: parsePhone(phone),
    };
    if (birthday && !typed.birthday) {
      setMistake('Ngày sinh chưa đúng. Hãy nhập đủ ngày, tháng, năm, ví dụ 01/02/2004.');
      return;
    }
    if (phone.trim() && !typed.phone) {
      setMistake('Số điện thoại chưa đúng. Ví dụ: 0912 345 678.');
      return;
    }
    Keyboard.dismiss();
    setMistake(null);
    setIsSaving(true);
    try {
      await saveProfile(typed);
      successFeedback();
      router.back();
    } catch (error) {
      setMistake(errorMessage(error));
      setIsSaving(false);
    }
  }

  return (
    <ModalScreen
      title="Hồ sơ"
      action={{
        label: isSaving ? 'Đang lưu…' : 'Lưu',
        onPress: () => void save(),
        disabled: !isChanged || isSaving,
      }}
    >
      <ScrollView
        contentContainerStyle={styles.form}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Picture account={account} />
        {mistake ? <MessageBox message={{ tone: 'error', text: mistake }} /> : null}
        <LabeledField
          label="Tên"
          icon="person-outline"
          value={name}
          onChangeText={setName}
          placeholder="Tên hiện trong app"
          autoComplete="name"
          autoCapitalize="words"
          autoCorrect={false}
          canClear
          maxLength={40}
          returnKeyType="done"
          editable={!isSaving}
        />
        <LabeledField
          label="Ngày sinh"
          icon="calendar-outline"
          value={birthday}
          onChangeText={(typed) => setBirthday(formatTypedDate(typed))}
          placeholder="ngày/tháng/năm"
          keyboardType="number-pad"
          canClear
          maxLength={10}
          editable={!isSaving}
        />
        <LabeledField
          label="Số điện thoại"
          icon="call-outline"
          value={phone}
          onChangeText={setPhone}
          placeholder="Không bắt buộc"
          keyboardType="phone-pad"
          autoComplete="tel"
          canClear
          maxLength={20}
          editable={!isSaving}
        />
        <Text style={styles.email}>
          Email đăng nhập: {account.email}. Nếu bạn quên mật khẩu, mã lấy lại sẽ được gửi về email này.
        </Text>
      </ScrollView>
    </ModalScreen>
  );
}

/** The picture is saved as soon as it is chosen, like the covers of songs. */
function Picture({ account }: { account: Account }) {
  const [isBusy, setIsBusy] = useState(false);

  async function change(action: () => Promise<unknown>) {
    setIsBusy(true);
    try {
      if ((await action()) !== false) {
        successFeedback();
      }
    } catch (error) {
      showError('Không đổi được ảnh', error);
    }
    setIsBusy(false);
  }

  return (
    <View style={styles.pictureArea}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Đổi ảnh đại diện"
        accessibilityState={{ disabled: isBusy, busy: isBusy }}
        onPress={() => void change(chooseAvatar)}
        disabled={isBusy}
      >
        <Avatar account={account} size={PICTURE_SIZE} />
        <View style={styles.camera}>
          {isBusy ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Ionicons name="camera" size={18} color={colors.onPrimary} />
          )}
        </View>
      </PressableScale>
      <View style={styles.pictureButtons}>
        <TextButton label="Đổi ảnh" disabled={isBusy} onPress={() => void change(chooseAvatar)} />
        {account.profile.avatarPath ? (
          <TextButton
            label="Xóa ảnh"
            tone="danger"
            disabled={isBusy}
            onPress={() => void change(removeAvatar)}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  pictureArea: {
    alignItems: 'center',
    gap: 6,
  },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.sheet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pictureButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  email: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
});
