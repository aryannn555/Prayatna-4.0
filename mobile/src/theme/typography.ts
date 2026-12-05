import { colors } from './tokens';

export const fontFamilies = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  racing: 'Michroma_400Regular',
} as const;

export const typography = {
  eyebrow: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.4,
    textTransform: 'uppercase' as const,
    color: colors.accent,
  },
  screenTitle: {
    fontFamily: fontFamilies.racing,
    fontSize: 21,
    lineHeight: 28,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  screenSubtitleLight: {
    fontFamily: fontFamilies.regular,
    fontSize: 20,
    lineHeight: 28,
    color: colors.darkText,
  },
  racingStat: {
    fontFamily: fontFamilies.racing,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.2,
    color: colors.white,
  },
  racingStatSm: {
    fontFamily: fontFamilies.racing,
    fontSize: 14,
    lineHeight: 20,
    color: colors.white,
  },
  sectionLabel: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 1.1,
    textTransform: 'uppercase' as const,
    color: colors.muted,
  },
  cardTitle: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  body: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  bodyMedium: {
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  captionMedium: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.muted,
  },
  bigNumber: {
    fontFamily: fontFamilies.racing,
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  bigNumberLarge: {
    fontFamily: fontFamilies.racing,
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.3,
    color: colors.ink,
  },

  // Headings & aliases
  h1: {
    fontFamily: fontFamilies.racing,
    fontSize: 24,
    lineHeight: 32,
    color: colors.ink,
  },
  h2: {
    fontFamily: fontFamilies.racing,
    fontSize: 20,
    lineHeight: 28,
    color: colors.ink,
  },
  h3: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
  },
  button: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.white,
  },
} as const;

export type TypographyVariant = keyof typeof typography;
