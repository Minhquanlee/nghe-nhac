import { useState, type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  /** Style of the part that shrinks (background, padding, shadow…). */
  style?: StyleProp<ViewStyle>;
  /** Layout style of the touch area itself, e.g. flex: 1 inside a row. */
  containerStyle?: StyleProp<ViewStyle>;
  /** How small the content gets while pressed. */
  pressedScale?: number;
};

/** A button that shrinks a little under the finger and springs back, using the native driver. */
export function PressableScale({
  children,
  style,
  containerStyle,
  pressedScale = 0.95,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const [scale] = useState(() => new Animated.Value(1));

  function animateTo(value: number) {
    Animated.spring(scale, {
      toValue: value,
      useNativeDriver: true,
      speed: 40,
      bounciness: 6,
    }).start();
  }

  return (
    <Pressable
      {...rest}
      style={containerStyle}
      onPressIn={(event: GestureResponderEvent) => {
        animateTo(pressedScale);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        animateTo(1);
        onPressOut?.(event);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}
