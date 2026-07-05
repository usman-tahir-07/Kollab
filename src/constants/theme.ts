export const ThemeColors = {
  light: {
    background: '#F3F4F6', // Slightly cooler light gray
    surface: '#FFFFFF', // Solid white cards
    surfaceElevated: '#FFFFFF',
    text: '#111827',
    textSecondary: '#6B7280',
    primary: '#4F46E5', // Indigo/Blue
    primarySoft: 'rgba(79, 70, 229, 0.1)',
    secondary: '#8B5CF6', // Purple
    border: '#E5E7EB', // Solid light border
    error: '#EF4444',
    success: '#10B981',
    // glassmorphism shadow
    shadow: 'rgba(0, 0, 0, 0.05)',
  },
  dark: {
    background: '#111827',
    surface: '#1F2937', // Solid dark cards
    surfaceElevated: '#374151',
    text: '#F9FAFB',
    textSecondary: '#9CA3AF',
    primary: '#6366F1',
    primarySoft: 'rgba(99, 102, 241, 0.15)',
    secondary: '#A78BFA',
    border: '#374151', // Solid dark border
    error: '#F87171',
    success: '#34D399',
    shadow: 'rgba(0, 0, 0, 0.2)',
  }
};

export const BottomTabInset = 90;
export const MaxContentWidth = 960;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const Radii = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  full: 9999,
};

export const Typography = {
  h1: { fontSize: 32, fontWeight: '700' as const },
  h2: { fontSize: 24, fontWeight: '700' as const },
  h3: { fontSize: 20, fontWeight: '600' as const },
  bodyLarge: { fontSize: 18, fontWeight: '400' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  bodySmall: { fontSize: 14, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
};
