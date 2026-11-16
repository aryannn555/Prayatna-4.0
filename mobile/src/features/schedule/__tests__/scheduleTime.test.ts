import test from 'node:test';
import assert from 'node:assert';
import {
  formatTime24,
  formatTimeRange,
  formatCountdownClock,
  formatHumanDuration,
  getNowAndNext,
  type EventTimeItem,
} from '../../../lib/time';

const mockEvents: EventTimeItem[] = [
  {
    id: '1',
    title: 'Opening Ceremony',
    starts_at: '2026-11-05T04:00:00Z', // 09:30 IST
    ends_at: '2026-11-05T05:00:00Z',   // 10:30 IST
    location: 'Auditorium',
  },
  {
    id: '2',
    title: 'Hacking Begins',
    starts_at: '2026-11-05T05:30:00Z', // 11:00 IST
    ends_at: '2026-11-05T08:00:00Z',   // 13:30 IST
    location: 'Hacking Arena',
  },
  {
    id: '3',
    title: 'Lunch Break',
    starts_at: '2026-11-05T08:00:00Z', // 13:30 IST
    ends_at: '2026-11-05T09:00:00Z',   // 14:30 IST
    location: 'Cafeteria',
  },
];

test('Time formatting - 24-hour Asia/Kolkata clock', () => {
  // 04:00 UTC is 09:30 IST
  const formatted = formatTime24('2026-11-05T04:00:00Z');
  assert.strictEqual(formatted, '09:30');
});

test('Time range formatting - correct range format', () => {
  const range = formatTimeRange('2026-11-05T04:00:00Z', '2026-11-05T05:00:00Z');
  assert.strictEqual(range, '09:30 - 10:30');
});

test('Countdown clock formatting - HH:MM:SS', () => {
  assert.strictEqual(formatCountdownClock(42), '00:00:42');
  assert.strictEqual(formatCountdownClock(125), '00:02:05');
  assert.strictEqual(formatCountdownClock(3665), '01:01:05');
});

test('Human duration formatting', () => {
  assert.strictEqual(formatHumanDuration(42), '42m');
  assert.strictEqual(formatHumanDuration(102), '1h 42m');
});

test('getNowAndNext - currently active event with progress', () => {
  // Time at 10:00 IST (halfway through 09:30 - 10:30 event)
  const now = new Date('2026-11-05T04:30:00Z');
  const res = getNowAndNext(mockEvents, now);

  assert.ok(res.current);
  assert.strictEqual(res.current.title, 'Opening Ceremony');
  assert.strictEqual(res.progress, 50);
  assert.strictEqual(res.minutesLeft, 30);
  assert.strictEqual(res.next.length, 2);
  assert.strictEqual(res.next[0].title, 'Hacking Begins');
  assert.strictEqual(res.isEventOver, false);
});

test('getNowAndNext - in-between events shows upcoming event and startsInMinutes', () => {
  // Time at 10:45 IST (between 10:30 and 11:00)
  const now = new Date('2026-11-05T05:15:00Z');
  const res = getNowAndNext(mockEvents, now);

  assert.strictEqual(res.current, null);
  assert.strictEqual(res.next.length, 2);
  assert.strictEqual(res.next[0].title, 'Hacking Begins');
  assert.strictEqual(res.startsInMinutes, 15);
  assert.strictEqual(res.isEventOver, false);
});

test('getNowAndNext - all events completed', () => {
  // Time at 16:00 IST (after 14:30)
  const now = new Date('2026-11-05T10:30:00Z');
  const res = getNowAndNext(mockEvents, now);

  assert.strictEqual(res.current, null);
  assert.strictEqual(res.next.length, 0);
  assert.strictEqual(res.isEventOver, true);
});
