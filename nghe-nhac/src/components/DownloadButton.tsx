import { Alert, StyleSheet, Text } from 'react-native';

import { cancelDownload, downloadSongs, removeDownload } from '@/cloud/downloads';
import type { Song } from '@/db/songsRepo';
import { useAccountStore } from '@/stores/accountStore';
import { useDownloadStore } from '@/stores/downloadStore';
import { colors, onColor, type Surface } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';
import { showError } from '@/utils/showError';

import { HIT_SLOP, IconButton } from './IconButton';
import { PressableScale } from './PressableScale';

interface DownloadButtonProps {
  song: Song;
  size?: number;
  surface?: Surface;
}

/**
 * Brings an online song onto this phone, shows how far it is, and takes the file off again.
 * Hidden for songs that are only on this phone.
 */
export function DownloadButton({ song, size = 22, surface = 'app' }: DownloadButtonProps) {
  const isSignedIn = useAccountStore((state) => state.account !== null);
  const place = useDownloadStore((state) => state.queue.indexOf(song.id));
  const percent = useDownloadStore((state) =>
    state.queue[0] === song.id ? Math.round(state.fraction * 100) : 0,
  );
  const problem = useDownloadStore((state) => state.failed[song.id]);
  const color = surface === 'color' ? onColor.textSecondary : colors.icon;
  const strongColor = surface === 'color' ? onColor.text : colors.primary;

  if (!isSignedIn || !song.inCloud) {
    return null;
  }

  function download() {
    selectionFeedback();
    downloadSongs([song]);
  }

  function cancel() {
    selectionFeedback();
    cancelDownload(song.id);
  }

  if (place === 0) {
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Đang tải về, được ${percent} phần trăm. Bấm để dừng`}
        onPress={cancel}
        hitSlop={HIT_SLOP}
        style={[styles.percent, { width: size + 12, height: size + 12 }]}
      >
        <Text style={[styles.percentText, { color: strongColor }]} allowFontScaling={false}>
          {percent}%
        </Text>
      </PressableScale>
    );
  }
  if (place > 0) {
    return (
      <IconButton
        name="time-outline"
        label="Đang chờ tải về. Bấm để bỏ"
        color={strongColor}
        size={size}
        onPress={cancel}
      />
    );
  }
  if (song.isDownloaded) {
    return (
      <IconButton
        name="arrow-down-circle"
        label="Đã tải về máy. Bấm để gỡ"
        color={strongColor}
        size={size}
        onPress={() => confirmRemoval(song)}
      />
    );
  }
  if (problem) {
    return (
      <IconButton
        name="alert-circle-outline"
        label="Chưa tải được. Bấm để xem lý do"
        color={surface === 'color' ? onColor.text : colors.warning}
        size={size}
        onPress={() =>
          Alert.alert('Chưa tải được bài này', problem, [
            { text: 'Đóng', style: 'cancel' },
            { text: 'Tải lại', onPress: download },
          ])
        }
      />
    );
  }
  return (
    <IconButton
      name="arrow-down-circle-outline"
      label="Tải về máy để nghe khi không có mạng"
      color={color}
      size={size}
      onPress={download}
    />
  );
}

function confirmRemoval(song: Song): void {
  Alert.alert(
    'Gỡ bản tải về?',
    `“${song.title}” vẫn nằm trong kho online và vẫn nghe được khi có mạng.`,
    [
      { text: 'Giữ lại', style: 'cancel' },
      {
        text: 'Gỡ khỏi máy',
        style: 'destructive',
        onPress: () => {
          removeDownload(song).catch((error: unknown) => showError('Chưa gỡ được', error));
        },
      },
    ],
  );
}

const styles = StyleSheet.create({
  percent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
