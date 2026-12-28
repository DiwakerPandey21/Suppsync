# SuppSync v2 Upgrade Plan (Phase 0 Audit)

**Branch:** `upgrade/v2` (from `main` at `f1ebce9`)  
**Date:** 2026-12-28  
**Baseline Checks:** `npx tsc --noEmit` (exit 0), `npm run lint` (exit 0), `node --test tests/*.mjs` (27 passed, 0 failed)

---

## 1. Audit Scope & Notes

1. **Skill Reference Discrepancy (R1):** The prompt references `.agents/skills/suppsync-design-system`, `suppsync-data-and-ux`, `suppsync-3d-motion`, and `suppsync-qa-gate`, which do not exist anywhere in the repository or host. Per R1 ("if anything in the prompt does not match the code, trust the code, note it, and continue"), this plan derives all design, data, motion, and QA specifications directly from the prompt's requirements, the existing VeXA WCAG 2.1 palette in `src/app/globals.css`, `src/lib/library-helpers.ts`, and `tests/*.mjs`.
2. **Screenshots Captured (`docs/before/`):**
   - Public routes captured at `1440x900` and `390x844` (12 screenshots):
     - `/` (`home_1440.png`, `home_390.png` — currently redirects signed-out visitors to `/login`)
     - `/login` (`login_1440.png`, `login_390.png`)
     - `/register` (`register_1440.png`, `register_390.png`)
     - `/privacy` (`privacy_1440.png`, `privacy_390.png`)
     - `/terms` (`terms_1440.png`, `terms_390.png`)
     - `/disclaimer` (`disclaimer_1440.png`, `disclaimer_390.png`)
   - **Authenticated route screenshots skipped in Phase 0 (Option B):** Google OAuth blocks `--enable-automation` browsers in CDP Chrome, so automated screenshots for `/dashboard`, `/library`, `/goals`, `/labs`, `/social`, `/profile`, and `/settings` were skipped per user-selected Option B. The user will verify authenticated pages in regular Chrome; in addition, Email + 6-digit OTP sign-in (`src/components/auth/email-otp-form.tsx`) was added to `/login` and `/register` per user authorization to unblock interactive testing.
3. **Existing Route Inventory:** Beyond the 13 primary routes, `src/app/` contains authenticated secondary routes (`/analytics`, `/chat`, `/insights`, `/routine`, `/stack-builder`, `/watch`), public/semi-public discovery & profile routes (`/discover`, `/research/[name]`, `/u/[username]`), and footer info/support routes (`/docs`, `/features`, `/partners`, `/roadmap`, `/security`, `/bugs`). `/demo` does not exist yet and will be added in Phase 5.

---

## 2. Component Map

