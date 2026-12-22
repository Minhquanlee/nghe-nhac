import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { shade } from '@/color/palette';

const FADE_MS = 600;
/** Older layers stay underneath so quick skips never show a gap. */
const MAX_LAYERS = 3;

/** Same color, fully see-through, for fading out without a gray tint. */
function clear(color: string): string {
  return `${color}00`;
}

/** How a color fills the space, from top to bottom. */
const FILLS = {
  /** Now Playing: the color, fading far into the dark. */
  screen: (color: string) => [color, shade(color, 0.45), shade(color, 0.78)] as const,
  /** Lyrics: one even color. */
  flat: (color: string) => [color, color] as const,
  /** Edges of the lyrics, where lines melt into the flat color. */
  topEdge: (color: string) => [color, clear(color)] as const,
  bottomEdge: (color: string) => [clear(color), color] as const,
};

type Fill = keyof typeof FILLS;

interface SongBackdropProps {
  /** Hex color of the playing song. */
  color: string;
  fill: Fill;
}

/** Fills its parent with the song's color; a new song's color fades in over the old one. */
export function SongBackdrop({ color, fill }: SongBackdropProps) {
  const [layers, setLayers] = useState([{ id: 0, color }]);
  const newest = layers[layers.length - 1];
  if (newest.color !== color) {
    setLayers([...layers.slice(1 - MAX_LAYERS), { id: newest.id + 1, color }]);
  }
  // An old color would show through the see-through edges, so there it has to fade out.
  const hidesOlderLayers = fill !== 'topEdge' && fill !== 'bottomEdge';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {layers.map((layer) => (
        <ColorLayer
          key={layer.id}
          color={layer.color}
          fill={fill}
          startVisible={layer.id === 0}
          visible={hidesOlderLayers || layer.id === newest.id}
        />
      ))}
    </View>
  );
}

interface ColorLayerProps extends SongBackdropProps {
  /** The first color is there at once; later ones fade in. */
  startVisible: boolean;
  visible: boolean;
}

function ColorLayer({ color, fill, startVisible, visible }: ColorLayerProps) {
  const [opacity] = useState(() => new Animated.Value(startVisible ? 1 : 0));

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [opacity, visible]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
      <LinearGradient colors={FILLS[fill](color)} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}
