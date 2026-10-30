# Task brief: Visual overhaul ("Tactical Neon")

Paste this whole file as the prompt for the session that does the work. It is written for Claude (lane: `main`), but any agent can follow it; GPT agents work on a `gpt/art-*` branch per AGENTS.md.

---

## 1. Goal

Rebuild No More Beyond's visual identity from scratch: world art, player, enemies, Spires, bosses, weapon and hit effects, the opening, the title/menu screens, the Recursive Fractal Animation, the permanent-node diagram, the weapon (skill) bar and finally the HUD. Replace the current low-resolution, flat 2D bitmaps (`art/*.webp`, 5.5 MB) with crisp, procedural, resolution-independent vector and shader art.

Reference: *Falling Frontier* (three screenshots supplied by the user). What to take from it, specifically:

| Trait | What it means here |
|---|---|
| Neon / crisp blues and reds | Cyan-teal is the friendly/system colour; red-coral is hostile, warning and range-limit colour. Both are saturated but thin, never large filled areas. |
| Overlays | Translucent tactical geometry laid over the world: concentric range rings, sector wedges, lane bands, arc segments. Interiors are near-transparent; edges are thick and sharp. |
| Ticks and indicators | Graduated compass rings with major/minor ticks and small numeric labels, distance callouts in small boxed tags, chevrons, bracket corners, target markers, lead lines from units to targets. |
| Text on the ground | Labels drawn *on the ground plane*, in isometric perspective, rotated to follow the player's facing (e.g. weapon name and ammo/charge under the player, like "MUNITIONS 5000 / 15000" under the ship). |
| Restraint | A dark, low-saturation scene, so the few neon lines read instantly. Bloom is local and small. |

Be creative and flexible inside the rules below. The user explicitly wants new things that do not exist yet: new sprites, effects, animations, indicators and transitions.

## 2. Non-negotiable constraints

1. **FPS first (design pillar 6 wins every conflict).** Real device today: late game (7–10k enemies, ~1,800 hostile shots, 4K) already spends ~15 ms/frame in draw. The overhaul must not add draw cost to that state, and should reduce it. Prefer reduced fidelity over lost frames.
2. **Read before building:** `AGENTS.md` (resume steps, git safety, lanes), `CLAUDE.md`, `CODEMAP.md`, and only the `docs/design.md` sections a phase touches (§1, §2 Opening, §9, §10, §11, §13, §15).
3. **Approved items are references to match, not reinterpret,** unless the user approves the change in writing for this task: the Opening sequence stages and text (§2), the Best HUD Proposal layout (§13 HUD), the Xenoform Relic card treatment, and the Recursive Fractal Animation (currently the approved Julia deep zoom). This task restyles them; it does not change their structure, order, wording or gameplay meaning.
4. **Gameplay rules unchanged:** artillery warnings stay distinctly red; SWP keeps its directional full-range preview; effects stay geometrically identical to their collisions; no per-enemy damage numbers; no opaque generic circles or rectangular decals; all-caps in-game text (opening text excepted per §2).
5. **No raster art generation.** Everything is drawn procedurally (Canvas 2D paths baked to atlases, or WebGL2 shaders). This is what gives crisp edges at 4K and removes the 5.5 MB of bitmaps.
6. **Owner files only, no wrapper layers** (CLAUDE.md). Tunables go in `GAME` in `catalog.js`. Delete what you replace.
7. Raise **[OPEN]** questions instead of deciding them (list in §7).

## 3. Efficiency rules (apply to every asset)

