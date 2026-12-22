import { Stack, ThemeProvider } from 'expo-router';
import { StyleSheet } from 'react-native';

import { seeThroughTheme } from '@/navigationTheme';
import { colors } from '@/theme';

export const unstable_settings = { anchor: 'index' };

/** The list of albums, and one album over it. The tabs and the mini player stay below. */
export default function AlbumsLayout() {
  return (
    <ThemeProvider value={seeThroughTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="[albumId]" options={{ contentStyle: styles.album }} />
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  album: {
    backgroundColor: colors.background,
  },
});
