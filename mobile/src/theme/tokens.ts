export const colors = {
  // Core Crimson-Obsidian F1 surfaces
  bg: '#0E1016',
  card: '#161822',
  cardElevated: '#1D202C',
  dock: '#21242E',
  ink: '#F8FAFC',
  white: '#FFFFFF',
  muted: '#8E94A8',
  line: '#262938',

  // Primary F1 Racing Red accents
  accent: '#FF1801',
  accentDeep: '#7A0A0C',
  accentGlow: '#B91C1C',
  accentSoft: 'rgba(255, 24, 1, 0.14)',
  accentBorder: 'rgba(255, 24, 1, 0.36)',

  // Status tokens tuned for high-contrast dark surfaces
  success: '#10D28E',
  successSoft: 'rgba(16, 210, 142, 0.14)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.14)',
  danger: '#FF3B30',
  dangerSoft: 'rgba(255, 59, 48, 0.15)',

  // Hero / Telemetry / Dark container tokens
  dark: '#141118',
  darkText: '#B4B9C9',
  darkTrack: '#262938',
  darkFill: '#FF1801',
  darkChip: '#1E212E',

  // Semantic / backward-compatible aliases
  successBg: 'rgba(16, 210, 142, 0.14)',
  warningBg: 'rgba(251, 191, 36, 0.14)',
  darkCard: '#141118',
  darkCardText: '#B4B9C9',
  progressTrack: '#262938',
  progressFill: '#FF1801',
} as const;

export type ColorToken = keyof typeof colors;

export const radius = {
  hero: 22,
  card: 16,
  small: 12,
  pill: 24,
  dock: 28,
} as const;

// Alias for plural consistency
export const radii = {
  hero: radius.hero,
  card: radius.card,
  small: radius.small,
  pill: radius.pill,
  chip: radius.pill,
  dock: radius.dock,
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
  topInset: 54,
  tabBarHeight: 94,
  minTouchTarget: 44,
  buttonHeight: 52,
  iconStrokeWidth: 1.8,
} as const;