| Rule | Detail |
|---|---|
| Bake once, draw many | Draw every sprite, glyph, ring and text label once into an atlas at load (and again only on DPR/quality change). Per frame = `drawImage` from the atlas or one instanced WebGL draw. |
| Instancing | Anything with >50 copies (probes, shots, sparks, pickups, debris, ground markers) goes through the existing WebGL2 instanced path (`initSwarmGPU` in `index.html`) or a sibling instanced batch, one draw call per layer. Canvas fallback uses the same atlases. |
| Glow is baked, not computed | No per-frame `shadowBlur`, `ctx.filter`, CSS `filter`/`backdrop-filter` on the game canvas, or full-screen post passes. Glow = a pre-blurred halo stamp drawn additively, sized by LOD. |
| Lines via SDF | Range rings, tick rings and overlay arcs are drawn by one quad + signed-distance fragment shader (crisp at any zoom, constant cost regardless of tick count), or baked per zoom band on Canvas. |
| Text | Ground and world text uses cached text stamps per string+size; numeric readouts use a pre-rendered digit atlas (0–9, separators, units). Never `fillText` per frame for repeated labels. |
| Zero per-frame allocation | Pools and typed arrays only. No new objects, arrays, closures or strings inside `update()`/`draw()`. |
| Bounded | Every new effect type gets a pool size and a per-frame emission cap added to §15 Engine budgets. Existing caps (particles 180, etc.) stay unless the user approves. |
| LOD tiers | Three tiers driven by the existing quality controller (`performance.js`, `adaptive-swarm.js`, `fidelity.js`): FULL, REDUCED, MINIMAL. Decorative detail is cut first. At wide zoom, distant probes become 1–3 px family glyphs (cheaper than sprites and more readable). |
| Animation | Driven by time uniforms or a frame index into the atlas; no per-object animation state beyond what already exists. Respect `prefers-reduced-motion` in menus. |
| Overdraw | Large translucent overlays are thin rings/edges with empty interiors. No full-screen translucent quads during combat. |

## 4. Style bible (deliver first, Phase 0)

Produce `docs/art-style.md` and `previews/art-style.html` containing:

- **Palette tokens** (one source, exported to `GAME.palette` in `catalog.js` and CSS variables): background deep teal-black, system cyan, friendly teal, hostile red-coral, warning red (reserved for artillery/boss danger, distinct from hostile red), NVN, VIT, OVR ethereal blue, gunmetal, Omniversal white, and each enemy family's accent. Include contrast checks against the ground.
- **Line language:** stroke weights per zoom band, corner treatment (clipped 45° corners, bracket corners), tick spacing, label box style, chevrons.
- **Type:** Barlow Semi Condensed (already in `fonts/`), sizes and tracking for world labels, ground text, menu, HUD.
- **Motion language:** easing curves, durations, scan/sweep cadence, flash rules.
- A side-by-side sheet: current sprite vs. proposed sprite for the player, each probe family, a Spire and a boss.

Stop after Phase 0 and wait for the user's approval of the style bible.

## 5. Phases (in this order)

Each phase: build a standalone preview page in `previews/` first (no game code), get user approval, then integrate into the owner file, then measure. Menu phases come early because they cannot cost combat frames; the HUD comes last per the user.

| # | Phase | Scope | Owner files (check CODEMAP) |
|---|---|---|---|
| 0 | Style bible | §4 above | new docs + preview |
| 1 | Title and menus | Re-imagined title screen (NMB typography, square-in-square motif, period fractal), menu panels with tick-ring frames and bracket corners, transitions between menus, offers screen frame (card faces stay per the Xenoform Relic reference) | `system-ui.js`, `design.css`, `index.html` markup |
| 2 | Recursive Fractal Animation | Restyle within the "static recursive triangular fractal whose complexity scales with rarity" rule; propose a shader-based replacement for the 8 MP4 videos if it is cheaper and crisper (measure decode cost vs. shader cost) | `recursive-fractal.js`, `start-fractal.js` |
| 3 | Permanent-node diagram | Restyle the seven-sector astral diagram: sector wedges, tick rings around the Echo hub, node glyphs per tier (foundation/specialization/mastery/apex), link lines with travelling pulses, purchase/keystone animations, inspector panel. Visual only: node structure is [OPEN O-15] | `astral.js`, `progression.js`, `progression.css` |
| 4 | Opening | Rebuild the approved five stages with the new style: starfield and galactic core, starship, capsule detach and entry, impact crater exposing machinery, gel exit, sensor needle and probe, red perimeter, emergence. Reuse/upgrade `previews/opening-claude.html`. Diagnostic feed and title text unchanged | opening code in `index.html`, preview |
| 5 | World | Ground (pale surface that reveals machine plates/channels/ring geometry as the camera widens, §10), the ring boundary as a tactical overlay, outside-ring geology, Spires (real isometric height, rising, fracturing, coloured roster tips), Mega Spires | `system-world.js`, `siege-art.js`, `sculpt.js` |
| 6 | Units | Player suit (with the run-long energy glow), every probe family and rank, auras, bosses, Indivisible. 12-direction baked atlases; glyph LOD at wide zoom | `system-world.js`, `convergence-art.js`, `power.js`, `system-bosses.js` |
| 7 | Weapon and hit effects | BLK, SLC, SWP, NAM, DRN, CLR, OVR: muzzle, projectile, impact, previews and charge states, all identical to collision geometry. Hit sparks, kill bursts, EXP/NVN pickups, shields | `weapon-*.js`, `system-combat.js`, `flourish.js` |
| 8 | New tactical layer | See §6 | owner per item |
| 9 | Weapon (skill) bar | Bottom bar re-imagined: per-weapon glyphs, cooldown as a sweeping tick arc, cost wedges, ready flash, NVN-gated states, Automation marker; ground-text echo of the active weapon | `system-ui.js`, `live-hud.mjs` |
| 10 | HUD | Restyle the existing approved layout (arcs, OVR, readiness notices, DPS, FPS) with the new line language. Layout and behavior stay per §13 | `live-hud.mjs`, `hud-visuals.mjs`, `live-interface.css` |

