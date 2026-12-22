import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

import { shadows } from '@/theme';

import { Cover } from './Cover';

const PAUSED_SCALE = 0.86;
const RADIUS = 22;
/** Gentle sway (degrees), float (points) and breathing (scale) while a song with a cover plays. */
const SWAY_DEGREES = 2;
const FLOAT_POINTS = 6;
const BREATH_SCALE = 1.025;

interface LivelyCoverProps {
  coverPath: string | null;
  size: number;
  isPlaying: boolean;
}

/**
 * Big cover on the Now Playing screen. While a song with a picture plays, it sways, floats and
 * breathes slowly; when paused it shrinks a little and rests. All animations run natively.
 */
export function LivelyCover({ coverPath, size, isPlaying }: LivelyCoverProps) {
  const [scale] = useState(() => new Animated.Value(isPlaying ? 1 : PAUSED_SCALE));
  const [sway] = useState(() => new Animated.Value(0));
  const [breath] = useState(() => new Animated.Value(0));
  const lively = isPlaying && coverPath !== null;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isPlaying ? 1 : PAUSED_SCALE,
      useNativeDriver: true,
      speed: 10,
      bounciness: 8,
    }).start();
  }, [isPlaying, scale]);

  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    if (!lively) {
      Animated.parallel([
        Animated.timing(sway, { toValue: 0, duration: 500, easing: ease, useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: 500, easing: ease, useNativeDriver: true }),
      ]).start();
      return;
    }
    // Two loops with different lengths so the motion never looks mechanical.
    const swayLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 2800, easing: ease, useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 5600, easing: ease, useNativeDriver: true }),
        Animated.timing(sway, { toValue: 0, duration: 2800, easing: ease, useNativeDriver: true }),
      ]),
    );
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 2200, easing: ease, useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: 2200, easing: ease, useNativeDriver: true }),
      ]),
    );
    swayLoop.start();
    breathLoop.start();
    return () => {
      swayLoop.stop();
      breathLoop.stop();
    };
  }, [lively, sway, breath]);

  const rotate = sway.interpolate({
    inputRange: [-1, 1],
    outputRange: [`-${SWAY_DEGREES}deg`, `${SWAY_DEGREES}deg`],
  });
  const translateY = breath.interpolate({ inputRange: [0, 1], outputRange: [0, -FLOAT_POINTS] });
  const breathScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, BREATH_SCALE] });

  return (
    <Animated.View
      style={[
        coverPath !== null && styles.shadow,
        { transform: [{ scale }, { translateY }, { rotate }, { scale: breathScale }] },
      ]}
    >
      <Cover coverPath={coverPath} size={size} radius={RADIUS} surface="color" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: RADIUS,
    backgroundColor: '#000000', // solid, so iOS can draw the shadow cheaply while it moves
    ...shadows.cover,
  },
});
