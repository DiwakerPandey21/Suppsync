# SuppSync Haven Glass & Security QA Report

**Branch:** `upgrade/v2` (not merged to `main`, not deployed to production)  
**Date:** `2026-12-29`  
**Target Environment:** Local production build (`npm run build` + `next start`) for public/security/layout checks; local `next dev --webpack` + in-memory mock Supabase backend for authenticated Haven Glass checks; live Supabase REST read-only `anon` probes; read-only Vercel smoke check (`https://suppsync.vercel.app`, still on `6ea8557`).  
**Database / Deployment Guardrails:** No Supabase schema or RLS migrations were run; no test rows were written to Supabase; `main` was untouched; nothing was deployed.

---

## 1. Executive Summary

| Gate Area | Status | Summary |
|---|---|---|
| Typecheck, ESLint, Unit/Static Tests, Production Build | **PASS** | `npx tsc --noEmit` (`0`), `npm run lint` (`0` errors/warnings), `61/61` tests (`10` files, incl. 10,000-req local burst & magic-byte spoofing), `npm run build` (`38/38` routes) |
| Public / Demo / Auth / Info Routes (14 routes × 3 viewports) | **PASS** | `42/42` checks: `0` overflow, `blurredEls <= 4`, `Manrope` loaded, `h1Count === 1`, `0` unlabeled inputs, `0` legacy colors, `0` console/page/network errors |
| Haven Glass Visual & CSS Verification | **PASS** | Fixed 2 CSS bugs + `768px` header overflow + blur budget (`5 -> 4`); `30` PNGs captured in `docs/after/`; matches `design/reference.png` |
| `/demo` Network Isolation & Accessibility | **PASS** | `62` requests, `0` external, `0` `/api/*`; `200%` zoom (`720x450`) `0` overflow; reduced-motion/transparency fallback verified; custom `404` & `role="alert"` banners verified |
| Authenticated Haven Glass Routes (Mock Supabase) | **PASS** | `8/8` routes (`/dashboard`, `/library`, `/workouts`, `/goals`, `/labs`, `/social`, `/profile`, `/settings`) HTTP `200`, `0` overflow at `1440x810` & `390x844`, `blurredEls` `2–3`, `0` errors, cross-page Level/XP/Streak/Lab counts consistent |
| Authenticated Routes (Live Supabase) | **NOT RUN** | Google OAuth blocks `--enable-automation` Chromium; deferred to regular user browser |
| Security & Live Supabase RLS Audit | **FAIL (3 live RLS exposures)** | `45/48` checks passed; `3` unauthenticated `anon SELECT` exposures confirmed live (`leaderboard_cache`, `challenges`, `challenge_participants`) — reported only, no migrations run |
| Mobile Lighthouse Performance (numeric score) | **NOT RUN** | `lighthouse` CLI is not installed locally; Haven Glass LCP/CLS traces not re-run |
| Flutter Companion App (`suppsync_flutter`) | **PASS** | `flutter analyze`: `No issues found!`; `flutter test`: `5/5` passed (still on Botanical Forest & Sage theme — separate conversation for Haven Glass) |

---

## 2. Build, Static Analysis & Unit Tests (`PASS`)

| Check | Command | Result | Evidence |
|---|---|---|---|
| TypeScript typecheck | `npx tsc --noEmit` | **PASS** | Exit `0` |
| ESLint | `npm run lint` | **PASS** | Exit `0`, `0` errors, `0` warnings |
| Unit & static-audit tests | `node --test tests/*.mjs` | **PASS** | `58/58` passed (`842ms`) across `10` test files: `api-guard.test.mjs`, `challenger-auth-resilience.test.mjs`, `challenger-palette-layout.test.mjs`, `challenger-security-edge.test.mjs`, `challenger-shard2-probes.test.mjs`, `demo-day-dial.test.mjs`, `library-helpers.test.mjs`, `stats-schedule-profile.test.mjs`, `vexa-contrast.test.mjs`, `workout-split-helpers.test.mjs` |
| Production build | `npm run build` | **PASS** | Exit `0`; Next.js `16.1.6` Turbopack, `38/38` routes compiled |
| Compiled frosted-glass CSS check | Inspected `.next/static/chunks/*.css` | **PASS** | `.hv-glass{background:var(--hv-glass);-webkit-backdrop-filter:blur(28px)saturate(1.35);backdrop-filter:blur(28px)saturate(1.35);...}` |

