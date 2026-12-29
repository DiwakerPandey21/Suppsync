---
name: suppsync-qa-gate
description: Release checks for SuppSync. Use at the end of each phase and before calling any work finished.
---

# QA gate

Record each check as pass, fail or not run in `docs/qa-report.md`, with evidence. Never mark a check passed without running it.

## Build
Typecheck, lint, tests and `next build` succeed.

## Look
- Screenshot the dashboard at 1440x810 and compare it with `design/reference.png`: glass, radius, type, spacing, gradient.
- At most 4 blurred layers on a screen.

## Browser, every route at 390, 768 and 1440px
- No horizontal scroll, clipped text or content stuck behind fixed elements.
- No console errors or failed requests.
- Level, streak, adherence and slot counts match across all pages.

## Accessibility
- Every flow works by keyboard with visible focus.
- Inputs have labels. On data screens text contrast is 4.5:1 (measure over the real background).
- Usable at 200% zoom, with reduced motion and with reduced transparency.

## Performance (production build, mobile Lighthouse on `/`, `/demo`, `/login`)
Performance 80+, accessibility 90+, best practices 95+, CLS under 0.1. Record LCP.

## Demo and security (report findings; ask before any migration)
- `/demo` makes no database or AI requests.
- Row level security is on for every table, and one user cannot read or change another's private data.
- Gemini and Supabase service-role keys are server-side only, never `NEXT_PUBLIC_`.
- AI and image-import routes require sign-in, limit input type and size, and are rate limited.
