import test from 'node:test';
import assert from 'node:assert';
import {
  calculateClockOffset,
  getEstimatedServerTime,
  calculateSecondsRemaining,
  splitCountdown,
} from '../utils/countdownCalculations';

test('Clock Offset - calculates positive offset when phone clock is slow', () => {
  // Server is at 11:00:00, Phone is at 10:50:00 (10 minutes behind = +600,000 ms)
  const serverTime = '2026-11-05T05:30:00.000Z'; // 11:00 IST
  const phoneTime = new Date('2026-11-05T05:20:00.000Z'); // 10:50 IST

  const offset = calculateClockOffset(serverTime, phoneTime);
  assert.strictEqual(offset, 600000);

  // Estimated server time should correctly be 11:00 IST
  const estimated = getEstimatedServerTime(phoneTime, offset);
  assert.strictEqual(estimated.toISOString(), serverTime);
});

test('Clock Offset - calculates negative offset when phone clock is fast', () => {
  // Server is at 11:00:00, Phone is at 11:15:00 (15 minutes ahead = -900,000 ms)
  const serverTime = '2026-11-05T05:30:00.000Z';
  const phoneTime = new Date('2026-11-05T05:45:00.000Z');

  const offset = calculateClockOffset(serverTime, phoneTime);
  assert.strictEqual(offset, -900000);

  const estimated = getEstimatedServerTime(phoneTime, offset);
  assert.strictEqual(estimated.toISOString(), serverTime);
});

test('Countdown remaining - calculates exact seconds remaining with offset', () => {
  // Reveal at 11:00:00 IST
  const targetReveal = '2026-11-05T05:30:00.000Z';
  // Phone clock says 10:00:00 (wrong!), but offset tells us real server time is 10:58:30 (90 seconds left)
  const estimatedServerDate = new Date('2026-11-05T05:28:30.000Z');

  const remaining = calculateSecondsRemaining(targetReveal, estimatedServerDate);
  assert.strictEqual(remaining, 90);
});

test('Countdown remaining - clamps to 0 when past reveal time', () => {
  const targetReveal = '2026-11-05T05:30:00.000Z';
  const estimatedServerDate = new Date('2026-11-05T05:35:00.000Z'); // 5 mins past

  const remaining = calculateSecondsRemaining(targetReveal, estimatedServerDate);
  assert.strictEqual(remaining, 0);
});

test('Split countdown - formats into hours, minutes, seconds tiles', () => {
  // 1 hour, 42 minutes, 10 seconds = 3600 + 2520 + 10 = 6130 seconds
  const split = splitCountdown(6130);

  assert.strictEqual(split.hours, 1);
  assert.strictEqual(split.minutes, 42);
  assert.strictEqual(split.seconds, 10);
  assert.strictEqual(split.formattedHours, '01');
  assert.strictEqual(split.formattedMinutes, '42');
  assert.strictEqual(split.formattedSeconds, '10');
  assert.strictEqual(split.isUnlocked, false);
});

test('Split countdown - indicates unlocked when 0 seconds remaining', () => {
  const split = splitCountdown(0);

  assert.strictEqual(split.formattedHours, '00');
  assert.strictEqual(split.formattedMinutes, '00');
  assert.strictEqual(split.formattedSeconds, '00');
  assert.strictEqual(split.isUnlocked, true);
});
