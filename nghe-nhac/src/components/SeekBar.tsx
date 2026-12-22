import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { seekTo } from '@/player/engine';
import { usePlayerStore } from '@/stores/playerStore';
import { onColor } from '@/theme';
import { formatTime } from '@/utils/time';

/** Position slider with elapsed and remaining time. */
export function SeekBar() {
  const currentTime = usePlayerStore((state) => state.currentTime);
  const duration = usePlayerStore((state) => state.duration);
  // While the user drags, show the dragged position and seek only on release.
  const [dragTime, setDragTime] = useState<number | null>(null);
  const shownTime = dragTime ?? currentTime;

  return (
    <View style={styles.container}>
      <Slider
        style={styles.slider}
        minimumValue={0}
        maximumValue={duration > 0 ? duration : 1}
        value={shownTime}
        disabled={duration <= 0}
        onSlidingStart={(value) => setDragTime(value)}
        onValueChange={(value) => setDragTime((previous) => (previous === null ? null : value))}
        onSlidingComplete={(value) => {
          seekTo(value);
          setDragTime(null);
        }}
        minimumTrackTintColor={onColor.text}
        maximumTrackTintColor={onColor.track}
        thumbTintColor={onColor.text}
        accessibilityLabel="Vị trí bài hát"
      />
      <View style={styles.times}>
        <Text style={styles.time}>{formatTime(shownTime)}</Text>
        <Text style={styles.time}>
          -{formatTime(Math.max(duration - shownTime, 0))}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 2,
  },
  slider: {
    width: '100%',
    height: 36,
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  time: {
    color: onColor.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
