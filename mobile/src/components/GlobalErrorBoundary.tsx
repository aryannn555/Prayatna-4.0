import React, { Component, ErrorInfo, ReactNode } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { colors, radius, spacing } from '@/theme';
import { captureMobileException } from '@/lib/sentry';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  copied: boolean;
}

export class GlobalErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      copied: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo });
    captureMobileException(error, {
      componentStack: errorInfo.componentStack,
    });
  }

  handleRestart = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      copied: false,
    });
  };

  handleCopyDiagnostics = async (): Promise<void> => {
    const { error, errorInfo } = this.state;
    const diagnostics = {
      app: 'Prayatna Companion',
      version: Constants.expoConfig?.version || '1.0.0',
      timestamp: new Date().toISOString(),
      platform: `${Platform.OS} ${Platform.Version}`,
      errorMessage: error?.message || 'Unknown error',
      errorStack: error?.stack?.split('\n').slice(0, 5).join('\n') || '',
      componentStack: errorInfo?.componentStack?.split('\n').slice(0, 5).join('\n') || '',
    };

    const textPayload = `--- PRAYATNA COMPANION ERROR DIAGNOSTICS ---
App: ${diagnostics.app} v${diagnostics.version}
Time: ${diagnostics.timestamp}
Platform: ${diagnostics.platform}
Error: ${diagnostics.errorMessage}
Stack:
${diagnostics.errorStack}
Component Stack:
${diagnostics.componentStack}
---------------------------------------------`;

    await Clipboard.setStringAsync(textPayload);
    this.setState({ copied: true });
    setTimeout(() => {
      this.setState({ copied: false });
    }, 3000);
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <ScrollView
            contentContainerStyle={styles.contentContainer}
            bounces={false}
          >
            {/* Header badge */}
            <View style={styles.iconCircle}>
              <Text style={styles.iconText}>!</Text>
            </View>

            <Text style={styles.eyebrow}>SOMETHING WENT WRONG</Text>
            <Text style={styles.title}>The app ran into an issue</Text>

            <Text style={styles.description}>
              We have captured this error. Your offline saved data and cached schedule are preserved safely.
            </Text>

            {/* Error box */}
            <View style={styles.errorBox}>
              <Text style={styles.errorText} numberOfLines={3}>
                {this.state.error?.message || 'An unexpected runtime error occurred.'}
              </Text>
            </View>

            {/* Actions */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.primaryButton}
                activeOpacity={0.8}
                onPress={this.handleRestart}
                accessibilityRole="button"
                accessibilityLabel="Try reloading the screen"
              >
                <Text style={styles.primaryButtonText}>Reload Screen</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                activeOpacity={0.8}
                onPress={this.handleCopyDiagnostics}
                accessibilityRole="button"
                accessibilityLabel="Copy error diagnostics to clipboard"
              >
                <Text style={styles.secondaryButtonText}>
                  {this.state.copied ? 'Diagnostics Copied!' : 'Copy Diagnostics Report'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.footerText}>
              AITR ACM Student Chapter — Prayatna 4.0
            </Text>
          </ScrollView>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  contentContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 56,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing[16],
  },
  iconText: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.danger,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accent,
    letterSpacing: 1.2,
    marginBottom: spacing[8],
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.ink,
    textAlign: 'center',
    marginBottom: spacing[8],
  },
  description: {
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing[20],
    maxWidth: 320,
  },
  errorBox: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing[14],
    marginBottom: spacing[24],
  },
  errorText: {
    fontSize: 12,
    color: colors.muted,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    lineHeight: 16,
  },
  actions: {
    width: '100%',
    maxWidth: 340,
    gap: spacing[10],
  },
  primaryButton: {
    height: 48,
    backgroundColor: colors.accent,
    borderRadius: radius.small,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryButton: {
    height: 48,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.small,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  footerText: {
    fontSize: 11,
    color: colors.muted,
    marginTop: spacing[24],
  },
});