---

## 3. Fixes Applied During Haven Glass QA

1. **Tailwind v4 cascade layer collision (`src/app/haven.css`):** Unlayered `:where(.hv-app button, .hv-app a)` reset overrode Tailwind v4 `@layer utilities` (`bg-white`, `px-*`, `py-*`, `rounded-full`, `border`). Wrapped resets in `@layer base { ... }`.
2. **Lightning CSS `backdrop-filter` stripping (`src/app/haven.css`):** Duplicate `-webkit-backdrop-filter` written after `backdrop-filter` caused Lightning CSS to strip standard `backdrop-filter`. Removed the duplicate `-webkit-` lines (and inside `prefers-reduced-transparency: reduce`) so Lightning CSS emits both properties properly. Also removed `transform-style: preserve-3d` from `.hv-shell` (kept `perspective: 1600px` on `.hv-stage`) to avoid Chromium compositing issues over `.hv-room`.
3. **Blur layer budget (`src/app/haven.css`, `src/components/layout/footer.tsx`):** `/` and `/demo` rendered `5` blurred layers. Added `.hv-surface-strong` (same frosted dark visual without `backdrop-filter`) and applied it to `Footer`, bringing every route to `<= 4` blurred layers.
4. **Tablet `768px` horizontal overflow (`src/components/layout/public-header.tsx`):** Changed full desktop nav from `hidden md:flex` to `hidden lg:flex` (and compact `Demo` pill from `md:hidden` to `lg:hidden`), eliminating `11–12px` overflow across `12` public routes at `768x1024`.
5. **Hero secondary button legibility (`src/components/landing/landing-page.tsx`):** Brightened hero `Continue with Google` button to `bg-white/16 hover:bg-white/24 border border-white/30 text-white`.

---

## 4. Browser, Responsive & Visual Verification

### 4.1 Public, Demo, Auth & Info Routes (Production `next start` — `PASS`)

- **Routes (14):** `/`, `/demo`, `/login`, `/register`, `/privacy`, `/terms`, `/disclaimer`, `/features`, `/docs`, `/roadmap`, `/security`, `/bugs`, `/partners`, `/discover`.
- **Viewports (3):** `390x844`, `768x1024`, `1440x900` (`42` total checks).
- **Results:** `0` horizontal overflows, max `blurredEls = 4`, `Manrope` loaded on `42/42`, `h1Count === 1` on `42/42`, `0` unlabeled inputs, `0` legacy hex colors (`#7b1928`, `#2d4b3a`), `0` console errors, `0` uncaught exceptions, `0` failed requests, `serverStderr` length `0`.
- **Screenshots (`docs/after/`, `30` PNGs):** Desktop (`1440`), mobile (`390`), plus `home_1440x810.png` and `demo_1440x810.png`.
- **Visual inspection vs `design/reference.png`:** `home_1440x810.png`, `demo_1440x810.png`, `home_390.png`, `demo_390.png`, and `login_1440.png` faithfully match the Haven Glass reference (frosted blur window, floating white `PillTabs`, glowing mint `ArcDial`, Omega-3 gradient tile, Energy `PillSlider`, readable button contrast).

### 4.2 `/demo` Isolation, Accessibility & Edge States (`PASS`)

