# Prayatna Companion — Mobile App

Official hackathon mobile application for the AITR ACM Student Chapter event (Prayatna).

## Prerequisites
- Node.js 18+ (tested on Node 20+)
- npm or pnpm
- Expo Go or an iOS/Android development simulator

## Getting Started

1. **Install dependencies**:
   ```bash
   cd mobile
   npm install
   ```

2. **Environment configuration**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Fill in your Supabase project URL and anon public key:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`

3. **Start the development server**:
   ```bash
   npm run start
   ```

4. **Run on specific platforms**:
   - iOS: `npm run ios`
   - Android: `npm run android`
   - Web: `npm run web`

5. **Typecheck & Linting**:
   ```bash
   npm run typecheck
   ```

## Architecture & Code Structure
- `app/`: Expo Router file-based routes (`_layout.tsx`, `(auth)/*`, `(tabs)/*`).
- `src/theme/`: Single source of truth for design tokens (colors, typography, geometry). Raw hex values in screens are disallowed.
- `src/lib/`:
  - `supabase.ts`: Supabase client with auto-refresh and chunked SecureStore persistence.
  - `queryClient.ts`: TanStack Query client persisted to AsyncStorage (30s stale, 24h gcTime) for offline-first support.
  - `secureStorage.ts`: Chunking adapter for expo-secure-store supporting payloads > 2KB.
  - `time.ts`: Event time, countdown, and scheduling utilities.
- `src/features/`: Feature modules (`auth`, `home`, `schedule`, `leaderboard`, `problems`, `bus`, `announcements`).
  - Each feature contains `{screens, components, api, hooks}`.
- `src/components/`: Shared UI components.
