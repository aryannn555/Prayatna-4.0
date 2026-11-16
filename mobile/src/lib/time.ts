/**
 * Time utility functions for Prayatna Companion.
 * All formatting uses Asia/Kolkata time zone and 24-hour clock.
 */

const TIME_ZONE = 'Asia/Kolkata';

export interface EventTimeItem {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  location?: string | null;
  day?: number;
  kind?: string;
  [key: string]: unknown;
}

export interface NowAndNextResult<T extends EventTimeItem> {
  current: T | null;
  next: T[];
  progress: number; // 0 - 100
  minutesLeft: number;
  isEventOver: boolean;
  startsInMinutes?: number;
}

/**
 * Format ISO time to 24-hour clock HH:mm in Asia/Kolkata
 * Example: "14:30"
 */
export function formatTime24(isoString: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return '--:--';
  }
}

/**
 * Format ISO date to "DD MMM" in Asia/Kolkata
 * Example: "05 Nov"
 */
export function formatDateKolkata(isoString: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: TIME_ZONE,
      day: '2-digit',
      month: 'short',
    }).format(date);
  } catch {
    return '';
  }
}

/**
 * Format time range e.g. "09:30 - 10:30"
 */
export function formatTimeRange(startIso: string, endIso: string): string {
  return `${formatTime24(startIso)} - ${formatTime24(endIso)}`;
}

/**
 * Format countdown seconds into HH:MM:SS
 * Example: "00:42:10"
 */
export function formatCountdownClock(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safeSeconds / 3600);
  const m = Math.floor((safeSeconds % 3600) / 60);
  const s = safeSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/**
 * Format minutes into readable human duration
 * Examples: "1h 42m", "42m", "0m"
 */
export function formatHumanDuration(minutes: number): string {
  const safeMinutes = Math.max(0, Math.floor(minutes));
  const h = Math.floor(safeMinutes / 60);
  const m = safeMinutes % 60;

  if (h > 0) {
    return `${h}h ${m}m`;
  }
  return `${m}m`;
}

/**
 * Relative time ago formatting e.g. "5m ago", "2h ago", "yesterday"
 */
export function formatTimeAgo(isoString: string, now: Date = new Date()): string {
  try {
    const diffMs = now.getTime() - new Date(isoString).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDay === 1) return 'Yesterday';
    return `${diffDay}d ago`;
  } catch {
    return '';
  }
}

/**
 * Pure function to determine currently running event, upcoming events,
 * and percentage progress based on timeline order.
 */
export function getNowAndNext<T extends EventTimeItem>(
  events: T[],
  now: Date
): NowAndNextResult<T> {
  if (!events || events.length === 0) {
    return {
      current: null,
      next: [],
      progress: 0,
      minutesLeft: 0,
      isEventOver: true,
    };
  }

  // Sort by starts_at ascending
  const sorted = [...events].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
  );

  const nowMs = now.getTime();

  // Find currently active event
  const current =
    sorted.find((ev) => {
      const s = new Date(ev.starts_at).getTime();
      const e = new Date(ev.ends_at).getTime();
      return nowMs >= s && nowMs <= e;
    }) ?? null;

  // Upcoming events that start after now
  const next = sorted
    .filter((ev) => new Date(ev.starts_at).getTime() > nowMs)
    .slice(0, 2);

  // If current event exists, compute progress & minutesLeft
  if (current) {
    const s = new Date(current.starts_at).getTime();
    const e = new Date(current.ends_at).getTime();
    const totalDuration = Math.max(e - s, 1);
    const elapsed = Math.max(nowMs - s, 0);

    const progress = Math.min(100, Math.max(0, Math.round((elapsed / totalDuration) * 100)));
    const minutesLeft = Math.max(0, Math.ceil((e - nowMs) / 60000));

    return {
      current,
      next,
      progress,
      minutesLeft,
      isEventOver: false,
    };
  }

  // If nothing is running: check if all events have ended
  const lastEvent = sorted[sorted.length - 1];
  const lastEndMs = new Date(lastEvent.ends_at).getTime();
  const isEventOver = nowMs > lastEndMs;

  let startsInMinutes = 0;
  if (!isEventOver && next.length > 0) {
    const nextStartMs = new Date(next[0].starts_at).getTime();
    startsInMinutes = Math.max(0, Math.ceil((nextStartMs - nowMs) / 60000));
  }

  return {
    current: null,
    next,
    progress: 0,
    minutesLeft: startsInMinutes,
    startsInMinutes,
    isEventOver,
  };
}