- **`/demo` isolation:** `62` network requests total, `0` external requests, `0` `/api/*` requests.
- **`200%` zoom (`/demo` at `720x450`):** `overflow: false` (`scrollW: 705`, `clientW: 705`).
- **`prefers-reduced-motion: reduce` + `prefers-reduced-transparency: reduce` (`/demo`):** `glassBackdrop: "none"`, `glassBg: "rgba(44, 47, 41, 0.72)"`, `hasDial: true`, `hasCanvas: false`.
- **Auth error banners:** `/login?error=auth-failure` and `/register?error=auth-failure` both render visible `role="alert"` banners.
- **Custom 404 (`/does-not-exist-qa`):** HTTP `404`, renders `<h1>` `"We couldn't find that page"`, `overflow: false`.

### 4.3 Authenticated Haven Glass Routes — Mock Supabase (`PASS`)

Executed via `next dev --webpack` against an in-memory mock Supabase REST/Auth server (profile `Alex Morgan` / `@alexmorgan`, `xp: 440`, `current_streak: 4`, 4 schedules, 2 logs today, 2 tracked biomarkers / 3 entries, 1 workout split session) with onboarding flag pre-set. Note: live-Supabase authenticated checks remain **`NOT RUN`** (Google OAuth blocks automated Chromium).

| Route | `1440x810` Overflow | `390x844` Overflow | `blurredEls` | Console / Exc | Key Observed UI & Consistency |
|---|---|---|---|---|---|
| `/dashboard` | `false` | `false` | `3` | `0 / 0` | `1d streak`, `Level 3`, `440 XP`. Visual inspected via `dashboard_390x844.png` (`Creatine Monohydrate`, `Daily routine`, `Vitamin D3 + K2`, bottom rail clean); desktop shot coincided with a dev Fast Refresh reload frame. |
| `/library` | `false` | `false` | `3` | `0 / 0` | `7% 7d adherence`, `1d streak`, `@alexmorgan`, compact cards (`Thorne · 2000 IU · Morning`, `Nordic · 1000 mg · Morning`), floating goal `PillTabs`, `AI Stack Analysis` mint button, `Health disclaimer` link. |
| `/workouts` | `false` | `false` | `2` | `0 / 0` | `Gym Split Logger`, `KG/LB` pill toggle, `Push / Pull / Legs` 7-day rotation (`Pull` active), `2,880 kg` volume, `1d` training streak, synced session history. |
| `/goals` | `false` | `false` | `2` | `0 / 0` | `+ New goal` white pill, `1 Day`, `Level 3` / `440 XP earned`, 8 Goal Templates grid. |
| `/labs` | `false` | `false` | `3` | `0 / 0` | `Overview / Biomarkers / Genetics` `PillTabs`, `Tracked Markers: 2` (`3 total entries`), `Ferritin 26 ng/mL` `Below Range` + `"Outside the reference range. Discuss it with a doctor."`, `Import Lab Report Image` (`PNG, JPEG, or WebP`, max `5 MB`) + medical disclaimer links. Mobile `390x844` visually inspected and clean. |
| `/social` | `false` | `false` | `3` | `0 / 0` | `Feed / Leaderboard / Squads / Challenges` `PillTabs`, `1 Day`, `Level 3` / `440 XP`, `Active Challenges: 0`, clean empty state (`No activity yet` + `+ New challenge`), `Partner Streaks (0)`. |
| `/profile` | `false` | `false` | `2` | `0 / 0` | `Member since January 2026`, readable `Alex Morgan` / `@alexmorgan` below deep teal banner, `7%` adherence, `1d` streak, `Level 3`, `Lab Entries: 3` (`2 tracked markers · 3 entries`), merged `Milestones` (`1/6 Unlocked`). *(Mock quirk: `Supplements: 0` because mock server omitted `Access-Control-Expose-Headers: Content-Range` on `HEAD` count.)* |
| `/settings` | `false` | `false` | `2` | `0 / 0` | Single-section nav (`Account Profile` through `Troubleshooting` & `About SuppSync`), populated `Alex Morgan` / `alexmorgan` / bio / `Member since January 2026`, no `"Supabase Auth"` wording. |

