import * as Sentry from '@sentry/nextjs';

const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || '';

// Regexes to scrub personal data
const EMAIL_REGEX = /[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/gi;
const PHONE_REGEX = /(\+?\d{1,4}[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}/gi;
const SECRET_REGEX = /(password|token|secret|authorization|key)/i;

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
    const scrubbed: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_REGEX.test(k)) {
        scrubbed[k] = '[SCRUBBED_SECRET]';
      } else {
        scrubbed[k] = scrubPii(v);
      }
    }
    return scrubbed;
  }
  return value;
}

export function initWebSentry() {
  if (!SENTRY_DSN) return;

  Sentry.init({
    dsn: SENTRY_DSN,
    tracesSampleRate: 0.1,
    beforeSend(event) {
      if (event.request?.headers) {
        delete event.request.headers['authorization'];
        delete event.request.headers['cookie'];
      }
      if (event.user) {
        delete event.user.email;
        delete event.user.ip_address;
        delete event.user.username;
      }
      if (event.breadcrumbs) {
        event.breadcrumbs = event.breadcrumbs.map((b) => ({
          ...b,
          message: b.message ? String(scrubPii(b.message)) : undefined,
          data: b.data ? (scrubPii(b.data) as Record<string, unknown>) : undefined,
        }));
      }
      return event;
    },
  });
}

export function tagWebContext(tags: { role?: string; screen?: string }) {
  if (tags.role) Sentry.setTag('user.role', tags.role);
  if (tags.screen) Sentry.setTag('screen.current', tags.screen);
}

export function captureWebException(error: unknown, context?: Record<string, unknown>) {
  if (process.env.NODE_ENV === 'development') {
    console.error('[Sentry Web Capture]', error, context);
  }
  Sentry.captureException(error, {
    extra: context ? (scrubPii(context) as Record<string, unknown>) : undefined,
  });
}