## 6. New things to add (propose, then build the approved ones)

Each needs a preview, an LOD rule, a pool size and a measured cost. Ideas to start from; add better ones:

- **Ground text under the player,** in isometric perspective, rotated with the aim direction: active weapon name plus charge/ammo/cooldown in the digit atlas. Fades at wide zoom.
- **Player compass ring:** graduated tick ring around the player with distance labels at the current weapon's real range; ticks brighten in the aim sector.
- **Threat vectors:** thin red lead lines from hostile shooters/artillery to their target point; short-lived, capped count.
- **Off-screen markers:** edge chevrons for bosses, Mega Spire sends and artillery, with boxed distance tags.
- **Target brackets:** corner brackets on bosses, elites and the current SWP/NAM target, with family glyph and rank pips.
- **Spire scan rings:** a slow expanding red ring when a Spire wakes; roster colour tick marks on its base.
- **Sector wedges:** translucent red danger wedges for boss attacks; teal wedges for friendly previews.
- **Kill-confirm ticks and mass-kill shockwave rings** (one SDF ring per event, not particles).
- **Dash afterimages and thruster/wake lines** for SLC and fast probes.
- **Pickup streaks:** EXP/NVN drawn as short additive streaks toward the player instead of dots.
- **Damage-direction arcs** at the edge of the VIT arc.
- **Menu micro-animation:** scan lines, tick sweeps, bracket "lock-on" on hover, number count-ups.

## 7. [OPEN] items and conflicts to raise before or during the work

Raise these to the user; do not decide them:

1. **Ground colour.** §1 pillar 5 and §10 require a "quiet pale surface" with dark probes. Falling Frontier's look is a dark teal space scene. A dark ground would contradict a [BUILT] rule and change enemy readability. Options: keep pale ground and apply the neon only to overlays; darken the ground and make probes light-edged; or blend (pale near the player, darkening outward as the machine is revealed).
2. **Red as a general accent.** CLAUDE.md requires artillery warnings to be *distinctly* red. If red also marks all hostiles and range limits, artillery loses distinctness. Needs a rule (e.g. hostile = coral, artillery = pure red with pulse and countdown ticks).
3. **Approved references.** Confirm in writing which of these may change beyond restyling: Recursive Fractal Animation (Julia deep zoom), Best HUD Proposal, opening staging, Xenoform Relic card.
4. **Weapon names in labels:** BMR vs BLK is [OPEN O-21] and will appear in new ground text and the skill bar.
5. **Permanent-node structure** is [OPEN O-15]; this task restyles the current 96-node layout only.
6. **Particle budget** (180): new effects may need more; any increase is a §15 change the user must approve.

## 8. Measurement and acceptance

Before Phase 5 (first in-combat change), record a baseline; then after every in-combat phase:

- `python3 tools/bench.py` on all four scenarios: `drawMs` must not rise more than 5% (headless noise for draw is ±15%, so repeat 3 runs and compare medians); `simMs` must not rise more than 5%.
- Ask the user for a real-device run (Shift+B) and a late-game Shift+P/F4 draw breakdown (the current 15 ms draw state). Target: late-game draw at or below today's.
- `python3 tools/smoke.py` must pass; `tools/equiv.py` and `tools/equiv_scenarios.py` (drawing) per AGENTS.md.
- Visual check of every change in a real render at 1×, 1.5× and 2× DPR, at close and widest zoom, in the three HUD review states (healthy, low VIT, shielded).
- Bump `GAME.version`, republish the game artifact, update `## Current task` in AGENTS.md, commit and push after each phase.

## 9. Report back after each phase

One short message: what changed (with before/after screenshots or the preview link), measured cost (before → after, % change), what was cut for budget, and any new [OPEN] items.
