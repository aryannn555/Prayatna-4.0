# Prayatna 4.0 Event Day Operations Runbook

This runbook contains step-by-step procedures for the technical operations desk during Prayatna 4.0. Keep this document accessible to lead organizers and track heads.

---

## 1. Starting Password Handoff

- **Pre-Event Generation**: All participants are bulk-provisioned using the shared temporary starting password set in `scripts/.env` (`INITIAL_PASSWORD`).
- **Physical Handoff**: The temporary password is provided to participants at physical registration / badge pickup (e.g. printed on badge inserts or displayed on the welcome banner).
- **Mandatory First Login**:
  - Upon logging into the mobile app, participants must create a personal password.
  - The app enforces: $\ge 8$ characters, at least 1 letter, at least 1 number, and difference from the starting password.
  - Until changed, all confidential tables (`problem_statements`, `leaderboard_published`) return 0 rows via RLS.
- **Judge Passwords**: Judges receive their individual 8-character passwords from the printable credentials sheet generated under `/admin/judges`.

---

## 2. How to Create a Late Participant

When an unlisted participant arrives on event morning:

### Option A: Via Admin Web Console (Recommended)
1. Navigate to `https://<admin-domain>/admin/participants`.
2. Click **Add Participant**.
3. Fill in **Full Name**, **Email**, **Phone**, and select **Assigned Team** and **Bus Route**.
4. Click **Create Participant**.
   - The user is created in Supabase Auth with `role: 'participant'`, confirmed email, `must_change_password: true`, and the starting password.
5. Hand the participant their credentials and direct them to download the app.

### Option B: Via Command Line (Emergency / Offline)
From the organizer laptop:
```bash
npx tsx scripts/add-participant.ts \
  --name "Rohan Sharma" \
  --email "rohan.sharma@college.edu" \
  --phone "+919876543210" \
  --team "CyberKnight" \
  --bus "Campus Shuttle Route A"
```

---

## 3. How to Broadcast an Announcement

1. Go to `https://<admin-domain>/admin/announcements`.
2. Click **Compose Announcement**.
3. Fill in:
   - **Title**: (e.g. `Lunch is served in Campus Cafeteria`).
   - **Body**: Specific instructions, hall numbers, or timing.
   - **Audience**: Select `All Participants` or target a specific route (e.g. `Bus 1 Passengers Only`).
   - **Pin to Top**: Enable if this should stay at the top of the feed (e.g. Wi-Fi credentials).
   - **Send Push Notification**: Keep checked to trigger high-priority push notifications to all participant phones.
4. Click **Publish Announcement**.
   - Sent instantly via Expo Push API and broadcast to all connected phones via Supabase Realtime.

---

## 4. How to Publish Scores & Leaderboard

1. Go to `https://<admin-domain>/admin/scores`.
2. Select the completed evaluation round (e.g. **Round 1**).
3. Review the **Judge Progress** cards:
   - Ensure all judges show completed submissions ($x$ of $x$ completed).
   - Review team averages in the score matrix.
4. Click **Publish Leaderboard**.
   - If any submissions are still pending, the confirmation dialog will alert you with the exact count.
   - Once confirmed, PostgreSQL executes `publish_round(round_id)` atomically:
     - Calculates dense rank movements.
     - Takes an immutable snapshot in `leaderboard_published`.
     - Updates `rounds.is_published = true`.
     - Supabase Realtime broadcasts to all participant devices.
     - Leaderboard rows smoothly animate to their new ranked positions with green/red rank delta badges.

---

## 5. How to Unlock a Judge's Submission

If a judge accidentally submitted before finishing all teams, or needs to correct a criterion score:

1. Navigate to `/admin/scores`.
2. Locate the team row and click on the judge's score cell.
3. In the **Evaluation Breakdown** modal:
   - Review their submitted scores and feedback.
   - Click **Unlock for Judge** (amber lock icon).
4. Confirm in the dialog.
   - Supabase executes `unlock_submission(judge_id, team_id, round_id)`.
   - The submission reverts to `status = 'draft'` and clears `submitted_at`.
   - On the judge's phone/tablet, the scoring inputs immediately unlock and become editable again.
   - The judge can revise their scores and tap **Submit Scores** when finished.

---

## 6. What to Do if the Network Fails (Offline Playbook)

Prayatna Companion has an offline-first architecture:

1. **Participants in Airplane Mode / No Wi-Fi**:
   - The mobile app persists all TanStack Query cache in `AsyncStorage` for 24 hours.
   - Participants can still browse:
     - **Home**: Happening Now banner and next events from cache.
     - **Schedule**: Complete Day 1 & Day 2 events, locations, and timings.
     - **Problems**: Previously unlocked problem statements remain cached on device storage.
     - **Bus Routes**: Route list and SVG route map polyline render offline using cached GPS coordinates.
     - **Leaderboard**: Last published rankings remain viewable.
2. **Judges Experiencing Intermittent Wi-Fi**:
   - The `/judge/team/[teamId]` scoring sheet uses **IndexedDB** (`prayatna_judge_db`).
   - Every slider adjustment or comment saves to local storage with a 600ms debounce.
   - A yellow badge indicates **"Offline - will sync"**.
   - When connection returns, all queued scores automatically sync to Postgres without data loss.
3. **If Main Campus Wi-Fi Dies**:
   - Organizers can activate cellular 4G/5G mobile hotspots for the judging panel.
   - The mobile app will gracefully reconnect its WebSocket channels without requiring an app restart.

---

## 7. Emergency Rollback & Recovery Plan

### Scenario A: Incorrect Leaderboard Published
1. Go to `/admin/scores`.
2. Click **Unpublish Leaderboard**.
3. Confirm in the dialog.
   - Sets `rounds.is_published = false`.
   - All participant apps immediately hide ranks for that round.
4. Correct the scores, unlock submissions if needed, and re-publish.

### Scenario B: Database Migration or Edge Function Failure
- Supabase point-in-time recovery (PITR) is enabled on Pro tier.
- Database backups can be restored from the Supabase dashboard $\to$ **Database** $\to$ **Backups**.

### Scenario C: Critical Mobile Bug During Event (OTA Patch)
Do not wait for App Store or Google Play review. Deploy an instant Over-The-Air fix via EAS Update:

```bash
cd mobile
# Apply bug fix in code
eas update --channel production --message "Fix leaderboard scroll freeze"
```
Participant devices will download and apply the patch automatically on their next app foreground.
