import { isRunningInExpoGo } from 'expo';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/ActionButton';
import { initializeApp } from '@/initialize';
import { navigationTheme } from '@/navigationTheme';
import { colors } from '@/theme';
import { errorMessage } from '@/utils/showError';

// The start picture stays until the library is there, so the app opens without a flash.
void SplashScreen.preventAutoHideAsync();
if (!isRunningInExpoGo()) {
  SplashScreen.setOptions({ duration: 300, fade: true });
}

type StartupState = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

export default function RootLayout() {
  const [startup, setStartup] = useState<StartupState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const isLoading = startup.kind === 'loading';

  useEffect(() => {
    let cancelled = false;
    initializeApp().then(
      () => {
        if (!cancelled) setStartup({ kind: 'ready' });
      },
      (error: unknown) => {
        if (!cancelled) {
          setStartup({ kind: 'error', message: errorMessage(error) });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hide();
    }
  }, [isLoading]);

  function retry() {
    setStartup({ kind: 'loading' });
    setAttempt((value) => value + 1);
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      {startup.kind === 'ready' ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: styles.screen }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="player"
            options={{
              // Slides up over the whole screen; swiping down closes it.
              gestureDirection: 'vertical',
              animation: 'slide_from_bottom',
              animationDuration: 400,
            }}
          />
          <Stack.Screen
            name="lyrics"
            options={{ presentation: 'fullScreenModal', animation: 'fade' }}
          />
          <Stack.Screen name="lyrics/[songId]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="song/[songId]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="song/add-to-album" options={{ presentation: 'modal' }} />
          <Stack.Screen name="album/name" options={{ presentation: 'modal' }} />
          <Stack.Screen name="album/add-songs" options={{ presentation: 'modal' }} />
          <Stack.Screen name="album/order" options={{ presentation: 'modal' }} />
          <Stack.Screen name="account" options={{ presentation: 'modal' }} />
          <Stack.Screen name="profile" options={{ presentation: 'modal' }} />
        </Stack>
      ) : startup.kind === 'error' ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Không mở được thư viện nhạc</Text>
          <Text style={styles.errorMessage}>{startup.message}</Text>
          <View style={styles.retryRow}>
            <ActionButton label="Thử lại" icon="refresh" onPress={retry} />
          </View>
        </View>
      ) : (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    backgroundColor: colors.background,
  },
  errorTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorMessage: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryRow: {
    flexDirection: 'row',
    width: 180,
    marginTop: 8,
  },
});
