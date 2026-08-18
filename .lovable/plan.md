# Lovable Cloud Data Inventory & Migration to Self-Hosted Supabase

## What this covers
This document inventories **every piece of data** currently stored on Lovable Cloud (which runs on Supabase), breaks it down **per user**, and lays out a migration path if you later move to your own Supabase project.

---

## 1. Data inventory (current state, 9 users)

Lovable Cloud stores three categories of data:

### A. Database (Postgres) — 9 users, ~90 KB total of user data

The database holds **22 tables** across two schemas:
- `public.*` (app data, 20 tables) — owned by your app
- `auth.*` (Supabase Auth, system-managed) — users, sessions, refresh tokens, audit logs

Per-user data is concentrated in three tables. Everything else is shared/social or per-row app config.

| Table | What it stores | Per-user? | Rows now | ~Bytes/user |
|-------|----------------|-----------|----------|-------------|
| `profiles` | Username, avatar URL, XP, level, streak, reciter, theme, all app settings, bookmarks, pinned ayahs, bookmark folders | 1 row per user | 9 | ~1 KB |
| `user_learning_data` | Achievements, user stats, daily stats, ayah-review stats, arabic-review stats, harakat progress, Hisn bookmarks, daily challenge, 99 Names progress — all as JSONB | 1 row per user | 9 | ~1–2 KB (varies) |
| `memorization_progress` | Spaced-repetition level per (surah, ayah) — one row per verse being learned | Many rows per user | 112 | 80 rows for the most active user (Kismaayo), ~7 for others |
| `weekly_xp` | Weekly XP leaderboard entries | ~1 row/user/week | 26 | <1 KB |
| `mushaf_annotations` | Admin-created ayah highlight boxes on mushaf pages | Shared (admin) | 111 | n/a (not per-user) |
| `activity_feed` | Social events (milestones shared, etc.) | Per-user events | 173 | ~150 bytes/event |
| `messages` | 1:1 friend DMs | Per-user pairs | 62 | small |
| `user_follows` | Follow relationships | 1 row per follow | 21 | tiny |
| `friend_leagues`, `league_members`, `league_messages`, `league_challenges`, `league_challenge_scores` | Leagues (community groups) + challenges | Shared | <50 rows total | tiny |
| `friend_challenges` | 1:1 quiz challenges | Per-user pairs | 24 | small |
| `halaqa_sessions`, `halaqa_participants` | Live reading sessions | Shared | 38 / 52 | small |
| `user_roles` | Admin/moderator role flags | 1 row per role | 4 | tiny |
| `banned_users`, `flagged_users`, `user_reports` | Moderation | Shared | ~1 each | tiny |

**Per-user breakdown** (the heaviest user, Kismaayo, as the reference):
- `profiles`: 1 row, ~1 KB (all settings + bookmarks in JSONB)
- `user_learning_data`: 1 row, ~2 KB (stats + achievements JSON)
- `memorization_progress`: up to ~80 rows × ~100 bytes = ~8 KB
- `weekly_xp`: ~1 row/week
- **Total per active user: ~10–12 KB of structured data**

Most users are far lighter (~1–2 KB). The heaviest user in the DB is ~12 KB.

### B. Auth data (system-managed, `auth.*` schema)
- `auth.users` — 9 rows (email, hashed password, metadata)
- `auth.sessions`, `auth.refresh_tokens` — active session tokens (ephemeral)
- `auth.audit_log_entries` — auth audit trail

This is **not** data your app owns — it's Supabase Auth infrastructure. It migrates with the auth export but you never query it directly in app code.

### C. Storage (file buckets) — 2 MB total

| Bucket | Purpose | Objects | Size |
|--------|---------|---------|------|
| `avatars` | User profile pictures (URLs stored in `profiles.avatar_url`) | 2 | 579 KB |
| `shared-ayahs` | Shared ayah card images (social sharing) | 13 | 996 KB |
| `arabic-audio` | Arabic letter audio for the Arabic course | 47 | 508 KB |

These are **not per-user** — they're shared app assets. The arabic-audio and shared-ayahs files are app content, not user uploads.

