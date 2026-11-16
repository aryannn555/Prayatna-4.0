/**
 * Pure countdown and server clock synchronization calculations.
 * Ensures countdown accuracy regardless of client device clock drifts.
 */

export interface SplitCountdown {
  hours: number;
  minutes: number;
  seconds: number;
  formattedHours: string;
  formattedMinutes: string;
  formattedSeconds: string;
  isUnlocked: boolean;
}

/**
 * Calculates time offset between Supabase server time and local phone clock.
 * Positive offset means phone clock is behind server; negative means ahead.
 */
export function calculateClockOffset(serverIsoString: string, phoneDate: Date): number {
  const serverMs = new Date(serverIsoString).getTime();
  const phoneMs = phoneDate.getTime();
  return serverMs - phoneMs;
}

/**
 * Returns current server time estimate given local phone time and offset.
 */
export function getEstimatedServerTime(phoneDate: Date, offsetMs: number): Date {
  return new Date(phoneDate.getTime() + offsetMs);
}

/**
 * Calculates remaining seconds until target reveal time using estimated server time.
 */
export function calculateSecondsRemaining(targetIsoString: string, estimatedServerDate: Date): number {
  const targetMs = new Date(targetIsoString).getTime();
  const serverMs = estimatedServerDate.getTime();
  return Math.max(0, Math.floor((targetMs - serverMs) / 1000));
}

/**
 * Splits total countdown seconds into hours, minutes, seconds components.
 */
export function splitCountdown(totalSeconds: number): SplitCountdown {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSec / 3600);
  const minutes = Math.floor((safeSec % 3600) / 60);
  const seconds = safeSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    hours,
    minutes,
    seconds,
    formattedHours: pad(hours),
    formattedMinutes: pad(minutes),
    formattedSeconds: pad(seconds),
    isUnlocked: safeSec <= 0,
  };
}