| Route | Layout Wrapper | Primary Components & Data Dependencies |
|---|---|---|
| `/` | Root (`AuthenticatedShell` excludes chrome) | Currently server redirect (`dashboard` / `login`). Phase 5: `LandingPage` (`DayDial`, product previews, Google & `/demo` CTAs, `PublicHeader`, `Footer`). |
| `/login` | Root (chrome excluded) | `LoginPage` (`signInWithGoogle` server action, `EmailOtpForm`, `LogoFull`, `GlassCard`, `LoginErrorBanner`). Phase 4 adds side-by-side `AuthPreview`. |
| `/register` | Root (chrome excluded) | `RegisterPage` (`signInWithGoogle` server action, `EmailOtpForm`, `LogoFull`, `GlassCard`). Phase 4 adds side-by-side `AuthPreview`. |
| `/dashboard` | `dashboard/layout.tsx` + `AuthenticatedShell` | `DashboardPage` -> `ProgressRing`, `DailyChecklist`, `SupplementTimeline`, `DailyCheckIn`, `InventoryAlerts`, `ExpiryAlerts`, `ConsistencyHeatmap`, `CorrelationChart`, `BudgetWidget`, `WeeklyReport`, `SmartRecs`, `XpBar`, `HandfulScanner`, `SmartTimingOptimizer`, `LogWorkout`, `MoodLogger`, `DailyChallenge`, `StreakFreeze`, `VoiceLogger`, `ConfettiBurst`. Phase 4 integrates `DayDial`. |
| `/library` | `library/layout.tsx` + `AuthenticatedShell` | `LibraryPage` -> `ProgressMiniRing`, `AddSupplementDialog`, `AddScheduleDialog`, `AiAnalysisDialog`, `BarcodeScanner`, inline timeline, inline Stack Coach chat (moving to `StackCoachDrawer` in Phase 4), Stack Versions, Inventory, Alerts, Share Stack card (`toPng`). |
| `/goals` | `goals/layout.tsx` + `AuthenticatedShell` | `GoalsPage` -> summary tiles, custom/edit form (`GlassCard`), category filters, goal cards (`AnimatedCounter`), `GOAL_TEMPLATES`, `ConfettiBurst`. |
| `/labs` | `labs/layout.tsx` + `AuthenticatedShell` | `LabsPage` -> summary tiles, Overview (`latestByMarker` + image import dropzone -> `/api/gemini` + review modal), Biomarkers (`BiomarkerChart` via Recharts), Genetics (`GenotypeLogger`), `LogBiomarkerDialog`. |
| `/social` | `social/layout.tsx` + `AuthenticatedShell` | `SocialPage` -> header stats, Partner Streaks, `Leaderboard`, Find Members, `InteractiveFeedItem`, `SquadsTab`, `CommunityChallenges`, creation modals + FAB (FAB replaced with inline header actions in Phase 1/4). |
| `/profile` | `profile/layout.tsx` + `AuthenticatedShell` | `ProfilePage` -> cover theme/upload, identity banner, inline quick actions, 4 stat tiles, Badges/Milestones, Journey Milestones (merged in Phase 4), Summary Card (`toPng`), QR modal (`qrcode`), Member Card (`toPng`), Edit Profile, `ProgressPhotos`. |
| `/settings` | `settings/layout.tsx` + `AuthenticatedShell` | `SettingsPage` -> search, left sticky nav (plus `<1024px` section switcher in Phase 4), 11 sections (`account`, `security`, `wearables`, `health-goals`, `ai-settings`, `notifications`, `privacy`, `labs`, `export`, `personalization`, `about`) + confirmation modal. Phase 4 renders one section at a time + `Troubleshooting`. |
| `/privacy`, `/terms`, `/disclaimer` | Root (chrome excluded) | Static legal/informational pages. Phase 2/3 adds `PublicHeader` + `Footer`. |
| `/demo` *(new in Phase 5)* | Root / Demo layout | Read-only fixture dashboard (`src/lib/demo-fixtures.ts`) using `DayDial`, `DailyChecklist` (local state), sample heatmap/labs/coach — zero Supabase/DB/AI network requests. |
| Secondary routes (`/analytics`, `/chat`, `/discover`, `/insights`, `/research/[name]`, `/routine`, `/stack-builder`, `/watch`, `/u/[username]`, `/docs`, `/features`, `/partners`, `/roadmap`, `/security`, `/bugs`) | Route layouts + `AuthenticatedShell` (excluded on `/watch`, `/routine`, `/u/*`, `/docs`, `/features`, `/partners`, `/roadmap`, `/security`, `/bugs`) | Existing secondary views; preserve functionality and inherit Phase 2/3 tokens & public/auth chrome split (`PublicHeader` + `Footer` on public info pages). |

---

## 3. Data Source of Every Number Shown

