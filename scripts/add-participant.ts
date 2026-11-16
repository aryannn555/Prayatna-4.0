#!/usr/bin/env tsx
/**
 * Single Late Registration Participant Onboarding Script
 *
 * Usage:
 *   npx tsx scripts/add-participant.ts --name "Aarav Sharma" --email "aarav@example.com" --team "CyberKnight" [--phone "+91..."] [--bus "Route A"] [--dry-run]
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

// 1. Safety check
const envPath = path.resolve(__dirname, '.env');
try {
  const gitCheck = execSync('git ls-files --error-unmatch scripts/.env', {
    stdio: ['pipe', 'pipe', 'ignore'],
    encoding: 'utf-8',
  });
  if (gitCheck.trim().length > 0) {
    console.error('\x1b[31m[SECURITY WARNING] scripts/.env is tracked by Git!\x1b[0m');
    process.exit(1);
  }
} catch {
  // Not tracked - good!
}

// 2. Load env
if (fs.existsSync(envPath)) {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  } else {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const [k, ...v] = trimmed.split('=');
        if (k && v.length > 0) {
          process.env[k.trim()] = v.join('=').trim().replace(/^["']|["']$/g, '');
        }
      }
    }
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const INITIAL_PASSWORD = process.env.INITIAL_PASSWORD;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !INITIAL_PASSWORD) {
  console.error('\x1b[31mMissing required environment variables in scripts/.env\x1b[0m');
  process.exit(1);
}

// 3. Parse CLI Flags
const args = process.argv.slice(2);
function getArg(flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : undefined;
}

const isDryRun = args.includes('--dry-run');
const rawName = getArg('--name');
const rawEmail = getArg('--email');
const rawPhone = getArg('--phone') || '';
const rawTeam = getArg('--team');
const rawBus = getArg('--bus') || '';

const Schema = z.object({
  full_name: z.string().trim().min(2, '--name is required (min 2 chars)'),
  email: z.string().trim().email('--email must be a valid email'),
  phone: z.string().trim().optional().default(''),
  team_name: z.string().trim().min(2, '--team is required (min 2 chars)'),
  bus_name: z.string().trim().optional().default(''),
});

const validation = Schema.safeParse({
  full_name: rawName,
  email: rawEmail,
  phone: rawPhone,
  team_name: rawTeam,
  bus_name: rawBus,
});

if (!validation.success) {
  console.error('\x1b[31mValidation error:\x1b[0m');
  validation.error.issues.forEach((i) => console.error(` - ${i.message}`));
  console.log('\nUsage: npx tsx scripts/add-participant.ts --name "Full Name" --email "user@email.com" --team "TeamName" [--phone "+91..."] [--bus "BusName"] [--dry-run]');
  process.exit(1);
}

const data = validation.data;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log('====================================================');
  console.log('Prayatna Companion — Add Late Registration');
  console.log(`Mode: ${isDryRun ? '\x1b[33mDRY RUN\x1b[0m' : '\x1b[32mLIVE\x1b[0m'}`);
  console.log(`User: ${data.full_name} (${data.email}) | Team: ${data.team_name}`);
  console.log('====================================================\n');

  // Check if user already exists
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id, email, must_change_password')
    .eq('email', data.email)
    .maybeSingle();

  if (existingProfile) {
    console.log(`\x1b[33mUser with email "${data.email}" already exists. Skipping.\x1b[0m`);
    return;
  }

  if (isDryRun) {
    console.log('\x1b[32m[Dry-run] Validation passed. Would create user and profile successfully.\x1b[0m');
    return;
  }

  // 1. Upsert team
  const { data: team, error: teamErr } = await supabase
    .from('teams')
    .upsert({ name: data.team_name }, { onConflict: 'name' })
    .select('id')
    .single();

  if (teamErr || !team) {
    throw new Error(`Failed to upsert team: ${teamErr?.message}`);
  }

  // 2. Find bus if requested
  let busId: string | null = null;
  if (data.bus_name) {
    const { data: bus } = await supabase
      .from('buses')
      .select('id')
      .ilike('name', data.bus_name)
      .maybeSingle();
    busId = bus?.id || null;
  }

  // 3. Create auth user
  const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
    email: data.email,
    password: INITIAL_PASSWORD,
    email_confirm: true,
    app_metadata: { role: 'participant' },
    user_metadata: {
      full_name: data.full_name,
      phone: data.phone,
    },
  });

  if (authErr || !authData.user) {
    throw new Error(`Auth user creation failed: ${authErr?.message}`);
  }

  // 4. Upsert profile
  const { error: profileErr } = await supabase.from('profiles').upsert({
    id: authData.user.id,
    email: data.email,
    full_name: data.full_name,
    phone: data.phone || null,
    team_id: team.id,
    bus_id: busId,
    must_change_password: true,
    role: 'participant',
  });

  if (profileErr) {
    throw new Error(`Profile setup failed: ${profileErr.message}`);
  }

  console.log(`\x1b[32mSuccessfully registered participant:\x1b[0m ${data.email} (ID: ${authData.user.id})`);
}

main().catch((err) => {
  console.error('\x1b[31mError:\x1b[0m', err.message);
  process.exit(1);
});
