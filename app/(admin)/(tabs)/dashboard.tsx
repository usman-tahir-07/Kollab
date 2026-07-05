import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Dimensions, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { PieChart, BarChart } from 'react-native-chart-kit';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Skeleton } from '@/components/Skeleton';
import { Ionicons } from '@expo/vector-icons';

import { supabase } from '@/services/supabase';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/useTheme';

const screenWidth = Dimensions.get('window').width;

export default function AdminDashboardScreen() {
  const { colors, typography, spacing, radii, isDark } = useTheme();
  const { signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [stats, setStats] = useState({
    totalStudents: 0,
    totalPosts: 0,
    pendingReports: 0,
    totalRevenue: 0,
  });

  const [topCategories, setTopCategories] = useState<{ name: string, count: number }[]>([]);
  const [trendingSkills, setTrendingSkills] = useState<{ skill_name: string, count: number }[]>([]);

  const fetchDashboardData = async () => {
    try {
      // Parallel requests for aggregate stats
      const [
        { count: studentsCount },
        { count: postsCount },
        { count: reportsCount },
        { data: revenueData },
        { data: catData },
        { data: skillData }
      ] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'STUDENT'),
        supabase.from('collaboration_posts').select('*', { count: 'exact', head: true }),
        supabase.from('reports').select('*', { count: 'exact', head: true }).eq('status', 'PENDING'),
        supabase.from('post_boosts').select('amount').eq('status', 'succeeded'),
        supabase.rpc('get_top_categories'),
        supabase.rpc('get_trending_skills')
      ]);

      const totalRevenue = revenueData?.reduce((acc, curr) => acc + (curr.amount || 0), 0) || 0;

      setStats({
        totalStudents: studentsCount || 0,
        totalPosts: postsCount || 0,
        pendingReports: reportsCount || 0,
        totalRevenue: totalRevenue,
      });

      if (catData) setTopCategories(catData);
      if (skillData) setTrendingSkills(skillData);

    } catch (error) {
      console.error('Error fetching admin dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <Animated.View entering={FadeIn} style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
        <View style={{ padding: spacing.md }}>
          <Text style={[typography.h1, { color: colors.text }]}>Admin Dashboard</Text>
        </View>
        <View style={{ padding: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <Skeleton height={100} style={{ flex: 1 }} />
            <Skeleton height={100} style={{ flex: 1 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: spacing.md }}>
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
    labels: trendingSkills.map(s => s.skill_name.substring(0, 10)),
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
      <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={[typography.h1, { color: colors.text }]}>Admin Dashboard</Text>
          <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>Platform overview & revenue</Text>
        </View>
        <TouchableOpacity 
          onPress={() => router.push('/settings')}
          style={{ padding: spacing.sm, backgroundColor: colors.surfaceElevated, borderRadius: radii.full, borderWidth: 1, borderColor: colors.border }}
        >
          <Ionicons name="settings-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Summary Cards */}
      <View style={[styles.statsRow, { paddingHorizontal: spacing.md }]}>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          <Ionicons name="people" size={24} color={colors.primary} />
          <Text style={[typography.h2, { color: colors.text, marginTop: spacing.sm }]}>{stats.totalStudents}</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Total Students</Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          <Ionicons name="layers" size={24} color={colors.secondary} />
          <Text style={[typography.h2, { color: colors.text, marginTop: spacing.sm }]}>{stats.totalPosts}</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Total Posts</Text>
        </View>
      </View>

      <View style={[styles.statsRow, { paddingHorizontal: spacing.md, marginTop: spacing.md }]}>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          <Ionicons name="flag" size={24} color="#F59E0B" />
          <Text style={[typography.h2, { color: colors.text, marginTop: spacing.sm }]}>{stats.pendingReports}</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Pending Reports</Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }]}>
          <Ionicons name="wallet" size={24} color={colors.success} />
          <Text style={[typography.h2, { color: colors.text, marginTop: spacing.sm }]}>Rs. {stats.totalRevenue.toLocaleString()}</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>Boost Revenue</Text>
        </View>
      </View>

      {/* Pie Chart: Top Categories */}
      <View style={{ marginTop: spacing.xl, paddingHorizontal: spacing.md }}>
        <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.md }]}>Global Category Distribution</Text>
        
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
        <Text style={[typography.h3, { color: colors.text, marginBottom: spacing.md }]}>Global Trending Skills</Text>
        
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
            <Text style={[typography.body, { color: colors.textSecondary }]}>No trending skills data yet</Text>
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
