import { describe, it } from 'node:test';
import assert from 'node:assert';
import { hasStopDeparted } from '../utils/stopTiming';

describe('hasStopDeparted time check', () => {
  // Assume server time is 09:30 AM in Asia/Kolkata
  // 2026-11-05T04:00:00Z corresponds to 09:30:00 IST (+05:30)
  const serverTimeAt0930 = new Date('2026-11-05T04:00:00Z');

  it('marks earlier stop as departed', () => {
    assert.strictEqual(hasStopDeparted('08:30:00', serverTimeAt0930), true);
    assert.strictEqual(hasStopDeparted('09:15', serverTimeAt0930), true);
  });

  it('marks future stop as not departed', () => {
    assert.strictEqual(hasStopDeparted('10:00:00', serverTimeAt0930), false);
    assert.strictEqual(hasStopDeparted('09:45', serverTimeAt0930), false);
  });

  it('marks exact current minute as not departed (currently boarding)', () => {
    assert.strictEqual(hasStopDeparted('09:30:00', serverTimeAt0930), false);
  });

  it('returns false for null or invalid time strings', () => {
    assert.strictEqual(hasStopDeparted(null, serverTimeAt0930), false);
    assert.strictEqual(hasStopDeparted('invalid', serverTimeAt0930), false);
  });
});
