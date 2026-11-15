# Art style: Tactical Neon (proposal, Phase 0)

Status: **proposal on branch `art/tactical-neon`**, for review. Nothing here applies to the live game until accepted. Preview: `previews/art-style.html`.

## 1. The rule in one line

**Cyan is you. Red is danger. Enemies are black glass with pale edges. The moon is dark grey dust.**

Every colour has one owner, so a player reads ownership before shape:

| Owner | Colour | Token | Used for |
|---|---|---|---|
| Player and friendly | Cyan | `--sys #41e6ff`, interior `--sysDeep #0e5f6b` | Player suit glow, friendly shots, weapon previews, overlays, range rings, ground text |
| Danger | Vermilion | `--danger #ff4d1f`, core `--dangerCore #fff1e8` | Enemy projectiles, telegraphs, artillery hexes, boss attack wedges, enemy sensor slits, threat lines |
| Enemy, swarm role | Bone | `--bone #e8dcc8` | Rim light on Shard, Skitter, Dart, Bulwark |
| Enemy, ranged role | Violet | `--violet #a98bff` | Rim light on Seer, Conclave, Battery |
| Enemy body | Obsidian | `--obsidian #0b0d12` | All enemy hulls (near black, faintly blue) |
| Ground | Lunar basalt | `--ground #44464a`, low `#2e3033`, high `#5c5f63` | Moon surface; machine seams `#58646e` |
| Resources | Mint / ice blue / purple | `--vit #5cf2b0`, `--ovr #8fb7ff`, `--nvn #c8a6ff` (text `#ead8ff`) | VIT, OVR, NVN (HUD and pickups) |
| Transcendent | Omniversal white | `--omni #f6fbff` | Mega Spires, Indivisible, Omniversal rarity |

## 2. Why these colours (measured)

Figures are CIE Lab colour distance (ΔE; above ~40 is easy to tell apart at a glance) under normal vision and simulated red-weak (protan) and green-weak (deutan) vision. About 8% of men have one of the two.

| Pair | Normal | Protan | Deutan | Verdict |
|---|---|---|---|---|
| Vermilion danger vs. ground | 97 | **57** | 78 | Chosen. Pure red `#ff1a1a` drops to 48 under protan (−16%): red-weak eyes see pure red as dark, and it sinks into dark ground. Vermilion keeps its brightness. |
| Vermilion vs. player cyan | 133 | 79 | 95 | Orange vs. blue is the colour pair that survives every common colour blindness. |
| Violet vs. vermilion | 119 | 106 | 120 | Best enemy accent: never confused with danger. |
| Bone vs. vermilion | 87 | 55 | 59 | Safe. |
| Lime vs. vermilion | 108 | 53 | **25** | Rejected: green-weak eyes confuse lime enemies with red danger. |
| Magenta vs. player cyan | 99 | 37 | **14** | Rejected: green-weak eyes confuse it with the player. |
| Ice white / steel blue vs. player cyan | 36–38 | 13–18 | 19–24 | Rejected: too close to the player. |

Danger never relies on hue alone: every danger element also has a **white-hot core** and a **distinct shape** (needle rounds, hex cells, wedges with tick edges). It still reads in greyscale.

Ground vs. enemy separation is carried by value and edge, not hue: ground L\* 30, obsidian hull L\* 4 (contrast 2.1 : 1), plus a pale rim at L\* 85+ (contrast 7 : 1 against the ground). At wide zoom, where rims are under a pixel, the distant-glyph sprites bake a one-pixel bone or violet outline.