| Page | Displayed Metric | Current Source / Calculation | Phase 1 Canonical Source |
|---|---|---|---|
| **Dashboard** | Progress Ring `%` and `X of Y Taken` | Active `schedules` joined with `supplements` + today's `logs` (`status='taken'`) | Same (`todayLogs` from active `schedules` + today's `logs`) |
| **Dashboard** | Header Streak (`Flame`) | Trailing consecutive days in 28d `heatmapData` where `percentage > 0` | `computeCurrentStreak(takenDates)` from `logs` (`status='taken'`), synced to `profiles.current_streak` |
| **Dashboard** | Time-slot counts (`All/Morning/Afternoon/Evening/Night`) | `DailyChecklist.getTimingGroup(timingDisplay)` | Shared `classifyTimeSlot(sched)` in `src/lib/schedule-helpers.ts` |
| **Dashboard** | Consistency Heatmap `Avg %`, `Perfect Days`, cells | 28d `logs` (`status='taken'`) divided by `schedules.length` per day | Same calculation, rendered in true 7-row weekday calendar (`grid-rows-7 grid-flow-col`) |
| **Dashboard** | `XpBar` Level, Title, Progress, XP | `profiles.xp`, `profiles.level` (`XP_PER_LEVEL = 200`) | `computeLevelFromXp(xp)` (`XP_PER_LEVEL = 200`) |
| **Dashboard** | Budget `/mo`, `/day`, `servings left` | `inventory.cost_per_bottle / (total_capacity / dosage_amount)` | Same (guarded for finite `> 0`) |
| **Library** | Header `N supplements` | `supplements.length` | Same |
| **Library** | `7d Adherence %` (header pill, mini ring, metrics tile) | `recentLogs.filter(taken) / recentLogs.length` (returns `100%` whenever any log exists because `logs` only stores taken rows) | `computeWindowAdherencePct(logs7d, activeSchedulesCount, 7)` (matches Dashboard heatmap) |
| **Library** | `N d streak` | `profiles.current_streak` (stale `0`) | `computeCurrentStreak(takenDates)` from `logs` |
| **Library** | `Sleep / Focus / Energy` 7d avg | `subjective_scores` last 7d via `computeRecentSubjectiveAverage` | Same |
| **Library** | `Inventory Capacity %` & `Low Stock` | `sum(amount_remaining) / sum(total_capacity)`, count `remaining <= low_stock_threshold ?? 5` | Same |
| **Library** | Timeline `Morning/Afternoon/Evening/Night (N)` | `buildTimelineSlots(schedules)` (includes inactive schedules and disagrees with `DailyChecklist` on `post-workout`/`pre-workout`/`pm`/`anytime`) | `buildTimelineSlots(activeSchedules)` delegating to shared `classifyTimeSlot` |
| **Goals** | `Active Goals`, `completed`, `Overall Progress %` | `goals` table (`current_value`, `target_value`) | Same |
| **Goals** | `Logging Streak` | `computeLoggingStreak` on 60d `logs` (`status='taken'`) | Shared `computeCurrentStreak(takenDates)` |
| **Goals** | `Profile Level` & `XP earned` | `profiles.level`, `profiles.xp` | `computeLevelFromXp(xp)` |
| **Labs** | `Tracked Markers` & `total entries` | Distinct marker `name` count & `biomarkers.length` | Same (`N Tracked Markers` / `M Total Entries`) |
| **Labs** | `Within Reference` / `Needs Attention` | `evaluateMarkerStatus(name, latest.value)` vs `getReferenceRange` | Same |
| **Labs** | `Last Lab Draw` & `DNA markers` | `biomarkers[0].record_date`, `genotypes.length` | Same |
| **Social** | `Streak` | `profiles.current_streak` (stale `0`) | `computeCurrentStreak(takenDates)` |
| **Social** | `Level` & `XP` | `profiles.level`, `profiles.xp` | `computeLevelFromXp(xp)` |
| **Social** | `Challenges: N Joined` | `count(*)` on `challenge_participants` (includes expired challenges) | `challenge_participants` inner-joined with active `challenges` (`end_date >= todayStr`) |
| **Social** | `Leaderboard` | `leaderboard_cache` (never written anywhere in app) | Synced on `awardXp` / profile load + fallback merge with `profiles` |
| **Profile** | `Adherence %`, `Doses Logged`, `Active Days` | `logs` (`takenCount / allLogs.length`), distinct `log_date` | `computeWindowAdherencePct` (or labelled window adherence), `takenCount`, distinct `log_date` |
| **Profile** | `Streak` | `profiles.current_streak` (stale `0`) | `computeCurrentStreak(takenDates)` |
| **Profile** | `Level` | `profile?.level || Math.floor((profile?.xp || takenCount*10)/100)+1` (uses 100 XP/level) | `computeLevelFromXp(xp)` (`XP_PER_LEVEL = 200`) |
| **Profile** | `Supplements`, `Biomarkers` | `supplements` count, `biomarkers` row count labelled `"Biomarkers"` | `Supplements` count; `Lab Entries` count with `N tracked markers` subtext |
| **Settings** | `Display Name`, `Username`, `Bio`, `Member since` | `profiles` row (`display_name`, `username`, `bio`, `created_at` — empty if row missing) | `ensureUserProfile` + `resolveProfileIdentity` fallback to `auth.users` metadata & `created_at` |

---

## 4. Phase 1 Root Causes (Items 1–14) & Security Findings Summary

