import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load .env from scripts/.env or root
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const targetEmail = process.argv[2];

if (!targetEmail) {
  console.error('\nUsage: npx tsx scripts/test-smtp-reset-email.ts <test_email@domain.com>\n');
  process.exit(1);
}

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('\nError: SUPABASE_URL and SUPABASE_ANON_KEY must be set in scripts/.env or environment.\n');
  process.exit(1);
}

console.log(`\n======================================================`);
console.log(`>>> Testing Supabase Password Reset Email Dispatch`);
console.log(`Endpoint:     ${SUPABASE_URL}`);
console.log(`Target Email: ${targetEmail}`);
console.log(`======================================================\n`);

async function runTest() {
  const supabase = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);

  console.log('Sending password reset request...');
  const startTime = Date.now();

  const { data, error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
    redirectTo: 'prayatna://reset-password',
  });

  const durationMs = Date.now() - startTime;

  if (error) {
    console.error(`\n❌ Password reset request failed in ${durationMs}ms`);
    console.error(`Error code:    ${error.status || 'N/A'}`);
    console.error(`Error message: ${error.message}`);
    console.error('\nDiagnosis:');
    if (error.message.includes('rate limit')) {
      console.error(' - Rate limit exceeded: Custom SMTP is required to remove the default 3/hr cap.');
    } else if (error.message.includes('SMTP')) {
      console.error(' - SMTP connection failure: Verify credentials in Supabase Dashboard -> Authentication -> SMTP.');
    }
    process.exit(1);
  }

  console.log(`\n✓ Password reset request succeeded in ${durationMs}ms!`);
  console.log('Supabase has queued the email dispatch to the configured SMTP server.');
  console.log(`Please inspect the inbox of "${targetEmail}" (and spam folder) for the reset message.\n`);
}

runTest().catch((err) => {
  console.error('Unexpected failure:', err);
  process.exit(1);
});
