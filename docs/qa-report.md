# SuppSync v2 QA Report

**Branch:** `upgrade/v2` (branched from `main` at `f1ebce9`)  
**Date:** `2026-12-29`  
**Target Environment:** Local production server (`npm run build` + `npm run start`) and static/unit verification suites  
**Deployment Status:** Not deployed; `main` untouched

---

## 1. Executive Summary & Test Scope Notes

1. **Reference Skills Discrepancy:** `.agents/skills/` (`suppsync-design-system`, `suppsync-data-and-ux`, `suppsync-3d-motion`, `suppsync-qa-gate`) did not exist in the repository or host environment. All QA gates were executed directly against `ORIGINAL_REQUEST.md`, `docs/upgrade-plan.md`, and `SPEC.md`.
2. **Auth & Browser Scope (User-Authorized Options A & B):**
   - **Option A:** Email + 6-digit OTP sign-in (`src/components/auth/email-otp-form.tsx`) was added alongside Google OAuth on `/login` and `/register`.
   - **Option B:** Google OAuth blocks `--enable-automation` Chrome in automated CDP sessions. Consequently, live-Supabase authenticated browser checks and `docs/before/` + `docs/after/` screenshots for authenticated routes (`/dashboard`, `/library`, `/goals`, `/labs`, `/social`, `/profile`, `/settings`) are **`NOT RUN`** in automated Chrome and remain deferred to the user's regular Chrome session.
3. **Database / RLS Guardrail:** Per guardrail R1(c), no SQL or RLS migrations were executed against Supabase. Database security findings were audited read-only and are documented in Section 7 for user review and approval.

---

## 2. Build & Automated Verification (Gate 1 — PASS)

| Check | Command | Result | Evidence / Notes |
|---|---|---|---|
| TypeScript typecheck | `npx tsc --noEmit` | **PASS** | Exit code `0` |
| ESLint | `npm run lint` | **PASS** | Exit code `0` |
| Unit & static-audit test suite | `node --test tests/*.mjs` | **PASS** | `55 passed, 0 failed` across all 9 test files (`api-guard.test.mjs`, `challenger-auth-resilience.test.mjs`, `challenger-palette-layout.test.mjs`, `challenger-security-edge.test.mjs`, `challenger-shard2-probes.test.mjs`, `demo-day-dial.test.mjs`, `library-helpers.test.mjs`, `stats-schedule-profile.test.mjs`, `vexa-contrast.test.mjs`) |
| Production build | `npm run build` | **PASS** | Exit code `0`; `37/37` static/dynamic routes compiled in `19.6s` (non-fatal `middleware` deprecation & `DEP0205` warnings noted) |

---

## 3. Browser, Responsive & Screenshot Verification

### 3.1 Public, Demo, Auth & Info Routes (Production `next start` — PASS)

- **Viewports Verified:** `390x844` (mobile), `768x1024` (tablet), `1440x900` (desktop), and 200% zoom (`720x450`).
- **Routes Tested:** `/`, `/demo`, `/login`, `/register`, `/privacy`, `/terms`, `/disclaimer`, `/security`, `/docs`, `/features`, `/partners`, `/roadmap`, `/bugs`.
- **Layout & Runtime Assertions:**
  - Zero horizontal overflow (`scrollWidth === clientWidth`) across all tested routes and viewports.
  - Zero clipped text, zero console errors, and zero unexpected failed network requests.
- **Error & Edge States:**
  - `/nonexistent-404`: Renders custom VeXA 404 page (`We couldn't find that page`) with a single `<h1>` and zero horizontal overflow (`PASS`).
  - `/login?error=auth-failure` & `/register?error=auth-failure`: Render accessible `role="alert"` error banners (`PASS`).
- **Screenshots Captured (`docs/after/`, 14 PNGs):**
  - `home_1440.png`, `home_390.png`
  - `demo_1440.png`, `demo_390.png`
  - `login_1440.png`, `login_390.png`
  - `register_1440.png`, `register_390.png`
  - `privacy_1440.png`, `privacy_390.png`
  - `terms_1440.png`, `terms_390.png`
  - `disclaimer_1440.png`, `disclaimer_390.png`

### 3.2 Authenticated Routes — `NOT RUN` (Live Browser Against Live Supabase, per Option B)

