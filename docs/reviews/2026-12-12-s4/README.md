# S4 visuals and UX: in-game before/after (2026-12-12)

Gate (the Administrator, 2026-12-12, through the coordinator): no visual change merges until in-game screenshots sit next to the approved preview (https://claude.ai/artifact/WjPFZGToabyCUobbMwqupZ, the Blend column: rings are light lines with a 50% owner tint) and the Administrator says yes.

## Visual changes in this PR

| File | What it shows |
|---|---|
| `rings-xp0.png` | Core mandala rings, XP 0, normal tilt. BEFORE (a1e4906) and AFTER must look the same. |
| `rings-xpmax.png` | Core mandala rings at maximum XP. AFTER: the rings are brighter and lighter (XP glow back). |
| `rings-xp0-graze.png`, `rings-xpmax-graze.png` | The same at a low, grazing camera tilt (1.20). |

1. Mandala rings brighten with XP again (MINOR from PR #104). The Blend ring shader ignored XP. Now the Core mandala rings send XP in the ring shader's tier slot (2 + XP); at maximum XP a ring is up to 35% brighter and 30% closer to the light line colour. Other rings (rival gyro rings, halos, collars, sling rings) do not change.
2. Ring edges no longer go pale when a ring is charged or highlighted (MINOR from PR #104). The highlight added warm white times the Fresnel term after the ring colour was clamped, so the grazing edges went white. Blend rings now skip that add; their charge-up already brightens them and keeps the hue. No in-game shot: the scene for it (a charging sling ring on a living chain) is not set up by this harness. The code change is 1 condition in `REND_MESH_FS`.

Method (`ringshots.py`): headless Chromium through `tools/browser.py` `launch()` (software GL), 1280x720, render scale 1, a fresh M2.5 world (seed 424242, directive "collection"), 200 sim steps, hivemind level 7, sim frozen, camera on the player Core at zoom 0.05. XP max = 16,000 (the ring XP term is full at about 15,800).

## Not visual (no screenshot needed)

- R81: the L key cycles the 4 shader lenses (the lens code had no key).
- The game's key handler no longer throws on a key event sent to `window`.
- Dead role-7 (cluster glyph) code in the probe vertex shader is gone; role 7 is never written since PR #114.

## Open: A69 and V7 (the Administrator decides)

`a69-tutorial-card-1280.png`: at 1280x720 the first-run tutorial card (286x204 px, 6.3% of the view) takes the canvas below the R80 limit of 88% unobstructed. The persistent HUD alone leaves 88.2% (1280x720) and 90.6% (1440x900). With the card: 81.7% and 86.0%.
