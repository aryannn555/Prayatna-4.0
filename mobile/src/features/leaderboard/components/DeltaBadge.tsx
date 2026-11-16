import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

export interface DeltaBadgeProps {
  delta: number;
}

export function DeltaBadge({ delta }: DeltaBadgeProps) {
  if (delta === 0) {
    return (
      <View style={styles.neutralContainer}>
        <Text style={styles.neutralText}>—</Text>
      </View>
    );
  }

  const isUp = delta > 0;

  return (
    <View style={[styles.base, isUp ? styles.upContainer : styles.downContainer]}>
      <Text style={[styles.text, isUp ? styles.upText : styles.downText]}>
        {isUp ? `▲ +${delta}` : `▼ ${delta}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: spacing[8],
    paddingVertical: 2,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upContainer: {
    backgroundColor: colors.successSoft,
  },
  downContainer: {
    backgroundColor: colors.warningSoft,
  },
  neutralContainer: {
    paddingHorizontal: spacing[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...typography.captionMedium,
    fontSize: 10,
    lineHeight: 13,
  },
  upText: {
    color: colors.success,
  },
  downText: {
    color: colors.danger,
  },
  neutralText: {
    ...typography.caption,
    color: colors.muted,
    fontSize: 11,
  },
});