- **Routes:** `/dashboard`, `/library`, `/goals`, `/labs`, `/social`, `/profile`, `/settings`.
- **Unauthenticated Middleware Guard (`PASS`):** Confirmed unauthenticated requests to protected routes redirect cleanly to `/login?redirectedFrom=...` via middleware.
- **Live Authenticated Browser Render & Screenshots (`NOT RUN` — Option B):** Live authenticated browser verification and `docs/before/` + `docs/after/` screenshots were skipped in automated Chrome because Google OAuth blocks `--enable-automation` browsers. These routes remain for the user to inspect in regular Chrome.
- **Code & Test Coverage (`PASS`):** All 14 Phase 1 fixes and Phase 2–4 upgrades were verified at the TypeScript, ESLint, helper unit-test, static-audit, and Gate 2 review/challenger level with `0` blocking findings remaining.

---

## 4. Phase 1 Items (1–14) Verification Status

| # | Phase 1 Item | Code & Unit/Static Verification | Live Supabase Browser Check |
|---|---|---|---|
| 1 | Level mismatch (Profile vs Dashboard/Goals/Social) | **PASS** — Centralized `computeLevelFromXp(xp)` (`XP_PER_LEVEL = 200`) in `src/lib/stats-helpers.ts`, synced across Dashboard, Library, Goals, Social, and Profile (`tests/stats-schedule-profile.test.mjs`). | **NOT RUN** (Option B) |
| 2 | Streak mismatch across Dashboard, Library, Goals, Social, Profile | **PASS** — Shared `computeCurrentStreak(takenDates)` from `logs` (`status='taken'`) and `profiles.current_streak` / `leaderboard_cache.streak` sync on log/unlog (`tests/stats-schedule-profile.test.mjs`). | **NOT RUN** (Option B) |
| 3 | Morning/Evening slot count mismatch (Dashboard vs Library) | **PASS** — Shared `classifyTimeSlot()` in `src/lib/schedule-helpers.ts` used by `DailyChecklist` and `buildTimelineSlots`; Library timeline filtered to active schedules (`tests/stats-schedule-profile.test.mjs`, `tests/library-helpers.test.mjs`). | **NOT RUN** (Option B) |
| 4 | Library 100% 7d adherence inflation | **PASS** — Uses `computeWindowAdherencePct(logs7d, activeSchedulesCount, 7)` matching Dashboard's daily percentage denominator (`tests/stats-schedule-profile.test.mjs`). | **NOT RUN** (Option B) |
| 5 | Library spurious "Some library data could not be refreshed" banner | **PASS** — Core queries (`supplements`, `schedules`, `inventory`, `logs`) separated from optional queries (`stack_versions`, `subjective_scores`) with graceful degradation. | **NOT RUN** (Option B) |
| 6 | Consistency Heatmap weekday row alignment (`Mon/Wed/Fri`) | **PASS** — 7-row weekday calendar (`grid-rows-7 grid-flow-col`) padded by `startDate.getDay()` so `Mon/Wed/Fri` labels align with true weekday rows. | **NOT RUN** (Option B) |
| 7 | "Today's log timeline" 6a–4p cutoff & stale state | **PASS** — Full 24-hour slot breakdown (`Morning 6a–12p`, `Afternoon 12p–5p`, `Evening 5p–9p`, `Night 9p–6a`) without `overflow-x-auto` truncation and refreshes on `suppsync:logs-updated`. | **NOT RUN** (Option B) |
| 8 | Missing `profiles` row fallback ("SuppSync Member", blank "Member since", `@member`) | **PASS** — `ensureUserProfile` and `resolveProfileIdentity` in `src/lib/profile-helpers.ts` wired into `auth/callback` and profile/settings/library loaders (`tests/stats-schedule-profile.test.mjs`). | **NOT RUN** (Option B) |
| 9 | Profile name/username contrast collision against dark cover banner | **PASS** — Negative top margin (`-mt-12`) scoped to avatar only; identity text sits on `#FBF5EE` card surface (`tests/challenger-palette-layout.test.mjs`). | **NOT RUN** (Option B) |
| 10 | Empty leaderboard despite user XP | **PASS** — `awardXp` and `ensureUserProfile` upsert `leaderboard_cache`; `Leaderboard` merges/falls back to `profiles` (`is_public=true` or current user). | **NOT RUN** (Option B) |
| 11 | Social "3 Joined" challenges vs "No active challenges" | **PASS** — `activeChallengesCount` inner-joins `challenges` filtered to `end_date >= todayStr`, matching `CommunityChallenges`. | **NOT RUN** (Option B) |
| 12 | Bottom nav covering content & floating mic/FAB collisions | **PASS** — `BottomNav` hidden at `lg:` (`>=1024px`), safe-area bottom clearance below `1024px`, `VoiceLogger` and Social creation actions docked inline (`tests/challenger-palette-layout.test.mjs`). | **NOT RUN** (Option B) |
| 13 | Profile "Biomarkers" row count vs Labs tracked marker count | **PASS** — Profile queries biomarker `name` to display `Lab Entries` with `N tracked markers` subtitle, matching Labs. | **NOT RUN** (Option B) |
| 14 | Repeated schedules in same time slot without warning | **PASS** — `findDuplicateSlotSchedules(supplementId, targetSlot)` in `add-schedule-dialog.tsx` shows an inline duplicate warning requiring explicit confirmation (`tests/library-helpers.test.mjs`). | **NOT RUN** (Option B) |

