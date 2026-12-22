// Name a new album, or give an album another name.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/ActionButton';
import { ModalScreen } from '@/components/ModalScreen';
import { TextField } from '@/components/TextField';
import { findAlbum, useAlbumStore } from '@/stores/albumStore';
import { colors } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { showError } from '@/utils/showError';
import { normalizeVi } from '@/utils/vi';

interface Params extends Record<string, string | undefined> {
  /** The album to rename. Without it, an album is made. */
  albumId?: string;
  /** A song to put into the new album. */
  songId?: string;
}

export default function AlbumNameScreen() {
  const { albumId, songId } = useLocalSearchParams<Params>();
  const albums = useAlbumStore((state) => state.albums);
  const [name, setName] = useState(() => (albumId ? findAlbum(albumId)?.name : '') ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const wanted = name.trim();
  const isTaken = albums.some(
    (album) => album.id !== albumId && normalizeVi(album.name) === normalizeVi(wanted),
  );
  const canSave = wanted !== '' && !isTaken && !isSaving;

  async function save() {
    if (!canSave) {
      return;
    }
    setIsSaving(true);
    try {
      const store = useAlbumStore.getState();
      if (albumId) {
        await store.renameAlbum(albumId, wanted);
        router.back();
      } else {
        const id = await store.createAlbum(wanted, songId ? [songId] : []);
        router.back();
        if (!songId) {
          router.navigate({ pathname: '/albums/[albumId]', params: { albumId: id } });
        }
      }
      successFeedback();
    } catch (error) {
      setIsSaving(false);
      showError('Không lưu được album', error);
    }
  }

  return (
    <ModalScreen title={albumId ? 'Đổi tên album' : 'Tạo album'}>
      <ScrollView
        contentContainerStyle={styles.form}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.field}>
          <Text style={styles.label}>Tên album</Text>
          <TextField
            icon="albums-outline"
            value={name}
            onChangeText={setName}
            onSubmitEditing={() => void save()}
            accessibilityLabel="Tên album"
            placeholder="Ví dụ: Nhạc đi đường"
            maxLength={100}
            autoFocus
            autoCorrect={false}
            canClear
            returnKeyType="done"
          />
          {isTaken ? <Text style={styles.problem}>Bạn đã có album tên này rồi.</Text> : null}
        </View>
        <View style={styles.actions}>
          <ActionButton
            label={albumId ? 'Lưu' : 'Tạo album'}
            icon="checkmark"
            disabled={!canSave}
            onPress={() => void save()}
          />
        </View>
      </ScrollView>
    </ModalScreen>
  );
}

const styles = StyleSheet.create({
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
  problem: {
    color: colors.warning,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
  },
});
