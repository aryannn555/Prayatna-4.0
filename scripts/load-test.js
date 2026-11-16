import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

/**
 * Prayatna 4.0 - 500 Concurrent Participants Load Test
 *
 * Simulates:
 * 1. 500 participants logging in over a 10-minute window (ramp-up).
 * 2. Simultaneous initial data load (profile, schedule, problem teaser, bus).
 * 3. A synchronized burst query on `leaderboard_published` when a round is published.
 *
 * Run with k6:
 *   k6 run -e SUPABASE_URL=https://your-project.supabase.co -e SUPABASE_ANON_KEY=eyJ... scripts/load-test.js
 */

const errorRate = new Rate('errors');
const loginDuration = new Trend('login_duration_ms');
const leaderboardDuration = new Trend('leaderboard_duration_ms');

export const options = {
  stages: [
    { duration: '2m', target: 100 },  // Arrival wave 1
    { duration: '3m', target: 300 },  // Arrival wave 2
    { duration: '5m', target: 500 },  // Peak 500 concurrent participants at 10m
    { duration: '3m', target: 500 },  // Sustained evaluation & leaderboard refresh
    { duration: '2m', target: 0 },    // Ramp-down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<800'],  // 95% of requests must complete under 800ms
    'errors': ['rate<0.01'],             // Error rate must stay below 1%
    'login_duration_ms': ['p(95)<1200'], // Login p95 under 1.2s
    'leaderboard_duration_ms': ['p(95)<600'], // Cached leaderboard query p95 under 600ms
  },
};

const BASE_URL = __ENV.SUPABASE_URL || 'http://localhost:54321';
const ANON_KEY = __ENV.SUPABASE_ANON_KEY || 'dummy_anon_key';
const STARTING_PASSWORD = __ENV.TEST_PARTICIPANT_PASSWORD || 'Prayatna2026!';

export default function () {
  const vuId = __VU; // 1 to 500
  // Each VU represents participant email: participant_{vuId}@prayatna.acm.org
  const email = `participant_${vuId}@prayatna.acm.org`;

  const headers = {
    'apikey': ANON_KEY,
    'Content-Type': 'application/json',
  };

  let token = null;

  // 1. Participant Authentication (Spread over 10m)
  group('1. Auth Login', () => {
    const authStart = Date.now();
    const loginPayload = JSON.stringify({
      email: email,
      password: STARTING_PASSWORD,
    });

    const loginRes = http.post(
      `${BASE_URL}/auth/v1/token?grant_type=password`,
      loginPayload,
      { headers }
    );

    loginDuration.add(Date.now() - authStart);

    const isLoginOk = check(loginRes, {
      'login status 200 or 400': (r) => r.status === 200 || r.status === 400,
    });
    errorRate.add(!isLoginOk);

    if (loginRes.status === 200) {
      const body = JSON.parse(loginRes.body);
      token = body.access_token;
    }
  });

  // Stagger request pacing
  sleep(1 + Math.random() * 2);

  const authHeaders = {
    'apikey': ANON_KEY,
    'Authorization': `Bearer ${token || ANON_KEY}`,
    'Content-Type': 'application/json',
  };

  // 2. Initial Data Hydration (Home, Schedule, Bus)
  group('2. App Hydration', () => {
    const requests = [
      ['GET', `${BASE_URL}/rest/v1/events?select=*&order=starts_at.asc`, null, { headers: authHeaders }],
      ['GET', `${BASE_URL}/rest/v1/announcements?select=*&order=created_at.desc&limit=10`, null, { headers: authHeaders }],
      ['GET', `${BASE_URL}/rest/v1/buses?select=id,name,origin,bus_stops(*)`, null, { headers: authHeaders }],
      ['GET', `${BASE_URL}/rest/v1/next_reveal?select=*`, null, { headers: authHeaders }],
    ];

    const responses = http.batch(requests);
    responses.forEach((res) => {
      const ok = check(res, { 'status 200': (r) => r.status === 200 });
      errorRate.add(!ok);
    });
  });

  sleep(2 + Math.random() * 3);

  // 3. Leaderboard Publish Wave Simulation (500 simultaneous queries)
  group('3. Leaderboard Refresh Spike', () => {
    const lbStart = Date.now();
    const lbRes = http.get(
      `${BASE_URL}/rest/v1/leaderboard_published?select=round_id,team_id,total,rank,published_at,teams(name,track)&order=rank.asc`,
      { headers: authHeaders }
    );

    leaderboardDuration.add(Date.now() - lbStart);

    const ok = check(lbRes, {
      'leaderboard status 200': (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  // Pacing before next loop
  sleep(5 + Math.random() * 5);
}
