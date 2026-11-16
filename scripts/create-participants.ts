#!/usr/bin/env tsx
/**
 * Bulk Participant Onboarding Script
 *
 * Usage:
 *   npx tsx scripts/create-participants.ts [--dry-run] [--csv <path>]
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

// 1. Git tracking safety check for scripts/.env
const envPath = path.resolve(__dirname, '.env');
try {
  const gitCheck = execSync('git ls-files --error-unmatch scripts/.env', {
    stdio: ['pipe', 'pipe', 'ignore'],
    encoding: 'utf-8',
  });
  if (gitCheck.trim().length > 0) {
    console.error('\x1b[31m[SECURITY WARNING] scripts/.env is tracked by Git!\x1b[0m');
    console.error('Run: git rm --cached scripts/.env to un-track it immediately.');
    process.exit(1);
  }
} catch {
  // Not tracked in git - good!
}

// 2. Load environment variables from scripts/.env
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
  console.error('\x1b[31mMissing required environment variables in scripts/.env:\x1b[0m');
  console.error(' - SUPABASE_URL');
  console.error(' - SUPABASE_SERVICE_ROLE_KEY');
  console.error(' - INITIAL_PASSWORD');
  process.exit(1);
}

// 3. Flags & Configuration
const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const csvArgIndex = args.indexOf('--csv');
const csvFilePath =
  csvArgIndex !== -1 && args[csvArgIndex + 1]
    ? path.resolve(process.cwd(), args[csvArgIndex + 1])
    : path.resolve(__dirname, 'participants.csv');

if (!fs.existsSync(csvFilePath)) {
  console.error(`\x1b[31mError: CSV file not found at ${csvFilePath}\x1b[0m`);
  console.log(`Tip: Copy scripts/participants.csv.example to scripts/participants.csv`);
  process.exit(1);
}

// 4. Initialize Supabase Admin Client
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// 5. Zod Schema
const ParticipantRowSchema = z.object({
  full_name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Invalid email address'),
  phone: z.string().trim().optional().default(''),
  team_name: z.string().trim().min(2, 'Team name must be at least 2 characters'),
  bus_name: z.string().trim().optional().default(''),
});

type ParticipantRow = z.infer<typeof ParticipantRowSchema>;

interface FailedRow {
  full_name: string;
  email: string;
  phone: string;
  team_name: string;
  bus_name: string;
  reason: string;
}

// 6. CSV Parser
function parseCSV(content: string): Record<string, string>[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return [];

  const headerLine = lines[0];
  const headers = headerLine.split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const rawCols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = rawCols[idx] ?? '';
    });
    rows.push(obj);
  }
  return rows;
}

async function main() {
  console.log('====================================================');
  console.log('Prayatna Companion — Bulk Participant Onboarding');
  console.log(`Mode: ${isDryRun ? '\x1b[33mDRY RUN (No database writes)\x1b[0m' : '\x1b[32mLIVE EXECUTION\x1b[0m'}`);
  console.log(`Source CSV: ${csvFilePath}`);
  console.log('====================================================\n');

  const rawContent = fs.readFileSync(csvFilePath, 'utf-8');
  const rawRows = parseCSV(rawContent);

  if (rawRows.length === 0) {
    console.log('No rows found in CSV.');
    return;
  }

  console.log(`Found ${rawRows.length} rows to process.`);

  // Cache teams and buses for fast lookup
  const { data: existingTeams } = await supabase.from('teams').select('id, name');
  const teamCache = new Map<string, string>();
  existingTeams?.forEach((t) => teamCache.set(t.name.toLowerCase(), t.id));

  const { data: existingBuses } = await supabase.from('buses').select('id, name');
  const busCache = new Map<string, string>();
  existingBuses?.forEach((b) => busCache.set(b.name.toLowerCase(), b.id));

  const createdUsers: string[] = [];
  const skippedUsers: { email: string; reason: string }[] = [];
  const failedRows: FailedRow[] = [];

  const BATCH_SIZE = 20;
  const DELAY_MS = 500;

  for (let b = 0; b < rawRows.length; b += BATCH_SIZE) {
    const batch = rawRows.slice(b, b + BATCH_SIZE);
    console.log(`Processing batch ${Math.floor(b / BATCH_SIZE) + 1} (${batch.length} rows)...`);

    for (const raw of batch) {
      const validation = ParticipantRowSchema.safeParse(raw);
      if (!validation.success) {
        const errorMsg = validation.error.issues.map((i) => i.message).join('; ');
        failedRows.push({
          full_name: raw.full_name || '',
          email: raw.email || '',
          phone: raw.phone || '',
          team_name: raw.team_name || '',
          bus_name: raw.bus_name || '',
          reason: `Validation error: ${errorMsg}`,
        });
        continue;
      }

      const row: ParticipantRow = validation.data;

      try {
        // Check if user profile already exists
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id, email, must_change_password')
          .eq('email', row.email)
          .maybeSingle();

        if (existingProfile) {
          skippedUsers.push({
            email: row.email,
            reason: 'User profile already exists (idempotent skip, will not overwrite password)',
          });
          continue;
        }

        if (isDryRun) {
          createdUsers.push(row.email);
          continue;
        }

        // Upsert team if not in cache
        let teamId = teamCache.get(row.team_name.toLowerCase());
        if (!teamId) {
          const { data: newTeam, error: teamErr } = await supabase
            .from('teams')
            .upsert({ name: row.team_name }, { onConflict: 'name' })
            .select('id, name')
            .single();

          if (teamErr || !newTeam) {
            throw new Error(`Failed to upsert team "${row.team_name}": ${teamErr?.message}`);
          }
          teamId = newTeam.id;
          teamCache.set(row.team_name.toLowerCase(), teamId);
        }

        // Match bus if provided
        let busId: string | null = null;
        if (row.bus_name) {
          busId = busCache.get(row.bus_name.toLowerCase()) ?? null;
        }

        // Create auth user via admin API
        const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
          email: row.email,
          password: INITIAL_PASSWORD,
          email_confirm: true,
          app_metadata: { role: 'participant' },
          user_metadata: {
            full_name: row.full_name,
            phone: row.phone,
          },
        });

        if (authErr || !authData.user) {
          throw new Error(`Auth creation failed: ${authErr?.message}`);
        }

        const userId = authData.user.id;

        // Upsert/ensure profile details are populated
        const { error: profileErr } = await supabase.from('profiles').upsert({
          id: userId,
          email: row.email,
          full_name: row.full_name,
          phone: row.phone || null,
          team_id: teamId,
          bus_id: busId,
          must_change_password: true,
          role: 'participant',
        });

        if (profileErr) {
          throw new Error(`Profile upsert failed: ${profileErr.message}`);
        }

        createdUsers.push(row.email);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        failedRows.push({
          ...row,
          reason: msg,
        });
      }
    }

    // Delay between batches to respect rate limits
    if (b + BATCH_SIZE < rawRows.length) {
      await new Promise((r) => setTimeout(r, DELAY_MS));
    }
  }

  // 7. Write failed rows CSV if failures occurred
  if (failedRows.length > 0) {
    const failedCsvPath = path.resolve(__dirname, 'failed-rows.csv');
    const header = 'full_name,email,phone,team_name,bus_name,reason\n';
    const content = failedRows
      .map(
        (f) =>
          `"${f.full_name.replace(/"/g, '""')}","${f.email}","${f.phone}","${f.team_name.replace(/"/g, '""')}","${f.bus_name.replace(/"/g, '""')}","${f.reason.replace(/"/g, '""')}"`
      )
      .join('\n');

    fs.writeFileSync(failedCsvPath, header + content, 'utf-8');
    console.log(`\n\x1b[33mWarning: ${failedRows.length} rows failed. Logged to ${failedCsvPath}\x1b[0m`);
  }

  // 8. Final Report
  console.log('\n====================================================');
  console.log('FINAL ONBOARDING REPORT');
  console.log('====================================================');
  console.log(`Total rows processed : ${rawRows.length}`);
  console.log(`Successfully created : \x1b[32m${createdUsers.length}\x1b[0m`);
  console.log(`Skipped (existing)   : \x1b[34m${skippedUsers.length}\x1b[0m`);
  console.log(`Failed               : \x1b[31m${failedRows.length}\x1b[0m`);
  console.log('====================================================\n');
}

main().catch((err) => {
  console.error('\x1b[31mFatal error:\x1b[0m', err);
  process.exit(1);
});