**NVN stays the original HUD purple** (`#c8a6ff`, the Administrator's call). It sits close to the ranged-enemy violet (`#a98bff`), so NVN pickups in the world must differ by shape and motion (streaks toward the player), not colour alone.

## 3. Enemy and player language

**Enemies: first-version design language (chosen by the Administrator, October 30).** Symmetric diamond probes: obsidian two-tone facets, a crisp rim in the role colour, a centre seam. Sharpened on request: acute proportions, every blade attached to the body (no floating thorns, no antenna lines or loose rectangles), sensors as narrow red diamonds instead of dots, the Seer's lens ring replaced by a chevron visor.

| Channel | Tells you | Example |
|---|---|---|
| Rim hue | Role group | Bone = comes at you. Violet = shoots you. |
| Silhouette | Family | Shard = tall diamond; Skitter = low split chevron; Dart = needle with swept fins; Bulwark = diamond with a shield plane; Seer = diamond with a lens ring; Conclave = three linked diamonds; Battery = squat diamond with launch rails. |
| Edges and eye count | Rank | Standard: 1 eye. Numeral: 2 eyes, inner rim. Innumeral: 3 eyes, broken rim. Prime: 4 eyes, orbiting tick ring. |

Rejected: the "lit metal, asymmetric" revision read as cute rather than menacing.

**Final production route (pending):** build the probes and the player as 3D models, bake them into direction sprite sheets at load (enemies) or draw the single player model live, so proportions, lighting and animation are real while runtime cost stays a sprite copy.

**Player: placeholder Innate diamond** (the Innate rarity's pastel spectrum, white edges, gentle hover) until the Administrator supplies a CC0 rigged 3D character. Requirements for the real one: correct proportions, a real walk cycle in the move direction, torso and rifle turning together toward the cursor (the rifle never rotates on its own). The current painted sheet has only 8 facings (45° aim steps) and no real walk cycle, so it does not meet this bar either.

## 4. Line language

- **Edges** are the art. Fills are transparent or near black; edges are 1.5 px (close), 1.25 px (mid), 1 px (wide) on screen at every zoom.
- **Corners** are clipped at 45° on panels and plates; bracket corners mark a target or selection.
- **Ticks**: rings carry major ticks every 30° and minor ticks every 6°; major ticks are 2.5× the length of minor ones. Distance labels sit on major ticks, in metres of game space.
- **Tags**: small boxed labels with a 1 px border and a clipped corner, all caps, for distances and counts.
- **Chevrons** point toward motion or off-screen threats.
- **Glow** is a pre-baked halo stamp drawn additively at 25–40% strength, never a live blur.

## 5. Ground text (one-off events only)

Ground text never follows the aim. It appears only for one-off moments: a skill coming off cooldown (`NAM RDY · Q · 40 NVN`), SLC charges full, a level, a shield, OVR engaged, and danger warnings (`VIT CRITICAL`, `DISCHARGE IMMINENT`, in vermilion).

- Laid flat on the ground, along whichever ground axis is closest to the direction the player faced at that instant, then **frozen**: it follows the player's position but never rotates.
- Up to three stacked, newest nearest the player; each fades after 2.25 s.
- Replaces the current readiness notices beside the NVN arc.
- Cost: one cached word stamp per message plus the digit sheet.

## 5b. One-off notices: radial, two sides (chosen behaviour)

- **Ready messages on the right**, **alerts on the left**, running radially out from the character in the ground plane and always reading left to right.
- The newest notice appears level with the character (screen 0° on the right, 180° on the left), starting far enough out to clear the VIT/shield text and the NVN cost labels (right starts at ring radius + 23, left at + 37). Each older notice swings upward 13° toward screen 90°, easing into its new slot, and fades out after 3 s.
- Arrival: a quick pulse (brightened additive copy flickering for 0.45 s), a slight slide outward and a thicker leader tick.
- Colours: ready = cyan (yours); danger = vermilion; other alerts use the colour of the system they concern (OVR ice blue, shield pale cyan, level periwinkle). Detail text (key, cost, values) is the same hue, lighter and smaller, further out.

## 5a. HUD mapping (every current element)

**Chosen: A, ground ring (the Administrator, October 30).** The ring and all of its text lie in the ground plane. Text curves along the ring: on the far half letters stand outward, on the near half inward, so every label reads left to right. Layout in ground angles: VIT −100°…0° (right), SLC segments outside VIT's near end, OVR 25°…65° (south), NVN 90°…190° (left). `XXX NVN`, `XXX VIT` and `LVL XXX` sit inside their bars, slightly smaller, with fixed-width digits so the text never shifts as values change, curved along the ring; each weapon cost is the original HUD's half-triangle flag on the NVN bar's outer edge (vertical edge at the price, curved edge trailing toward empty; solid when affordable, faint otherwise) with its label (`SWP 25`) running radially outward; the shield is a cyan overlay on the VIT bar itself, and while it is up `XXX SHD` mirrors `XXX VIT` on the outside of the bar. SLC never moves, LVL/EXP −160°…−112° (far side). B, C and D remain in the preview for reference only.

| Current element | New treatment |
|---|---|
| NVN arc (left) + number | Gold arc lying on the ground around the player, graduated ticks, fills upward. Upright numeral at its upper end. |
| Skill cost wedges + labels on NVN | Notches across the NVN arc at each price; labels (`NAM 40`) stacked in a column with leader lines, faint until affordable. Never rotate. |
| VIT arc (right) + number | Mint arc mirrored on the right, shifts to amber below 50% and vermilion with a pulse at 25% or less. Upright numeral. |
| Shield overlay + number | Cyan outer band over the VIT arc, numeral above VIT's. |
| LVL + EXP | Arc on the far side with `LVL 024` inside it, in pale periwinkle-white `#dfe6ff` (between the cyan system colour and NVN violet). |
| SLC charges + RDY / cooldown | Cyan segments below VIT, partial fill while recharging, `SLC 2/3` or `SLC RDY`. |
| OVR arc (south) | Ice-blue arc that drains from both ends; slowdown `−62%` and countdown stacked under it in the same column (no layout jump). |
| Readiness notices (`NAM RDY`) | Ground text one-offs (§5). |
| Damage halo | Vermilion damage-direction arc outside the ring, pointing to the hit. |
| Bottom skill bar | Clipped-corner cells: weapon icon, tick-ring cooldown with seconds, gold NVN cost, key label, `AUTO` chip, ready flash. |
| DPS (MEGA/GIGA/TERA) | Top right: large value with cyan tier word, same smoothing. |
| Run clock | **Top centre**, large; the phase name directly under it (`PHASE II · SIEGE`). Kills move to top left. |
| Critical alerts (new) | Centred between the phase line and the top of the player's HUD ring, inside corner brackets: boss spawn imminent, swarm surge, aggression rising, artillery barrage, Mega Spire awakened, phase changes. Vermilion for danger, periwinkle or Omniversal white for game-state changes. Arrive with a flicker and extending side ticks, fade after 3.6 s. |
| FPS | Small, bottom right. |
| Run clock / phase / kills | Top left. |

The ring keeps a fixed on-screen size at every camera zoom (design rule: minimum stroke and text size).

## 6. Type

Barlow Semi Condensed (already in `fonts/`). All caps in game, 0.08–0.14 em tracking.

| Role | Weight | Size (CSS px at 1×) |
|---|---|---|
| Menu title | SemiBold | 56–72 |
| Panel heading | SemiBold | 18–22 |
| Ground text | SemiBold | 13–16 (scaled with zoom, floor 11) |
| Tick and tag labels | Medium | 10–11 |
| HUD numbers | SemiBold, tabular figures | 12–28 |

## 7. Motion

| Use | Duration | Easing |
|---|---|---|
| Overlay appear | 180 ms | ease-out (cubic 0.2, 0.8, 0.2, 1) |
| Lock-on brackets | 120 ms snap, 2 px overshoot | ease-out-back |
| Scan ring sweep | 1.6 s period | linear |
| Danger pulse | 0.5 s period, 70–100% brightness | sine |
| Menu transitions | 240 ms | ease-in-out |

No flashing faster than 3 per second over large areas (photosensitivity). `prefers-reduced-motion` turns off ambient sweeps in menus.

## 8. Cost rules this style is designed around

The style is mostly thin edges and empty interiors, which is the cheapest thing a GPU can draw: little overdraw, and the same atlas stamps reused. See `docs/tasks/archive/art-overhaul.md` §3 for the full rules (baked atlases, instancing, SDF rings, digit atlas, three LOD tiers, zero per-frame allocation).

## 8a. Terrain

Dark lunar basalt baked once into a 1,024-unit tile: two-hue regolith noise, faint ancient flow ridges, power-law craters (lit rim on the light side, shadowed bowl, central peaks on the largest, ejecta rays on the four biggest), branching fissures with pale lips, about 190 angular boulders with cast shadows clustered near craters, wind-blown dust streaks, and machine seams beneath the dust that strengthen as the camera widens. Runtime cost is one pattern fill (the game already caches the floor and redraws it only when the view moves).

## 8b. Terrain candidates

**Chosen: Ashen relic, without the squiggly lines (the Administrator, October 30).** Fissures and ridge grooves are removed from it; the machine plates, conduits, ribs and survey arcs remain. The other two stay in the preview for reference only.


All three share the dark basalt base, now with more variation: a very-low-frequency value field so large regions differ, fine grit, two-hue regolith, ridges, fissures, dust and craters. All are baked once and cost one pattern fill.

| Candidate | Rock vs. machine | What hints at purpose |
|---|---|---|
| Ashen relic | Mostly rock | Half-buried chamfered machine plates, orthogonal conduits with 45° turns and diamond joints, exposed rib rows like a buried spine, one survey arc |
| Obsidian array | Mostly machine | Darker ground; where the dust thins, an etched octagon-and-square lattice shows through; ten conduits with a faint violet core (the enemy machine is alive); two survey arcs |
| Shattered plain | Geometric rock | Basalt broken into offset Voronoi plates with lit and shadowed seams, fallen angular slabs, three arcs of enormous rings with tick marks (the enclosing machine's geometry) |

## 9. OVR time dilation (preview behaviour)

- World clock uses the game's own curve: about 99% slow at engage, back-loaded recovery to real time over the capacity (2.00 s base). Enemies, enemy shots, artillery and spawns run on the world clock; the player, the player's shots and all cooldowns run in real time.
- Effect is one WebGL pass over the world layer (the HUD sits on its own layer and stays sharp), active only while dilation is visible. It is built like a screen-space gravitational lens (Einstein ring, frame dragging); nothing is painted on top, every visible change comes from bending the world image:
  - inside the bubble: clear, with a slight inward magnification near the edge so the glass reads as thick;
  - the edge: the outside world is pulled toward the bubble (deflection falls off as 1/r), forming a magnified, stretched Einstein-ring band that brightens itself (photon ring);
  - outside: the world twists around the bubble (frame dragging, strongest at the edge, falling off as 1/r²), shimmers, smears toward the bubble, splits chromatically with deflection, and is graded frozen: desaturated toward ice blue and darker with distance;
  - engage: a refracting shockwave pushes the image outward to the screen edge in 0.5 s;
  - collapse: the lens tightens and twists harder (implosion), then a release wave pushes everything outward.
- Ending: the effect holds full strength until the moment OVR ends, then the whole treatment (grade, echoes, edge) eases out with a smoothstep over the 0.85 s collapse instead of dropping in steps.
- The countdown lives on the HUD's OVR arc only; the bubble carries no ticks or drawn lines.
- Cost: one full-screen fragment pass (about 16 texture reads per pixel) during the ~2 s window only. In the game it should run on the bubble's screen region plus margin (as the current optics pass already does with a 512 px region) or at half resolution at 4K. Canvas fallback draws the limb and collapse ring only.
- HUD: OVR arc carries a tick every 0.25 s of capacity, drains from both ends while active, refills symmetrically over 3× the used time. Text reads `−97%  1.32S` (live world slowdown and remaining time, fixed-width digits).

## 9a. OVR effect proposals

**Chosen: D · Time echo (the Administrator, October 30)**, with the bubble collapsed to just outside the player's HUD ring (radius 66 world units vs. the HUD ring's 44, centred on the ring). A, B and C stay in the preview for reference only.


All four are one WebGL pass over the world layer that only re-samples and re-grades the world image (no painted overlays), share the same engage shockwave and collapse implosion/release, and run only while OVR is visible.

| Style | Idea | Texture reads per pixel |
|---|---|---|
| A · Event horizon | Gravitational lens: Einstein-ring edge, frame-dragging twist, accretion glow taken from the image, frozen ice grade | ~7 |
| B · Chrono shatter | The frozen world outside cracks into crystalline shards that rotate and drift apart; cracks come from the cell geometry and shimmer | ~4 (+9-cell search) |
| C · Stasis nova | The player becomes a light source: god rays tear outward through a deep-blue duotone world; engage inverts colours behind the shock front | ~17 |
| D · Time echo | The world outside stutters into hue-split echoes collapsing toward the player, with pulsing chrono rings in the image | ~7 |

Dilation applies to everything **outside** the bubble (the Administrator, October 30): enemies, enemy shots, artillery timers and enemy animation outside it run at the dilated speed; anything inside the bubble, like the player, the player's shots and cooldowns, keeps real time. The preview tests each object against the bubble as drawn on screen.

## 10. Orbit rings behind models

Rings around ranked enemies, bosses and Spires are drawn in two halves: the far half before the body, the near half after, so the model hides the part behind it. For baked sprites this is free (same strokes, done once at load). For a live animated ring it is two short strokes instead of one, which is negligible.

## 11. Synchronized artillery (preview demo; gameplay rule pending in design.md)

Requested by the Administrator: every artillery enemy fires on one shared beat; the more batteries, the denser the field of adjacent impact hexes. Every volley must leave a partial route to safety on foot and a longer gap reachable only with SLC.

Preview implementation: one volley every 4.6 s (world clock) with a 1.5 s telegraph. The field is a flat-top hex grid (radius 19 world units) of up to `2 + ceil(batteries / 2)` rings (cap 8), each cell dangerous with probability `0.30 + 0.06 × batteries` (cap 0.97). The player's own cell is always dangerous. A three-cell walking route plus a pocket cell is carved from the player in a random direction; on the opposite side, a three-cell pocket sits seven cells out with every cell between dangerous, so only SLC reaches it in time. Threat lines run from each battery to the volley centre during the telegraph. At six or more batteries the barrage raises a critical alert.

Impact: each hexagon pulses twice around its perimeter (vermilion stroke thickening, a white-hot run travelling around the edge) and fades in place over 0.35 s; it never expands or fragments.