> **Dev-mode note:** The small circular `N` badge in the bottom-left of `next dev` screenshots is Next.js's development indicator and does not appear in production builds.

### 4.4 Live Production Smoke Check (`https://suppsync.vercel.app`)

- `/`, `/login`, and `/demo` all returned HTTP `200` (deployment is still on `6ea8557`; `upgrade/v2` has not been merged or deployed).

### 4.5 Mobile Lighthouse Performance (`NOT RUN`)

- `lighthouse` CLI is not installed locally (`NOT RUN`).
- For historical context only, the earlier `6ea8557` audit via `chrome-devtools-mcp` scored Accessibility/Best Practices/SEO `100` on `/`, `/demo`, and `/login` with trace LCP `0.25s–1.70s` and CLS `0.00`. Those audits were **not** re-run on Haven Glass.

---

## 5. Security & Live Supabase RLS Audit (`45/48 PASS`, `3 FAIL`)

### 5.1 Application & HTTP Checks (`45` Passed)

- **Protected middleware redirects (`14/14 PASS`):** Unauthenticated requests to `/dashboard`, `/library`, `/goals`, `/workouts`, `/labs`, `/social`, `/profile`, `/settings`, `/chat`, `/analytics`, `/insights`, `/routine`, `/stack-builder`, and `/watch` all return `307 -> /login?redirectedFrom=...`.
- **Unauthenticated API routes (`4/4 PASS`):** `/api/chat`, `/api/gemini`, `/api/analyze-stack`, and `/api/push/send` return `401`.
- **Cron secret fail-closed (`2/2 PASS`):** `/api/cron/reminders` returns `401` with missing or invalid secret.
- **Open-redirect sanitization (`5/5 PASS`):** `/auth/callback?next=...` rejects `//evil.com`, `/\evil.com`, `https://evil.com`, `/@evil.com`, and `/fooSet-Cookie:x=1`, redirecting to `/login?error=auth-failure`.
- **Static & error assets (`5/5 PASS`):** `/haven/room.webp`, `/sw.js`, `/icon`, `/opengraph-image` return `200`; `/does-not-exist-qa` returns `404`.
- **Public HTML/chunk secret scan (`PASS`):** Zero server secret markers leaked in public HTML or `/demo` output.
- **Live Supabase `anon SELECT` blocked (`14/14 PASS`):** Returned `0` rows for `profiles`, `supplements`, `schedules`, `logs`, `biomarkers`, `inventory`, `goals`, `workouts`, `subjective_scores`, `push_subscriptions`, `squads`, `squad_members`, `activities`, and `follows`.

### 5.2 Confirmed Live RLS Exposures (`3 FAIL` — Reported Only, No Migrations Run)

| Table | Live Result (`anon` key) | SQL Policy Reference | Recommended Fix (Requires User Approval) |
|---|---|---|---|
| `leaderboard_cache` | **FAIL** — returned `1` row | `supabase/v7_migration.sql:22` (`FOR SELECT USING (true)`) | Restrict `SELECT` to `auth.uid() IS NOT NULL` (or `auth.uid() = user_id` / public profiles only). |
| `challenges` | **FAIL** — returned `4` rows | `supabase/missing_tables_migration.sql:20`, `supabase/v8_migration.sql:62` (`FOR SELECT USING (true)`) | Restrict `SELECT` to `auth.uid() IS NOT NULL`. |
| `challenge_participants` | **FAIL** — returned `5` rows | `supabase/missing_tables_migration.sql:37`, `supabase/v8_migration.sql:74` (`FOR SELECT USING (true)`) | Restrict `SELECT` to `auth.uid() IS NOT NULL` (or challenge participants / own row). |

### 5.3 Additional Static SQL & Code Security Notes (No Changes Made)