### 4.1 Phase 1 Root Causes (Items 1–14)

| # | Issue | Exact Root Cause in Code | Phase 1 Fix |
|---|---|---|---|
| 1 | Level mismatch (Profile 6 vs Dashboard/Goals/Social 2) | `src/app/profile/page.tsx:198` divides XP by `100` (`takenCount * 10` fallback), whereas `src/components/dashboard/xp-bar.tsx:8,144` divides by `200`, and `goals`/`social` read `profiles.level`. | Centralize `computeLevelFromXp(xp)` (`XP_PER_LEVEL = 200`) in `src/lib/stats-helpers.ts` and sync `profiles.level` across Dashboard, Library, Goals, Social, and Profile. |
| 2 | Streak mismatch (0 on Profile/Social/Library vs 1 on Dashboard/Goals) | `profile/page.tsx`, `social/page.tsx`, and `library/page.tsx` read `profiles.current_streak` which is never updated on dose logs; `dashboard` and `goals` compute from `logs`. | Compute via shared `computeCurrentStreak(takenDates)` from `logs` on all 5 pages, and sync `profiles.current_streak` + `leaderboard_cache.streak` on dose log/unlog. |
| 3 | Morning 9 / Evening 7 (Dashboard) vs Morning 7 / Evening 9 (Library) | `DailyChecklist.getTimingGroup` (`src/components/dashboard/daily-checklist.tsx:28-35`) vs `buildTimelineSlots` (`src/lib/library-helpers.ts:456-489`) classify `post-workout`, `pre-workout`, `pm`, `anytime`, and solar triggers differently; `library/page.tsx:151` also omits `.eq('is_active', true)`. | Share `classifyTimeSlot()` from `src/lib/schedule-helpers.ts` in both `DailyChecklist` and `buildTimelineSlots`, and filter Library timeline to active schedules. |
| 4 | Library 100% 7d adherence vs Dashboard heatmap 1 active day | `library/page.tsx:155` queries `logs` (which only has `status='taken'` rows), dividing `taken / totalLogs` -> always `100%` if >=1 log exists. | Compute 7d adherence via `computeWindowAdherencePct(logs7d, activeSchedulesCount, 7)` matching Dashboard's daily percentage denominator. |
| 5 | Library shows "Some library data could not be refreshed" | `library/page.tsx:163-180` triggers the global error banner if *any* of 7 parallel queries (including optional `stack_versions`, `subjective_scores`, or optional `profiles` columns) returns an error. | Separate core queries (`supplements`, `schedules`, `inventory`, `logs`) from optional queries (`stack_versions`, `subjective_scores`); degrade optional queries gracefully and log exact table errors. |
| 6 | Heatmap rows labelled Mon/Wed/Fri when rows are weeks | `src/components/dashboard/consistency-heatmap.tsx:78-96` puts 3 weekday labels (`Mon/Wed/Fri`) next to `grid-cols-7 grid-rows-4 grid-flow-col` (4-row flow, unaligned to weekdays). | Render a 7-row weekday calendar (`grid-rows-7 grid-flow-col`) padded by `startDate.getDay()` with `Mon/Wed/Fri` aligned to true weekday rows. |
| 7 | "Today's log timeline" 6a–4p cutoff | `src/components/dashboard/supplement-timeline.tsx:117-127` uses `overflow-x-auto` with `scrollbar-hide`, cropping `5p-11p` visually in the 5-col layout, omits hours `0..5`, and doesn't listen for log updates. | Render a full-day timeline (`Morning 6a–12p`, `Afternoon 12p–5p`, `Evening 5p–9p`, `Night 9p–6a` or uncropped responsive track) and refresh on `suppsync:logs-updated`. |
| 8 | Profile "SuppSync Member", empty Settings fields, blank "Member since", `@member` share card | `src/app/auth/callback/route.ts` does not initialize `profiles`; `profile`, `settings`, and `library` do not fall back to `auth.users` metadata or `user.created_at`. | Add `ensureUserProfile` + `resolveProfileIdentity` in `src/lib/profile-helpers.ts`, invoke in `auth/callback` and profile/settings/library loaders. |
| 9 | Profile name & username unreadable against maroon banner | `src/app/profile/page.tsx:369` (and `src/app/u/[username]/page.tsx:196`) applies `-mt-14` to the entire identity row, pulling `#7B1928` name/`@username` onto the dark maroon gradient. | Apply negative margin only to the avatar (`-mt-12`), keeping name, `@username`, and bio on the `#FBF5EE` card surface below the cover. |
| 10 | Empty leaderboard despite user XP | `src/components/social/leaderboard.tsx:28` reads `leaderboard_cache`, which is never populated anywhere in the codebase. | Upsert user's `leaderboard_cache` row in `awardXp` & `ensureUserProfile`, and merge/fallback to `profiles` (`is_public=true` or current user) in `Leaderboard`. |
| 11 | Social "3 Joined" challenges vs "No active challenges" | `src/app/social/page.tsx:109-114` counts all `challenge_participants` rows (including expired challenges), while `CommunityChallenges` (`src/components/social/community-challenges.tsx:41`) filters `end_date >= today`. | Query `activeChallengesCount` with `challenges!inner(end_date)` filtered `>= todayStr` so header count matches active list; optionally show past challenges toggle. |
| 12 | Bottom nav covering content (Settings, Profile) & floating mic/+ collisions | `BottomNav` (`src/components/layout/bottom-nav.tsx`) is fixed at all widths (`>=1024px` too); `VoiceLogger` (`voice-logger.tsx:223`) and Social FAB (`social/page.tsx:593`) use `fixed bottom-24 right-4`. | Hide `BottomNav` at `lg:` (`>=1024px`) where `Sidebar` renders; add safe-area bottom clearance below `1024px`; dock `VoiceLogger` and Social actions inline. |
| 13 | Profile "Biomarkers 15" vs Labs "3 tracked markers and 15 entries" | `src/app/profile/page.tsx:177-180` fetches row count (`15`) and labels it `"Biomarkers"`. | Query biomarker `name` on Profile to display `Lab Entries` (`15`) with `3 tracked markers` subtitle, matching Labs. |
| 14 | Repeated schedules in same time slot raise no warning | `src/components/library/add-schedule-dialog.tsx:86` inserts directly without checking existing active schedules in the same slot. | Check `findDuplicateSlotSchedules` for `(supplementId, targetSlot)` and render an inline duplicate warning requiring explicit confirmation before inserting. |

