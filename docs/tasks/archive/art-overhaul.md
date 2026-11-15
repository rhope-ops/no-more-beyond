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
3. **Approved designs may be re-imagined for this task** (see §7). Gameplay meaning stays: what each element tells the player, and the opening's story beats, must survive the redesign.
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
| 1 | Title, menus and cards | Re-imagined title screen, menu panels, transitions between menus, offers screen and card faces | `system-ui.js`, `design.css`, `index.html` markup |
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

## 7. Decisions from the user (October 30, 2026)

These override the design doc **for this task only**. The overhaul is an experiment: nothing ships to the live game unless the user accepts it.

1. **Ground: a darker lunar surface,** but it must never blend with the enemies. Ground vs. enemy separation must read instantly through value (lightness), edge treatment and hue, not colour alone.
2. **Red belongs to danger, not to enemies.** Red is for enemy projectiles, telegraphs and other special dangerous effects. Enemy bodies are not red; only small red details are allowed (e.g. "eyes", sensor points). Artillery stays the most distinct red signal.
3. **Everything may be re-imagined,** including the approved Opening, Best HUD Proposal, Recursive Fractal Animation, Xenoform Relic card treatment and permanent-node diagram. Make confident design decisions from the user's taste and the current game rather than following current implementations. Still raise genuinely game-changing questions.
4. **BMR replaces BLK everywhere** (O-21 resolved). All new labels, ground text and the weapon bar use BMR.
5. **Late-game draw diagnosis is deferred;** it does not block the art direction. The measurement gate in §8 still applies to each in-combat phase.

6. **Work happens on branch `art/tactical-neon`** and is published as a **separate preview artifact**; the live game and its artifact stay untouched until the user accepts.
7. **BMR rename:** player-facing text now; internal identifiers, file names and save keys later as a separate cleanup with a save migration.
8. **Colour-blind safety:** danger uses vermilion rather than pure red, always with a white-hot core and a distinct shape (see `docs/art-style.md` §2).
9. **Enemy accent colours** are Claude's call (see `docs/art-style.md`).
10. **Checkpoints:** the user runs Shift+B after the world, units, effects and HUD phases.
11. **Handoffs:** keep `## Current task` in AGENTS.md current after each phase.

Remaining open: permanent-node *structure* (O-15) is not decided here; the particle budget (180) changes only with user approval.

## 8. Measurement and acceptance

Before Phase 5 (first in-combat change), record a baseline; then after every in-combat phase:

- `python3 tools/bench.py` on all four scenarios: `drawMs` must not rise more than 5% (headless noise for draw is ±15%, so repeat 3 runs and compare medians); `simMs` must not rise more than 5%.
- Ask the user for a real-device run (Shift+B) and a late-game Shift+P/F4 draw breakdown (the current 15 ms draw state). Target: late-game draw at or below today's.
- `python3 tools/smoke.py` must pass; `tools/equiv.py` and `tools/equiv_scenarios.py` (drawing) per AGENTS.md.
- Visual check of every change in a real render at 1×, 1.5× and 2× DPR, at close and widest zoom, in the three HUD review states (healthy, low VIT, shielded).
- Bump `GAME.version`, republish the game artifact, update `## Current task` in AGENTS.md, commit and push after each phase.

## 9. Report back after each phase

One short message: what changed (with before/after screenshots or the preview link), measured cost (before → after, % change), what was cut for budget, and any new [OPEN] items.


## Integration status (handoff, 2026-10-30 22:00 CT)

Branch `art/tactical-neon` (merged with main at v47). Preview artifact: https://claude.ai/artifact/SSmM4Rs9k61XrTMRbcE82B (source `previews/art-style.html` is the visual reference for everything below).

**User decisions (2026-10-30):** scoped lane, no other session active; skip the perf baseline for now; ship partially and track the rest; rewrite the HUD and update its tests; create any missing enemy families, keep them modular; player = Innate diamond; update design.md to the new style; OVR radius = the bubble (one value drives visual and slowing); equivalence references will need a new baseline; publish to a separate playtest artifact first, then merge to main.