---

## 5. Accessibility, Performance & Lighthouse (Mobile on Production `next start`)

### 5.1 Lighthouse & Chrome DevTools Trace Results

| Route (Mobile) | Accessibility | Best Practices | SEO | Agentic Browsing | Trace LCP | Trace CLS | Lighthouse Performance (85+ Target) |
|---|---|---|---|---|---|---|---|
| `/` | **100** | **100** | **100** | **100** (51 passed, 0 failed) | **1.70s** (`PASS` < 2.5s) | **0.00** (`PASS` < 0.1) | **NOT RUN** *(tool scope — see note)* |
| `/demo` | **100** | **100** | **100** | **100** (52 passed, 0 failed) | **0.28s** (`PASS` < 2.5s) | **0.00** (`PASS` < 0.1) | **NOT RUN** *(tool scope — see note)* |
| `/login` | **100** | **100** | **100** | **100** (52 passed, 0 failed) | **0.25s** (`PASS` < 2.5s) | **0.00** (`PASS` < 0.1) | **NOT RUN** *(tool scope — see note)* |

> **Tool Scope Note:** `chrome-devtools-mcp`'s `lighthouse_audit` tool evaluates Accessibility, Best Practices, SEO, and Agentic Browsing and does not compute a numeric Lighthouse Performance score. Core Web Vitals targets (`LCP < 2.5s` and `CLS < 0.1`) were measured directly via Chrome DevTools `performance_start_trace` and passed on all three routes; the numeric Lighthouse Performance score remains **`NOT RUN` (tool scope)**.

### 5.2 Accessibility & Semantic Checks (`PASS`)

- **Keyboard Navigation:** `Tab` traversal and visible focus indicators (`focus-visible`) verified across interactive controls.
- **Landmarks & Headings:** Semantic `<main>` landmark and single `<h1>` verified per route (`LogoText` rendered as `<span>`; `24-Hour Day Dial` and `Today's Stack Preview` rendered as `<h2>`).
- **200% Zoom:** Verified at `720x450` with zero horizontal overflow and readable wrapping.
- **WCAG 2.1 AA Contrast:** Verified programmatically via `tests/vexa-contrast.test.mjs` and `tests/challenger-palette-layout.test.mjs`.

---

## 6. 3D Day Dial & `/demo` Isolation (PASS)

1. **WebGL & Fallback Behavior (`PASS`):**
   - `DayDial3D` (`src/components/day-dial/day-dial-3d.tsx`) renders `data-dial-mode="webgl-3d"` when WebGL is supported.
   - Under `prefers-reduced-motion: reduce` (tested via `emulate`) **and** on simulated `webglcontextlost`, `DayDial3D` cleanly switches to `data-dial-mode="svg-fallback"` (`DayDialSvg`) with `hasCanvas: false`, `hasSvg: true`, and zero console errors.
   - Geometry creation (`buildTorusGeometry`), buffer uploads (`gl.bufferData`), and per-frame rendering (`gl.drawElements`) are guarded by `try/catch` blocks calling `triggerFallback()`.
2. **`/demo` Network Isolation (`PASS`):**
   - Inspected `/demo` network log (`55` requests): zero Supabase, database, or `/api/*` requests.
   - Interactive dose logging, slot filtering, and Stack Coach preset replies run deterministically in local memory via `src/lib/demo-fixtures.ts` (`tests/demo-day-dial.test.mjs`).

---

## 7. Security Findings (Read-Only Audit; No DB/RLS Migrations Run)

### 7.1 Application-Code Protections (`PASS`)

