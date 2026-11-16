# Prayatna Companion — Push Notifications Architecture & Contract

End-to-end push notification system for Prayatna 4.0 using the Expo Push Service, Supabase Edge Functions, and PostgreSQL database triggers.

---

## 1. Architecture Overview

```
                      +-----------------------------+
                      |   Next.js Admin Dashboard   |
                      +--------------+--------------+
                                     |
               Direct HTTP POST      |   Or INSERT with notify=true
                                     v
                       +-------------+-------------+
                       |  announcements / events   |
                       |       (PostgreSQL)        |
                       +-------------+-------------+
                                     |
                          pg_net trigger on notify=true
                                     |
                                     v
                       +-------------+-------------+
                       |   send-push Edge Function |
                       | (Rate limits, token query)|
                       +-------------+-------------+
                                     |
                               Batch (100)
                                     v
                       +-------------+-------------+
                       |    Expo Push Service API  |
                       +-------------+-------------+
                                     |
                    APNs / FCM       |
                                     v
                       +-------------+-------------+
                       |    Mobile (Expo / React)  |
                       | - Foreground in-app banner|
                       | - Background & killed link|
                       +---------------------------+
```

---

## 2. Admin Side Contract

### 2.1 Direct Edge Function Call (`send-push`)

Admins can trigger direct push notifications via the Supabase Edge Function:

- **Endpoint**: `${SUPABASE_URL}/functions/v1/send-push`
- **Method**: `POST`
- **Headers**:
  ```http
  Content-Type: application/json
  Authorization: Bearer <ADMIN_USER_JWT_OR_SERVICE_ROLE_KEY>
  ```

#### Request Payload
```json
{
  "title": "Closing Ceremony in 15 Minutes",
  "body": "Please assemble in the Main Auditorium for the final results and prize distribution.",
  "audience": "all",
  "data": {
    "type": "announcement",
    "announcementId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
  }
}
```

#### Audience Formats
| Audience Value | Target Group |
|---|---|
| `"all"` | All registered devices across all participants, judges, and admins |
| `"team:<team_id>"` | Members belonging to the specified team ID in `profiles.team_id` |
| `"bus:<bus_id>"` | Passengers assigned to the specified bus route in `profiles.bus_id` |
| `"user:<user_id>"` | Single user by their `auth.users.id` |

#### Deep Link Data Types
| `data.type` | Destination Screen |
|---|---|
| `"announcement"` | `/announcements` |
| `"schedule"` or `"event"` | `/(tabs)/schedule` |
| `"problem_reveal"` or `"problem"` | `/(tabs)/problems` |
| `"bus_delay"` or `"bus"` | `/(tabs)/bus` |

#### Successful Response (`200 OK`)
```json
{
  "success": true,
  "tokenCount": 184,
  "successCount": 182,
  "errorCount": 2,
  "deadTokensPruned": 2
}
```

#### Error Responses
- `401 Unauthorized`: Missing or invalid Bearer token.
- `403 Forbidden`: Caller does not have `admin` role in `app_metadata`.
- `429 Too Many Requests`: Rate limit exceeded (maximum 10 pushes per minute per admin).

---

### 2.2 Automated Publishing via Database Triggers

1. **Publish Announcement with Push**:
   When inserting an announcement in the admin portal, set `notify: true`:
   ```sql
   insert into public.announcements (title, body, notify, bus_id, created_by)
   values ('Bus 1 Departure Delayed', 'Bus 1 departure delayed by 15 mins due to traffic.', true, '<bus_id>', auth.uid());
   ```
   The `trg_notify_on_announcement` database trigger automatically dispatches the push through `pg_net` to the targeted audience (`bus:<id>` or `all`).

2. **Automated Schedule Updates**:
   When an event in `public.events` has its `starts_at`, `ends_at`, or `location` modified, the `trg_notify_on_event_schedule_change` trigger automatically generates a `"Schedule Updated: <Event Title>"` announcement with `notify: true`, notifying all participants with zero manual overhead.

