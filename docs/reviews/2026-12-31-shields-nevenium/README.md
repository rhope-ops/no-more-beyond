# Job 4 Review: Shields, Reach Bone Armor, and Nevenium Weapons

Date: 2026-12-31  
Branch: `ag/combat` (built on Job 3 commit `8cc0030e`)

## What Was Built

1. **Modular vs. Encompassing & Two-Layer Shields (`lock-fleets.js`, `lock-walls.js`, `lock.js`, `pass-kin.js`, `fx-veil.js`, `lock-stage.js`):**
   - **Two shield kinds:** `modular` (covers a ship sector — forward sector on unwalled ships, 4 independent sectors on large capitals) and `encompassing` (seamless 360° coverage).
   - **Two-layer shields on the largest ships:** outer layer absorbs ordinary volleys first and breaks cleanly (`layerbroke` event) without bleeding through into the inner layer; inner layer stands independently and recharges before the outer layer returns. Great weapons (railgun, torpedo) carry remainder straight through a weakened outer layer so the railgun stays flat 170.
   - **Per-faction defaults (no shared shield between ships):**
     - **No More Beyond (`nmb`):** strongest (`1.5×`), encompassing, 2 layers from capital/Dreadnought up.
     - **UIC (`uic`):** just behind (`1.35×`), encompassing, 2 layers on largest.
     - **Congress (`cng`):** encompassing (`1.12×`), 1 layer.
     - **Union (`exu`), Navy (`jsn`), ASI (`asi`):** modular (`1.0×` / `0.95×` / `0.98×`), 1 layer.
     - **Federation (`gfd`):** modular (`1.05×`), 2 layers on largest.
     - **Guild (`spc`):** single weak modular forward sector (`0.65×`), never 4 walls.
     - **The Reach (`mma`):** very weak modular forward sector (`0.35×`) + living bone armor.
   - **Visuals:** concentric outer `veil2` shell around inner `veil` with independent hit ripples and cooler outer tint; modular forward-arc shields visually and mechanically cover the bow sector while 4-sector capitals show modular cells.

2. **Perdition's Reach Bone Armor (`lock-bone.js`, `lock-flesh.js`, `lock-wear.js`, `lock.js`, `lock-stage.js`):**
   - Per-zone state (`bow`, `port`, `star`, `stern`): `0` intact (absorbs 70%, passes 30%, cracks on hits `>= 10`), `1` cracked (next hit splits open at `1.15×`), `2` opened (`1.8×` amplified damage thereafter).
   - Works symmetrically on both enemy and player Reach ships (`hurt()`, `strikes()`, `mateHurt()`).
   - Railgun (`flat 170`) and Torpedo finishers remain unscaled while still opening bone.
   - **Visuals (`uCrack[16]`):** Hit 1 keeps the cream bone carapace intact with dark branching hairline fractures; Hit 2 splits the exact spot open into a jagged splintered ivory bone crater exposing crimson flesh and gore.

3. **Nevenium Lance & Nevenium Cannon (`lock-neven.js`, `lock-mix.js`, `lock.js`, `lock-now.js`, `lock-siege.js`, `lock-great.js`):**
   - **Nevenium Lance:** cyan-violet beam on a slow-turning 320° turret mount (`28°/s`, within the 270°–360° rule); mount can be shot off (`mountoff` cancels active charge and disables it permanently); hits less hard than the railgun (`45%` enemy hull bite vs `70%` railgun; `115` player vs flat `170` railgun); announced and dodgeable with double right click.
   - **Nevenium Cannon:** the same cyan-violet beam along the spine; bow must point at the target (off-bow breaks off charge); `62%` enemy / `150` player; announced and dodgeable with double right click.
   - **Railgun unchanged:** flat 170 damage to every ship, bow on target (`17°` arc).
   - **Visuals:** distinct incandescent cyan-violet plasma beam with 28-segment travelling compressed-light rings, slewing turret charge pulses, and hull wound on impact.

4. **Ladder Showcase Battles (`ladder-run.js`):**
   - Battle 7 (`screen`): Congress cruiser (`Casting Vote`) — encompassing shield.
   - Battle 8 (`captain`): Federation Flagship (`Ultimatum`) — 2-layer modular shield + Nevenium Lance.
   - Battle 9 (`all`): UIC Dreadnought (`Newton`) — 2-layer encompassing shield + Nevenium Cannon.
   - Battle 10 (`six`): Federation Flagship + Perdition's Reach cruiser (`Litany`) — weak shield + cracking/opening bone armor.

## 12-Battle Win Table: Before (`8cc0030e`) vs After (Job 4)

Measured with `lock-robot.mjs` (`hand: 'tested'`, `plan: 'tested'`, `keeps: 'salvo'`, `flies: 'wsae'`, `n = 10` seeds for battles 1–10; `n = 6` seeds for repeat battles 11–12):