### D. Secrets & config
- 6 Supabase secrets (keys, JWKS, LOVABLE_API_KEY, Google Search Console key)
- 3 edge functions (`admin-manage-user`, `check-suspicious-activity`, plus push function planned)
- 1 service worker / Vite runtime config

---

## 2. What "per person" actually means

There is **no large per-user data**. Each user owns:
- 1 `profiles` row (~1 KB) — the biggest single user record, because it packs all settings + bookmarks as JSONB
- 1 `user_learning_data` row (~1–2 KB) — achievements and learning stats as JSONB
- A handful of `memorization_progress` rows (7–80, ~100 bytes each)
- A few `weekly_xp` rows

**Realistic ceiling per user: ~15 KB.** There is no blob/audio/image data stored per user — avatars are URLs to preset images, and the audio buckets are shared app assets. Scaling to 10,000 users would be ~150 MB of structured data.

---

## 3. Migrating to your own Supabase project

Lovable Cloud *is* Supabase under the hood, so a migration is structural — same schema, same RLS, same API. The steps:

### Step 1 — Export (from Lovable Cloud)
- Go to **Cloud → Advanced → Export data** in the Lovable product. This prepares a database export you download.
- The export includes the `public` schema (tables, policies, functions, triggers), but **not** `auth.*` or storage by default — those need separate handling.

### Step 2 — Provision your own Supabase project
- Create a new project at supabase.com. Note the new project URL and keys.

### Step 3 — Import schema + data
- In the new project, run your exported SQL (the `public` schema with all 20 tables, RLS policies, the 8 functions, and the 9 triggers).
- Import the data rows (the export provides this).
- **Auth users**: Supabase Auth doesn't allow direct row inserts into `auth.users` for security reasons. The standard approach is to either (a) ask users to re-create accounts, or (b) use the Supabase Admin API to programmatically create users with their original emails — passwords cannot be migrated (only hashes), so users reset passwords on first login.

### Step 4 — Migrate storage
- Create the 3 buckets (`avatars`, `shared-ayahs`, `arabic-audio`) in the new project.
- Re-upload the ~62 objects (2 MB total) from the export. Most are static app assets you can copy from this repo's assets; the 2 avatars and 13 shared-ayahs are the only user-content ones.

### Step 5 — Repoint the app
- Update the four auto-gen env values in `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`, and the service-role key.
- The Supabase client (`src/integrations/supabase/client.ts`) reads these automatically — no code change needed.
- Re-deploy the 3 edge functions to the new project (`supabase deploy`).
- Re-set the 6 secrets (LOVABLE_API_KEY, Google Search Console key, etc.) in the new project's secret store.

### Step 6 — Reconfigure auth providers
- Re-enable Email + Google OAuth in the new project (Google requires a new OAuth client configured with the new project's callback URL).
- This step is why "no auto-confirm email unless asked" matters — you control the onboarding flow during migration.

### Step 7 — Verify
- Confirm RLS policies are active (no public table should be accessible without a policy).
- Confirm the `has_role` security-definer function works (it powers admin access).
- Test a user login + a memorization-progress save end-to-end.

---

## 4. Notes & caveats

- **No data is lost** by staying on Lovable Cloud — the migration is purely about *where* the database lives. Nothing in your app code changes except env vars.
- The largest "per-user" cost is the `profiles` JSONB blob because it stores all settings + bookmarks in one row. If you ever want to normalize (e.g., a separate `bookmarks` table), that's an optional future schema change, not required for migration.
- `auth.users` passwords **cannot** be migrated (only bcrypt hashes, which aren't exported). Plan for a password-reset flow.
- Storage buckets are tiny (2 MB); the real scale cost is the database, and at ~12 KB/user it stays small for a long time.

---

## 5. Recommendation

Given the very small per-user footprint (~12 KB), there's no urgent pressure to migrate. The migration is straightforward whenever you choose to do it, because Lovable Cloud uses the exact same Supabase schema/API. The only friction points are **auth user migration** (passwords) and **re-pointing env vars + redeploying edge functions**.

If you want, I can prepare a migration checklist script (schema export template, storage re-upload script, env-var swap checklist) so the actual cutover is a single guided session. Nothing needs to change in the app today.
