# SuppSync Haven Glass Upgrade — Master Plan (`docs/plan.md`)

**Branch:** `upgrade/v2`  
**Workspace:** `d:\Gym_supplement_tracker\gym-supplement-tracker`  
**Status:** Wave 0 Scout & Audit complete; Wave 1 Foundation starting.

---

## Wave 0 UI Audit Summary (`docs/before/`)

**Audit Build & Runtime:** `npm run build` (Next.js 16.1.6 Turbopack) + `next start -p 3005`  
**Screenshots Output:** `docs/before/` (28 PNGs across 14 public routes at `390x844` and `1440x900`)

### Public Routes Captured (`390x844` & `1440x900`)
All 14 reachable public routes returned HTTP `200`, `0` console errors, `0` failed network requests, `0` HTTP `>= 400` responses, and `0` horizontal overflows (`scrollWidth <= clientWidth`):
`/`, `/demo`, `/login`, `/register`, `/privacy`, `/terms`, `/disclaimer`, `/features`, `/docs`, `/roadmap`, `/security`, `/bugs`, `/partners`, `/discover`.

### Protected Route Redirects (Signed Out)
All 8 tested protected routes redirected cleanly via HTTP `307` -> `/login`:
`/workouts`, `/dashboard`, `/library`, `/goals`, `/labs`, `/social`, `/profile`, `/settings`.

### Observed Visual & UX Issues (vs `design/reference.png` & `SWARM_PROMPT.md`)
1. **Legacy visual design system across the entire app:** Every route still renders the `#F6F1E5` cream background, `#2D4B3A` forest green controls, `#9A3422` maroon/ember accents, and system `ui-sans-serif` font instead of `Manrope` and Haven Glass (`public/haven/room.webp`, frosted glass window `rgba(86,90,82,.38)`, `backdrop-filter: blur(28px) saturate(1.35)`, white `PillTabs`, floating `NavRail`, mint gradient `#E3FBB0 -> #8EF0D6 -> #3CC4B4`).
2. **`/discover` renders authenticated shell & placeholder identity while signed out:** Reachable unauthenticated (`HTTP 200`), yet renders inside the signed-in sidebar/bottom-nav showing `"SuppSync Member"`, `"@member"`, and fixed mobile bottom nav overlapping content.
3. **Inconsistent typography scale & prohibited all-caps labels:** `h1` varies across routes (`48px`, `30px`, `20px`), and all-caps section/footer headings conflict with the Haven design rule ("No all caps").
4. **Day Dial & Consistency Heatmap gaps (`/` & `/demo`):** `24-Hour Day Dial` uses WebGL / segmented rings instead of the glowing mint `ArcDial`; Consistency Heatmap uses 4 rows with misaligned `Mon/Wed/Fri` labels instead of 7 weekday rows.
5. **Mobile (`390x844`) layout density and wrapping:** `/` (`7471px`) and `/demo` (`6253px`) are overly tall on mobile; time-window chips wrap instead of sitting in horizontally scrollable `PillTabs`.
6. **Implementation wording leaked in user-facing copy:** `/workouts`, `/roadmap`, `/security`, `/settings`, `/privacy` reference `"Supabase"` / `"Supabase Auth"` / `"Supabase PostgreSQL"` (only `/privacy` may reference third-party processors).

---

## § 1. Component & Route Map

### 1.1 Stack & Versions (`package.json`)
- **Framework / Runtime:** `next` `16.1.6`, `react` `19.2.3`, `react-dom` `19.2.3`, `typescript` `^5`
- **Styling / UI:** `tailwindcss` `^4`, `@tailwindcss/postcss` `^4`, `tw-animate-css` `^1.4.0`, `shadcn` `^3.8.5`, `radix-ui` `^1.4.3`, `class-variance-authority` `^0.7.1`, `clsx` `^2.1.1`, `tailwind-merge` `^3.5.0`, `lucide-react` `^0.576.0`
- **Motion / Charts / Export:** `framer-motion` `^12.34.5` (no new animation library added), `recharts` `^3.8.0`, `html-to-image` `^1.11.13`, `qrcode` `^1.5.4`, `html5-qrcode` `^2.3.8`
- **Backend / AI / Validation / State:** `@supabase/ssr` `^0.9.0`, `@supabase/supabase-js` `^2.98.0`, `@ai-sdk/google` `^3.0.43`, `@ai-sdk/react` `^3.0.118`, `@google/generative-ai` `^0.24.1`, `ai` `^6.0.116`, `zod` `^4.3.6`, `zustand` `^5.0.11`, `react-hook-form` `^7.71.2`, `@hookform/resolvers` `^5.2.2`, `react-markdown` `^10.1.0`, `web-push` `^3.6.7`