| # | Battle | Before Win % | Before Avg Hull | Before Avg T | After Win % | After Avg Hull | After Avg T | New Showcase |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 1 | `runner` | 80% | 79% | 48s | 80% | 79% | 48s | — |
| 2 | `tail` | 60% | 57% | 80s | 60% | 57% | 80s | — |
| 3 | `rockets` | 100% | 87% | 64s | 100% | 87% | 64s | — |
| 4 | `spinal` | 100% | 64% | 91s | 100% | 64% | 91s | — |
| 5 | `pack` | 90% | 67% | 76s | 90% | 67% | 76s | — |
| 6 | `elite` | 100% | 55% | 72s | 100% | 55% | 72s | — |
| 7 | `screen` | 100% | 65% | 60s | 100% | 68% | 65s | Congress encompassing shield |
| 8 | `captain` | 100% | 64% | 82s | 100% | 67% | 86s | Federation 2-layer modular + Nevenium Lance |
| 9 | `all` | 100% | 80% | 78s | 100% | 78% | 81s | UIC 2-layer encompassing + Nevenium Cannon |
| 10 | `six` | 80% | 45% | 110s | 80% | 49% | 126s | Federation 2-layer + Reach cracking bone cruiser |
| 11 | `rep1` (`six`, +2) | 100% (fresh) | 60% | 115s | 0% (35% carried hull) | 0% | 56s | Carried-hull pressure test |
| 12 | `rep2` (`captain`, +2) | 100% (fresh) | 63% | 85s | 50% (45% carried hull) | 6% | 94s | Carried-hull pressure test |

## Verification & Reviews

- **Unit & scripted proof tests (all passing, 0 skipped/loosened):**
  - `lock-shields-neven.test.mjs`: **8/8 pass** (all 9 faction defaults, no shared shield, modular vs encompassing vs 2-layer, Reach bone crack/open, Nevenium Lance slow slew/damage/evade/shoot-off, Nevenium Cannon bow alignment/evade, railgun flat 170 on UIC 2-layer & Reach intact/cracked/open bone, Torpedo on Reach bone, perfect shot modular flank bypass, ladder showcases).
  - `lock-mix.test.mjs`: **16/16 pass**.
  - `lock-few.test.mjs`: **39/39 pass**.
  - `lock-warn.test.mjs`: **31/31 pass**.
  - `ladder-run.test.mjs`: **all pass** (`runner`: 19.3/min, `tail`: 19.2/min).
  - `fx-veil.test.mjs`, `lock-great.test.mjs`: **all pass**.
  - `scripts/check.sh --fast` & `scripts/check_content.py --all`: **PASS (0 findings)**.
- **Opus Code Review (`ag-check.mjs code`, 2 rounds):**
  - Round 1 found 4 MAJORs + 5 MINORs — all 9 repaired and locked by tests (`3710b611`).
  - Round 2 found 3 MAJORs (railgun flat 170 on Reach bone, Torpedo on Reach bone, perfect shot modular sector check) + 3 MINORs (`kept` flag on weak outer break, cracked bone shader bias, `veil2` refraction hide) — all 6 repaired and locked by `lock-shields-neven.test.mjs` test 8.
- **Opus Visual Check (`ag-check.mjs visual`, 3 rounds across `1366×768`, `1707×960`, `2560×1440`, 0 JS/page errors):**
  - `01-shields-2layer-near.jpg` (`1366×768`, 2× supersampled): crisp UIC Dreadnought with concentric 2-layer encompassing shield — 0 MAJORs in R3.
  - `02-shields-modular-far.jpg` (`1707×960`): Battle 8 Federation Flagship modular 2-layer shield + cyan-violet Nevenium Lance charging pulse + translucent timing strip.
  - `03-reach-bone-crack-open.jpg` (`1708×960`, 2× supersampled): Hit 1 clean cream cracked bone vs Hit 2 shattered bone breach.
  - `04-nevenium-lance-beam.jpg` (`1366×768`): Nevenium Lance smooth-ringed cyan-violet beam evaded via double right click, clean HUD without EVADE ghost.
  - `05-nevenium-cannon-far.jpg` (`2560×1440` -> `1920×1080`): Battle 9 UIC Dreadnought 2-layer encompassing shield + spinal Nevenium Cannon beam.
  - `06-ladder-showcase-brief.jpg` (`1366×768`): Battle 8 briefing card — 0 MAJORs in R3.
  - Remaining visual notes from R3: added translucent dark backing strip behind `#keys` in `lock.css` to prevent beam washout of bottom hint text; noted for future shader pass: `gfd` 2-layer `scales` shell can still feel dense from far away and Reach crater projection around hull bevels can be further sculpted.
