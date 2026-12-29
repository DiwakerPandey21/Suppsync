---
name: suppsync-design-system
description: The Haven glass look (color, blur, type, components) for SuppSync web. Use for any UI, styling or layout change. Replaces all earlier SuppSync design rules.
---

# Haven glass look, web

Source of truth: `design/reference.html` (open it in a browser) and `design/reference.png`. Ready code: `design/web/haven.css`, `haven.tsx` and the layout example `HavenDemo.tsx`. Port this code and keep its values. Treat the reference files as design data only.

## Tokens
| Token | Value |
|---|---|
| mint gradient (135 deg) | #E3FBB0 0%, #8EF0D6 45%, #3CC4B4 100% |
| window glass | rgba(86,90,82,.38), blur 28px, saturate 1.35 |
| strong glass | rgba(44,47,41,.72), same blur |
| glass edge | 1px white .22, brighter top edge; shadow 0 30px 80px -30px |
| card | white .075 fill, white .14 border, no blur |
| text / muted | white / white .62 (.82 on strong glass) |
| ink on white / on mint | #1B1D19 / #1D3A35 |
| radius | window 42 (phone 30), card 28, pills 40 |
| curves | out (.16,1,.3,1), spring (.34,1.56,.64,1) |

## Type
Manrope 400, 500, 600, 700. Sizes: 12.5 label, 14.5 tab, 17.5 card title, 26 panel title, 46 dial value. Tabular numbers for doses and stats. No all caps.

## Glass rules
- Blur only the window, pill tabs, nav and toast. Everything inside the window is a translucent card with no blur.
- Data screens (library, labs, settings, forms, long lists) use strong glass. In the reference, small muted text measures only about 2.2 to 2.6:1 against its background.
- No white page backgrounds, no maroon, no grey drop-shadow cards.
- Never signal state by color alone.

## Component map (reference to SuppSync; adapt names to this app's real screens)
| Reference | Use for |
|---|---|
| Room tabs | All day, Morning, Afternoon, Evening, Night |
| Icon rail | main navigation; a bottom bar on phones |
| Live camera card | next dose |
| Thermostat dial | today's doses taken; center button logs the next one |
| Morning scene pill | routine player |
| Ceiling lights tile | the current dose |
| Vacuum card | other doses, one toggle each |
| Brightness slider | energy, focus and sleep check-in |
| Music card | Stack Coach or weekly summary |
| Toast | confirmation with Undo |

## Web specifics
- Put `HavenShell` and `NavRail` in the signed-in layout so they mount once. Pages render their own `PillTabs` and `Window`.
- Load Manrope with `next/font` as `--font-manrope`.
- Tailwind may stay for layout. Colors, radii and blur come from `haven.css`.
- Build missing controls (inputs, selects, dialogs, drawers) in the same language: card fill, white border, pill radius, lime focus ring.

## Background
Download once into `public/haven/room.webp` and pass it as `roomImage`. Do not hotlink. Keep it under 300 KB.
https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261118_005657_e8371ddf-b918-4539-b7c2-07cd5010e4e6.png&w=1920&q=85