### 4.2 Security Findings Summary (App-Code Guards Only; No DB/RLS Migrations Without User Approval)

**Guardrail R1(c):** All Phase 1 fixes are pure application-code changes. **No SQL or RLS migrations will be applied without explicit user approval.**

- **DB / RLS Findings (to report & ask user before any migration):**
  1. **CRITICAL:** `supabase/create_push_subscriptions.sql:23-24` has `for select using (true)` on `push_subscriptions` (readable by any `anon` client), and `.env.local` lacks `SUPABASE_SERVICE_ROLE_KEY`, causing `src/app/api/push/send/route.ts:15` to fall back to `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
  2. **HIGH:** `supabase/fix_rls_recursion.sql:10-14` and `supabase/missing_tables_migration.sql:55-68` expose `squads` (including `invite_code`) and `squad_members` to any authenticated user (`auth.uid() is not null`).
  3. **MEDIUM:** `activities`, `follows`, `feed_reactions`, `feed_comments`, and `challenge_participants` (`v6`, `v8`, `v9`) allow `for select using (true)` to unauthenticated `anon` clients.
  4. **UNVERIFIED CORE TABLES:** `profiles`, `supplements`, `schedules`, `logs`, `inventory`, `biomarkers`, `subjective_scores`, `protocols`, and `progress_photos` have no checked-in `CREATE TABLE` / `ENABLE ROW LEVEL SECURITY` SQL in `supabase/` and must be confirmed directly in Supabase Dashboard.
- **API & Client Code Fixes (Phase 1):**
  - Add `src/lib/api-guard.ts` with per-user in-memory sliding-window rate limiting (noting per-process scope for `docs/qa-report.md`) and strict payload/MIME/size caps (`<= 5 MB` image, `PNG`/`JPEG`/`WebP` only) across `/api/analyze-stack`, `/api/chat`, `/api/gemini`, `src/app/labs/page.tsx`, and `src/components/dashboard/handful-scanner.tsx`.
  - Fail closed in `/api/cron/reminders` (`!process.env.CRON_SECRET`) and `/api/push/send` (`!process.env.SUPABASE_SERVICE_ROLE_KEY`).

---

## 5. Files to Change (Sequential Disjoint Plan: Phases 1–6)

Phases execute sequentially (`Phase 1 -> Phase 2 & 3 -> Phase 4 -> Phase 5 -> Phase 6`) and commit as `phase N: summary`, verifying `npx tsc --noEmit`, `npm run lint`, `node --test tests/*.mjs`, and `npm run build` after each phase.

- **Phase 1 (Data/Bug Fixes 1–14 + API/Image Guards; app code only):**
  - New helpers/tests: `src/lib/stats-helpers.ts`, `src/lib/schedule-helpers.ts`, `src/lib/profile-helpers.ts`, `src/lib/api-guard.ts`, `tests/stats-schedule-profile.test.mjs`, `tests/api-guard.test.mjs`
  - Updated logic/routes: `src/lib/library-helpers.ts`, `src/app/auth/callback/route.ts`, `src/app/api/analyze-stack/route.ts`, `src/app/api/chat/route.ts`, `src/app/api/gemini/route.ts`, `src/app/api/cron/reminders/route.ts`, `src/app/api/push/send/route.ts`
  - Updated components/pages: `src/components/dashboard/consistency-heatmap.tsx`, `supplement-timeline.tsx`, `daily-checklist.tsx`, `xp-bar.tsx`, `voice-logger.tsx`, `handful-scanner.tsx`, `src/components/library/add-schedule-dialog.tsx`, `src/components/social/leaderboard.tsx`, `community-challenges.tsx`, `src/app/dashboard/page.tsx`, `library/page.tsx`, `goals/page.tsx`, `labs/page.tsx`, `social/page.tsx`, `profile/page.tsx`, `settings/page.tsx`, `u/[username]/page.tsx`
- **Phase 2 & 3 (Design System & App Shell):**
  - Tokens & root: `src/app/globals.css`, `src/app/layout.tsx`
  - UI primitives: `src/components/ui/page-container.tsx`, `page-header.tsx`, `section-card.tsx`, `stat-tile.tsx`, `empty-state.tsx`
  - App shell & public chrome: `src/components/layout/authenticated-shell.tsx`, `public-header.tsx`, `sidebar.tsx`, `mobile-top-bar.tsx`, `bottom-nav.tsx`, `command-palette.tsx`, `footer.tsx` (public-only + `NEXT_PUBLIC_SUPPORT_EMAIL` gating)
  - Route layouts (`dashboard`, `library`, `goals`, `labs`, `social`, `profile`, `settings`, `analytics`, `chat` preserving `pb-24`/test contract, `discover`, `insights`, `stack-builder`)
- **Phase 4 (Page Upgrades):**
  - `src/app/dashboard/page.tsx`, `library/page.tsx`, `goals/page.tsx`, `labs/page.tsx`, `social/page.tsx`, `profile/page.tsx`, `settings/page.tsx` (single-section view + `<1024px` section switcher + `Troubleshooting`), `login/page.tsx`, `register/page.tsx`
  - Supporting components: `src/components/labs/biomarker-card.tsx`, `src/components/library/stack-coach-drawer.tsx`, `src/components/auth/auth-preview.tsx`, `src/components/dashboard/correlation-chart.tsx`, `src/components/dashboard/budget-widget.tsx`
- **Phase 5 (Day Dial, Motion, Landing `/`, `/demo`, Metadata & Error Pages):**
  - `src/components/day-dial/day-dial-svg.tsx`, `day-dial-3d.tsx` (WebGL `try/catch` + reduced-motion/no-WebGL SVG fallback), `day-dial.tsx`
  - `src/components/landing/landing-page.tsx`, `src/lib/demo-fixtures.ts`, `src/app/page.tsx`, `src/app/demo/page.tsx`, `src/components/layout/footer.tsx` (`/demo` link)
  - `src/app/features/page.tsx`, `bugs/page.tsx`, `partners/page.tsx` (`NEXT_PUBLIC_SUPPORT_EMAIL` gating), `src/app/opengraph-image.tsx`, `src/app/icon.tsx` (conflict-checked vs `favicon.ico` on build), `src/app/not-found.tsx`, `src/app/error.tsx`, `tests/demo-day-dial.test.mjs`
- **Phase 6 (QA Gate & Final Report):**
  - `docs/after/*.png`, `docs/qa-report.md`
