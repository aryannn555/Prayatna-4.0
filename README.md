# Prayatna 4.0 Companion & Admin System

The complete end-to-end event platform for the **Prayatna 4.0 Hackathon**, including a cross-platform mobile companion app for participants, a full Next.js web portal for administration and judging, and a secured Supabase PostgreSQL backend with Row Level Security (RLS) and real-time synchronization.

---

## Architecture Overview

```
prayatna 4.0 app/
├── mobile/                  # React Native / Expo Router participant app
│   ├── app/                 # Expo Router file-based screens (tabs, auth, modals)
│   ├── src/                 # Features (bus, schedule, leaderboard, problems, auth)
│   ├── src/components/      # Design-token UI components (TabBar, Cards, Buttons)
│   └── src/theme/           # Design system tokens (Inter, Indigo #4338CA, #F5F6F8)
│
├── web/                     # Next.js 15 App Router web application
│   ├── src/app/admin/       # Administrative management portal (teams, judges, bus, scores)
│   ├── src/app/judge/       # Touch-first mobile-optimized judge scoring interface
│   ├── src/app/(auth)/      # Unified email / Judge ID authentication
│   └── src/lib/actions/     # Server Actions guarded by RLS and role checks
│
├── supabase/                # Database schema, migrations, and Edge Functions
│   ├── migrations/          # 10 sequential idempotent SQL migrations
│   ├── functions/send-push/ # Supabase Edge Function for Expo push notifications
│   ├── combined_migrations.sql # Consolidated single-run schema migration
│   └── seed.sql             # Demo event seed data (teams, schedule, buses, criteria)
│
├── scripts/                 # CLI tools for onboarding, testing, and administration
│   ├── create-participants.ts # Bulk participant onboarding with credential generation
│   ├── create-seed-users.ts   # Seed user provisioner
│   └── load-test.js           # k6 load testing script
│
└── docs/                    # Architecture documentation, runbooks, and API specs
    ├── push.md              # Push notification contract and payload specs
    ├── seed.md              # Database seed documentation
    ├── smtp-setup.md        # Custom SMTP transactional email guide
    └── event-day-runbook.md # Operations manual for event coordinators
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- npm or pnpm
- Expo Go or Android / iOS development simulator
- Supabase Project (or local Supabase CLI)

### 1. Database Setup
Apply migrations to your Supabase instance:
```bash
# Using Supabase CLI:
npx supabase db push

# Or apply the combined SQL script in Supabase Dashboard SQL Editor:
# supabase/combined_migrations.sql followed by supabase/seed.sql
```

### 2. Web Portal Setup
```bash
cd web
cp .env.example .env.local
# Fill in your NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev
```
Access the web portal at `http://localhost:3000`:
- Admin portal: `/admin` (requires admin role)
- Judge scoring: `/judge` (sign in with Judge ID, e.g. `J-01`)

### 3. Mobile Companion Setup
```bash
cd mobile
cp .env.example .env
# Fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
npm install
npx expo start
```
Scan the QR code with Expo Go on your mobile device.

---

## 🔒 Security & Access Control
- **Row-Level Security (RLS)**: Enforced across all tables. Participants cannot access evaluation scores, judges are strictly isolated from seeing other judges' assessments, and problem statements remain encrypted until their exact reveal timestamps.
- **Role Verification**: Verified strictly from signed JWT `app_metadata` (`admin`, `judge`, `participant`).
- **Service Role Isolation**: `SUPABASE_SERVICE_ROLE_KEY` is restricted exclusively to Next.js server actions and protected edge functions; it is never bundled in mobile or client code.
