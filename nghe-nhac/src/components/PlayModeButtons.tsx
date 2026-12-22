import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { changeRepeat, toggleShuffle } from '@/player/engine';
import { usePlayerStore } from '@/stores/playerStore';
import { onColor, radius } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';

import { PressableScale } from './PressableScale';

const REPEAT_LABELS = {
  off: 'Lặp lại: đang tắt',
  all: 'Lặp lại: cả danh sách',
  one: 'Lặp lại: một bài này',
} as const;

export function ShuffleButton() {
  const isOn = usePlayerStore((state) => state.queue.shuffle);
  return (
    <ModeButton
      icon="shuffle"
      label={isOn ? 'Phát ngẫu nhiên: đang bật' : 'Phát ngẫu nhiên: đang tắt'}
      isOn={isOn}
      onPress={toggleShuffle}
    />
  );
}

export function RepeatButton() {
  const repeat = usePlayerStore((state) => state.repeat);
  return (
    <ModeButton
      icon={repeat === 'one' ? 'repeat-one' : 'repeat'}
      label={REPEAT_LABELS[repeat]}
      isOn={repeat !== 'off'}
      onPress={changeRepeat}
    />
  );
}

interface ModeButtonProps {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  isOn: boolean;
  onPress: () => void;
}

/** Glassy pill that turns solid white while its mode is on, like the sleep timer beside it. */
function ModeButton({ icon, label, isOn, onPress }: ModeButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        selectionFeedback();
        onPress();
      }}
      hitSlop={6}
      pressedScale={0.9}
      style={[styles.button, isOn && styles.buttonOn]}
    >
      <MaterialIcons name={icon} size={22} color={isOn ? onColor.buttonText : onColor.text} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 56,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: onColor.pill,
  },
  buttonOn: {
    backgroundColor: onColor.button,
  },
});
