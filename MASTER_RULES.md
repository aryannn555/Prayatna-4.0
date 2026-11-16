# Prayatna Companion — Master Rules & Architecture Specification

**Hackathon App for AITR ACM Student Chapter**  
MVP for under 500 participants, event duration 1 to 2 days.

---

## 1. Technology Stack

### Mobile
- **Framework**: Expo (React Native) + TypeScript (strict mode, `noImplicitAny: true`, zero `any`).
- **Navigation**: Expo Router (file-based routing).
- **Data Fetching & Cache**: TanStack Query (`@tanstack/react-query`) with persisted offline cache (AsyncStorage / SecureStore adapter).
- **Client State**: Zustand for lightweight UI state only.
- **Animations & Icons**: `react-native-reanimated`, `react-native-svg` (custom stroke SVG icons).
- **Device & Native**: `expo-notifications`, `expo-secure-store`.

### Backend
- **Platform**: Supabase (Postgres, Auth, Realtime, Edge Functions).
- **Authorization**: Row Level Security (RLS) is the single source of truth for authorization. Never rely solely on UI-level checks.
- **Secret Safety**: Never put the `service_role` key inside client apps or the repository. Admin scripts must read it strictly from a gitignored local `.env`.

### Web (Admin & Judges)
- **Framework**: Next.js (App Router) + TypeScript + Tailwind CSS.
- **Scope**: Admin dashboard and Judge scoring portal connected to the same Supabase project.

---

## 2. Roles & Permissions

- **Roles**: `participant`, `judge`, `admin`.
- **Storage**: Must always be stored in `auth.users.app_metadata`, **never** in `user_metadata`.
- **Enforcement**: Supabase Postgres RLS policies evaluate `auth.jwt() -> 'app_metadata' ->> 'role'`.

---

## 3. Design System & Tokens (Canvas UI Standard)

Light, minimal, single indigo accent. Typography: **Inter** (400, 500, 600, 700).

### Color Tokens
> **Rule**: Never use raw hex values inside screens or components. Always import design tokens from `src/theme` (or `@repo/theme`).

| Token | Hex Value | Description / Usage |
| :--- | :--- | :--- |
| `bg` | `#F5F6F8` | Screen background |
| `card` | `#FFFFFF` | Standard card surface |
| `ink` | `#0B1020` | Primary text and headings |
| `muted` | `#5B6478` | Subtitles, helper text, inactive items |
| `line` | `#E6E8EE` | Dividers and light borders |
| `accent` | `#4338CA` | Primary indigo accent |
| `accentSoft` | `#EEF0FF` | Light indigo surface / pill fill |
| `accentBorder` | `#D9DDFB` | Border on accent containers |
| `success` | `#0B6B45` on `#E3F6EC` | Positive states and badges |
| `warning` | `#8A5A00` on `#FFF3D6` | Cautions, deadlines, pending items |
| `danger` | `#E5484D` | Destructive actions and errors |
| `darkCard` | `#0B1020` | Dark surface container |
| `darkCardText` | `#C3C8D6` | Secondary text inside dark surfaces |
| `progressTrack`| `#2A3047` | Background track of progress bars |
| `progressFill` | `#818CF8` | Filled portion of progress bars |

### Radii & Geometry
- **Hero**: `20px`
- **Cards**: `16px`
- **Small Containers**: `14px`
- **Chips / Pills**: `22px`
- **Touch Targets**: Minimum `44px` height and width for accessibility.

### Visual Rules
- **Icons**: Stroke SVG only, `strokeWidth: 1.8`, `strokeLinecap: "round"`, `strokeLinejoin: "round"`.
- **No Emojis** in UI copy, buttons, badges, or headers.
- **No Fake Status Bars**: Rely on native safe area insets via `react-native-safe-area-context`.

---

## 4. Quality Bar & Architecture Principles

1. **State Completeness**:
   - Every data screen must handle 3 fundamental states explicitly:
     1. **Skeleton loading** state (no abrupt layout jumps).
     2. **Empty state** (helpful prompt or message).
     3. **Error state** with a user-facing retry button.
   - Zero unhandled exceptions or red screen errors.

2. **Offline-First Resilience**:
   - Everything a participant needs on event day (schedule, team info, announcements, submission status, venue details) must be accessible from local cache when the network is degraded or absent.

3. **Strict TypeScript & Schema Validation**:
   - Strict mode enabled (`strict: true`, `noImplicitAny: true`).
   - Zero use of `any`.
   - Database typings generated directly using the Supabase CLI (`supabase gen types typescript`).
   - All input data and external payloads validated with `zod`.

4. **Modular Feature Directory Structure**:
   ```
   src/
   ├── features/
   │   └── <feature_name>/
   │       ├── screens/
   │       ├── components/
   │       ├── api/
   │       └── hooks/
   ├── theme/
   │   ├── colors.ts
   │   ├── typography.ts
   │   ├── radius.ts
   │   └── index.ts
   └── shared/
       ├── components/
       └── utils/
   ```
   - Keep files small, modular, and single-purpose.

5. **Security Hygiene**:
   - Never commit or expose Supabase `service_role` keys.
   - Use `.env.local` or environment secrets strictly outside the git tree.

6. **Post-Task Verification Cycle**:
   - After completing any task:
     1. Run `tsc --noEmit` and `eslint .`
     2. Fix all warnings and type mismatches.
     3. Provide a concise summary of changes and precise manual testing instructions.
