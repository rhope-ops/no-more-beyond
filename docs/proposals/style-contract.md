# Proposal Book: style contract (Phase 0, lead)

Status: working contract for the Nov 8 proposal book (`previews/proposal-book/`). Proposals only: nothing here is approved or changes the game. Workers follow this file exactly; the lead checks every part against it.

## 1. Files and ownership
- Each worker writes **only** `previews/proposal-book/parts/<id>.js` (mockup stages) and `parts/<id>.json` (data). IDs: `w1`…`w10`. Prefix every stage id with your part id (`w1-bmr-1`).
- Never edit `harness.js`, `app.js`, `build.py`, `style.css`, `shell.html` or other parts. If the harness lacks something, add a local helper inside your own part file (wrap it in an IIFE) or add a primitive with `PB.prim(name, fn)` (prefix the name with your id: `w8-shockline`).
- Build and check: `python3 previews/proposal-book/build.py --no-fail` (prints FAIL lines; counts fail until all parts exist, ignore those for other sections). Measure: `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 previews/proposal-book/measure.py --only <id>-` (needs `pip install playwright==1.63.0`). Required: 0 console errors from your stages.
- Do not commit. The lead commits.

## 2. Theme and look (approved references win)
Tactical Neon (`docs/art-style.md`, design.md §13). Hard sci-fi, cerebral, cosmic scale; the enemy is an enigmatic self-replicating xenoform machine. Edges are the art: thin 1–1.5 px lines, dark or transparent fills, glow only as a pre-baked additive stamp (`PB.stamp`), never `shadowBlur` or `filter`.

| Token (`PB.TOK`) | Hex | Owner, only use |
|---|---|---|
| sys / sysDeep | `#41e6ff` / `#0e5f6b` | Player and every friendly weapon effect |
| danger / dangerCore | `#ff4d1f` / `#fff1e8` | Enemy projectiles, telegraphs, danger. **Nothing else may be red, orange-red or vermilion.** A danger element has a white-hot core and a distinct shape. |
| nvn / nvnText | `#c8a6ff` / `#ead8ff` | NVN: enhanced payloads, siphon, Consumption drain |
| ovr | `#8fb7ff` | OVR only |
| omni | `#f6fbff` | Transcendent: Mythic/Omniversal tiers, Indivisible, boss weak-point window |
| bone / violet | `#e8dcc8` / `#a98bff` | Enemy rims (melee / ranged) |
| obsidian, obsidianLit, obsidianHi | `#0b0d12`, `#171b24`, `#1f2530` | Enemy hulls, boss hulls |
| ground, groundLow, groundHigh, seam | `#44464a`, `#2e3033`, `#5c5f63`, `#58646e` | Terrain |
| vit, lvl, amber, gold | `#5cf2b0`, `#dfe6ff`, `#ffb43a`, `#f4d48c` | HUD only (amber = SWP interception stage, never a weapon colour) |

- Terrain never blends with enemies: ground stays at L* 20–40, enemy hulls L* ≈ 4 with pale rims. Volcanic ember is dim and desaturated deep in cracks (design.md §10), never a danger-like red.
- Rarity escalation for weapon VFX: ranks 1–10 stay cyan and grow in density/geometry; **Legendary** adds gold-free crisp structure (more facets, a second line layer); **Mythic** may add omni-white cores; NVN-enhanced forms add NVN purple. Never use danger hues for power.
- Canvas text: all caps (`PB.label` uppercases). Card text in JSON: short plain sentences, active voice; labels in caps are added by the page.
- Audio cue column: describe the sound (no files).

## 3. Iso camera (game math)
Game input maps screen → world as `x = sy + sx/1.732, y = sy − sx/1.732`. So world → screen: `sx = (x − y)·0.866·k`, `sy = ((x + y)·0.5 − z)·k`. Use `PB.iso(cam, x, y, z)`; a world circle of radius r is an axis-aligned ellipse `rx = 1.2247 r k`, `ry = 0.7071 r k` (`PB.isoEllipse`). World units match the game (player radius ≈ 6–8, SLC blast 85, SWP footprint 45–180, DRN radius 150, DAB band 900 × 120). Pick `k` so the effect fits (`PB.cam(o, k)`).

