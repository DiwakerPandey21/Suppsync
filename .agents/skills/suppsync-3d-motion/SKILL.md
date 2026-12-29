---
name: suppsync-3d-motion
description: Depth and motion for SuppSync, copied from the Haven reference. Use for any animation, tilt or dial work.
---

# Depth and motion

- Depth comes from tilt parallax and glass layers. No WebGL and no Three.js.
- Tilt is already in `HavenShell`: up to 2 degrees sideways and 1.5 vertically, background moving the other way. Mouse on desktop only; off with reduced motion.
- The Day Dial is `ArcDial`: 270 degrees, 31 ticks, 22px gradient arc with glow, 700ms ease-out.
- Entrance timing is in `haven.css`: window, then tabs, rail and cards. It runs on landing and dashboard load, not on every tab switch.
- Tab indicator springs in 700ms, toggle knob in 450ms, cards scale to 1.012 on hover.
- Add no animation library.
