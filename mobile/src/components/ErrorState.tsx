import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from 'react-native';
import { colors, spacing, typography, radius } from '@/theme';
import { AlertCircleIcon, RefreshIcon } from './icons';
import { Button } from './Button';

export interface ErrorStateProps {
  message?: string;
  title?: string;
  onRetry?: () => void | Promise<unknown>;
  retryLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function ErrorState({
  message = 'Failed to load content. Please check your connection and try again.',
  title = 'Something went wrong',
  onRetry,
  retryLabel = 'Try Again',
  style,
  testID,
}: ErrorStateProps) {
  return (
    <View style={[styles.container, style]} testID={testID}>
      <View style={styles.iconCircle}>
        <AlertCircleIcon size={32} color={colors.danger} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry && (
        <Button
          title={retryLabel}
          onPress={() => {
            void onRetry();
          }}
          variant="secondary"
          icon={<RefreshIcon size={18} color={colors.accent} />}
          style={styles.retryButton}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing[24],
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[16],
  },
  title: {
    ...typography.cardTitle,
    color: colors.ink,
    textAlign: 'center',
    marginBottom: spacing[4],
  },
  message: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    maxWidth: 280,
  },
  retryButton: {
    marginTop: spacing[16],
  },
});
