import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { fetchWeatherForCity, fetchWeatherForCoordinates, WeatherData } from '@/services/weather';
import { useTheme } from '@/hooks/useTheme';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

const CITIES = ['Karachi', 'Lahore', 'Islamabad', 'Peshawar', 'Quetta'];

export function WeatherWidget() {
  const { colors, typography, spacing, radii } = useTheme();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [city, setCity] = useState('');
  const [isLocal, setIsLocal] = useState(false);

  useEffect(() => {
    let isMounted = true;
    
    const loadWeather = async () => {
      try {
        setLoading(true);
        setError(false);
        
        let hasLocation = false;
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const location = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            });
            const data = await fetchWeatherForCoordinates(location.coords.latitude, location.coords.longitude);
            if (isMounted) {
              setWeather(data);
              setCity(data.name || 'Current Location');
              setIsLocal(true);
              hasLocation = true;
            }
          }
        } catch (locationErr) {
          console.log('Location fetch failed, falling back to random city.', locationErr);
        }

        if (!hasLocation) {
          // Fallback to random city
          const randomCity = CITIES[Math.floor(Math.random() * CITIES.length)];
          const data = await fetchWeatherForCity(randomCity);
          if (isMounted) {
            setWeather(data);
            setCity(randomCity);
            setIsLocal(false);
          }
        }
      } catch (err) {
        console.error('Weather fetching error:', err);
        if (isMounted) {
          setError(true);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadWeather();

    return () => {
      isMounted = false;
    };
  }, []);

  const containerStyle = [
    styles.container,
    { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, margin: spacing.md }
  ];

  if (loading) {
    return (
      <View style={[...containerStyle, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (error || !weather) {
    return (
      <View style={[...containerStyle, { justifyContent: 'center', flexDirection: 'row' }]}>
        <Ionicons name="cloud-offline-outline" size={20} color={colors.textSecondary} />
        <Text style={[typography.bodySmall, { color: colors.textSecondary, marginLeft: spacing.sm }]}>Weather unavailable</Text>
      </View>
    );
  }

  const getIcon = (condition: string): keyof typeof Ionicons.glyphMap => {
    const main = condition.toLowerCase();
    if (main.includes('clear')) return 'sunny-outline';
    if (main.includes('cloud')) return 'partly-sunny-outline';
    if (main.includes('rain') || main.includes('drizzle')) return 'rainy-outline';
    if (main.includes('snow')) return 'snow-outline';
    if (main.includes('thunder')) return 'thunderstorm-outline';
    return 'cloud-outline';
  };

  return (
    <View style={[...containerStyle, { flexDirection: 'row', justifyContent: 'space-between' }]}>
      <View style={{ flexDirection: 'column', justifyContent: 'center', flex: 1, paddingRight: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="location-outline" size={20} color={colors.primary} />
          <Text style={[typography.body, { color: colors.text, marginLeft: 4 }]} numberOfLines={1} ellipsizeMode="tail">
            {city}
          </Text>
        </View>
        <Text style={[typography.bodySmall, { color: colors.textSecondary, marginLeft: 24, marginTop: 2, fontSize: 10 }]}>
          {isLocal ? 'Local Weather' : 'Sample City'}
        </Text>
      </View>
      
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Ionicons 
          name={getIcon(weather.weather[0].main)} 
          size={24} 
          color={colors.text} 
          style={{ marginRight: 8 }}
        />
        <Text style={[typography.h3, { color: colors.text }]}>
          {Math.round(weather.main.temp)}°
        </Text>
        <Text style={[typography.bodySmall, { color: colors.textSecondary, marginLeft: 8 }]}>
          {weather.weather[0].main}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 70,
    borderWidth: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
});