- **No Client Secret Leaks:** Verified zero `NEXT_PUBLIC_` exposure for `GEMINI_API_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` (`tests/challenger-security-edge.test.mjs`).
- **API Route Guards (`src/lib/api-guard.ts`):**
  - `/api/analyze-stack`, `/api/chat`, `/api/gemini`, and `/api/push/send` enforce authentication (`401`), strict payload/MIME (`PNG`/`JPEG`/`WebP` `<= 5 MB`) and prototype-pollution guards, and per-user sliding-window rate limits (`429` with `Retry-After`) (`tests/api-guard.test.mjs`).
  - **Caveat:** The rate limiter in `src/lib/api-guard.ts` is in-memory per serverless/process instance (not shared across distributed isolates without an external store such as Upstash Redis).
- **Fail-Closed Endpoints:** `/api/cron/reminders` (`500`/`401` when `CRON_SECRET` is missing/invalid) and `/api/push/send` (`500` when `SUPABASE_SERVICE_ROLE_KEY` is missing) fail closed.
- **Open Redirect Prevention:** `src/app/auth/callback/route.ts` sanitizes the `next` redirect parameter (`tests/challenger-auth-resilience.test.mjs`).

### 7.2 Supabase RLS & Environment Findings (REPORTED — NOT MODIFIED per R1(c))

| Severity | Finding | Location / Reference | Recommended User Action |
|---|---|---|---|
| **CRITICAL** | `push_subscriptions` defines `for select using (true)`, allowing any `anon` client to read all push endpoints, keys, and timezones. Additionally, `.env.local` lacks `SUPABASE_SERVICE_ROLE_KEY` (causing `/api/push/send` to fail closed `500` until configured). | `supabase/create_push_subscriptions.sql:23-24`, `.env.local` | Replace `using (true)` with `auth.uid() = user_id` for user reads/writes, rely on `SUPABASE_SERVICE_ROLE_KEY` in server cron/push routes, and add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` / deployment secrets. |
| **HIGH** | `squads` and `squad_members` allow `for select using (auth.uid() is not null)`, exposing invite codes and private squad rosters to any signed-in user. | `supabase/fix_rls_recursion.sql:10-14` | Restrict `squads` and `squad_members` `SELECT` policies to squad members (or public squads only) via a `SECURITY DEFINER` membership helper. |
| **MEDIUM** | `activities`, `follows`, `leaderboard_cache`, `challenges`, `challenge_participants`, `feed_reactions`, and `feed_comments` allow `FOR SELECT USING (true)` to unauthenticated `anon` clients. | `supabase/v6_*`–`v9_*`, `supabase/missing_tables_migration.sql` | Restrict social/community `SELECT` policies to `auth.uid() is not null` (or owner/follower visibility where appropriate). |
| **UNVERIFIED CORE TABLES** | `biomarkers`, `inventory`, `logs`, `profiles`, `protocols`, `schedules`, `subjective_scores`, and `supplements` lack checked-in `CREATE TABLE` / `ENABLE ROW LEVEL SECURITY` SQL in `supabase/`. | `supabase/` | Confirm directly in Supabase Dashboard (`pg_tables.rowsecurity = true`) that RLS is enabled and scoped to `auth.uid() = user_id` on every core table. |
| **OPTIONAL ENV** | `NEXT_PUBLIC_SUPPORT_EMAIL` is unset in `.env.local`. Support email links are cleanly hidden across footer, `/features`, `/bugs`, `/partners`, and `/security`. | `.env.local` | Set `NEXT_PUBLIC_SUPPORT_EMAIL` in environment variables if a public support contact address is desired. |

---

## 8. Cleanup & Remaining Items

- **Database Hygiene:** Zero synthetic database rows or test accounts were created in Supabase.
- **Git & Deployment Hygiene:** All changes remain confined to local branch `upgrade/v2`; `main` was not modified and nothing was deployed.
- **Remaining User Actions:**
  1. Inspect authenticated routes (`/dashboard`, `/library`, `/goals`, `/labs`, `/social`, `/profile`, `/settings`) in a regular Chrome session (Option B).
  2. Review and apply the Supabase RLS & `SUPABASE_SERVICE_ROLE_KEY` recommendations in Section 7.2.
  3. Optionally run a standard Lighthouse Performance audit in Chrome DevTools / CLI if a numeric Performance score is required alongside the verified `LCP` (`0.25s–1.70s`) and `CLS` (`0.00`) trace metrics.
