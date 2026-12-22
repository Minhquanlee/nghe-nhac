import Ionicons from '@expo/vector-icons/Ionicons';
import { Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Alert, Platform, StyleSheet, Switch, Text, View } from 'react-native';

import { signOut } from '@/cloud/account';
import { cancelAllDownloads, downloadSongs } from '@/cloud/downloads';
import { shownName } from '@/cloud/profile';
import { LIBRARY_LIMIT_BYTES, type RejectedSong } from '@/cloud/sync';
import { requestSync } from '@/cloud/syncRunner';
import type { SyncStatus } from '@/cloud/syncStatus';
import type { Song } from '@/db/songsRepo';
import type { Account } from '@/stores/accountStore';
import { useDownloadStore } from '@/stores/downloadStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { useNetworkStore } from '@/stores/networkStore';
import { setWifiOnly, useSyncStore } from '@/stores/syncStore';
import { colors, radius } from '@/theme';
import { formatBytes } from '@/utils/bytes';
import { selectionFeedback, tapFeedback } from '@/utils/haptics';
import { showError } from '@/utils/showError';
import { formatClock } from '@/utils/time';

import { ActionButton } from './ActionButton';
import { Avatar } from './Avatar';
import type { IconName } from './IconButton';
import { KeepScreenOn } from './KeepScreenOn';
import { PressableScale } from './PressableScale';
import { ProgressBar } from './ProgressBar';
import { useSyncStatus } from './useSyncStatus';

const STATUS_ICONS: Record<SyncStatus['tone'], IconName> = {
  done: 'cloud-done-outline',
  busy: 'sync',
  waiting: 'cloud-upload-outline',
  problem: 'alert-circle-outline',
};
/** Room to leave on the phone when downloading everything. */
const SPARE_BYTES = 200 * 1024 * 1024;
/** Refused songs listed by name; a full library can refuse hundreds. */
const MAX_REJECTED_SHOWN = 10;
const NONE: RejectedSong[] = [];

const totalSize = (songs: readonly Song[]) => songs.reduce((total, song) => total + song.fileSize, 0);

/** The signed-in account: state of the online library, downloads and signing out. */
export function OnlineLibrary({ account }: { account: Account }) {
  const songs = useLibraryStore((state) => state.songs);
  const online = useMemo(() => songs.filter((song) => song.inCloud), [songs]);
  const missing = useMemo(() => songs.filter((song) => !song.isDownloaded), [songs]);
  const rejected = useSyncStore((state) => state.result?.rejected ?? NONE);
  const isSending = useSyncStore((state) => state.progress !== null);
  const isDownloading = useDownloadStore((state) => state.queue.length > 0);

  return (
    <View style={styles.container}>
      {/* iOS stops the app soon after the screen locks, and the songs still waiting with it. */}
      {isSending || isDownloading ? <KeepScreenOn /> : null}
      <ProfileCard account={account} />

      <SyncCard online={online} />
      <DownloadCard missing={missing} />
      {rejected.length > 0 ? <RejectedCard rejected={rejected} /> : null}
      <SignOutButton />
    </View>
  );
}

