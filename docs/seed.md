# Database Seed & Admin Setup Guide

This guide outlines how to bootstrap and seed the Prayatna Companion database, including creating the initial Admin account and running the seed data for teams, schedule events, bus routes, criteria, and problem statements.

---

## 1. Apply Migrations

Ensure all SQL migrations in `supabase/migrations/` are applied to your Supabase project:

```bash
supabase db reset
# or to apply migrations to a remote Supabase project:
# supabase db push
```

---

## 2. Seed Initial Hackathon Data

Run the idempotent seed script located at `supabase/seed.sql`:

```bash
supabase db execute --file supabase/seed.sql
```

This populates:
- **Buses & Bus Stops**: Campus Shuttle Route A with GPS coordinates and departure timings.
- **Teams**: 6 sample hackathon teams (`CyberKnight`, `CodeCrafters`, `ByteBuilders`, etc.) assigned to lab rooms and tracks.
- **Schedule**: Complete Day 1 and Day 2 events matching the Prayatna canvas UI.
- **Rounds & Criteria**: Round 1 ("Initial Pitch & Architecture") with criteria (Technical Feasibility, Innovation, Presentation) and Round 2 ("Final Code & Demo Evaluation").
- **Problem Statements**: `PS-01` (Autonomous Traffic Optimization) and `PS-02` (Decentralized Patient Health Records).

---

## 3. Create Initial Admin User

Admins access the `/admin` console via email and password. The user must have `role: 'admin'` in their Supabase `app_metadata`.

You can create an admin user using the Supabase SQL editor or CLI:

```sql
-- 1. Create auth user with admin role in app_metadata
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'admin@prayatna.acm.org',
  crypt('Admin@Prayatna2026', gen_salt('bf')),
  now(),
  '{"provider": "email", "providers": ["email"], "role": "admin"}'::jsonb,
  '{"full_name": "Prayatna Admin"}'::jsonb,
  now(),
  now()
);
```

Or using the Supabase JavaScript Admin client in Node / scripts:

```ts
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const { data, error } = await supabaseAdmin.auth.admin.createUser({
  email: 'admin@prayatna.acm.org',
  password: 'Admin@Prayatna2026',
  email_confirm: true,
  app_metadata: { role: 'admin' },
  user_metadata: { full_name: 'Lead Organizer' },
});
```

---

## 4. Run the Web App

In `/web`:

```bash
cd web
npm install
npm run dev
```

Visit `http://localhost:3000/login` and log in with:
- **Email**: `admin@prayatna.acm.org`
- **Password**: `Admin@Prayatna2026`

You will be redirected to `/admin` to access the full admin dashboard.
