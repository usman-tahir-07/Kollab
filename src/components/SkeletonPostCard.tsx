import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';

export const SkeletonPostCard = () => {
  const { colors, radii, spacing } = useTheme();
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 800 }),
        withTiming(0.3, { duration: 800 })
      ),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const baseStyle = { backgroundColor: colors.border };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
      
      {/* Header */}
      <View style={styles.header}>
        <Animated.View style={[baseStyle, animatedStyle, { width: 40, height: 40, borderRadius: radii.full }]} />
        <View style={{ flex: 1, marginLeft: spacing.sm, gap: 8 }}>
          <Animated.View style={[baseStyle, animatedStyle, { width: '60%', height: 16, borderRadius: radii.sm }]} />
          <Animated.View style={[baseStyle, animatedStyle, { width: '30%', height: 12, borderRadius: radii.sm }]} />
        </View>
      </View>

      {/* Body */}
      <View style={{ marginTop: spacing.md, gap: 12 }}>
        <Animated.View style={[baseStyle, animatedStyle, { width: '100%', height: 20, borderRadius: radii.sm }]} />
        <Animated.View style={[baseStyle, animatedStyle, { width: '90%', height: 14, borderRadius: radii.sm }]} />
        <Animated.View style={[baseStyle, animatedStyle, { width: '80%', height: 14, borderRadius: radii.sm }]} />
      </View>

      {/* Chips */}
      <View style={[styles.row, { marginTop: spacing.md }]}>
        <Animated.View style={[baseStyle, animatedStyle, { width: 60, height: 24, borderRadius: radii.full }]} />
        <Animated.View style={[baseStyle, animatedStyle, { width: 80, height: 24, borderRadius: radii.full }]} />
        <Animated.View style={[baseStyle, animatedStyle, { width: 50, height: 24, borderRadius: radii.full }]} />
      </View>

      {/* Footer */}
      <View style={[styles.footer, { marginTop: spacing.md, borderTopColor: colors.border }]}>
        <Animated.View style={[baseStyle, animatedStyle, { width: 70, height: 14, borderRadius: radii.sm }]} />
        <Animated.View style={[baseStyle, animatedStyle, { width: 70, height: 14, borderRadius: radii.sm }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 16,
    borderTopWidth: 1,
  },
});