## 4. Harness API (read `previews/proposal-book/harness.js` header)
- `PB.stage(id, (t, dt, ctx, o) => {...}, {loop, h, slow, difficulty, scrub})`. One shared rAF; a stage draws only while on screen (IntersectionObserver). `o = {w, h, dpr, slow, difficulty, clock, state}`; keep persistent objects in `o.state` (cleared on loop/restart). The ground is pre-drawn (`bg:false` to draw your own).
- `PB.Swarm(n, {radius})` dummy enemies (typed arrays, baked probe sprites, rank eyes, tick ring from Innumeral); `.update(dt, tx, ty)`, `.draw(ctx, cam, {cap})`, `.kill(i)`, `.nearest(x, y, r)`.
- `PB.Bullets(cap)` pooled hostile rounds, 2 batched passes (vermilion + white core).
- `PB.halo/PB.stamp` cached glow; `PB.cached(key, w, h, paint)` for any pre-rendered layer.
- Move engine (bosses): `PB.MoveSim`, primitives `ring fan spiral wall converge homing orbitRelease lane sweep zone annulus sector`; data format in §8.
- `PB.consumeStage(id, {style, accent, branches, n, cap, art, version})` (§9). `PB.bossArt[TITLE] = (ctx, cam, x, y, t, {version, window, charge, consume})` registers your boss drawing.

## 5. Mockup and cost rules (FPS first)
- Every mockup: pooled, bounded arrays (no per-frame object allocation in hot loops), at most 4 draw passes per effect plus sprite blits, cached layers for anything static. Target headless draw ≤ 3 ms per weapon stage, ≤ 4 ms per boss move, ≤ 6 ms for Consumption at 2,000 enemies (`measure.py`, SwiftShader; compare only).
- Weapon mockups show the effect against a `PB.Swarm` field of 600–2,000 dummies so the "reads in a 2,000-enemy swarm" claim is visible. Show the escalation: cycle base → rank 10 → Legendary → Mythic inside the loop (label each phase on canvas, e.g. `RANK 1`, `RANK 10`, `LEGENDARY`, `MYTHIC`).
- Each proposal's `cost` object: `particle_cap`, `draw_passes`, `cached_layers`, `swarm_2000` (how it reads in a 2,000-enemy swarm), `est_ms` (your measured stage ms).
- Respect the game's engine budgets (design.md §15: particles 180, NAM intake sprites 128, etc.); say which budget an effect draws from.
- No flashing faster than 3 Hz over large areas.

## 6. Overlap matrix
Every proposal, final-weapon option and Consumption sequence declares `matrix: {shape, verb, color, audio}`. `shape` and `verb` are **one word each** from the lists below (ask the lead to add a word). **Rule: no proposal may use another row owner's shape + verb pair.** Pairs may repeat only inside one owner (e.g. two BMR proposals). The build fails on a clash.

Shapes: `slug needle tracer seam blade arc crescent ring disc sphere dome polygon wedge sector band lance lattice filament shard glyph spiral helix chevron column wavefront grid ribbon cone petal star prism fracture tether orbit hex`
Verbs: `stream pierce blink cut rain descend spiral siphon orbit rotate flash flood dilate expand annihilate convey shatter bloom ripple fold stitch ignite unfurl scan ratchet pulse crystallize collapse peel tessellate lock fill weave burrow etch erode lift`

Reserved rows (lead; current game language, owners in caps):

| Owner | Shape + verb | Colour role | Audio |
|---|---|---|---|
| BMR | slug + stream | sys | sharp crack, unpitched thud |
| SLC | seam + blink | sys | air cut, arrival boom |
| SWP | tracer + descend | sys (NVN payload nvn) | launch ripple, rolling impacts |
| NAM | sphere + spiral | nvn | suction hum, detonation |
| DRN | polygon + rotate | sys, nvn when enhanced | servo whine, sniper crack |
| CLR | sector + flash | sys/omni | rising charge tone, crack |
| OVR | dome + dilate | ovr | time-stretch swell |
| DAB | band + annihilate | inverted dark core, omni rim | low implosion, hiss |
| ARTILLERY (enemy) | hex + fill | danger | none (visual only) |
| BOSS TELEGRAPH | wedge + fill | danger | threat alert |
| CONSUMPTION | filament + convey | omni filament, nvn beads | rising choral drone, bead ticks |

Weapon workers: proposal #1 may keep the owner's reserved pair; alternatives may change shape or verb but never to another owner's pair. Two different weapons' proposals may not share a pair either (the lead resolves first-come; check `MATRICES` in the built page).

