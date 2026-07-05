import { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  runOnJS
} from 'react-native-reanimated';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/useTheme';

export default function SplashScreen() {
  const { session, profile, loading } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();

  const scale = useSharedValue(0.8);
  const opacity = useSharedValue(0);
  const [animationFinished, setAnimationFinished] = useState(false);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 1000, easing: Easing.out(Easing.exp) });
    scale.value = withTiming(1, { duration: 1000, easing: Easing.out(Easing.exp) }, (finished) => {
      if (finished) {
        runOnJS(setAnimationFinished)(true);
      }
    });
  }, []);

  useEffect(() => {
    if (animationFinished && !loading) {
      if (!session) {
        router.replace('/(auth)' as any);
      } else if (profile?.role === 'ADMIN') {
        router.replace('/(admin)' as any);
      } else {
        router.replace('/(user)' as any);
      }
    }
  }, [animationFinished, loading, session, profile, router]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
      transform: [{ scale: scale.value }],
    };
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Animated.View style={[styles.content, animatedStyle]}>
        <Text style={[styles.logo, { color: colors.primary }]}>KOLLAB</Text>
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>
          Campus Skill Network
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
  },
  logo: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 8,
  },
  tagline: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: 1,
  },
});
