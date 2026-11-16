import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '.env') });

const url = process.env.SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in scripts/.env');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function main() {
  console.log('--- Creating Seed Accounts in Supabase Auth ---');

  // 1. Admin
  console.log('\n1. Creating Admin...');
  const { data: adminData, error: adminErr } = await supabase.auth.admin.createUser({
    email: 'admin@prayatna.local',
    password: 'AdminPassword123!',
    email_confirm: true,
    app_metadata: { role: 'admin' },
    user_metadata: { full_name: 'Super Admin' }
  });

  if (adminErr) {
    console.log('Admin note:', adminErr.message);
  } else {
    console.log('Admin created:', adminData.user.id);
  }

  // Update admin profile
  const adminId = adminData?.user?.id;
  if (adminId) {
    await supabase.from('profiles').upsert({
      id: adminId,
      full_name: 'Super Admin',
      role: 'admin',
      must_change_password: false
    });
  }

  // 2. Judge (J-01)
  console.log('\n2. Creating Judge (J-01)...');
  const { data: judgeData, error: judgeErr } = await supabase.auth.admin.createUser({
    email: 'j01@judges.prayatna.local',
    password: 'JudgePassword123!',
    email_confirm: true,
    app_metadata: { role: 'judge', judge_id: 'J-01' },
    user_metadata: { full_name: 'Dr. Ramesh Sharma', judge_id: 'J-01' }
  });

  if (judgeErr) {
    console.log('Judge note:', judgeErr.message);
  } else {
    console.log('Judge created:', judgeData.user.id);
  }

  const judgeId = judgeData?.user?.id;
  if (judgeId) {
    await supabase.from('profiles').upsert({
      id: judgeId,
      full_name: 'Dr. Ramesh Sharma',
      role: 'judge',
      must_change_password: false
    });

    await supabase.from('judges').upsert({
      id: judgeId,
      judge_code: 'J-01',
      display_name: 'Dr. Ramesh Sharma'
    });

    // Assign Teams 1, 2, 3 in Round 1
    const roundId = 'f1111111-1111-1111-1111-111111111111';
    const teams = [
      'd1111111-1111-1111-1111-111111111111',
      'd2222222-2222-2222-2222-222222222222',
      'd3333333-3333-3333-3333-333333333333'
    ];
    for (const teamId of teams) {
      await supabase.from('judge_assignments').upsert({
        judge_id: judgeId,
        team_id: teamId,
        round_id: roundId
      });
    }
    console.log('Assigned Judge J-01 to 3 teams in Round 1.');
  }

  // 3. Participant 1 (Ready to use)
  console.log('\n3. Creating Participant (Aarav Sharma - Team CyberKnight)...');
  const { data: part1Data, error: part1Err } = await supabase.auth.admin.createUser({
    email: 'aarav@prayatna.local',
    password: 'Prayatna2026!',
    email_confirm: true,
    app_metadata: { role: 'participant' },
    user_metadata: { full_name: 'Aarav Sharma' }
  });

  if (part1Err) {
    console.log('Participant 1 note:', part1Err.message);
  } else {
    console.log('Participant 1 created:', part1Data.user.id);
  }

  const part1Id = part1Data?.user?.id;
  if (part1Id) {
    await supabase.from('profiles').upsert({
      id: part1Id,
      full_name: 'Aarav Sharma',
      role: 'participant',
      team_id: 'd1111111-1111-1111-1111-111111111111',
      bus_id: 'b1111111-1111-1111-1111-111111111111',
      boarding_stop_id: 'b2222222-1111-1111-1111-111111111111',
      must_change_password: false
    });
  }

  // 4. Participant 2 (Tests first-login password change flow)
  console.log('\n4. Creating Participant with must_change_password: true (Neha Gupta)...');
  const { data: part2Data, error: part2Err } = await supabase.auth.admin.createUser({
    email: 'newuser@prayatna.local',
    password: 'Prayatna2026!',
    email_confirm: true,
    app_metadata: { role: 'participant' },
    user_metadata: { full_name: 'Neha Gupta' }
  });

  if (part2Err) {
    console.log('Participant 2 note:', part2Err.message);
  } else {
    console.log('Participant 2 created:', part2Data.user.id);
  }

  const part2Id = part2Data?.user?.id;
  if (part2Id) {
    await supabase.from('profiles').upsert({
      id: part2Id,
      full_name: 'Neha Gupta',
      role: 'participant',
      team_id: 'd2222222-2222-2222-2222-222222222222',
      must_change_password: true
    });
  }

  console.log('\n--- Accounts setup complete! ---');
}

main().catch(err => {
  console.error('Fatal script error:', err);
  process.exit(1);
});
