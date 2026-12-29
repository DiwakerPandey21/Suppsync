---
name: suppsync-data-and-ux
description: Rules for SuppSync stats, dates, dose schedules, health safety and interface copy. Use when touching any number, date, log, schedule, lab value, AI feature or user-facing text.
---

# Data and UX rules

## One source of truth
- Streak, XP, level, adherence, consistency, counts and time slots each come from one shared module. Pages never recompute them.
- Day boundaries use the user's local time zone, never the UTC date. Check this first when numbers disagree.
- 7-day adherence = doses taken / doses scheduled over the last 7 calendar days, including days with no logs, excluding days before a schedule existed.
- Logging streak = consecutive days with at least one log. An unfinished today does not break it.
- Level comes from XP through one function. One function maps a time to morning, afternoon, evening or night.
- Cover these functions with unit tests, including just after midnight in Asia/Kolkata.

## Identity
Name, username and join date come from one profile record. Fall back to the username, never to a placeholder. Use the auth account's creation date for "Member since".

## Duplicate doses
- Same supplement, same slot, more than one schedule: group them, show a warning and offer "Review".
- Warn again when a new schedule would create a duplicate.
- Never delete or merge without the user's action.
- Show a daily total only when units match. Do not invent upper dose limits.

## Health safety
- SuppSync tracks; it does not diagnose or prescribe. Link the disclaimer beside labs, AI analysis, interaction checks and Stack Coach.
- Out-of-range result: "Outside the reference range. Discuss it with a doctor."
- If an entered value is over twice the upper limit or under half the lower one, ask the user to confirm the value and unit before saving.
- Reference ranges differ between labs. Prefer the range printed on the report and let the user edit it.
- Stack Coach server prompt: no diagnosis; no doses beyond the product label; refer to a doctor or pharmacist for medicines, conditions, pregnancy and abnormal results; send urgent symptoms to emergency care.

## Interaction and copy
- One-tap logging with undo.
- Buttons say what happens ("Save profile"); the toast matches ("Profile saved").
- Errors say what failed and how to fix it. Empty states offer one action.
- No Supabase, Gemini or other implementation names in the interface, except where the privacy page needs them.
- Destructive actions ask for confirmation and name what will be lost.