/** Who is signed in, and the way to change it. */
function ProfileCard({ account }: { account: Account }) {
  const name = shownName(account);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Sửa hồ sơ của ${name}, ${account.email}`}
      onPress={() => {
        selectionFeedback();
        router.navigate('/profile');
      }}
      pressedScale={0.98}
      style={[styles.card, styles.profile]}
    >
      <Avatar account={account} size={60} />
      <View style={styles.fill}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.secondary} numberOfLines={1}>
          {account.email}
        </Text>
        <Text style={styles.edit}>
          {account.profile.name ? 'Sửa hồ sơ' : 'Thêm tên và ảnh của bạn'}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
    </PressableScale>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function SyncCard({ online }: { online: readonly Song[] }) {
  const status = useSyncStatus();
  const isRunning = useSyncStore((state) => state.isRunning);
  const progress = useSyncStore((state) => state.progress);
  const finishedAt = useSyncStore((state) => state.finishedAt);
  const wifiOnly = useSyncStore((state) => state.wifiOnly);
  const usedBytes = totalSize(online);
  const color = status.tone === 'problem' ? colors.warning : colors.primary;

  return (
    <Card title="Kho online">
      <View style={styles.statusRow}>
        <Ionicons name={STATUS_ICONS[status.tone]} size={22} color={color} />
        <Text style={[styles.body, styles.fill]}>{status.text}</Text>
      </View>
      {progress ? <ProgressBar fraction={progress.fraction} /> : null}

      <Text style={styles.secondary}>
        Đăng nhập máy khác bằng email của bạn là thấy lại đủ nhạc.
      </Text>

      <View style={styles.usage}>
        <Text style={styles.secondary}>
          {online.length} bài · đã dùng {formatBytes(usedBytes)} / {formatBytes(LIBRARY_LIMIT_BYTES)}
        </Text>
        <ProgressBar fraction={usedBytes / LIBRARY_LIMIT_BYTES} />
      </View>

      <View style={styles.switchRow}>
        <Text style={[styles.body, styles.fill]}>Chỉ gửi nhạc khi có Wi-Fi</Text>
        <Switch
          value={wifiOnly}
          onValueChange={(value) => {
            selectionFeedback();
            void setWifiOnly(value);
          }}
          // What is not set for iOS is right there by itself. Android would make the track black
          // when off, which disappears on the card, and the thumb blue.
          trackColor={{
            true: colors.primary,
            false: Platform.OS === 'android' ? colors.textMuted : undefined,
          }}
          thumbColor={Platform.OS === 'android' ? colors.text : undefined}
          accessibilityLabel="Chỉ gửi nhạc khi có Wi-Fi"
        />
      </View>

      <View style={styles.row}>
        <ActionButton
          label="Đồng bộ ngay"
          icon="sync"
          variant="secondary"
          disabled={isRunning}
          onPress={() => {
            tapFeedback();
            requestSync();
          }}
        />
      </View>
      {finishedAt ? (
        <Text style={[styles.secondary, styles.centered]}>
          Đồng bộ lần cuối lúc {formatClock(finishedAt)}
        </Text>
      ) : null}
    </Card>
  );
}

function DownloadCard({ missing }: { missing: readonly Song[] }) {
  const waiting = useDownloadStore((state) => state.queue.length);
  const fraction = useDownloadStore((state) => state.fraction);
  const missingBytes = totalSize(missing);

  if (waiting > 0) {
    return (
      <Card title="Nghe khi không có mạng">
        <Text style={styles.body}>Đang tải về máy, còn {waiting} bài. Hãy giữ app mở.</Text>
        <ProgressBar fraction={fraction} />
        <View style={styles.row}>
          <ActionButton
            label="Dừng tải"
            icon="close"
            variant="secondary"
            onPress={() => {
              tapFeedback();
              cancelAllDownloads();
            }}
          />
        </View>
      </Card>
    );
  }
  if (missing.length > 0) {
    return (
      <Card title="Nghe khi không có mạng">
        <Text style={styles.body}>
          Còn {missing.length} bài chưa tải về máy ({formatBytes(missingBytes)}). Các bài này cần có
          mạng mới nghe được.
        </Text>
        <View style={styles.row}>
          <ActionButton
            label="Tải hết về máy"
            icon="arrow-down-circle-outline"
            onPress={() => {
              tapFeedback();
              confirmDownload(missing, missingBytes);
            }}
          />
        </View>
      </Card>
    );
  }
  return (
    <Card title="Nghe khi không có mạng">
      <Text style={styles.body}>Mọi bài đều có trong máy này, mất mạng vẫn nghe được.</Text>
    </Card>
  );
}

function confirmDownload(songs: readonly Song[], bytes: number): void {
  const size = formatBytes(bytes);
  if (Paths.availableDiskSpace < bytes + SPARE_BYTES) {
    Alert.alert('Máy không đủ chỗ trống', `Cần khoảng ${size}. Hãy xóa bớt ảnh hoặc video rồi thử lại.`);
    return;
  }
  const { isWifi } = useNetworkStore.getState();
  // A phone with a VPN does not tell whether it is on Wi-Fi.
  const cost = isWifi ? '' : ' Nếu đang dùng 4G/5G, việc này sẽ tốn dung lượng mạng.';
  Alert.alert(`Tải ${songs.length} bài về máy?`, `Cần khoảng ${size} chỗ trống.${cost}`, [
    { text: 'Để sau', style: 'cancel' },
    { text: 'Tải về', onPress: () => downloadSongs(songs) },
  ]);
}

function reasonText({ reason, message }: RejectedSong): string {
  if (reason === 'too-big') {
    return 'File lớn hơn 50 MB, quá mức kho miễn phí cho phép.';
  }
  if (reason === 'full') {
    return 'Kho online đã đầy 1 GB.';
  }
  return message ?? 'Gửi chưa được, app sẽ tự thử lại.';
}

function RejectedCard({ rejected }: { rejected: readonly RejectedSong[] }) {
  const more = rejected.length - MAX_REJECTED_SHOWN;
  return (
    <Card title="Bài chưa gửi lên được">
      {rejected.slice(0, MAX_REJECTED_SHOWN).map((song, index) => (
        <View key={`${index}-${song.title}`} style={styles.rejected}>
          <Text style={styles.body} numberOfLines={1}>
            {song.title}
          </Text>
          <Text style={styles.secondary}>{reasonText(song)}</Text>
        </View>
      ))}
      {more > 0 ? <Text style={styles.secondary}>Và {more} bài khác.</Text> : null}
    </Card>
  );
}

function SignOutButton() {
  const [isBusy, setIsBusy] = useState(false);

  async function leave() {
    setIsBusy(true);
    try {
      await signOut();
    } catch (error) {
      showError('Chưa đăng xuất được', error);
      setIsBusy(false);
    }
  }

  function confirm() {
    Alert.alert(
      'Đăng xuất khỏi máy này?',
      'Bài đã tải về vẫn ở trong máy. Bài chỉ có trên kho online sẽ ẩn đi, đăng nhập lại là thấy.',
      [
        { text: 'Ở lại', style: 'cancel' },
        { text: 'Đăng xuất', style: 'destructive', onPress: () => void leave() },
      ],
    );
  }

  const label = isBusy ? 'Đang đăng xuất…' : 'Đăng xuất';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isBusy }}
      onPress={confirm}
      disabled={isBusy}
      style={styles.signOut}
    >
      <Ionicons name="log-out-outline" size={20} color={colors.danger} />
      <Text style={styles.signOutLabel}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  fill: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  edit: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  card: {
    gap: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 16,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  body: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 21,
  },
  secondary: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  centered: {
    textAlign: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  usage: {
    gap: 6,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rejected: {
    gap: 2,
  },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  signOutLabel: {
    color: colors.danger,
    fontSize: 16,
    fontWeight: '700',
  },
});
