import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '@/theme';

/** A finger that moves down this far takes hold of the sheet; before that it is still a tap. */
const GRAB_POINTS = 8;
/** Letting go closes the sheet once this much of it is out of sight, or after a flick this far. */
const CLOSE_SHARE = 0.3;
const FLICK_POINTS_PER_MS = 0.5;
const FLICK_POINTS = 20;
const MAX_WIDTH = 560;

interface BottomSheetProps {
  visible: boolean;
  /** Read by screen readers for the dark area beside the sheet, which closes it. */
  closeLabel: string;
  /** The user wants the sheet to go: tapped beside it, pulled it down or pressed Back. */
  onClose: () => void;
  /** The sheet has left the screen. Only now can it be followed by another one. */
  onClosed?: () => void;
  children: ReactNode;
}

/** A panel that slides up over the screen and can be pulled down again. */
export function BottomSheet({ visible, closeLabel, onClose, onClosed, children }: BottomSheetProps) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /** Stays true until the sheet has slid away. */
  const [isOnScreen, setIsOnScreen] = useState(visible);
  /** Null until the sheet has been laid out; only then it starts to move. */
  const [height, setHeight] = useState<number | null>(null);
  /** How far the sheet is below its place. */
  const [offset] = useState(() => new Animated.Value(windowHeight));
  const drag = useRef({ startY: 0, y: 0, time: 0, speed: 0 });

  if (visible && !isOnScreen) {
    setIsOnScreen(true);
  }

  const leaveScreen = useEffectEvent(() => {
    setIsOnScreen(false);
    setHeight(null);
    offset.setValue(windowHeight);
    if (Platform.OS !== 'ios') {
      onClosed?.(); // iOS tells when the modal is gone, see onDismiss
    }
  });

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss(); // it would cover the sheet
    }
  }, [visible]);

  useEffect(() => {
    if (!isOnScreen || (visible && height === null)) {
      return;
    }
    const slide = visible
      ? slideIn(offset)
      : Animated.timing(offset, {
          toValue: height ?? windowHeight,
          duration: 200,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        });
    slide.start(({ finished }) => {
      if (finished && !visible) {
        leaveScreen();
      }
    });
    return () => slide.stop();
  }, [visible, isOnScreen, height, windowHeight, offset]);

  function grab({ nativeEvent: { pageY, timestamp } }: GestureResponderEvent) {
    drag.current = { startY: pageY, y: 0, time: timestamp, speed: 0 };
  }

  function follow({ nativeEvent: { pageY, timestamp } }: GestureResponderEvent) {
    const { startY, y: lastY, time } = drag.current;
    const y = Math.max(0, pageY - startY);
    drag.current = { startY, y, time: timestamp, speed: (y - lastY) / Math.max(timestamp - time, 1) };
    offset.setValue(y);
  }

  function letGo() {
    const { y, speed } = drag.current;
    const isFlick = speed > FLICK_POINTS_PER_MS && y > FLICK_POINTS;
    if (isFlick || y > (height ?? windowHeight) * CLOSE_SHARE) {
      onClose();
    } else {
      slideIn(offset).start();
    }
  }

  return (
    <Modal
      visible={isOnScreen}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onDismiss={onClosed}
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: offset.interpolate({
                inputRange: [0, height ?? windowHeight],
                outputRange: [1, 0],
                extrapolate: 'clamp',
              }),
            },
          ]}
        >
          <Pressable
            style={styles.backdrop}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
          />
        </Animated.View>
        <Animated.View
          onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
          onTouchStart={grab}
          onMoveShouldSetResponder={({ nativeEvent }) =>
            nativeEvent.pageY - drag.current.startY > GRAB_POINTS
          }
          onResponderGrant={grab}
          onResponderMove={follow}
          onResponderRelease={letGo}
          onResponderTerminate={letGo}
          style={[
            styles.sheet,
            { paddingBottom: insets.bottom + 16, transform: [{ translateY: offset }] },
          ]}
        >
          <View style={styles.handle} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

function slideIn(offset: Animated.Value): Animated.CompositeAnimation {
  return Animated.spring(offset, { toValue: 0, speed: 18, bounciness: 0, useNativeDriver: true });
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  sheet: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: MAX_WIDTH,
    backgroundColor: colors.sheet,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 18,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.textMuted,
  },
});
