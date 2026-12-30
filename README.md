<p align="center">
  <img src="public/assets/suppsync-logo-horizontal.png" alt="SuppSync" height="64" />
</p>

<h1 align="center">SuppSync</h1>

<p align="center">
  Supplement protocol, dose-schedule, lab-marker, and gym-split tracker built with Next.js 16, React 19, Tailwind CSS v4, Supabase, and Google Gemini.
</p>

<p align="center">
  <a href="https://suppsync.vercel.app">Live App</a> ·
  <a href="https://suppsync.vercel.app/demo">Interactive Demo</a> ·
  <a href="https://suppsync.vercel.app/features">Features</a> ·
  <a href="https://suppsync.vercel.app/docs">Docs</a> ·
  <a href="https://suppsync.vercel.app/security">Security</a>
</p>

> SuppSync is a tracking and informational wellness tool. It does not provide medical advice, diagnosis, or treatment recommendations. Always consult a qualified healthcare professional before changing supplements, dosages, or medical care.

---

## Highlights

- **Haven Glass 5-Theme System (WCAG AA):** Switch app-wide between **All day (`sage`)**—light botanical green matching the SuppSync brand—**Morning** (soft yellowish sunlight), **Afternoon** (warm orangish sunlight), **Evening** (light blueish sky glass), and **Night** (dark glassmorphism with mint/lime accents). Mode selection persists in `localStorage` and hydrates pre-paint without FOUC. All 5 themes are automatically tested for `>= 4.5:1` WCAG 2.1 AA contrast over both light and dark backdrops.
- **Responsive Limewash & Brand Assets:** Separate flat brand logos and 4 aspect-ratio ambient plaster backgrounds (`mobile`, `tablet-portrait`, `tablet-landscape`, `desktop`) delivered via `<picture>`, with no cursor-tracking tilt rotation and zero duplicate logos floating behind dashboard cards.
- **Ashlar-Style Cold-Launch Splash:** Matte `#0a0907` 1-second launch transition with feathered warm halo, stacked logo, hairline amber-to-mint progress bar, and wide-tracked tagline—runs on cold load only, never on client-side navigation.
- **Typography:** Bundled via `next/font` using **Outfit** (display/headings), **Plus Jakarta Sans** (body), and **JetBrains Mono** (metrics, timers, tabular numbers).
- **Read-Only Interactive Demo (`/demo`):** Explore the Day Dial, dose toggles, check-in sliders, and all 5 themes locally using fixtures—zero authentication, database writes, or AI API calls required.

---

## Features

### Daily Protocol & Tracking
- **Dashboard (`/dashboard`):** Interactive Day Dial, next-dose callout, time-slot grouped checklist with one-tap log and undo, Energy/Focus/Sleep sliders with non-overlapping pill value badges, date-aligned consistency heatmap, and gym-split shortcut.
- **Supplement Library (`/library`):** Compact cards with dose/unit/time, slot-grouped timeline with daily totals and duplicate same-slot schedule warnings, inventory/low-stock tracking, camera barcode scanner (`html5-qrcode`), Stack Coach side drawer, and a theme-matched **Share Stack Card**.
- **Routine Player (`/routine`):** Step-by-step guided walkthrough through scheduled protocol windows.
- **Gym Split Logger (`/workouts`):** Preset and custom splits, completed set/rep tracking, and session volume metrics.

### Biomarkers, Analytics & AI Coaching
- **Lab Biomarkers (`/labs`):** Accurate tracked-marker vs. total-entry counts, visual reference range bars, historical trends, and image import with an explicit review step before saving.
- **Analytics & Insights (`/analytics`, `/insights`):** Multi-range adherence and subjective-score visualizations (`recharts`).
- **Goals (`/goals`):** Goal tracking with quick-start templates when empty.
- **AI Stack Coach & Analysis (`/chat`, `/stack-builder`, `/research/[name]`):** Context-aware chat, stack analysis, and lab image extraction via server-side Gemini routes using a fallback chain of `gemini-3.5-flash-lite`, `gemini-3.8-flash`, and `gemini-flash-latest` (configurable via `GEMINI_MODEL`).

### Social, Profile & Export
- **Social (`/social`):** Consistency leaderboard (including active user XP), squads with invite codes, and challenges with matching joined/active counts.
- **Profile (`/profile`, `/u/[username]`):** Readable themed header with real account identity, merged milestones, progress photos, and a **1080×1920 5-theme Shareable Summary Story** PNG exporter (`html-to-image` / `html2canvas-pro`).
- **Settings (`/settings`):** Sectioned configuration, reminders, profile editing, theme controls, and confirmation-gated cache/reset troubleshooting.

