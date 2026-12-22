import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

import { gradients, radius } from '@/theme';

/** Fills a main button with green light from above. Goes first, behind the label. */
export function ButtonGradient() {
  return <LinearGradient colors={gradients.button} style={styles.fill} />;
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