## 7. Boss roster (the Administrator, Nov 7)
- One enemy family at **Innumeral** rank for all four titles: **BREAKER, CROWN, WEAVER, WATCHER** (Watcher returns; supersedes "Watcher removed" in design.md §11). Each title has versions **A** and **B** = 8 bosses, plus the INDIVISIBLE in 3 versions (I, II, III).
- Innumeral language (design.md §11 Ranks, art-style §3): obsidian hull, crisp rim, **3 sensor eyes**, a rotating **tick ring**, larger than Numeral, "telegraphed, delayed evasions and committed choices, never perfect dodges". Bosses are Innumeral bodies at boss scale with an omni-white outer rim accent.
- A and B share title, silhouette, weak-point location and the 2 core moves. B differs by marks/colour accents (rim pattern, tick-ring count, sensor arrangement; no new hues: use omni/bone/violet/obsidian and NVN for drained power) and by its own unique + ultimate.
- Current game identities to evolve (design.md §11 Bosses): Breaker locks a charge lane then lunges; Crown fires annular siege blasts and radial emitters; Weaver replicates probes and converges faultlines. Watcher: new identity (gaze, scanning, observation).
- Indivisible (design.md §11): deadline encounter (T = max(60, 180 − 10D − 10I) s), arena contraction by elapsed fraction, shield-break 3× window, Interdict + auras; selected by run-average intelligence. Three versions map to intelligence bands (proposal; the bands themselves are [OPEN]).

## 8. Move kit (data, not code paths)
```json
{"title":"BREAKER","version":"A","slots":{"core":["brk-c1","brk-c2"],"unique":["brk-a-u"],"ultimate":["brk-a-x"]},"difficultyAddons":{}}
```
- Kits go in your JSON `kits` array; moves in `moves`. `PB.kitMoves(kit, tier)` returns core, unique, ultimate, then every `difficultyAddons[tier]` up to the selected tier (`NORMAL`, `D+1`, `D+2`, `D+3`; tier names are [OPEN]). Leave `difficultyAddons` `{}`. Adding a move id there must need no code: the page lists it and the KIT RUN stage plays it.
- Move ids: `brk-` `crn-` `wvr-` `wtc-` `ind-` prefixes; core `brk-c1`, unique `brk-a-u`/`brk-b-u`, ultimate `brk-a-x`/`brk-b-x`; Indivisible `ind-1-m1`… Core moves carry no `version`; unique/ultimate carry `"version":"A"` or `"B"`.
- Move entry:
```json
{"id":"brk-c1","title":"BREAKER","slot":"core","name":"LANE LOCK",
 "spec":{"telegraph":"red lane outline + fill, 0.9 s","pattern":"1 lane 40 wide x 600; 2 x 9-round side fans at 140 u/s","safe_path":"sidestep 1 lane-width, then hold","window":"0.5 s after the lunge ends: recovery stagger","weak_point":"rear vent, r 9","precision":"hit-box r 9 for 0.5 s","punish":"BMR (rear vent from the flank); SLC to reposition","fail":"lunge hit 30% VIT + knock 120","rationale":"..."},
 "matrix":{"pattern":"lane-lunge","trigger":"post-lunge-recovery"},
 "sim":{"dur":5,"boss":[[0,0,0],[1.4,0,0],[1.7,0,180],[5,0,180]],"path":[[0,0,140],[0.8,0,140],[1.2,50,140],[5,50,140]],
        "tele":[{"t0":0.5,"t1":1.4,"shape":"lane","aim":true,"w":40,"len":600}],
        "emit":[{"t":1.4,"prim":"fan","n":9,"spread":50,"speed":140,"aim":true}],
        "window":[1.8,2.3],"weak":{"dx":0,"dy":-14,"r":9}}}
```
- Ultimate `spec` also has `trigger` (propose: HP threshold or NVN charge full), `duration`, `cooldown`, and `window_reason` when its window is outside 0.3–0.8 s. Ultimates have the longest telegraph in the kit and the highest-reward window.
- Rules: bullet-hell pattern with readable safe geometry on an **empty field**. The window opens only inside or after the pattern (`sim.window[0] ≥ first emit t`), never at idle. Core/unique window 0.3–0.8 s. The mockup's player dot follows `sim.path`; the page counts `PATH HITS` per loop and **must show 0** (the path is the safe path). The loop shows safe-path ghost, window highlight, 0.25× toggle (built in).
- `matrix.pattern` (core pattern, one id) and `matrix.trigger` (window trigger, one id). **No two moves anywhere share the same pattern + trigger pair.** Core moves belong to one title; every unique and ultimate move is unique across all 11 bosses. Patterns are free ids, but reuse the vocabulary: `gapped-ring spiral-arms aimed-fan lane-lunge sweeping-beam wall-gap converging-ring orbit-release homing-pack mine-field annulus-pulse sector-cone cross-beams lattice-grid pincer-walls` + your own (prefix new ids with the title). Triggers: `post-lunge-recovery vent-after-volley core-exposed-mid-emission overheat-after-sweep shield-cycle-gap orbit-alignment pattern-collapse clone-reveal charge-release stagger-on-parry eye-blink tether-snap` + your own.

