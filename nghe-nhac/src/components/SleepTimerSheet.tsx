import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SLEEP_PRESETS } from '@/sleep/sleepTimer';
import { useSleepStore } from '@/stores/sleepStore';
import { colors, radius } from '@/theme';
import { selectionFeedback, successFeedback, tapFeedback } from '@/utils/haptics';
import { formatTime } from '@/utils/time';

import { ActionButton } from './ActionButton';
import { BottomSheet } from './BottomSheet';
import type { IconName } from './IconButton';
import { PressableScale } from './PressableScale';

const CUSTOM_STEP = 5;
const CUSTOM_MIN = 5;
const CUSTOM_MAX = 240;

interface SleepTimerSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Bottom sheet to start, change or turn off the sleep timer. */
export function SleepTimerSheet({ visible, onClose }: SleepTimerSheetProps) {
  const timer = useSleepStore((state) => state.timer);
  const remaining = useSleepStore((state) => state.remainingMs);
  const [customMinutes, setCustomMinutes] = useState(20);

  function startMinutes(minutes: number) {
    successFeedback();
    useSleepStore.getState().setMinutes(minutes);
    onClose();
  }

  function startEndOfTrack() {
    successFeedback();
    useSleepStore.getState().setEndOfTrack();
    onClose();
  }

  function turnOff() {
    selectionFeedback();
    useSleepStore.getState().cancel();
    onClose();
  }

  function changeCustom(delta: number) {
    tapFeedback();
    setCustomMinutes((value) => Math.min(Math.max(value + delta, CUSTOM_MIN), CUSTOM_MAX));
  }

  let status = 'Nhạc sẽ nhỏ dần rồi tự dừng.';
  if (timer?.kind === 'minutes') {
    status = `Nhạc sẽ dừng sau ${formatTime((remaining ?? 0) / 1000)}.`;
  } else if (timer?.kind === 'endOfTrack') {
    status = 'Nhạc sẽ dừng khi hết bài đang phát.';
  }

  return (
    <BottomSheet visible={visible} closeLabel="Đóng hẹn giờ" onClose={onClose}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="moon" size={22} color={colors.primary} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>Hẹn giờ đi ngủ</Text>
          <Text style={styles.status}>{status}</Text>
        </View>
      </View>

      <View style={styles.grid}>
        {SLEEP_PRESETS.map((minutes) => (
          <Choice key={minutes} label={`${minutes} phút`} onPress={() => startMinutes(minutes)} />
        ))}
        <Choice
          label="Hết bài này"
          icon="musical-note"
          selected={timer?.kind === 'endOfTrack'}
          onPress={startEndOfTrack}
        />
      </View>

      <View style={styles.customRow}>
        <Text style={styles.customLabel}>Tự chọn</Text>
        <View style={styles.stepper}>
          <StepButton icon="remove" label="Bớt 5 phút" onPress={() => changeCustom(-CUSTOM_STEP)} />
          <Text style={styles.stepValue}>{customMinutes} phút</Text>
          <StepButton icon="add" label="Thêm 5 phút" onPress={() => changeCustom(CUSTOM_STEP)} />
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`Hẹn ${customMinutes} phút`}
          onPress={() => startMinutes(customMinutes)}
          style={styles.setButton}
        >
          <Text style={styles.setLabel}>Đặt</Text>
        </PressableScale>
      </View>

      {timer ? (
        <View style={styles.offRow}>
          <ActionButton label="Tắt hẹn giờ" icon="close" variant="secondary" onPress={turnOff} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

function Choice({
  label,
  icon,
  selected = false,
  onPress,
}: {
  label: string;
  icon?: IconName;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      containerStyle={styles.choiceContainer}
      style={[styles.choice, selected && styles.choiceSelected]}
    >
      {icon ? (
        <Ionicons name={icon} size={16} color={selected ? colors.onPrimary : colors.primary} />
      ) : null}
      <Text style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>{label}</Text>
    </PressableScale>
  );
}

function StepButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={styles.stepButton}
    >
      <Ionicons name={icon} size={18} color={colors.primary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  status: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  choiceContainer: {
    width: '30.5%',
    flexGrow: 1,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    paddingVertical: 14,
  },
  choiceSelected: {
    backgroundColor: colors.primary,
  },
  choiceLabel: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  choiceLabelSelected: {
    color: colors.onPrimary,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  customLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  stepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stepButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  setButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  setLabel: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  offRow: {
    flexDirection: 'row',
  },
});
