import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { easeOut, useMotionEnabled } from './useMotion';

type PressableScaleProps = PressableProps & {
  /** Layout style for the animated wrapper (flex, alignSelf, width). */
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * Pressable that scales to 0.98 while pressed (skipped with reduced motion). The scale lives on a
 * wrapper so the Pressable keeps normal style functions and its own focus outline. Press feedback
 * never delays the press itself.
 */
export function PressableScale({
  containerStyle,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View style={[containerStyle, animated]}>
      <Pressable
        {...rest}
        disabled={disabled}
        onPressIn={(event) => {
          if (motionEnabled && !disabled) {
            scale.set(
              withTiming(theme.motion.pressScale, { duration: theme.motion.fast, easing: easeOut }),
            );
          }
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          scale.set(withTiming(1, { duration: theme.motion.fast, easing: easeOut }));
          onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}
