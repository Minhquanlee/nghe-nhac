// Sign up, sign in, and the state of the online library.
import { ScrollView, StyleSheet } from 'react-native';

import { cloudConfig } from '@/cloud/config';
import { EmptyState } from '@/components/EmptyState';
import { ModalScreen } from '@/components/ModalScreen';
import { OnlineLibrary } from '@/components/OnlineLibrary';
import { SignInForm } from '@/components/SignInForm';
import { useAccountStore } from '@/stores/accountStore';

export default function AccountScreen() {
  const account = useAccountStore((state) => state.account);

  return (
    <ModalScreen title="Tài khoản">
      {cloudConfig ? (
        <ScrollView
          contentContainerStyle={styles.content}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {account ? <OnlineLibrary account={account} /> : <SignInForm />}
        </ScrollView>
      ) : (
        <EmptyState
          icon="cloud-offline-outline"
          title="Chưa nối kho online"
          text="Đăng ký và đăng nhập sẽ dùng được ngay khi app được nối với kho Supabase của bạn. Nhạc trong máy vẫn nghe bình thường."
        />
      )}
    </ModalScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
});
