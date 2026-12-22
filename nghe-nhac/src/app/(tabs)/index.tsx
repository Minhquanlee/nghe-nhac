import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import { AccountButton } from '@/components/AccountButton';
import { ActionButton } from '@/components/ActionButton';
import { EmptyState } from '@/components/EmptyState';
import { PlayAllButtons } from '@/components/PlayAllButtons';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SearchField } from '@/components/SearchField';
import { SongList } from '@/components/SongList';
import { SyncNote } from '@/components/SyncNote';
import { importPickedMusic } from '@/library/importMusic';
import { HAS_INBOX, INBOX_NAME } from '@/library/inbox';
import { searchSongs } from '@/library/search';
import { useAccountStore } from '@/stores/accountStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { useSyncStore } from '@/stores/syncStore';
import { colors, radius } from '@/theme';
import { describeSongs } from '@/utils/time';

const HOW_TO_ADD = [
  Platform.OS === 'ios'
    ? 'Bấm Thêm nhạc để chọn file nhạc từ app Tệp, iCloud Drive hoặc Google Drive.'
    : 'Bấm Thêm nhạc để chọn file nhạc trong điện thoại hoặc trên Google Drive.',
  HAS_INBOX ? `Hoặc dùng 3uTools chép nhạc từ máy tính vào thư mục ${INBOX_NAME}.` : '',
];

export default function SongsScreen() {
  const songs = useLibraryStore((state) => state.songs);
  const importProgress = useLibraryStore((state) => state.importProgress);
  const [query, setQuery] = useState('');
  const found = useMemo(() => searchSongs(songs, query), [songs, query]);
  const isSearching = query.trim() !== '';
  const hasSongs = songs.length > 0;

  const header = (
    <>
      <ScreenHeader
        title="Bài hát"
        subtitle={
          hasSongs ? (
            <>
              {describeSongs(songs)}
              <SyncNote />
            </>
          ) : undefined
        }
        accessory={<AccountButton />}
      >
        {hasSongs ? (
          <SearchField value={query} onChangeText={setQuery} placeholder="Tìm bài hát" />
        ) : null}
        <ActionButton
          label="Thêm nhạc"
          icon="add"
          variant={hasSongs ? 'secondary' : 'primary'}
          disabled={importProgress !== null}
          onPress={() => void importPickedMusic()}
        />
      </ScreenHeader>
      {hasSongs && !isSearching ? (
        <View style={styles.playButtons}>
          <PlayAllButtons songs={songs} />
        </View>
      ) : null}
    </>
  );

  return (
    <View style={styles.screen}>
      <SongList
        songs={found}
        playFrom={songs}
        header={header}
        empty={isSearching ? <NothingFound query={query.trim()} /> : <NoSongs />}
      />
      {importProgress ? (
        <View style={styles.importing}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.importingText}>
            Đang thêm {importProgress.done}/{importProgress.total} bài…
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function NothingFound({ query }: { query: string }) {
  return (
    <EmptyState
      icon="search"
      title="Không tìm thấy"
      text={`Không có bài nào khớp với “${query}”.`}
    />
  );
}

function NoSongs() {
  const isSignedIn = useAccountStore((state) => state.account !== null);
  const isSyncing = useSyncStore((state) => state.isRunning);
  if (isSignedIn && isSyncing) {
    return (
      <EmptyState
        icon="cloud-download-outline"
        title="Đang lấy nhạc của bạn…"
        text="Các bài hát trong tài khoản sẽ hiện ra sau ít giây."
      />
    );
  }
  const hint = isSignedIn ? '' : 'Đã có tài khoản? Bấm Đăng nhập ở góc trên để lấy lại nhạc.';
  return (
    <EmptyState
      icon="musical-notes"
      title="Chưa có bài nào"
      text={[...HOW_TO_ADD, hint].filter(Boolean).join(' ')}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  playButtons: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  importing: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.sheet,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    padding: 16,
  },
  importingText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
});