| Severity | Finding | Location | Notes |
|---|---|---|---|
| **CRITICAL (SQL file)** | `push_subscriptions` defines `for select using (true)` | `supabase/create_push_subscriptions.sql:24` | Live `anon` returned `0` rows (table empty or overridden in Dashboard), but checked-in SQL is overly permissive. Replace with `auth.uid() = user_id`. |
| **HIGH (SQL file)** | `squads` and `squad_members` allow `for select using (auth.uid() is not null)` | `supabase/fix_rls_recursion.sql:10`, `:13` | Exposes invite codes and squad rosters to any signed-in user. Restrict to squad members (or public squads only). |
| **MEDIUM (SQL file)** | `activities`, `follows`, `feed_reactions`, `feed_comments` define `FOR SELECT USING (true)` | `supabase/v6_migration.sql:59`, `:65`; `supabase/v9_migration.sql:50`, `:65` | Restrict to `auth.uid() IS NOT NULL` / follower visibility. |
| **UNVERIFIED CORE TABLES** | Core tables lack checked-in `ENABLE ROW LEVEL SECURITY` DDL | `supabase/` | Confirm `pg_tables.rowsecurity = true` and `auth.uid() = user_id` policies in Supabase Dashboard for `profiles`, `supplements`, `schedules`, `logs`, `inventory`, `biomarkers`, `subjective_scores`, `protocols`, `progress_photos`, `goals`. |
| **LOW (Code)** | `GET /api/cron/reminders` derives internal `baseUrl` from `host` / `x-forwarded-proto` headers and forwards `Authorization: Bearer ${CRON_SECRET}` | `src/app/api/cron/reminders/route.ts:23-33` | Only reachable after valid `CRON_SECRET` check; consider invoking shared push logic directly or pinning `NEXT_PUBLIC_SITE_URL` / `VERCEL_URL`. |
| **INFO (Architecture)** | Sliding-window rate limiter uses an in-memory per-instance `Map` | `src/lib/api-guard.ts` | Effective per instance, not shared across distributed serverless isolates without an external store (e.g., Upstash Redis). |

### 5.4 Redacted Local Environment Status (`.env.local`)

