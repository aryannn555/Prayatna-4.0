/**
 * Pure date and time calculations for bus stop timings and departure states.
 */

/**
 * Checks if a stop has already departed using server-synced current time.
 */
export function hasStopDeparted(
  departsAtTime: string | null,
  currentServerTime: Date
): boolean {
  if (!departsAtTime) return false;

  const parts = departsAtTime.split(':');
  if (parts.length < 2) return false;

  const stopHours = parseInt(parts[0], 10);
  const stopMinutes = parseInt(parts[1], 10);
  if (isNaN(stopHours) || isNaN(stopMinutes)) return false;

  // Server time in Asia/Kolkata
  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  });

  const partsFormatted = formatter.formatToParts(currentServerTime);
  const currentHours = parseInt(
    partsFormatted.find((p) => p.type === 'hour')?.value ?? '0',
    10
  );
  const currentMinutes = parseInt(
    partsFormatted.find((p) => p.type === 'minute')?.value ?? '0',
    10
  );

  const stopTotalMin = stopHours * 60 + stopMinutes;
  const currentTotalMin = currentHours * 60 + currentMinutes;

  return currentTotalMin > stopTotalMin;
}