### Done (committed on the branch)
- [x] `GAME.palette`, `GAME.art.families` (probe id -> drawer + role colour; add a family by adding a drawer in `neon-art.js` FAMILY and an entry in catalog)
- [x] `neon-art.js`: baked probe atlas (all 8 probe types incl. new `watcher`), Innate diamond player, spire tower, bosses (Breaker, Crown, Weaver), Ashen relic terrain tile
- [x] Wired: probe atlas (`buildRelicProbes`), floor (`drawNeonGround`), player (`drawNeonPilot`, `neonMuzzle`), spires (`drawRocks`), bosses (`drawSiegeBosses`), enemy shots vermilion + white core
- [x] OVR: `GAME.abilities.overdrive.bubbleRadius` drives both the Time Echo visual (`live-optics.mjs`) and the slowing (`liveBubbleContains`/`liveBubbleBoost` in live-interface.js; enemies in system-world.js; bullets in weapon-blk.js; hostile shots in index.html)
- [x] Artillery rule approved in design.md §11 (O-34 holds values)
- [x] smoke passes

### Next (in order)
- [x] Verify enemy and spire scale at 1600x900 against main (2026-10-30). Measured exact on-screen size from the live atlas + draw math (sqrt of visible w*h at zoom 1), not screenshots. Finding: every neon probe was baked at one size regardless of hitbox, so Scout (r 6) drew +11% and Interceptor (r 7) +60% vs main while Artillery/Barrage drew -11%. Fix: `buildProbeAtlas` measures each family's bake once at load and sets `renderScale` = `GAME.art.probeSize` x radius (normal 3.5, giant 2.5; type 3 keeps its fixed 380x220 path). Result vs main: normals/elites -19%..+12% and ordered by radius; giants -15%..+31%. Spire base was 21% narrower than main's footprint (2.41r vs 3.05r); `GAME.art.spireWidth` {normal .69, boss .66} now matches within 1%. Also merged a duplicate `art:` key in `GAME` that had dropped `plateDebrisDraw`/`openingZoom`/`crawlerDraw` (fixed conformance `budget-capacities`).
- [x] Giant / Command pixelation: not an in-game issue (checked 2026-10-30). `rollGiant` only spawns giants at cameraZoom <= .72 (colossus <= .42), where a giant draws ~115 px from its 140 px GPU atlas cell (downscaled). The blur only showed in a test frame forcing giants into the 2.35 opening zoom. A high-res 2D pass was built, measured and reverted as unnecessary. Revisit only if giants are ever allowed above zoom ~1.
- [x] Conformance `hostiles-red`: user chose to shrink the core (2026-10-30). `GAME.presentation.hostileCore` .4 -> .3 of shot width; pulse now 28/30 red (93%). Conformance matches main (the 5 `limits`/`force-limits-*` fails are pre-existing on main).
- [x] OVR in a run (2026-10-30, headless trace of every frame). Boundary: the Time Echo limb peaks exactly at `liveBubbleRadiusPx()`, the same value `liveBubbleContains` uses for enemies, BMR rounds and hostile shots (centre and half-res scaling consistent), so visual edge = slowing edge. Shell tint starts at 0.92R, so the inner ~10 px looks tinted while running real time (cosmetic). End: no jump; the echo eases 1 -> 0 over 0.85 s after OVR ends (the spec's shared collapse/release). Note: during OVR's last ~0.6 s the world ramps back to real time while the echo stays at full intensity. **Mismatch with spec:** the bubble (132 px) sits inside the HUD ring (~160 px); art-style §9a puts it just outside at 1.5x the ring radius (66 vs 44 world units). Fix in the HUD rewrite by deriving the bubble from the new ground ring radius.
- [x] HUD rewrite (2026-10-30): `hud-ring.js` (`NMBHUD`, own canvas layer, layout in `GAME.hud`) ports preview variant A: ground ring (VIT + shield overlay in VIT units, SLC segments, NVN with half-triangle cost flags + radial labels for owned weapons, OVR arc with 0.25 s ticks, LVL/EXP, aim chevron, curved fixed-width text), radial notices (ready right / alerts left, 0°/180° start, swing 13°, 3 s, pulse), critical band (3.6 s; artillery, phase changes, discharge), top clock + phase, kills, DPS (game smoothing + record tier), bottom skill bar. Replaces the SVG `live-hud.mjs` (no longer loaded) and hides the DOM readouts/dock. OVR bubble = 1.5x ring on-screen radius (129 px at 1600 wide), centred on the ring (lift 0). Smoke reads `NMBHUD.model()`. HUD layer ~0.5 ms/frame headless. Wired 2026-10-31: damage-direction arc (hit source from `receivePlayerDamage`), BOSS SPAWN IMMINENT and MEGA SPIRE AWAKENED (from `awakenSpire`), danger-alert hold 1.5 s. Swarm surge / aggression rising have no mechanic: O-35. Insertion ("KINETIC INSERTION · BRACE") and landing lines now use the critical band.
- [x] Synchronized artillery (2026-10-30): `updateArtillery`/`fireArtilleryVolley`/`drawConvergenceArtillery` in system-world.js replace per-Battery `launchArtillery` (deleted). One shared beat (4.6 s, 1.5 s telegraph); field, density, walk and SLC pockets per design §11 with the user's rule that both escape distances grow with Battery count, capped by live reach (walk 70% of telegraph travel, SLC at `p.dashRange`). Departure from the preview: only the walk route's end pocket is forced safe, so walk distance matters. Verified headless: B=2/6/12/24 -> walk 3/5/7/7, SLC 7/8/9/9 cells; standing still hits once (27), reaching the walk pocket (0.62 s on foot) escapes; 6+ Batteries raise the notice. Draw cost at 212 cells: 0.95 ms telegraph / 0.39 ms impact (headless software raster). Damage tests the exact hexagon at the player's position. Caps mean growth stops at ~12 Batteries (density .97, rings 8, walk/SLC at reach). The barrage alert uses the notice line until the HUD rewrite adds the critical-alert band.
- [x] Player-facing BLK -> BMR rename (2026-10-30; display strings only, internal id BLK; Card Editor already used BMR).
- [x] design.md updates (2026-10-30): §7 OVR bubble/effect, §10 terrain, §13 art direction + HUD, BMR full name; changelog entry.
- [x] v48 + playtest artifact https://claude.ai/artifact/9Lr5xDczuzxQi8Us1JRgDM (binaries copied from the live artifact); equivalence baseline 0697823 in AGENTS.md.
- [ ] After the user's playtest and real-device Shift+P / Shift+B: merge to main and republish the live artifact.

### Next for the GPT session (added 2026-10-31 by the Administrator)
- [x] Review `docs/design.md` source/check pass (see `docs/audit/design-review-2026-10-31.md`; manual acceptance remains separate).
- [x] HUD at the opening zoom: moved LVL outside the far arc with reserved clearance (`GAME.hud.ring.levelTextGap`) and baked the player at projected canvas resolution with a bounded cache. Captured zoom 2.35/1 at DPR 1/1.5/2 in healthy, low-VIT and shielded states. Real-device acceptance remains O-22.
- [x] Spire arch spawning (design §10; implemented in combat-response branch, provisional boss/Mega stages): probes leave through the base arch; when the Spire has fully erupted the arch slices open, doors retract, probes pour out. Owners: `neon-art.js` `drawSpire` (arch and doors, already has an arch), spawn position in `makeEnemyBase` (index.html, the `if(source)` block) and the crawl path `crawlPose` (index.html). Timing values are O-36: use clearly marked provisional values in `GAME.spires` and raise O-36.
- [ ] O-35: more critical alerts; list candidates for the Administrator, do not invent mechanics.

### Later (not in this pass)
- [ ] Weapon effects: BMR, SLC, SWP, NAM, DRN, CLR, pickups (EXP/NVN streaks)
- [ ] Title, menus, cards, permanent-node diagram, Recursive Fractal Animation, opening
- [ ] Mega Spires, outside-ring geology, Indivisible
- [ ] 3D player model (user will supply a CC0 rigged character)
- [ ] Remove unused bitmap art (`art/*.webp`) once nothing references it
- [ ] Perf: real-device Shift+B / Shift+P after integration