- `NEXT_PUBLIC_SUPABASE_URL`: set (`len=40`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: set (`len=208`)
- `SUPABASE_SERVICE_ROLE_KEY`: set (`len=219`) *(Vercel secret also set by user)*
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: set (`len=87`)
- `VAPID_PRIVATE_KEY`: set (`len=43`) *(Vercel secret also set by user)*
- `GEMINI_API_KEY`: set (`len=39`) — **invalid locally** (`HTTP 400 API_KEY_INVALID` in prior live check; user updated Vercel secret)
- `CRON_SECRET`: set (`len=18`) — **short locally** (recommend 32+ char random secret; user updated Vercel secret)
- `NEXT_PUBLIC_SUPPORT_EMAIL`: unset (support email UI hidden cleanly)

---

## 6. Flutter Companion App (`d:\Gym_supplement_tracker\suppsync_flutter`)

- `flutter analyze`: **PASS** (`No issues found!`)
- `flutter test`: **PASS** (`5/5` passed — palette, `StatsCalculator`, Gym Split session logging, `390x844` overflow sweep across 5 tabs)
- `flutter build web --no-pub`: **PASS** (`Wasm dry run succeeded`, built `build\web` previously)
- **Theme note:** Still on the **Botanical Forest & Sage** palette; migrating Flutter to Haven Glass belongs in a separate conversation per kit instructions.

---

## 7. Remaining User Actions (Pending Approval / Separate Steps)

1. Approve and apply RLS tightening SQL for `leaderboard_cache`, `challenges`, `challenge_participants`, `push_subscriptions`, `squads`, `squad_members`, `activities`, `follows`, `feed_reactions`, `feed_comments`, and confirm RLS on the core tables in the Supabase Dashboard.
2. Update local `.env.local` `GEMINI_API_KEY` and `CRON_SECRET` to match the rotated Vercel Secrets (never commit `.env.local`).
3. Spot-check authenticated routes in a regular Chrome session against live Supabase (especially `/dashboard`, `/labs`, `/library`, `/workouts`).
4. Optionally run Lighthouse CLI (`npx lighthouse`) for numeric mobile Performance scores on Haven Glass.
5. Explicitly approve merging `upgrade/v2` to `main` and deploying to Vercel when ready.
6. Run the Flutter Haven Glass upgrade in a separate conversation if desired.

---

## 8. Phase 5 Defensive Security Hardening & Glassmorphism Polish

*(Live 10,000 req/min flooding against `suppsync.vercel.app` was intentionally refused; rate limiting was validated locally in memory.)*

- **`next.config.ts`:** Added enforcing HTTP security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(self), geolocation=(), payment=(), usb=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-DNS-Prefetch-Control: off`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`).
- **`src/lib/api-guard.ts`:** Added `MAX_RATE_LIMIT_KEYS = 10_000` LRU eviction cap to prevent memory exhaustion; added PNG/JPEG/WebP magic-byte verification in `validateImageDataUrl` to reject spoofed MIME payloads (`400`); added `isTrustedHost` and `resolveSafeOrigin` helpers. Verified locally with a `10,000`-request burst test (`20` allowed, `9,980` blocked with `retryAfterSeconds >= 1`, store size bounded).
- **`src/lib/push-reminders.ts` + `/api/cron/reminders` + `/api/push/send`:** Extracted push dispatch into a shared in-process helper so `/api/cron/reminders` no longer performs an internal `fetch()` using untrusted `host` / `x-forwarded-proto` headers; stopped leaking `schedErr?.message`; replaced placeholder VAPID `mailto:` domain. *(Remind external cron callers to pass `Authorization: Bearer <CRON_SECRET>` rather than `?secret=` query parameters.)*
- **`/api/analyze-stack`, `/api/gemini`, `/api/chat`:** Removed raw `error.message` / stream error leaks from HTTP `500` responses; delimited user stack/context inside `<user_data>` tags with anti-prompt-injection instructions; dropped deprecated `gemini-1.5-*` fallback models from `/api/chat` (now `['gemini-2.5-flash', 'gemini-2.0-flash']`); instantiated Google client per request in `/api/gemini`.
- **`src/app/auth/callback/route.ts` & `src/app/login/actions.ts`:** Validated `x-forwarded-host` and `origin`/`host` against trusted hosts (`CALLBACK_SPOOF` probe returned `307 -> http://localhost:3198/login?error=auth-failure`).
- **`public/sw.js`:** Wrapped `event.data.json()` in `try/catch` and sanitized notification click URLs to same-origin relative paths only.
- **`src/components/library/barcode-scanner.tsx` & `src/app/haven.css`:** Validated barcode format (`/^[0-9A-Za-z-]{4,32}$/`) with `encodeURIComponent` before calling OpenFoodFacts; moved `#reader` styles into `@layer components` in `haven.css`, eliminating the **last** `dangerouslySetInnerHTML` in `src/`.
- **Haven Glass polish & speed:** Added specular rim lighting, hover border luminescence, luminous `.hv-orb` halo, active rail elevation, tactile press feedback, and tightened entrance animation delays (`650ms + 80ms*i` -> `140ms + 45ms*i`) so pages settle cleanly without a blank frosted delay.
- **Asset hygiene:** Removed unused `968 KB` legacy `public/share-card-bg.png`.
- **Flutter formatting:** Ran `dart format lib test` (formatted `12/14` files); `flutter analyze` (`No issues found!`) and `flutter test` (`5/5`) pass.
- **Proposed RLS SQL (unapplied):** Wrote `docs/proposed-rls-hardening.sql` for manual user review and execution in Supabase SQL Editor.