### 1.2 Route Classification
- **Signed-in App Routes (`HavenShell` + `NavRail` + `OnboardingFlow` + `CommandPalette`):**
  `/dashboard`, `/library`, `/goals`, `/workouts`, `/labs`, `/social`, `/profile`, `/settings`, `/analytics`, `/chat`, `/insights`, `/routine`, `/stack-builder`, `/watch`
- **Public Info & Discovery Routes (`HavenShell` + `PublicHeader` + `Footer`, NO `NavRail`):**
  `/privacy`, `/terms`, `/disclaimer`, `/docs`, `/features`, `/partners`, `/roadmap`, `/security`, `/bugs`, `/discover`, `/research/[name]`, `/u/[username]`
- **Standalone / Entry / Fallback Routes (NO `NavRail`, NO duplicate `HavenShell`):**
  `/`, `/demo`, `/login`, `/register`, `/auth/callback`, `/auth/signout`, `not-found.tsx`, `error.tsx`
- **API Routes:**
  `/api/analyze-stack`, `/api/chat`, `/api/gemini`, `/api/cron/reminders`, `/api/push/send`

---

## § 2. Data Sources, Known Mismatches & UX Gaps

1. **7-Day Adherence Excludes Pre-Schedule Days:** `computeDailyAdherenceMap` & `computeWindowAdherencePct` in `src/lib/stats-helpers.ts` must accept schedule objects (`created_at`, `is_active`) so days before any schedule existed are excluded from the denominator, while days after `created_at` with 0 logs count as `0%`.
2. **Explicit Timezone Support for Midnight Boundaries:** `getLocalDateString(date, timeZone?)` uses `Intl.DateTimeFormat('en-CA', { timeZone })` when `timeZone` is supplied, tested across `Asia/Kolkata` midnight rollover (`2026-12-29T18:31:00Z` -> `2026-12-30`).
3. **DayDial Built on `ArcDial`:** Retire WebGL `day-dial-3d.tsx` and 4-quadrant `day-dial-svg.tsx`; build `ArcDial` (270 deg arc, 31 ticks, 22px mint gradient with glow, 700ms ease-out tween, center action button, `sr-only` text summary).
4. **DailyCheckIn Sliders:** Upgrade raw range inputs to Haven `PillSlider` (`Energy`, `Focus`, `Sleep Quality`).
5. **Library Duplicate Schedule Grouping:** Add `groupDuplicateSlotSchedules` in `src/lib/schedule-helpers.ts`; group repeated same-slot schedules on `/library` with a warning, `"Review"` action, and combined daily total only when units match.
6. **Labs Medical Safety Rules:**
   - Out-of-range result: `"Outside the reference range. Discuss it with a doctor."`
   - Implausible lab entry check (`> 2 * max` or `< 0.5 * min`): pause and ask the user to confirm value and unit before saving.
   - Editable report reference ranges (`min`, `max`, `unit`) persisted safely.
   - `/disclaimer` linked beside Labs, AI analysis, interaction checks, and Stack Coach.
7. **AI Medical-Safety Prompts:** Update `/api/chat`, `/api/analyze-stack`, and `/api/gemini` prompts: no diagnosis, no doses beyond product label, refer to doctor/pharmacist for medicines/conditions/pregnancy/abnormal labs, send urgent symptoms to emergency care.
8. **Remove Placeholders & Backend Names:** Remove `"SuppSync Member"`, `"@member"`, `'member'`, `brand: 'Generic'` placeholders, and `"Supabase"`/`"Gemini"`/`"PostgreSQL"` from non-`/privacy` UI copy.

---

## § 3. Security Audit (Read-Only — Do NOT Run DB Migrations Without User Approval)

- **Environment Variables:** Verified zero server secrets (`GEMINI_API_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`) have `NEXT_PUBLIC_` prefix.
- **API Routes:** `/api/analyze-stack`, `/api/chat`, `/api/gemini`, `/api/cron/reminders`, `/api/push/send` enforce auth/secret checks, Zod validation, image MIME/size limits (`<= 5 MB`), and sliding-window rate limits (document in-memory `Map` limitation in `docs/qa-report.md`).
- **Supabase RLS Findings (Report Only — No Migrations Run Without Approval):**
  1. **CRITICAL (`supabase/create_push_subscriptions.sql:23-24`):** `"Push subscriptions readable for reminders"` uses `for select using (true)`, exposing all users' push endpoints/keys to `anon`.
  2. **HIGH (`supabase/fix_rls_recursion.sql:9-14`):** `squads` / `squad_members` select policy uses `auth.uid() is not null`, exposing private squad invite codes to any signed-in user.
  3. **MEDIUM (`v6..v9_migration.sql`, `missing_tables_migration.sql`):** Social tables (`follows`, `activities`, `leaderboard_cache`, `challenges`, `challenge_participants`, `feed_reactions`, `feed_comments`) allow `FOR SELECT USING (true)` to `anon`.
  4. **UNVERIFIED CORE TABLES:** `profiles`, `supplements`, `schedules`, `logs`, `inventory`, `biomarkers`, `subjective_scores`, `protocols`, `progress_photos`, `goals` lack checked-in `ENABLE ROW LEVEL SECURITY` DDL in `supabase/` and must be verified in the Supabase Dashboard.

