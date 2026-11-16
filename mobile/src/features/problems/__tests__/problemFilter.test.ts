import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { ProblemStatement } from '../api/useProblemStatements';

function filterStatements(
  statements: ProblemStatement[],
  selectedTrack: string,
  searchQuery: string
): ProblemStatement[] {
  return statements.filter((item) => {
    if (selectedTrack !== 'all' && item.track !== selectedTrack) {
      return false;
    }
    if (searchQuery.trim().length > 0) {
      const query = searchQuery.toLowerCase().trim();
      const inTitle = item.title.toLowerCase().includes(query);
      const inCode = item.code.toLowerCase().includes(query);
      const inDesc = item.description.toLowerCase().includes(query);
      const inTrack = (item.track ?? '').toLowerCase().includes(query);
      return inTitle || inCode || inDesc || inTrack;
    }
    return true;
  });
}

describe('Problem Statements filtering logic', () => {
  const mockStatements: ProblemStatement[] = [
    {
      id: '1',
      code: 'P01',
      title: 'Decentralized Identity Verification',
      description: 'Build a verifiable credentials system for college credentials.',
      track: 'Web3 & Blockchain',
      reveal_at: '2026-11-05T11:00:00Z',
      is_published: true,
      reveal_notified: false,
      created_at: '2026-11-05T08:00:00Z',
    },
    {
      id: '2',
      code: 'P02',
      title: 'Real-time Autonomous Drone Navigation',
      description: 'Computer vision pipeline for GPS-denied environments.',
      track: 'AI / ML',
      reveal_at: '2026-11-05T11:00:00Z',
      is_published: true,
      reveal_notified: false,
      created_at: '2026-11-05T08:00:00Z',
    },
    {
      id: '3',
      code: 'P03',
      title: 'Campus Sustainability Tracker',
      description: 'IoT energy sensor monitoring and anomaly alerts.',
      track: 'IoT & Smart Cities',
      reveal_at: '2026-11-05T11:00:00Z',
      is_published: true,
      reveal_notified: false,
      created_at: '2026-11-05T08:00:00Z',
    },
  ];

  it('returns all statements when track is all and query is empty', () => {
    const res = filterStatements(mockStatements, 'all', '');
    assert.strictEqual(res.length, 3);
  });

  it('filters by selected track', () => {
    const res = filterStatements(mockStatements, 'AI / ML', '');
    assert.strictEqual(res.length, 1);
    assert.strictEqual(res[0].code, 'P02');
  });

  it('filters by code search case-insensitively', () => {
    const res = filterStatements(mockStatements, 'all', 'p01');
    assert.strictEqual(res.length, 1);
    assert.strictEqual(res[0].code, 'P01');
  });

  it('filters by keyword in description', () => {
    const res = filterStatements(mockStatements, 'all', 'computer vision');
    assert.strictEqual(res.length, 1);
    assert.strictEqual(res[0].code, 'P02');
  });

  it('combines track and query filter simultaneously', () => {
    const res = filterStatements(mockStatements, 'AI / ML', 'credentials');
    assert.strictEqual(res.length, 0);
  });
});