3. **Problem Statement Reveal**:
   The `check_and_notify_problem_reveal()` function scans for statements where `reveal_at <= now() and is_published = true and reveal_notified = false`. Once reached, it marks `reveal_notified = true` and dispatches the unlock push to all devices.

---

## 3. Security, Cost & Rate Limits

- **Caller Verification**: Validates caller role from `auth.jwt() -> app_metadata -> role == 'admin'` or validates the `SUPABASE_SERVICE_ROLE_KEY`.
- **Rate Limiting**: Enforces a strict ceiling of **10 broadcasts per minute per admin**, checking previous records in `push_log`.
- **Token Privacy (RLS)**: Row Level Security on `public.push_tokens` allows users to select, insert, or delete only their own tokens (`user_id = auth.uid()`).
- **Dead Token Pruning**: Any token returning `DeviceNotRegistered` from Expo Push API tickets is automatically purged from `push_tokens` to keep delivery costs low.
- **Expo Access Token**: Kept securely in the Supabase Edge Function environment (`EXPO_ACCESS_TOKEN`); never exposed to mobile or web clients.

---

## 4. Edge Function Deployment Steps

### Step 1: Install Supabase CLI
```bash
brew install supabase/tap/supabase
```

### Step 2: Link Supabase Project
```bash
supabase link --project-ref <YOUR_PROJECT_REF>
```

### Step 3: Configure Function Secrets
```bash
# Set your optional Expo Access Token and Project Service Role Key
supabase secrets set EXPO_ACCESS_TOKEN="<your-expo-access-token>"
```

### Step 4: Deploy the `send-push` Function
```bash
supabase functions deploy send-push --no-verify-jwt
```
*(JWT verification is handled internally inside the Edge Function code to allow service-role callers from PostgreSQL triggers).*

### Step 5: Apply Migrations
```bash
supabase db push
```

---

## 5. Mobile End-to-End Test Checklist

### A. Pre-permission & Registration Flow
- [ ] Log in with a fresh participant account.
- [ ] Complete password change (if initial login).
- [ ] Verify the pre-permission modal appears with title **"Stay Updated"** explaining announcements, schedule changes, and bus transit.
- [ ] Tap **"Enable Notifications"**; verify system dialog appears.
- [ ] Tap **"Allow"**; verify Expo push token is saved in `public.push_tokens` with correct `user_id` and `platform` (`ios` or `android`).
- [ ] Close the app and re-open; verify push token is refreshed silently without re-prompting.

### B. In-App Settings Toggle
- [ ] Tap the profile avatar in the header to open `ProfileSheet`.
- [ ] Locate the **"Push Notifications"** switch row.
- [ ] Toggle switch **Off**; verify token is deleted from `push_tokens`.
- [ ] Toggle switch **On**; verify device re-registers and token is restored.

### C. Foreground State (In-App Banner)
- [ ] Keep the mobile app active on the Home tab.
- [ ] Trigger an announcement push from admin dashboard or curl.
- [ ] Verify haptic vibration occurs.
- [ ] Verify the custom in-app banner slides down from top showing badge (e.g. `ANNOUNCEMENT`), title, and preview.
- [ ] Tap the banner; verify it dismisses and navigates immediately to `/announcements`.

### D. Background State
- [ ] Press the device Home button or switch to another app (app in background).
- [ ] Trigger a schedule change update in Supabase `events`.
- [ ] Verify native system notification banner appears in device notification center.
- [ ] Tap the notification; verify the app opens and deep links directly to the **Schedule** tab (`/(tabs)/schedule`).

### E. Killed State (Cold Start Deep Linking)
- [ ] Force close / swipe kill the app completely.
- [ ] Trigger a bus delay announcement with `bus_id`.
- [ ] Verify system notification displays on lockscreen / status bar.
- [ ] Tap the notification; verify the app performs cold launch and navigates directly to the **Bus** tab (`/(tabs)/bus`).

### F. Android-Specific (Notification Channels)
- [ ] Go to Android Settings > Apps > Prayatna Companion > Notifications.
- [ ] Verify the **"Announcements"** channel exists with **High Importance** (sound, vibration, and pop on screen).
