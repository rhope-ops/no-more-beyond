# Congress Fleet & UIC Field Season Redesign — 2027-01-01

Branch: `ag/ships` (base `d6f3bd2e`). Owner rulings logged in `docs/westerlund/ships.md`.

## Owner directives addressed
1. **The Congress fleet & Sovereign (`Plenary`, 5,202 m):** replaced literal sword crossguard/hilt/pommel, bare octahedrons, barbell sticks, and stuck-on wing spikes with sculpted multi-bevel faceted diamonds, continuous concave twin-kunai, and mathematically coplanar radiating star-crystals (`radiantStar()`).
2. **UIC `Field Season` (`uic-R-role7`, 1,199 m hull):** replaced open apartment-shelf cubicle block with a streamlined twin-corridor white-ceramic Battlecruiser Probe Carrier (`previews/westerlund/carrier-uic.js`).

## Changes
- **`previews/westerlund/star-cng.js`**: added `faceted()` (multi-bevel chamfered diamond builder with shared flat-quad normals and thick welded wing roots), `radiantStar()` (coplanar concentric star-crystal builder), smooth concave multi-ring `kunai()`, backlit `gallery` slit handler, `fullerGlow` clipping against on-axis and `z=0` crossing slits, and exact 16 m `proxy()` scale (`H=8, W=2.6, D=1.8`) with contour-following glow.
- **`previews/westerlund/fleet-cng.js`**: rebuilt `plenarySword()` (elongated narrow-top/narrow-bottom diamond evoking a sword tip-down; removed copper ribs bridging center gun), Set A `ship2` (4-point `radiantStar`) and `ship3` (8-point double-star `radiantStar`), Set C `ship1` (4-point `radiantStar`, PD cleared of missile cells) and `carrier1` (12 backlit launch galleries, 84 Proxy fighters), `fighter1` (`...t.jets` top/bottom symmetry), and softened darker brushed silver shader fill.
- **`previews/westerlund/diamond-cng.js`**: rebuilt Set O `ship1`–`ship5`, `carrier1`, `fighter1` (`...t.jets`), roles, and craft; `ship3` is a distinct 4-point cathedral star-diamond; `ship5` outer PD slits moved to `innerAt .74` clear of missile cells; added recessed scale panes on `Good Offices` and `Cooling-Off Period`.
- **`previews/westerlund/roles-cng.js`**: rebuilt Set R Congress role ships and small craft in multi-bevel star-diamond language.
- **`previews/westerlund/flex-cng.js`**: flat machined spine land (`d=0`) and 8 flush-recessed keystone sockets (removed overhanging lower cold module).
- **`previews/westerlund/carrier-uic.js` & `roles-uic.js`**: streamlined central ceramic hull + twin faired sponsons, open recessed flight decks with dual EM catapult rails and chevron lights, covered bow catapult tunnels with open mouths, 28 visible docked craft (26 on cradles + 2 on catapult rails), integrated dorsal flight-control overlook, swept telemetry mast, stern reactor + 4 shrouded fusion drives + drooped dark-ceramic radiators, `BELLY` lowered cleanly below deck (`top <= 14.0` vs deck bottom `15.75`), curve-following flank window ribbons, dorsal deck confined to flat mid-body (`x=-275..240`), surface-hugging bow trim struts, and `coreTop()`-seated missile block and forward turret (`24` guns, `0` blind).
- **`previews/westerlund/gun-list.js` & `content.js`**: regenerated cleanly (`291` ships, `3,370` guns, `1,107` blocked/blind total game-wide; `398` models).

## Review sheets (`docs/reviews/2027-01-01-congress-ships/`, 1.9 MB total)
- `00-sketches.jpg` (225 KB) — Congress orthographic concept sketch sheet
- `00-field-season-sketch.jpg` (236 KB) — Field Season orthographic concept sketch sheet
- `01-plenary-hero.jpg` (170 KB) — Plenary Before vs After hero redesign
- `02-core-lineup-O.jpg` (335 KB) — Set O core lineup Before vs After
- `03-star-lineup-AC.jpg` (331 KB) — Sets A/C star lineup Before vs After
- `04-roles-flex.jpg` (318 KB) — Roles & Flex Cruiser Before vs After
- `05-field-season-before-after.jpg` (235 KB) — UIC Field Season Before vs After (6 panels)
- `visual-4.json` — final Round 4 visual check response (`0` MAJOR, `12` MINOR)

## Verification
- **Visual check (`ag-check.mjs visual`, 4 rounds):** R1 (`2` MAJOR) -> R2 (`2` MAJOR) -> R3 (`1` MAJOR) -> **R4: `0` MAJOR, `12` MINOR** (saved `visual-4.json`).
- **Code review (`ag-check.mjs code` vs `d6f3bd2e`, 2-call cap):**
  - R1 (`3` MAJOR, `2` MINOR): all repaired (thick welded wing roots, clipped `fullerGlow` / removed Plenary ribs, lowered `BELLY` below flight deck, visible belly window ribbons, exact 16 m `proxy()` scale).
  - R2 (`3` MAJOR, `3` MINOR): all repaired (`carrier-uic.js` dorsal deck & bow trim bar + `coreTop()` turret/cell seating; `C/ship1` and `O/ship5` PD/cell clearance; `fullerGlow` `z=0` crossing clip; symmetric `...t.jets` on `O/C/fighter1`; contoured `proxy()` glow line).
- **Gun & reactor audits:** `0` blind guns across all `33` audited hulls (`32` Congress + `uic-R-role7`); `solid.mjs` reactor audit `33/33` inside solid hull (`0` outside).
- **Tests:** 12-file Node suite **113/113 PASS** (`cooling`, `ship-rules`, `solid`, `gun-list`, `fleet-count`, `names`, `fleet`, `tags`, `variety`, `dock-cng`, `plating`, `draft-heads`; `0` tests loosened/skipped). `scripts/check.sh --fast` **CHECK PASS**; `python3 scripts/check_content.py --all` **CONTENT CHECK PASS** (`0` findings).
- **API spend:** `$3.53` on this task (`9` calls; `$23.59 / $60.00` total swarm spend).

## Not proved
- A 3rd code-review pass after the R2 repairs (2-call cap reached) and a 5th visual check after the R2 surgical geometry repairs (4-round cap reached; sheets were re-rendered and spot-checked directly).
- Pre-existing unrelated test failure in `field-stage.test.mjs` (`nmb-P-role8`, untouched on this branch; `22/23` passed).
- Real-GPU WebGL rendering (all sheets captured under SwiftShader).
