export const colors = {
  bg: '#F5F6F8',
  card: '#FFFFFF',
  ink: '#0B1020',
  muted: '#5B6478',
  line: '#E6E8EE',
  accent: '#4338CA',
  accentSoft: '#EEF0FF',
  accentBorder: '#D9DDFB',
  success: '#0B6B45',
  successSoft: '#E3F6EC',
  warning: '#8A5A00',
  warningSoft: '#FFF3D6',
  danger: '#E5484D',
  dark: '#0B1020',
  darkText: '#C3C8D6',
  darkTrack: '#2A3047',
  darkFill: '#818CF8',
  darkChip: '#1D2440',

  // Semantic / backward-compatible aliases
  successBg: '#E3F6EC',
  warningBg: '#FFF3D6',
  darkCard: '#0B1020',
  darkCardText: '#C3C8D6',
  progressTrack: '#2A3047',
  progressFill: '#818CF8',
} as const;

export type ColorToken = keyof typeof colors;

export const radius = {
  hero: 20,
  card: 16,
  small: 14,
  pill: 22,
} as const;

// Alias for plural consistency
export const radii = {
  hero: radius.hero,
  card: radius.card,
  small: radius.small,
  pill: radius.pill,
  chip: radius.pill,
} as const;

export type RadiusToken = keyof typeof radius;

export const spacing = {
  4: 4,
  8: 8,
  10: 10,
  12: 12,
  14: 14,
  16: 16,
  18: 18,
  20: 20,
  24: 24,
} as const;

export const layout = {
  screenPadding: 20,
  topInset: 56,
  tabBarHeight: 84,
  minTouchTarget: 44,
  buttonHeight: 52,
  iconStrokeWidth: 1.8,
} as const;
