import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';

export const SkeletonUserCard = () => {
  const { colors, radii, spacing } = useTheme();
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 800 }),
        withTiming(0.5, { duration: 800 })
      ),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.lg,
          padding: spacing.lg,
          marginBottom: spacing.md,
        },
        animatedStyle,
      ]}
    >
      <View style={styles.header}>
        <View
          style={[
            styles.avatarSkeleton,
            { backgroundColor: colors.border, borderRadius: radii.full },
          ]}
        />
        <View style={styles.headerText}>
          <View
            style={[
              styles.textLineSkeleton,
              { backgroundColor: colors.border, width: '60%', marginBottom: spacing.xs },
            ]}
          />
          <View
            style={[
              styles.textLineSkeleton,
              { backgroundColor: colors.border, width: '40%' },
            ]}
          />
        </View>
      </View>
      
      <View style={[styles.skillsRow, { marginVertical: spacing.md }]}>
        <View style={[styles.chipSkeleton, { backgroundColor: colors.border, borderRadius: radii.full }]} />
        <View style={[styles.chipSkeleton, { backgroundColor: colors.border, borderRadius: radii.full, width: 60 }]} />
        <View style={[styles.chipSkeleton, { backgroundColor: colors.border, borderRadius: radii.full, width: 90 }]} />
      </View>

      <View style={styles.footer}>
        <View
          style={[
            styles.buttonSkeleton,
            { backgroundColor: colors.border, borderRadius: radii.md },
          ]}
        />
        <View
          style={[
            styles.buttonSkeleton,
            { backgroundColor: colors.border, borderRadius: radii.md },
          ]}
        />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarSkeleton: {
    width: 50,
    height: 50,
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  textLineSkeleton: {
    height: 14,
    borderRadius: 4,
  },
  skillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipSkeleton: {
    height: 24,
    width: 80,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
  },
  buttonSkeleton: {
    flex: 1,
    height: 40,
  },
});
