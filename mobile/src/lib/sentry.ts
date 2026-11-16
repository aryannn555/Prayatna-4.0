import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || '';

// Scrubbing rules to strictly prevent logging Personal Identifiable Information (PII)
const EMAIL_REGEX = /[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/gi;
const PHONE_REGEX = /(\+?\d{1,4}[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}/gi;
const PASSWORD_FIELD_REGEX = /(password|pwd|secret|token|authorization|key)/i;

function scrubPii(value: unknown): unknown {
  if (typeof value === 'string') {
    return value
      .replace(EMAIL_REGEX, '[SCRUBBED_EMAIL]')
      .replace(PHONE_REGEX, '[SCRUBBED_PHONE]');
  }
  if (Array.isArray(value)) {
    return value.map(scrubPii);
  }
  if (value && typeof value === 'object') {
    const scrubbedObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (PASSWORD_FIELD_REGEX.test(k)) {
        scrubbedObj[k] = '[SCRUBBED_SECRET]';
      } else {
        scrubbedObj[k] = scrubPii(v);
      }
    }
    return scrubbedObj;
  }
  return value;
}

export function initMobileSentry() {
  if (!SENTRY_DSN) {
    return;
  }

  Sentry.init({
    dsn: SENTRY_DSN,
    debug: false,
    environment: process.env.NODE_ENV || 'production',
    release: `prayatna-companion@${Constants.expoConfig?.version || '1.0.0'}`,
    dist: Platform.OS === 'android' ? 'android' : 'ios',
    enableAutoSessionTracking: true,
    tracesSampleRate: 0.2, // 20% sample rate for performance monitoring
    beforeSend(event) {
      // Deep-scrub event data before dispatch
      if (event.breadcrumbs) {
        event.breadcrumbs = event.breadcrumbs.map((b) => ({
          ...b,
          message: b.message ? String(scrubPii(b.message)) : undefined,
          data: b.data ? (scrubPii(b.data) as Record<string, unknown>) : undefined,
        }));
      }

      if (event.request) {
        delete event.request.cookies;
        if (event.request.headers) {
          delete event.request.headers['authorization'];
          delete event.request.headers['cookie'];
        }
      }

      // Remove any IP address or PII user fields
      if (event.user) {
        delete event.user.email;
        delete event.user.username;
        delete event.user.ip_address;
      }

      return event;
    },
  });
}

export function tagSentryContext(tags: { role?: string; screen?: string }) {
  if (tags.role) {
    Sentry.setTag('user.role', tags.role);
  }
  if (tags.screen) {
    Sentry.setTag('screen.current', tags.screen);
  }
}

export function captureMobileException(error: unknown, context?: Record<string, unknown>) {
  if (__DEV__) {
    console.error('[Sentry Mobile Capture]', error, context);
  }
  Sentry.captureException(error, {
    extra: context ? (scrubPii(context) as Record<string, unknown>) : undefined,
  });
}

export { Sentry };
