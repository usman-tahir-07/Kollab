import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface RatingStarsProps {
  rating: number;
  size?: number;
  color?: string;
  maxStars?: number;
}

export const RatingStars = ({ rating, size = 16, color = '#F59E0B', maxStars = 5 }: RatingStarsProps) => {
  const stars = [];

  for (let i = 1; i <= maxStars; i++) {
    let iconName: 'star' | 'star-half' | 'star-outline' = 'star-outline';
    
    if (i <= rating) {
      iconName = 'star';
    } else if (i - 0.5 <= rating) {
      iconName = 'star-half';
    }

    stars.push(
      <Ionicons
        key={i}
        name={iconName}
        size={size}
        color={color}
      />
    );
  }

  return (
    <View style={styles.container}>
      {stars}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
});
