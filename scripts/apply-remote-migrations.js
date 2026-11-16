const fs = require('fs');
const path = require('path');
const https = require('https');

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const PROJECT_REF = process.env.SUPABASE_PROJECT_REF || 'gdcqekasmdnbrufjhbmn';

if (!TOKEN) {
  console.error('Error: SUPABASE_ACCESS_TOKEN environment variable is required.');
  process.exit(1);
}

function apiRequest(method, endpoint, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: 'api.supabase.com',
      path: endpoint,
      method: method,
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {})
      }
    }, res => {
      let resData = '';
      res.on('data', chunk => resData += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(resData);
          if (res.statusCode >= 400) {
            reject({ status: res.statusCode, body: parsed });
          } else {
            resolve(parsed);
          }
        } catch (e) {
          if (res.statusCode >= 400) {
            reject({ status: res.statusCode, body: resData });
          } else {
            resolve(resData);
          }
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function main() {
  console.log(`Running remote SQL check against project ${PROJECT_REF}...`);
  const countsRes = await apiRequest('POST', `/v1/projects/${PROJECT_REF}/database/query`, {
    query: `
      select 
        (select count(*) from public.teams) as teams_count,
        (select count(*) from public.buses) as buses_count,
        (select count(*) from public.bus_stops) as bus_stops_count,
        (select count(*) from public.events) as events_count,
        (select count(*) from public.rounds) as rounds_count,
        (select count(*) from public.criteria) as criteria_count,
        (select count(*) from public.problem_statements) as problems_count,
        (select count(*) from public.announcements) as announcements_count;
    `
  });
  console.log('Remote Database Status:', countsRes);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
