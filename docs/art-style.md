# Art style: Tactical Neon (proposal, Phase 0)

Status: **proposal on branch `art/tactical-neon`**, for review. Nothing here applies to the live game until accepted. Preview: `previews/art-style.html`.

## 1. The rule in one line

**Cyan is you. Red is danger. Enemies are black glass with pale edges. The moon is dark grey dust.**

Every colour has one owner, so a player reads ownership before shape:

| Owner | Colour | Token | Used for |
|---|---|---|---|
| Player and friendly | Cyan | `--sys #41e6ff`, interior `--sysDeep #0e5f6b` | Player suit glow, friendly shots, weapon previews, overlays, range rings, ground text |
| Danger | Vermilion | `--danger #ff4d1f`, core `--dangerCore #fff1e8` | Enemy projectiles, telegraphs, artillery hexes, boss attack wedges, enemy "eyes", threat lines |
| Enemy, swarm role | Bone | `--bone #e8dcc8` | Rim light on Shard, Skitter, Dart, Bulwark |
| Enemy, ranged role | Violet | `--violet #a98bff` | Rim light on Seer, Conclave, Battery |
| Enemy body | Obsidian | `--obsidian #0b0d12` | All enemy hulls (near black, faintly blue) |
| Ground | Lunar basalt | `--ground #44464a`, low `#2e3033`, high `#5c5f63` | Moon surface; machine seams `#58646e` |
| Resources | Mint / ice blue / pale gold | `--vit #5cf2b0`, `--ovr #8fb7ff`, `--nvn #f0d68a` | VIT, OVR, NVN (HUD and pickups) |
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

**NVN changes from lavender to pale gold**, because violet now marks ranged enemies and NVN pickups lie in the world among them.

## 3. Enemy language

Three channels, one job each:

| Channel | Tells you | Example |
|---|---|---|
| Rim hue | Role group | Bone = comes at you. Violet = shoots you. |
| Silhouette | Family | Shard = tall diamond; Skitter = low split chevron; Dart = needle with swept fins; Bulwark = diamond with a floating shield plane; Seer = diamond with a lens ring; Conclave = three linked small diamonds; Battery = squat diamond with launch rails. |
| Edge complexity and eye count | Rank | Standard: 1 eye, single rim. Numeral: 2 eyes, inner rim. Innumeral: 3 eyes, broken rim segments. Prime: 4 eyes, rim plus orbiting tick ring. |

Red appears on an enemy only as eyes or sensor points (1–4 small vermilion dots), never as body colour.

## 4. Line language

- **Edges** are the art. Fills are transparent or near black; edges are 1.5 px (close), 1.25 px (mid), 1 px (wide) on screen at every zoom.
- **Corners** are clipped at 45° on panels and plates; bracket corners mark a target or selection.
- **Ticks**: rings carry major ticks every 30° and minor ticks every 6°; major ticks are 2.5× the length of minor ones. Distance labels sit on major ticks, in metres of game space.
- **Tags**: small boxed labels with a 1 px border and a clipped corner, all caps, for distances and counts.
- **Chevrons** point toward motion or off-screen threats.
- **Glow** is a pre-baked halo stamp drawn additively at 25–40% strength, never a live blur.

## 5. Ground text

Labels drawn on the ground plane in isometric perspective (the game's `0.866, 0.5, −0.866, 0.5` ground transform), rotated to the aim angle and placed behind the player. Content: weapon code and the one number that matters for it (BMR rate, SLC charges, SWP cooldown, NAM cost, DRN count, CLR charge). Cached as one stamp per string; numbers come from a digit atlas, so a changing number costs no text rendering.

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

The style is mostly thin edges and empty interiors, which is the cheapest thing a GPU can draw: little overdraw, and the same atlas stamps reused. See `docs/tasks/art-overhaul.md` §3 for the full rules (baked atlases, instancing, SDF rings, digit atlas, three LOD tiers, zero per-frame allocation).
