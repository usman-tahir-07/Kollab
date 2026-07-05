import React from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring,
  withTiming
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface AnimatedButtonProps extends PressableProps {
  style?: StyleProp<ViewStyle>;
  activeScale?: number;
}

export function AnimatedButton({ 
  style, 
  activeScale = 0.95, 
  onPressIn, 
  onPressOut, 
  ...rest 
}: AnimatedButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      style={[animatedStyle, style]}
      onPressIn={(e) => {
        scale.value = withSpring(activeScale, { mass: 0.5, stiffness: 200, damping: 15 });
        if (onPressIn) onPressIn(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, { mass: 0.5, stiffness: 200, damping: 15 });
        if (onPressOut) onPressOut(e);
      }}
      {...rest}
    />
  );
}