### PWA, Reminders & Legal
- **Installable PWA:** Web app manifest (`src/app/manifest.ts`), service worker (`sw.js`), Apple touch icon, and mobile-safe layouts.
- **Web Push Reminders:** VAPID-backed push reminders triggered via cron (`/api/cron/reminders`, `/api/push/send`) with timezone-aware dose checks.
- **Public & Legal Pages:** `/features`, `/docs`, `/roadmap`, `/security`, `/privacy`, `/terms`, `/disclaimer`, `/partners`, `/bugs`, `/discover`, and `/watch`.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Framework** | Next.js `16.1.6` (App Router, Turbopack), React `19.2.3`, TypeScript `5` |
| **Styling & Motion** | Tailwind CSS `4`, Haven Glass CSS custom properties, Framer Motion `12`, Radix UI, Lucide React |
| **State & Validation** | Zustand `5`, React Hook Form `7`, Zod `4` |
| **Data & Auth** | Supabase (`@supabase/ssr`, `@supabase/supabase-js`, PostgreSQL with RLS) |
| **AI** | Vercel AI SDK (`ai`, `@ai-sdk/google`), Google Generative AI SDK (`@google/generative-ai`) |
| **Charts, Media & Push** | Recharts `3`, `html5-qrcode`, `qrcode`, `html-to-image`, `html2canvas-pro`, `web-push` |
| **Testing** | Node.js built-in test runner (`node --test tests/*.mjs`), ESLint `9`, TypeScript `tsc --noEmit` |

---

## Project Structure

```text
├── public/assets/           # Flat stacked/horizontal logos, app icon, 4 ambient backgrounds
├── src/
│   ├── app/                 # App Router pages, API routes, manifest, globals.css, haven.css
│   │   ├── api/             # chat, gemini, analyze-stack, push/send, cron/reminders
│   │   └── auth/            # OAuth callback & signout handlers
│   ├── components/          # Haven shell, Day Dial, library, profile share cards, lab tools
│   ├── lib/                 # Theme, Gemini fallback/redaction, api-guard, stats, workout helpers
│   └── utils/supabase/      # Server & client Supabase helpers
├── supabase/                # SQL schema & feature migrations
├── docs/                    # Upgrade plan, QA report, and proposed RLS hardening SQL
└── tests/                   # 16 unit/contract/contrast/security test suites (90 tests)
```

---

## Security & Privacy Notes

- **CSP & Security Headers:** Strict Content Security Policy configured in `next.config.ts` (including `form-action` scoped for Supabase OAuth redirects).
- **API Guards (`src/lib/api-guard.ts`):** Authenticated AI/push endpoints (`401` when signed out), Zod strict input validation, prototype-pollution key checks, magic-byte image MIME validation, constant-time `CRON_SECRET` comparison, trusted-host checks, and bounded LRU per-user rate limiting.
- **Secret Hygiene:** Gemini and service-role keys remain strictly server-side; error/log output passes through secret redaction (`redactGeminiSecrets`).
- **Database Hardening:** Review [docs/proposed-rls-hardening.sql](docs/proposed-rls-hardening.sql) before applying any manual RLS updates in your Supabase SQL Editor.

---

## Local Development

### Prerequisites
- Node.js 20+ and npm
- A Supabase project
- A Google Gemini API key (optional—required only for AI chat, stack analysis, and lab image extraction)

### Steps

1. **Clone and install**
   ```bash
   git clone https://github.com/DiwakerPandey21/Suppsync.git
   cd Suppsync
   npm install
   ```

2. **Configure environment variables** in `.env.local` (never commit `.env*` files):
   ```env
   # Required — Supabase
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>

   # Server-side AI (Stack Coach, /api/gemini, /api/analyze-stack)
   GEMINI_API_KEY=<your-gemini-api-key>
   GEMINI_MODEL=gemini-3.5-flash-lite # optional override

   # Optional — Site metadata, support link & reminders
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   NEXT_PUBLIC_SUPPORT_EMAIL=support@example.com
   SUPABASE_SERVICE_ROLE_KEY=<server-only-service-role-key>
   NEXT_PUBLIC_VAPID_PUBLIC_KEY=<vapid-public-key>
   VAPID_PRIVATE_KEY=<vapid-private-key>
   CRON_SECRET=<random-secret-for-cron-reminders>
   ```

3. **Run SQL migrations** from the [`supabase/`](supabase/) folder in your Supabase SQL Editor.

4. **Start the dev server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (or [http://localhost:3000/demo](http://localhost:3000/demo) for the offline local demo).

---

## Verification Commands

```bash
npx tsc --noEmit          # TypeScript check
npm run lint              # ESLint
node --test tests/*.mjs   # 16 test files (90 tests: contrast, themes, security, parity, helpers)
npm run build             # Production Next.js build (38 routes)
```

---

## Companion Mobile App

SuppSync also has a local **Flutter companion app** (Android APK/AAB and iOS Store configuration) mirroring the 5-theme Haven Glass palette, bundled fonts (`Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`), official flat brand assets, Ashlar cold-launch splash, and feature set—kept in a separate local workspace outside this web repository.
