import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { colors, spacing, typography, layout } from '@/theme';
import { CrimsonDivider } from './CrimsonDivider';

export interface RowProps {
  title: string | React.ReactNode;
  subtitle?: string | React.ReactNode;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  onPress?: () => void;
  showDivider?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

export function Row({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  showDivider = false,
  style,
  testID,
  accessibilityLabel,
}: RowProps) {
  const content = (
    <View style={[styles.contentRow, style]}>
      {leading && <View style={styles.leadingContainer}>{leading}</View>}
      <View style={styles.textContainer}>
        {typeof title === 'string' ? (
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        ) : (
          title
        )}
        {subtitle &&
          (typeof subtitle === 'string' ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : (
            subtitle
          ))}
      </View>
      {trailing && <View style={styles.trailingContainer}>{trailing}</View>}
    </View>
  );

  return (
    <View testID={testID} style={styles.wrapper}>
      {onPress ? (
        <TouchableOpacity
          onPress={onPress}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={
            accessibilityLabel ??
            (typeof title === 'string' ? title : undefined)
          }
        >
          {content}
        </TouchableOpacity>
      ) : (
        content
      )}
      {showDivider && <CrimsonDivider />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  contentRow: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[12],
    gap: spacing[12],
  },
  leadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    ...typography.cardTitle,
    color: colors.ink,
  },
  subtitle: {
    ...typography.caption,
    color: colors.muted,
    marginTop: spacing[4],
  },
  trailingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    width: '100%',
  },
});