---

## § 4. Wave 1 Frozen Files & Wave 2 Disjoint File Ownership

### Wave 1 Frozen Files (No Wave 2 builder may edit)
- `src/app/globals.css`, `src/app/haven.css`, `src/app/layout.tsx`
- `src/components/haven/*`
- `src/components/layout/authenticated-shell.tsx`, `public-header.tsx`, `footer.tsx`, `command-palette.tsx` (legacy `sidebar.tsx`, `bottom-nav.tsx`, `mobile-top-bar.tsx` deleted)
- `src/components/onboarding/onboarding-flow.tsx`
- `src/components/ui/*`
- `src/components/day-dial/*`
- `src/lib/stats-helpers.ts`, `src/lib/schedule-helpers.ts`, `src/lib/profile-helpers.ts`, `src/lib/library-helpers.ts`
- `public/haven/room.webp`, `package.json`

### Wave 2 Disjoint Milestones

| Milestone | Owned Files |
|---|---|
| **A: Daily** | `src/app/dashboard/{page,layout}.tsx`, `src/app/library/{page,layout}.tsx`, `src/app/workouts/{page,layout}.tsx`, `src/app/routine/{page,layout}.tsx`, `src/app/stack-builder/{page,layout}.tsx`, `src/app/watch/{page,layout}.tsx`, `src/components/dashboard/*`, `src/components/library/*`, `src/lib/workout-split-helpers.ts` |
| **B: Progress** | `src/app/goals/{page,layout}.tsx`, `src/app/labs/{page,layout}.tsx`, `src/app/social/{page,layout}.tsx`, `src/app/analytics/{page,layout}.tsx`, `src/app/insights/{page,layout}.tsx`, `src/app/chat/{page,layout}.tsx`, `src/app/api/chat/route.ts`, `src/app/api/analyze-stack/route.ts`, `src/app/api/gemini/route.ts`, `src/components/labs/*`, `src/components/social/*` |
| **C: Account** | `src/app/profile/{page,layout}.tsx`, `src/app/settings/{page,layout}.tsx`, `src/app/login/{page,actions}.ts`, `src/app/register/{page,actions}.ts`, `src/app/u/[username]/page.tsx`, `src/components/auth/*`, `src/components/profile/*` |
| **D: Showcase** | `src/app/page.tsx`, `src/app/demo/page.tsx`, `src/app/discover/{page,layout,actions}.ts*`, `src/app/research/[name]/{page,layout}.tsx`, `src/app/{privacy,terms,disclaimer,docs,features,partners,roadmap,security,bugs}/page.tsx`, `src/app/{not-found,error,icon,opengraph-image}.tsx`, `src/middleware.ts`, `src/utils/supabase/middleware.ts`, `src/components/landing/*`, `src/components/discover/*`, `src/lib/demo-fixtures.ts` |

---

## Execution Status Log
- [x] **Wave 0:** `docs/before/` screenshots captured (28 PNGs) & `docs/plan.md` written.
- [x] **Wave 1:** Foundation (Haven CSS, `Manrope`, `room.webp`, `HavenShell`, `NavRail`, `DayDial`/`ArcDial`, shared `src/lib/*`, UI primitives, Wave 1 tests).
- [x] **Wave 2:** Daily, Progress, Account, Showcase upgraded to Haven Glass (`24a1edc`).
- [x] **Wave 3:** Merge, `/demo` + Landing product UI, full-repo palette checks (`be84b19`).
- [x] **Wave 4 (QA & CSS Fixes):** Fixed `@layer base` Tailwind v4 reset, Lightning CSS `backdrop-filter`, `preserve-3d` compositing, blur budget (`<= 4`), `768px` header overflow, hero Google button contrast; ran security/RLS audit (`45/48` pass, `3` live RLS exposures reported), `42/42` public route-viewport checks, `8/8` mock-Supabase authenticated route checks, and updated `docs/qa-report.md`.
