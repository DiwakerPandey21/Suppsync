# SuppSync: professional upgrade with a swarm of agents

You are the orchestrator. Turn SuppSync (https://suppsync.vercel.app), a supplement, dose-schedule and lab-marker tracker, into a product that looks and behaves like a professional SaaS. Use subagents for all the work below. You plan, delegate, merge and verify; you do not write feature code yourself.

If `.agents/skills/suppsync-*` exist, each agent reads the relevant ones. They take priority on design, data, 3D and QA detail.

## What "professional" means here
- A visitor understands the product in 5 seconds without signing in.
- One design system: same type scale, spacing, buttons and page header everywhere.
- It has exactly the look of `design/reference.png`: photo background, frosted glass window, white pill tabs, icon rail, mint gradient. No maroon.
- No placeholders or filler ("SuppSync Member", "@member", "Generic / pill"). No fake stats or testimonials.
- Every number matches across pages. Every data view has loading, empty and error states.
- Works at 390, 768 and 1440px, by keyboard and with reduced motion.
- Depth comes from tilt parallax and glass layers, without WebGL. The "Day Dial" is the reference's arc dial showing today's doses taken.

## Rules for every agent
- Open `design/reference.html` and `design/reference.png` before touching UI. This look replaces the current colors and any earlier design rules.
- Work on branch `upgrade/v2` (continue it if it exists). Never commit to main or deploy.
- Confirm the stack and versions from `package.json` first.
- Ask me only to sign in, or before a database migration or data deletion.
- Reproduce an issue before fixing it. Skip what is already fixed.
- Keep existing features working. Add none beyond this prompt.

Subagents do not see this conversation. Give each a full brief: goal, what it owns, what it must not touch, the two sections above, and its definition of done.

## Wave 0: Scouts (2 in parallel, no source edits)
1. **UI auditor:** screenshot every route at 390 and 1440px into `docs/before/`; list visual and UX problems.
2. **Code auditor:** component map, the data source of every number, security gaps (row level security, exposed keys, unprotected AI routes).

Merge both into `docs/plan.md`, with exact file ownership for Wave 2. Continue without waiting for me.

## Wave 1: Foundation (1 agent, everything waits for it)
- Port `design/web/haven.css` and `haven.tsx` into the app, add Manrope, download the background image and build the missing shared controls in the same style.
- App shell: `HavenShell` and `NavRail` in the signed-in layout (bottom bar on phones: 5 items, with Profile and Settings in an avatar menu); nothing stuck behind it.
- One shared module for streak, XP, level, adherence and time slots, using the user's local time zone, with unit tests. Switch every page to it. Known mismatches: Level 6 vs 2, streak 0 vs 1, Morning 9 / Evening 7 vs 7 / 9, and 100% adherence with one active day.
- `DayDial` built on `ArcDial`, with typed props and a text equivalent.
- Install every dependency the builders will need.

Build passes, then commit. From now on global styles, theme config, root layout, shared components, shared logic and `package.json` are frozen; changes go through you.

## Wave 2: Builders (4 in parallel)
Each uses `branch` workspace mode (its own git worktree), edits only what it owns and runs on its own dev port. Copy `.env.local` into each worktree and install dependencies there; never commit that file.

**Daily** owns `/dashboard` and `/library`
- Today's doses first, with Day Dial, one-tap log and undo. XP and level are secondary.
- Heatmap labels match its rows; the log timeline covers 24 hours.
- Group repeated schedules and warn; never delete them automatically.
- Fix "Some library data could not be refreshed" and floating buttons that overlap content.
- Share card shows the real username with no large empty area.

**Progress** owns `/goals`, `/labs` and `/social`
- Lab markers show value, range bar, trend and date. Out of range reads "Outside the reference range. Discuss it with a doctor."
- Ask the user to confirm implausible lab values before saving.
- Challenge and squad counts match their lists; leaderboard reflects XP.
- One primary "New goal" button; templates lead when empty.

**Account** owns `/profile`, `/settings`, `/login` and `/register`
- Real name, username and join date. Readable profile banner.
- Merge the two Milestones blocks. Label biomarker entries and tracked markers correctly.
- Settings shows one section at a time, without implementation wording such as "Supabase Auth".
- Login and register get a product preview and clear errors.

**Showcase** owns `/`, `/demo`, legal pages, 404 and error pages, metadata, route-protection middleware and `DayDial`
- Landing page: headline saying what the product does, interactive Day Dial with sample data, "Try the demo" and "Continue with Google", then sections for schedule, labs and stack coach.
- `/demo` comes in Wave 3. Allow it and `/` as public routes now.
- Entrance animation and tilt as in the reference, both off with reduced motion.
- Favicon, Open Graph image, working footer links.

## Wave 3: Merge and review
1. Merge builder branches into `upgrade/v2` one at a time and build after each.
2. Then have a Showcase agent build `/demo` (public, read-only, local fixtures, no database or AI calls) and add real product UI to the landing sections, using the merged components.
3. Spawn two fresh reviewers that built nothing and do not edit source:
   - **QA:** every route at three widths, console errors, keyboard, contrast, permissions on private data, Lighthouse on `/`, `/demo`, `/login` (performance 85+, accessibility 95+).
   - **Design critic:** screenshots every page, compares it with `design/reference.png` and lists every difference and anything that looks unfinished.
4. Send each finding to an agent for the owning area. Two rounds at most, then list what remains.

## If agents fail or quota runs low
Run builders two at a time, or one. Commit after each finished task and keep status in `docs/plan.md` so a new session can resume from it.

## Final report
Before and after screenshots in `docs/`, what changed, what is unfixed and why, security findings, and junk data I should delete by hand. Never report a check as passed if it was not run.
