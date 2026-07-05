import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Dimensions, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PieChart, BarChart } from 'react-native-chart-kit';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Skeleton } from '@/components/Skeleton';
import { Ionicons } from '@expo/vector-icons';

import { supabase } from '@/services/supabase';
import { useTheme } from '@/hooks/useTheme';

const screenWidth = Dimensions.get('window').width;

export default function AnalyticsScreen() {
  const { colors, typography, spacing, radii, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [summary, setSummary] = useState({ activeStudents: 0, openCollabs: 0 });
  const [topCategories, setTopCategories] = useState<{ name: string, count: number }[]>([]);
  const [trendingSkills, setTrendingSkills] = useState<{ skill_name: string, count: number }[]>([]);

  const fetchAnalytics = async () => {
    try {
      // Fetch Summary
      const { data: summaryData, error: summaryError } = await supabase.rpc('get_analytics_summary');
      if (!summaryError && summaryData) {
        setSummary({
          activeStudents: summaryData.total_active_students || 0,
          openCollabs: summaryData.total_open_collaborations || 0,
        });
      }

      // Fetch Top Categories
      const { data: catData, error: catError } = await supabase.rpc('get_top_categories');
      if (!catError && catData) {
        setTopCategories(catData);
      }

      // Fetch Trending Skills
      const { data: skillData, error: skillError } = await supabase.rpc('get_trending_skills');
      if (!skillError && skillData) {
        setTrendingSkills(skillData);
      }
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
        <View style={{ padding: spacing.md }}>
          <Text style={[typography.h1, { color: colors.text }]}>Analytics</Text>
        </View>
        <View style={{ padding: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <Skeleton height={100} style={{ flex: 1 }} />
            <Skeleton height={100} style={{ flex: 1 }} />
          </View>
          <Skeleton height={220} style={{ marginTop: spacing.xl }} />
          <Skeleton height={240} style={{ marginTop: spacing.xl }} />
        </View>
      </Animated.View>
    );
  }

  // Generate pie chart data
  const pieColors = [
    colors.primary, 
    colors.secondary, 
    colors.success, 
    '#F59E0B', 
    '#8B5CF6'
  ];
  
  const pieChartData = topCategories.map((cat, index) => ({
    name: cat.name,
    population: Number(cat.count),
    color: pieColors[index % pieColors.length],
    legendFontColor: colors.textSecondary,
    legendFontSize: 12,
  }));

  // Generate bar chart data
  const barChartData = {
    labels: trendingSkills.map(s => s.skill_name.substring(0, 10)), // Truncate long names
    datasets: [
      {
        data: trendingSkills.length > 0 ? trendingSkills.map(s => Number(s.count)) : [0]
      }
    ]
  };

  const chartConfig = {
    backgroundColor: colors.surface,
    backgroundGradientFrom: colors.surface,
    backgroundGradientTo: colors.surface,
    decimalPlaces: 0,
    color: (opacity = 1) => isDark ? `rgba(255, 255, 255, ${opacity})` : `rgba(0, 0, 0, ${opacity})`,
    labelColor: (opacity = 1) => colors.textSecondary,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: '6',
      strokeWidth: '2',
      stroke: colors.primary
    },
    barPercentage: 0.6,
  };

  return (
    <Animated.ScrollView 
      entering={FadeIn}
      style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 90 + spacing.xxl }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
        <Text style={[typography.h1, { color: colors.text }]}>Analytics Dashboard</Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>Platform usage and trends</Text>
      </View>

      {/* Summary Cards */}
      <View style={[styles.statsRow, { paddingHorizontal: spacing.md }]}>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          <Ionicons name="people" size={24} color={colors.primary} />
          <Text style={[typography.h2, { color: colors.text, marginTop: spacing.sm }]}>{summary.activeStudents}</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Active Students</Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          <Ionicons name="folder-open" size={24} color={colors.secondary} />
          <Text style={[typography.h2, { color: colors.text, marginTop: spacing.sm }]}>{summary.openCollabs}</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Open Collaborations</Text>
        </View>
      </View>

      {/* Pie Chart: Top Categories */}
      <View style={{ marginTop: spacing.xl, paddingHorizontal: spacing.md }}>
        <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.md }]}>Top Categories</Text>
        
        {pieChartData.length > 0 ? (
          <View style={[styles.chartContainer, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
            <PieChart
              data={pieChartData}
              width={screenWidth - spacing.md * 2 - 32} // padding adjustments
              height={220}
              chartConfig={chartConfig}
              accessor={"population"}
              backgroundColor={"transparent"}
              paddingLeft={"15"}
              absolute
            />
          </View>
        ) : (
          <View style={[styles.emptyChart, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
            <Text style={[typography.body, { color: colors.textSecondary }]}>No categories data yet</Text>
          </View>
        )}
      </View>

      {/* Bar Chart: Trending Skills */}
      <View style={{ marginTop: spacing.xl, paddingHorizontal: spacing.md }}>
        <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.md }]}>Trending Skills (This Month)</Text>
        
        {trendingSkills.length > 0 ? (
          <View style={[styles.chartContainer, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
            <BarChart
              data={barChartData}
              width={screenWidth - spacing.md * 2 - 32}
              height={240}
              yAxisLabel=""
              yAxisSuffix=""
              chartConfig={{
                ...chartConfig,
                fillShadowGradientFrom: colors.primary,
                fillShadowGradientTo: colors.primary,
                fillShadowGradientFromOpacity: 1,
                fillShadowGradientToOpacity: 0.6,
              }}
              style={{
                marginVertical: 8,
                borderRadius: radii.lg
              }}
              showValuesOnTopOfBars
              fromZero
            />
          </View>
        ) : (
          <View style={[styles.emptyChart, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
            <Text style={[typography.body, { color: colors.textSecondary }]}>No trending skills this month</Text>
          </View>
        )}
      </View>

    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderWidth: 1,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  chartContainer: {
    padding: 16,
    borderWidth: 1,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden'
  },
  emptyChart: {
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
  }
});
