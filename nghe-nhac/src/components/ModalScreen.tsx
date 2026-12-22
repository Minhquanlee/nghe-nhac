import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors } from '@/theme';

import { ModalHeader, type ModalHeaderProps } from './ModalHeader';

interface ModalScreenProps extends ModalHeaderProps {
  /** The content scrolls behind the bar at the bottom of the phone. */
  isList?: boolean;
  children: ReactNode;
}

const LIST_EDGES: Edge[] = ['top'];
const ALL_EDGES: Edge[] = ['top', 'bottom'];

/** A screen that slides over the others: a title, a button to close it, and the content. */
export function ModalScreen({ isList = false, children, ...header }: ModalScreenProps) {
  return (
    <SafeAreaView style={styles.screen} edges={isList ? LIST_EDGES : ALL_EDGES}>
      {/* On the iPhone the scroll views make room for the keyboard themselves. */}
      <KeyboardAvoidingView
        style={styles.fill}
        behavior="padding"
        enabled={Platform.OS === 'android'}
      >
        <ModalHeader {...header} />
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sheet,
  },
  fill: {
    flex: 1,
  },
});