## 9. Consumption (boss spawn sequence)
The Administrator, Nov 7: on spawn a boss pulls in **all** enemies on the field and consumes their NVN; spawning stops until the boss dies.
- Language (reserved row): **filament + convey**. Branching root filaments lie flat on the ground from boss to field edge; each enemy lifts slightly and rides its branch single file to the trunk; NVN purple beads ride the same branches inward; the boss charge fills; then the field is empty (`FIELD EMPTY · SPAWNING OFF UNTIL BOSS DIES`).
- Must not resemble NAM: NAM is a thrown point with a circular spiral field, ground-sliding bodies and suction hum. Consumption is boss-anchored, field-wide, straight conveyance on branches, vertical lift, no spiral, no circular field edge, a choral drone and bead ticks.
- Use `PB.consumeStage(id, {style, accent, art})`; styles: `dendrite` (default), `braid`, `terrace`, `scan`, or build your own in-part with the same cost method. Per title choose one style (A/B share it). Indivisible versions may combine styles.
- Cost method (helper): 2,000 enemies in typed arrays; closed-form positions; sprites only for a strided subset (cap 360); one density stroke per branch for culled enemies; parametric NVN beads; ~0.6–0.9 ms headless at 2,000 (measured Phase 0). State your numbers.

## 10. JSON schemas
Weapons (`section: "weapons"`): `{"id","section","groups":[{"key":"BMR","title","doc":"one-paragraph fixed mechanics from the sheet","proposals":[{"rank","name","stage","rationale","why_rank","specs":{"charge_fire","travel","impact","kill","ranks","legendary","mythic"},"cost":{...},"risks","matrix":{...}}]}],"open":[{"q","options":[...]}]}`. 3–5 proposals per weapon, ranks 1..n, 1 = most recommended.
Final (`section: "final"`): `{"intro","proposals":[{"rank","name","stage","kill_mechanic","role","gap_filled","paths":{"PWR","GEN","AUX"},"specs":{...as weapons},"cost","risks","matrix"}]}`.
Terrain (`section: "terrain"`): `{"biomes":[{"key":"VOLCANIC","name","stage","rationale","stages":[{"t":"00:00","name","desc"}],"specs":{...},"cost","risks"}]}`; stage uses `scrub:{max:900,rate:60}` and reads `o.clock`.
Bosses (`section: "bosses"`) / Indivisible (`section: "indivisible"`): `{"intro","titles"|"versions":[{"key","name","silhouette","weak_point","specs":{},"consume":{"stage","name","rationale","specs","cost","matrix"},"core":[ids],"versions":{"A":{"accents","unique":[id],"ultimate":[id]},"B":{...}}}],"moves":[...],"kits":[...],"open":[...]}`. Indivisible entries omit `versions` and `core`; its kit has `title:"INDIVISIBLE"`, `version:"I"|"II"|"III"`; slots may differ (e.g. `core:[..2]`, `unique:[..2]`, `ultimate:[..1]`), at least 4 moves each.
Open questions: `open: [{"q", "options":[2–3 options]}]`. Never decide an [OPEN] item.

## 11. Move matrix and overlap matrix
Both are generated in the built page (`#matrices`) from your data; the build fails on clashes. The lead keeps them; workers check their own rows.

## 12. Round 2 (the Administrator, Nov 8)
- Proposals may carry `"tag"`: `ADMINISTRATOR PICK`, `REFINED`, `NEW`, `ORIGINAL` (shown on the card). Rank 1 = the version the Administrator should judge first. 1–8 proposals per weapon.
- Saved effects and replaced versions go in the part JSON `archive` list: `{"kind":"saved"|"archived","name","stage","for":"intended use, e.g. POSTCOGNITION","rationale","note","specs"}`. The stage stays registered so it still plays in the ARCHIVE section.
- Saved effects so far: Lance Etch afterimage → BMR Postcognition (0.33 s delayed replay); Chevron Ratchet tick ring → open effect (candidate boss cooldown or duration indicator, [OPEN]); Shard Bloom projectile wiggle/rotation (no petals) → Torrent enemy projectiles (enemy, so danger red + white core); Lattice Etch cell → boss visual.
- Terrain round 2: two fused terrains built on the hex-network reveal (Dormant Riverlands): run progression adds hexagons; Needles rise from a hexagon; the count of lit hexagons adjacent to a Needle's base shows its relative power; rings form when enough hexagons join (the network powering up). Hexagons stay cool machine colours, never red (red hex = enemy artillery).
- Answered: Consumption is thematic (no 1:1 power), consumed EXP is paid on boss death, bosses leak NVN when damaged, the Indivisible does not consume, final weapon costs NVN and is not a dedicated counter.
