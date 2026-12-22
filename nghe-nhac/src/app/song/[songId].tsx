// Change the title and the artist of a song.
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { ActionButton } from '@/components/ActionButton';
import { ModalScreen } from '@/components/ModalScreen';
import { TextField } from '@/components/TextField';
import type { Song } from '@/db/songsRepo';
import { useLibraryStore } from '@/stores/libraryStore';
import { searchAgainAfterRename } from '@/stores/lyricsStore';
import { colors } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { UNKNOWN_ARTIST } from '@/utils/names';
import { showError } from '@/utils/showError';

export default function SongNameScreen() {
  const { songId } = useLocalSearchParams<{ songId: string }>();
  const song = useLibraryStore((state) => state.songs.find((item) => item.id === songId));

  return (
    <ModalScreen title="Sửa tên bài hát">
      {song ? <NameForm song={song} /> : <Text style={styles.missing}>Không tìm thấy bài hát.</Text>}
    </ModalScreen>
  );
}

function NameForm({ song }: { song: Song }) {
  const [title, setTitle] = useState(song.title);
  const [artist, setArtist] = useState(song.artist ?? '');
  const artistRef = useRef<TextInputInstance>(null);
  const names = { title: title.trim(), artist: artist.trim() || null };

  async function save() {
    if (!names.title) {
      return;
    }
    try {
      if (names.title !== song.title || names.artist !== song.artist) {
        await useLibraryStore.getState().renameSong(song.id, names);
        void searchAgainAfterRename({ ...song, ...names });
      }
      successFeedback();
      router.back();
    } catch (error) {
      showError('Không lưu được tên', error);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.form}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.field}>
        <Text style={styles.label}>Tên bài hát</Text>
        <TextField
          icon="musical-note-outline"
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={() => artistRef.current?.focus()}
          accessibilityLabel="Tên bài hát"
          placeholder="Nhập tên bài hát"
          autoFocus
          autoCapitalize="words"
          autoCorrect={false}
          canClear
          returnKeyType="next"
          submitBehavior="submit"
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Ca sĩ</Text>
        <TextField
          ref={artistRef}
          icon="person-outline"
          value={artist}
          onChangeText={setArtist}
          onSubmitEditing={() => void save()}
          accessibilityLabel="Ca sĩ"
          placeholder={UNKNOWN_ARTIST}
          autoCapitalize="words"
          autoCorrect={false}
          canClear
          returnKeyType="done"
        />
      </View>
      <Text style={styles.fileName}>File gốc: {song.originalName}</Text>
      <View style={styles.actions}>
        <ActionButton
          label="Lưu"
          icon="checkmark"
          disabled={!names.title}
          onPress={() => void save()}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  missing: {
    color: colors.textSecondary,
    fontSize: 15,
    paddingHorizontal: 20,
  },
  form: {
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  field: {
    gap: 6,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  fileName: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
  },
});
