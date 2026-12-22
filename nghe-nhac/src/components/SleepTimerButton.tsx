import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useSleepStore } from '@/stores/sleepStore';
import { onColor, radius } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';
import { formatTime } from '@/utils/time';

import { PressableScale } from './PressableScale';
import { SleepTimerSheet } from './SleepTimerSheet';

/** Pill on the Now Playing screen: shows the time left and opens the sleep timer sheet. */
export function SleepTimerButton() {
  const timer = useSleepStore((state) => state.timer);
  const remaining = useSleepStore((state) => state.remainingMs);
  const [open, setOpen] = useState(false);

  let label = 'Hẹn giờ ngủ';
  if (timer?.kind === 'minutes') {
    label = `Còn ${formatTime((remaining ?? 0) / 1000)}`;
  } else if (timer?.kind === 'endOfTrack') {
    label = remaining === null ? 'Dừng khi hết bài' : `Hết bài · ${formatTime(remaining / 1000)}`;
  }
  const active = timer !== null;
  // Glassy pill normally; solid white while a timer runs.
  const foreground = active ? onColor.buttonText : onColor.text;

  return (
    <>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={active ? `Hẹn giờ ngủ: ${label}. Bấm để đổi` : 'Hẹn giờ ngủ'}
        onPress={() => {
          selectionFeedback();
          setOpen(true);
        }}
        style={[styles.pill, active && styles.pillActive]}
      >
        <Ionicons name={active ? 'moon' : 'moon-outline'} size={16} color={foreground} />
        <Text style={[styles.label, { color: foreground }]}>{label}</Text>
      </PressableScale>
      <SleepTimerSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    borderRadius: radius.pill,
    backgroundColor: onColor.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  pillActive: {
    backgroundColor: onColor.button,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
