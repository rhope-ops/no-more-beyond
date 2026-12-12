# Behavior Specification: `src/sim/m25_presence.js`

This document is a behavior-only specification for the ES module `src/sim/m25_presence.js`. It defines every exported constant, function signature, state structure, mathematical rule, order of operations, edge case, clamping behavior, return shape, and concrete input/output example without prescribing internal implementation details.

---

## 1. Module Dependencies and World-Grid Contract

The module operates on a 2D toroidal-in-X, clamped-in-Y flow grid whose dimensions and coordinate helpers are defined in `./m25.js`:

- Flow grid width: `M25_FLOW_W = 64`.
- Flow grid height: `M25_FLOW_H = 48`.
- Total flow cells: `M25_FLOW_CELLS = 3072` ($64 \times 48$).
- Sea level elevation: `M25_SEA_LEVEL = -0.02`.
- Minimum quarry floor elevation: `M25_QUARRY_FLOOR_MIN = -0.015` (strictly above sea level).
- World-to-cell mapping `worldToFlowCell(wx, wy)`:
  - Normalizes horizontal world coordinate `wx` (wrapping cyclically with period `2.0` around `[-1, 1)`):
    $nx = (wx + 1.0) \times 0.5$, then $nx \leftarrow nx - \lfloor nx \rfloor$.
    Column index $gx = \min(63, \max(0, \text{trunc32}(nx \times 64)))$.
  - Normalizes vertical world coordinate `wy` (clamped, no wrap, over `[-0.85, 0.85]`):
    $ny = \min(0.999999, \max(0, (wy + 0.85) / 1.70))$.
    Row index $gy = \min(47, \max(0, \text{trunc32}(ny \times 48)))$.
  - Returns cell index $gy \times 64 + gx \in \{0, \dots, 3071\}$.

Throughout this specification:
- `trunc32(x)` denotes JavaScript 32-bit signed integer truncation (`x | 0`).
- `uint32(x)` denotes JavaScript 32-bit unsigned integer conversion (`x >>> 0`).
- `round(x)` denotes JavaScript `Math.round(x)` (nearest integer, ties toward $+\infty$).
- `f = faction & 15` denotes masking the faction index to its low 4 bits (`0..15`).
- All typed-array writes follow standard JavaScript TypedArray coercion (e.g., `Float32Array` rounds to IEEE 754 single precision; `Uint8Array` wraps modulo 256; `Uint16Array` wraps modulo 65536; `Uint32Array` wraps modulo $2^{32}$).

---

## 2. Exported Constants

| Export Name | Value / Type | Semantics |
| --- | --- | --- |
| `M25_CONTACT_HARVEST_R` | `0.0045` (number) | Base flush contact-mining harvest radius. |
| `M25_MAX_FACTIONS` | `16` (number) | Maximum number of factions indexed `0..15`. |
| `M25_WAVE_RING_SLOTS` | `4` (number) | Per-faction ring buffer capacity for active doctrine propagation waves. |
| `M25_ACTIVE_OVERRIDES` | Frozen array `['cannibalize', 'decapitation']` | Override identifiers allowed in M2.5. |
| `M25_RETIRED_OVERRIDES` | Frozen array `['overclock_rep', 'unfiltered_mut', 'volatile_compress']` | Override identifiers retired in M2.5. |
| `CELLFX_FC` | `1` (bit 0) | Per-cell flag: Spatial Focal Coherence ("Gaze") active. |
| `CELLFX_AVATAR` | `2` (bit 1) | Per-cell flag: Avatar presence active. |
| `CELLFX_QUARRY_COVER` | `4` (bit 2) | Per-cell flag: Quarry excavation depth $\ge 4$ (cover and dust shelter). |
| `CELLFX_DRIFT` | `8` (bit 3) | Per-cell flag: Drift effect active. |

---

## 3. State Initialization

### `initM25PresenceState(maxProbes = 65535)`

Allocates and returns a fresh presence state object with all typed arrays pre-allocated and zeroed (except where a non-zero initial value is specified below).

**Parameters:**
- `maxProbes` (number, optional, default `65535`): Length of per-probe plasmid arrays (`plas` and `plasTTL`).

**Returned Object Shape:**

- **Quarry Excavation Pockets:**
  - `quarryDepth`: `Uint8Array(3072)`, initialized to `0`.
  - `quarryFloorH`: `Float32Array(3072)`, initialized to `0`.
  - `quarryBaseH`: `Float32Array(3072)`, initialized to `0`.
  - `quarryInit`: boolean `false`.
- **Doctrine Propagation Wave:**
  - `docBase`: `Uint8Array(16)`, all elements initialized to `4` (center cell of the $3 \times 3$ doctrine matrix).
  - `docPending`: `Uint8Array(16)`, all elements initialized to `255` (sentinel indicating no pending doctrine).
  - `docLockout`: `Uint32Array(16)`, initialized to `0`.
  - `wvHead`: `Uint8Array(16)`, initialized to `0`.
  - `wvCount`: `Uint8Array(16)`, initialized to `0`.
  - `wvEmit`: `Uint32Array(64)` ($16 \times 4$), initialized to `0`.
  - `wvDoc`: `Uint8Array(64)` ($16 \times 4$), initialized to `0`.
  - `wvT`: `Uint16Array(64)` ($16 \times 4$), initialized to `0`.
  - `docQ`: `Uint8Array(49152)` ($16 \times 3072$), initialized to `0`.
- **Unified Bandwidth & Spatial Focal Coherence:**
  - `fcActive`: `Uint8Array(16)`, initialized to `0`.
  - `fcCell`: `Uint16Array(16)`, initialized to `0`.
  - `fcRadius`: `Float32Array(16)`, all elements initialized to `0.11` (Float32).
  - `fcKappaQ`: `Uint16Array(16)`, initialized to `0`.
  - `fcQ`: `Uint16Array(16)`, all elements initialized to `300`.
  - `fcTailTicks`: `Uint8Array(16)`, initialized to `0`.
  - `avAlive`: `Uint8Array(16)`, initialized to `0`.
  - `avIsVanguard`: `Uint8Array(16)`, initialized to `0`.
  - `avCell`: `Uint16Array(16)`, initialized to `0`.
  - `cellFx`: `Uint8Array(3072)`, initialized to `0`.
  - `lastU`: number `0`.
  - `lastA`: number `1`.
  - `lastLambda`: number `0`.
- **Biofilm Plates, Quorum Lockdown & Archive Interest:**
  - `anPlate`: `Uint8Array(256)`, initialized to `0`.
  - `anQuorum`: `Uint8Array(256)`, initialized to `0`.
  - `anQuorumRefract`: `Uint16Array(256)`, initialized to `0`.
  - `archiveInterest`: `Float32Array(16)`, initialized to `0`.
- **Horizontal Plasmid Transfer:**
  - `plas`: `Uint8Array(maxProbes)`, initialized to `0`.
  - `plasTTL`: `Uint8Array(maxProbes)`, initialized to `0`.
  - `plasWindowXp`: `Float32Array(16)`, initialized to `0`.
  - `plasCarrierCount`: `Int32Array(16)`, initialized to `0`.
  - `plasDelCount`: `Int32Array(16)`, initialized to `0`.

**Example:**
- `initM25PresenceState(1024)` returns an object where `plas.length === 1024`, `plasTTL.length === 1024`, `docBase[0] === 4`, `docPending[15] === 255`, `fcQ[0] === 300`, `fcRadius[0] === Math.fround(0.11)`, `lastU === 0`, `lastA === 1`, `lastLambda === 0`, and `quarryInit === false`.

---

## 4. Plasmid Bit Packing

### `packPlasmid(id, gen, transfers)`

Packs three unsigned integer fields into a single 8-bit integer in `[0, 255]`.

**Bit Layout:**
- Bits `0..3` (4 bits): low 4 bits of `trunc32(id)` (value in `0..15`).
- Bits `4..5` (2 bits): low 2 bits of `trunc32(gen)` (value in `0..3`), placed at weight $2^4 = 16$.
- Bits `6..7` (2 bits): low 2 bits of `trunc32(transfers)` (value in `0..3`), placed at weight $2^6 = 64$.

**Formula:**
$$\text{byte} = ((\text{id} \mathbin{\&} 15) \mid ((\text{gen} \mathbin{\&} 3) \ll 4) \mid ((\text{transfers} \mathbin{\&} 3) \ll 6)) \mathbin{\&} 255$$

**Examples:**
- `packPlasmid(0, 0, 0)` $\to$ `0`
- `packPlasmid(5, 2, 1)` $\to$ `101` ($5 + 32 + 64$)
- `packPlasmid(15, 3, 3)` $\to$ `255` ($15 + 48 + 192$)
- `packPlasmid(18, 5, 4)` $\to$ `18` (low bits are `id=2`, `gen=1`, `transfers=0`, giving $2 + 16 + 0$)

### `unpackPlasmid(b)`

Unpacks an integer `b` into its three plasmid fields.

**Formula:**
- `id` = low 4 bits of `b` (`0..15`).
- `gen` = bits `4..5` of `uint32(b)` (`0..3`).
- `transfers` = bits `6..7` of `uint32(b)` (`0..3`).

**Return Shape:** `{ id, gen, transfers }`.

**Examples:**
- `unpackPlasmid(0)` $\to$ `{ id: 0, gen: 0, transfers: 0 }`
- `unpackPlasmid(101)` $\to$ `{ id: 5, gen: 2, transfers: 1 }`
- `unpackPlasmid(255)` $\to$ `{ id: 15, gen: 3, transfers: 3 }`

---

## 5. Contact Mining & Quarry Excavation

### `getQuarryRimAngle(probeIdx)`

Computes a deterministic angular offset in radians in $[0, 2\pi)$ for a probe index with no neighbor scans.

**Formula:**
1. Convert `probeIdx` to a 32-bit signed integer $k = \text{trunc32}(\text{probeIdx})$.
2. Compute the 32-bit unsigned modular product with the constant $2654435761$ ($0\text{x9E3779B1}$):
   $$h = (k \times 2654435761) \bmod 2^{32}, \quad h \in \{0, \dots, 2^{32} - 1\}$$
   (using exact 32-bit integer multiplication, equivalent to `Math.imul(k, 0x9E3779B1) >>> 0`).
3. Return $(h / 4294967296) \times 2\pi$.

**Examples:**
- `getQuarryRimAngle(0)` $\to$ `0`
- `getQuarryRimAngle(1)` $\to$ $(2654435761 / 4294967296) \times 2\pi \approx 3.883222077450933$
- `getQuarryRimAngle(2)` $\to$ $(1013904226 / 4294967296) \times 2\pi \approx 1.4832588477222792$

### `canContactHarvest(dist, quarryDepth = 0)`

Tests whether a probe at distance `dist` from a vein is within flush contact-harvest range, accounting for rim expansion as the quarry deepens.

**Rules:**
- If `quarryDepth > 0`, rim expansion is $\text{rimExpand} = \min(15, \text{quarryDepth}) \times 0.00025$; otherwise $\text{rimExpand} = 0$.
- Returns `true` if $\text{dist} \le 0.0045 + \text{rimExpand}$, else `false`.

**Examples:**
- `canContactHarvest(0.0045, 0)` $\to$ `true`
- `canContactHarvest(0.0046, 0)` $\to$ `false`
- `canContactHarvest(0.0060, 6)` $\to$ `true` ($0.0045 + 6 \times 0.00025 = 0.0060$)
- `canContactHarvest(0.00825, 20)` $\to$ `true` (depth clamped at `15`, max radius `0.00825`)
- `canContactHarvest(0.0046, -3)` $\to$ `false` (non-positive depth gives `0` expansion)

### `excavateQuarryCell(engine, wx, wy, deltaDepth = 1)`

Deepens the quarry pocket at world position `(wx, wy)`, updates terrain height if above sea level, sets quarry cover flags at depth $\ge 4$, and debits finite deep-strata crust trace mass at depth $\ge 8$.

**Guard:**
- If `engine.m25` or `engine.m25.presence` is missing/falsy, perform no mutations and return `{ depth: 0, floorH: 0, traceExtractedMu: 0 }`.

**Order of Operations:**
1. **Cell & Height-Grid Lookup:**
   - Compute flow cell $c = \text{worldToFlowCell}(wx, wy)$, with column $fx = c \bmod 64$ and row $fy = \lfloor c / 64 \rfloor$.
   - Let `geo = engine._geoGrid`, `geoW = engine._geoW || 256`, `geoH = engine._geoH || 192`.
   - Compute terrain grid index $gIdx = \min(geoH - 1, fy \times 4 + 2) \times geoW + \min(geoW - 1, fx \times 4 + 2)$.
2. **Base Height Capture:**
   - If `pr.quarryDepth[c] === 0` and `geo` is truthy, record `pr.quarryBaseH[c] = geo[gIdx]`.
   - Let $h_0 = \text{pr.quarryBaseH}[c]$.
3. **Monotone Depth Update:**
   - Compute $\text{nextD} = \min(15, \max(\text{pr.quarryDepth}[c], \text{pr.quarryDepth}[c] + \text{trunc32}(\text{deltaDepth})))$.
   - Negative `deltaDepth` never lowers depth; depth is clamped to `[0, 15]`.
   - Store `pr.quarryDepth[c] = nextD`.
4. **Floor Height & Sea-Level Clamp:**
   - Compute $\text{rawFloor} = h_0 - 0.12 \times (\text{nextD} / 15)$.
   - Compute $\text{clampedFloor} = \max(\text{rawFloor}, -0.015)$.
   - Store `pr.quarryFloorH[c] = clampedFloor`.
   - If `geo` is truthy AND $h_0 \ge -0.02$, write `geo[gIdx] = clampedFloor`. (Cells whose base height is below `-0.02` do not modify `geo[gIdx]`.)
5. **Quarry Cover Flag:**
   - If $\text{nextD} \ge 4$, set bit `CELLFX_QUARRY_COVER` (`4`) in `pr.cellFx[c]` via bitwise OR.
6. **Deep-Strata Trace Extraction:**
   - Initialize `traceExtractedMu = 0`.
   - If $\text{nextD} \ge 8$ AND `engine.m25.traceMu` is truthy:
     - Map flow cell `(fx, fy)` to the $16 \times 12$ trace block grid: $bx = \min(15, \lfloor fx / 4 \rfloor)$, $by = \min(11, \lfloor fy / 4 \rfloor)$.
     - Base offset $\text{off} = (by \times 16 + bx) \times 3$ (slot `0` = Rare, slot `1` = Exotic, slot `2` = Nevenite).
     - Inspect slot `t = 0` first, then `t = 1` (slot `2` is never debited):
       - For the first slot with `traceMu[off + t] > 0`, take $\text{take} = \min(\text{traceMu}[\text{off} + t], 150)$, subtract `take` from `traceMu[off + t]`, add `take` to `traceExtractedMu`, and stop (at most one tier is debited per call).
   - Note: this extraction step runs whenever $\text{nextD} \ge 8$, even if `deltaDepth` was `0` or depth was already `15`.

**Return Shape:** `{ depth: nextD, floorH: clampedFloor, traceExtractedMu }`.

**Examples:**
- Missing presence (`{ m25: null }`, `0`, `0`, `1`) $\to$ `{ depth: 0, floorH: 0, traceExtractedMu: 0 }`.
- Land cell with `geo[gIdx] = 0.05`, `deltaDepth = 5`, no `traceMu`:
  - `nextD = 5`, `rawFloor = 0.05 - 0.12 * (5/15) = 0.01`, `clampedFloor = 0.01`.
  - `geo[gIdx]` becomes `0.01`, `cellFx[c]` has bit `4` set, returns `{ depth: 5, floorH: 0.01, traceExtractedMu: 0 }`.
- Low land cell with `geo[gIdx] = 0.02`, `deltaDepth = 15`:
  - `rawFloor = 0.02 - 0.12 = -0.10`, clamped to `-0.015`.
  - `geo[gIdx]` becomes `-0.015` (strictly above sea level `-0.02`).
- Underwater cell with `geo[gIdx] = -0.05`, `deltaDepth = 10`:
  - `h0 = -0.05 < -0.02`, so `geo[gIdx]` remains `-0.05`, while `floorH` is `-0.015` and `quarryFloorH[c]` stores `-0.015`.
- Deep excavation (`nextD = 8`) with `traceMu[off + 0] = 100`, `traceMu[off + 1] = 300`:
  - Debits `100` from slot `0` (leaving `0`), stops before slot `1` (leaving `300`), returns `traceExtractedMu: 100`. A second call at the same cell debits `150` from slot `1` (leaving `150`), returning `traceExtractedMu: 150`.

---

## 6. Doctrine Matrix & Cognitive Propagation Wave

### `rebuildDoctrineDistanceField(engine, faction, emitters)`

Computes and quantizes each flow cell's geodesic chord distance to the nearest emitter in `emitters` for faction `f = faction & 15`, storing the quantized values (`0..255`) in `pr.docQ[f * 3072 + c]`.

**Guard:**
- If `engine.m25?.presence` is falsy, or `emitters` is falsy, or `emitters.length === 0`, return `undefined` with no mutation.

**Rules:**
1. For each flow cell $(gx, gy)$ with $gx \in \{0, \dots, 63\}$ and $gy \in \{0, \dots, 47\}$:
   - Cell center coordinates:
     $$wx = \frac{gx + 0.5}{64} \times 2.0 - 1.0, \qquad wy = \frac{gy + 0.5}{48} \times 1.70 - 0.85$$
   - For each emitter $e$ with coordinates $(e.x, e.y)$:
     - Wrapped horizontal delta: $dx = wx - e.x$; if $dx > 1.0$ then $dx \leftarrow dx - 2.0$; else if $dx < -1.0$ then $dx \leftarrow dx + 2.0$.
     - Vertical delta: $dy = wy - e.y$ (no wrap).
     - Distance: $d = \sqrt{dx^2 + dy^2}$ (computed via `Math.hypot(dx, dy)`).
   - Cell distance $D[c] = \min_{e} d$ (initialized from `1e9`).
2. Let $d_{\max} = \max(10^{-4}, \max_{c} D[c])$.
3. For each cell $c \in \{0, \dots, 3071\}$:
   - $q = \min(255, \max(0, \text{round}(D[c] \times (255.0 / d_{\max}))))$.
   - Store `pr.docQ[f * 3072 + c] = q`.
4. Returns `undefined`.

**Example:**
- Single emitter at `(0, 0)` for faction `0`: the four cells closest to `(0, 0)` have small $D[c]$ and smallest $q$; the farthest corner cells near `wx = ±1.0, wy = ±0.85` have $q = 255$.

### `emitDoctrineWave(engine, faction, docCell, curTick)`

Attempts to emit a doctrine propagation wave for faction `f = faction & 15` targeting doctrine `docCell` at tick `curTick`.

**Guard:**
- If `engine.m25?.presence` is falsy, return `{ emitted: false, pending: false }`.

**Rules:**
1. Clamp target doctrine: $d = \max(0, \min(8, \text{trunc32}(\text{docCell})))$.
2. Determine shock state: `inShock = (f === 0) && ((engine.integrationShock || 0) > 0)`. (Only faction `0` is affected by `engine.integrationShock`.)
3. **Lockout Check** (if `curTick < pr.docLockout[f]`):
   - If $d === \text{pr.docBase}[f]$:
     - Cancel any queued doctrine by setting `pr.docPending[f] = 255`.
     - Return `{ emitted: false, pending: false, cancelled: true }`.
   - Else:
     - Queue doctrine by setting `pr.docPending[f] = d`.
     - Return `{ emitted: false, pending: true }`.
4. **Wave Emission** (when `curTick >= pr.docLockout[f]`):
   - Base propagation duration: $T = 80$ if `inShock`, else $65$.
   - If `engine.weather` is truthy AND `engine.weather.solarStormTimer > 0`:
     - $T = \min(120, \text{trunc32}((T \times 3) / 2))$. (Gives `97` normally, `120` in shock.)
   - Lockout duration: `lockoutTicks = inShock ? 160 : 80`.
   - Update faction doctrine state:
     - `pr.docLockout[f] = curTick + lockoutTicks` (stored in `Uint32Array`).
     - `pr.docBase[f] = d`.
     - `pr.docPending[f] = 255`.
   - Record wave in the 4-slot ring buffer:
     - `slot = pr.wvHead[f] & 3`.
     - `off = f * 4 + slot`.
     - `pr.wvEmit[off] = uint32(curTick)`.
     - `pr.wvDoc[off] = d`.
     - `pr.wvT[off] = T`.
     - `pr.wvHead[f] = (slot + 1) & 3`.
     - If `pr.wvCount[f] < 4`, increment `pr.wvCount[f]` by `1`.
   - Return `{ emitted: true, T_ticks: T, lockoutUntil: pr.docLockout[f] }`.

**Examples:**
- Fresh state, faction `0`, `docCell = 7`, `curTick = 100`, no shock, no solar storm:
  - Emits wave: `docBase[0] = 7`, `docLockout[0] = 180`, `wvCount[0] = 1`, `wvHead[0] = 1`.
  - Returns `{ emitted: true, T_ticks: 65, lockoutUntil: 180 }`.
- Follow-up call at `curTick = 120` with `docCell = 2`:
  - `120 < 180` and `2 !== 7` $\implies$ `docPending[0] = 2`, returns `{ emitted: false, pending: true }`.
- Follow-up call at `curTick = 130` with `docCell = 7`:
  - `130 < 180` and `7 === docBase[0]` $\implies$ `docPending[0] = 255`, returns `{ emitted: false, pending: false, cancelled: true }`.
- Call at `curTick = 200`, faction `0`, `integrationShock = 10`, `weather = { solarStormTimer: 5 }`, `docCell = 1`:
  - `inShock = true` $\implies$ $T = \min(120, \text{trunc32}(240/2)) = 120$, `lockoutTicks = 160`.
  - Returns `{ emitted: true, T_ticks: 120, lockoutUntil: 360 }`.

### `getEffectiveDoctrineAtCell(engine, faction, cellIdx, curTick)`

Returns the effective doctrine index (`0..8`) at flow cell `cellIdx` for faction `f = faction & 15` at tick `curTick`.

**Guard:**
- If `engine.m25?.presence` is falsy, return `4`.

**Rules:**
1. Let `cnt = pr.wvCount[f]`. If `cnt === 0`, return `pr.docBase[f]`.
2. Read quantized distance $q = \text{pr.docQ}[f \times 3072 + (\text{cellIdx} \bmod 3072)]$.
3. Initialize `bestTick = -1`, `bestDoc = pr.docBase[f]`.
4. For each slot $s \in \{0, \dots, \text{cnt} - 1\}$:
   - $\text{off} = f \times 4 + s$.
   - $\text{emitT} = \text{pr.wvEmit}[\text{off}]$, $T = \text{pr.wvT}[\text{off}]$.
   - Exact integer arrival tick:
     $$\text{arrival} = \text{emitT} + \text{trunc32}\!\left(\frac{q \times T + 254}{255}\right)$$
   - If `curTick >= arrival` AND `emitT >= bestTick`:
     - `bestTick = emitT`
     - `bestDoc = pr.wvDoc[off]`
5. Return `bestDoc`. (Note: if no wave in the ring buffer has arrived yet, `bestDoc` remains `pr.docBase[f]`.)

**Examples:**
- Wave 0 emitted at `curTick = 100` (`doc = 1`, `T = 65`) and Wave 1 emitted at `curTick = 200` (`doc = 7`, `T = 65`), cell has $q = 255$:
  - Wave 0 arrival: $100 + \text{trunc32}((255 \times 65 + 254)/255) = 165$.
  - Wave 1 arrival: $200 + 65 = 265$.
  - At `curTick = 220`: Wave 0 has arrived (`220 >= 165`), Wave 1 has not (`220 < 265`) $\implies$ returns `1`.
  - At `curTick = 265`: both arrived; Wave 1 has `emitT = 200 >= 100` $\implies$ returns `7`.
- Cell with $q = 0$: arrival equals `emitT` immediately ($0 + \text{trunc32}(254/255) = 0$).

---

## 7. Override Policy, Unified Bandwidth & Spatial Focal Coherence

### `isOverrideAllowedM25(overrideId)`

Returns `true` if and only if `overrideId === 'cannibalize'` or `overrideId === 'decapitation'`; returns `false` for all other inputs.

**Examples:**
- `isOverrideAllowedM25('cannibalize')` $\to$ `true`
- `isOverrideAllowedM25('decapitation')` $\to$ `true`
- `isOverrideAllowedM25('overclock_rep')` $\to$ `false`
- `isOverrideAllowedM25('')` $\to$ `false`

### `computeFocalBandwidth(radius)`

Computes the cognitive bandwidth cost of Spatial Focal Coherence for a given gaze radius.

**Formula:**
1. Clamp radius: $r = \max(0.06, \min(0.22, \text{radius}))$.
2. Normalize: $\text{norm} = r / 0.22$.
3. Return $0.20 + 0.60 \times \text{norm}^2$.

**Examples:**
- `computeFocalBandwidth(0.06)` $\to$ $0.20 + 0.60 \times (0.06 / 0.22)^2 \approx 0.24462809917355372$
- `computeFocalBandwidth(0.11)` $\to$ `0.35` ($0.20 + 0.60 \times 0.25$)
- `computeFocalBandwidth(0.22)` $\to$ `0.80`
- `computeFocalBandwidth(0.50)` $\to$ `0.80` (clamped at `0.22`)
- `computeFocalBandwidth(0.01)` $\to$ $\approx 0.24462809917355372$ (clamped at `0.06`)

### `computeUnifiedBandwidth(pingFocusSum, fcActive, fcRadius, fcTailTicks, avAlive, avIsVanguard)`

Combines ping focus, Focal Coherence (active or release tail), and Avatar presence into unified bandwidth utilization and derived scaling factors.

**Rules:**
1. **Focal Coherence bandwidth `bFC`:**
   - If `fcActive` is truthy: `bFC = computeFocalBandwidth(fcRadius)`.
   - Else if `fcTailTicks > 0`: `bFC = computeFocalBandwidth(fcRadius) * (fcTailTicks / 60)`.
   - Else: `bFC = 0`.
2. **Avatar bandwidth `bAV`:**
   - If `avAlive` is truthy: `0.15` if `avIsVanguard` is truthy, else `0.10`.
   - Else: `0`.
3. **Derived quantities:**
   - $U = \text{pingFocusSum} + b_{FC} + b_{AV}$.
   - $s = (U > 1.0) ? (1.0 / U) : 1.0$.
   - $A = 1.0 - \min(1.0, U)$.
   - $\lambda = (U \le 0.50) ? 0.0 : \min(1.0, (U - 0.50) / 0.50)$.

**Return Shape:** `{ U, s, A, lambda, bFC, bAV }`.

**Examples:**
- `computeUnifiedBandwidth(0, false, 0.11, 0, false, false)` $\to$ `{ U: 0, s: 1, A: 1, lambda: 0, bFC: 0, bAV: 0 }`.
- `computeUnifiedBandwidth(0.25, true, 0.11, 0, true, true)`:
  - `bFC = 0.35`, `bAV = 0.15`, `U = 0.75`, `s = 1`, `A = 0.25`, `lambda = 0.5`.
- `computeUnifiedBandwidth(0.50, true, 0.22, 0, true, false)`:
  - `bFC = 0.80`, `bAV = 0.10`, `U = 1.40`, `s = 1 / 1.40` ($\approx 0.7142857142857143$), `A = 0`, `lambda = 1`.
- `computeUnifiedBandwidth(0, false, 0.11, 30, false, false)`:
  - `bFC = 0.35 * (30 / 60) = 0.175`, `bAV = 0`, `U = 0.175`, `s = 1`, `A = 0.825`, `lambda = 0`.

### `stepFocalCoherenceTick(engine, faction, pingFocusSum, coreDist = 1.0, coreBesieged = false)`

Advances Spatial Focal Coherence state by one tick (at 10 Hz) for faction `f = faction & 15`, updating charge `fcQ`, ramp `fcKappaQ`, release tail `fcTailTicks`, and active flag `fcActive`.

**Guard:**
- If `engine.m25?.presence` is falsy, return `null`.

**Order of Operations:**
1. Read current `active = (pr.fcActive[f] === 1)` and `radius = pr.fcRadius[f]`.
2. Compute bandwidth `bw = computeUnifiedBandwidth(pingFocusSum, active, radius, pr.fcTailTicks[f], pr.avAlive[f] === 1, pr.avIsVanguard[f] === 1)` **before** mutating FC state.
3. **If `active` is `true`:**
   - Core overlap penalty $\omega$:
     - If `coreBesieged` is truthy: $\omega = 0$.
     - Else: $\omega = \max(0, \min(1, 1 - (\text{coreDist} - 0.08) / \max(0.06, \text{radius})))$.
   - Integer drain: $\text{drain} = \text{round}(1 + 2 \omega)$ (value in `{1, 2, 3}`).
   - $\text{nextQ} = (\text{pr.fcQ}[f] > \text{drain}) ? (\text{pr.fcQ}[f] - \text{drain}) : 0$.
   - `pr.fcQ[f] = nextQ`.
   - `pr.fcKappaQ[f] = min(4000, pr.fcKappaQ[f] + 100)`.
   - If `nextQ === 0` (forced release):
     - `pr.fcActive[f] = 0`.
     - `pr.fcTailTicks[f] = 60`.
4. **Else (`active` is `false`):**
   - `pr.fcKappaQ[f] = (pr.fcKappaQ[f] > 200) ? (pr.fcKappaQ[f] - 200) : 0`.
   - If `pr.fcTailTicks[f] > 0`:
     - Decrement `pr.fcTailTicks[f]` by `1` (no charge gain during tail).
   - Else if `bw.A > 0.50`:
     - $\text{gain} = \text{round}(\max(0, \min(1, (bw.A - 0.50) / 0.50)))$.
     - `pr.fcQ[f] = min(600, pr.fcQ[f] + gain)`.
5. **Derived Output Metrics (using post-update `fcKappaQ[f]` and `fcQ[f]`):**
   - $\kappa = \text{pr.fcKappaQ}[f] / 4000$.
   - $g = \min(1.0, \text{pr.fcQ}[f] / 100)$.
   - $\text{effBonus} = \kappa \times bw.s \times g$.
6. **Faction 0 Telemetry:**
   - If `f === 0`, set `pr.lastU = bw.U`, `pr.lastA = bw.A`, `pr.lastLambda = bw.lambda`.
7. **Return Object:**
   - All fields of `bw` (`U`, `s`, `A`, `lambda`, `bFC`, `bAV`), plus:
   - `Q`: `pr.fcQ[f]`
   - `kappa`: $\kappa$
   - `g`: $g$
   - `effBonus`: $\text{effBonus}$
   - `combatOffCasteCap`: `0.30` (strict constant)
   - `nonCombatOffCasteCap`: `0.30 + 0.30 * effBonus` (in `[0.30, 0.60]`)

**Examples:**
- Faction `0`, `fcActive[0] = 1`, `fcQ[0] = 300`, `fcKappaQ[0] = 0`, `fcRadius[0] = 0.11`, `pingFocusSum = 0`, `coreDist = 1.0`, `coreBesieged = false`:
  - `omega = 0`, `drain = 1`, `fcQ[0]` becomes `299`, `fcKappaQ[0]` becomes `100`.
  - `kappa = 0.025`, `g = 1.0`, `s = 1.0`, `effBonus = 0.025`, `combatOffCasteCap = 0.30`, `nonCombatOffCasteCap = 0.3075`.
- Same setup except `coreDist = 0.05`, `coreBesieged = false`:
  - `omega = clamp(1 - (-0.03)/0.11, 0, 1) = 1`, `drain = 3`, `fcQ[0]` becomes `297`.
- Same setup with `fcQ[0] = 2`, `coreDist = 0.05`, `coreBesieged = false`:
  - `drain = 3`, `nextQ = 0` $\implies$ forced release sets `fcActive[0] = 0` and `fcTailTicks[0] = 60`, `g = 0`, `effBonus = 0`.
- Inactive (`fcActive[0] = 0`), `fcTailTicks[0] = 0`, `fcQ[0] = 300`, `pingFocusSum = 0`, `avAlive[0] = 0`:
  - `bw.A = 1.0 > 0.50` $\implies$ `gain = round(1.0) = 1`, `fcQ[0]` becomes `301`.
- Inactive with `pingFocusSum = 0.30` (`bw.A = 0.70`):
  - `(0.70 - 0.50) / 0.50 = 0.40`, `round(0.40) = 0` $\implies$ `fcQ[0]` stays `300`.

---

## 8. Quorum Lockdown & Logistic Archive Interest

### `stepQuorumLockdownNode(pr, nodeIdx, hostileCount, friendlyCount)`

Advances the zero-click quorum lockdown state machine for node `nodeIdx` (`0..255`) by one tick.

**Guard:**
- If `pr` is falsy, or `nodeIdx < 0`, or `nodeIdx >= 256`, perform no mutation and return `{ locked: false, defMult: 1.0, haulMult: 1.0, repPaused: false }`.

**State Transitions (checked in this exact order):**
1. **Active Lockdown (`pr.anQuorum[nodeIdx] > 0`):**
   - Decrement `pr.anQuorum[nodeIdx]` by `1`.
   - If `pr.anQuorum[nodeIdx]` is now `0`, set `pr.anQuorumRefract[nodeIdx] = 450`.
   - Return `{ locked: true, defMult: 1.25, haulMult: 0.50, repPaused: true }`.
2. **Refractory Period (`pr.anQuorumRefract[nodeIdx] > 0`):**
   - Decrement `pr.anQuorumRefract[nodeIdx]` by `1`.
   - Return `{ locked: false, defMult: 1.0, haulMult: 1.0, repPaused: false }`.
3. **Idle (both `0`):**
   - Compute threshold $\text{thresh} = \max(8, \lceil 0.5 \times \text{friendlyCount} \rceil)$.
   - If `hostileCount >= thresh`:
     - Set `pr.anQuorum[nodeIdx] = 200`.
     - Return `{ locked: true, defMult: 1.25, haulMult: 0.50, repPaused: true }`.
   - Else:
     - Return `{ locked: false, defMult: 1.0, haulMult: 1.0, repPaused: false }`.

**Examples:**
- Idle node `0`, `friendlyCount = 10`, `hostileCount = 7`: `thresh = max(8, 5) = 8`, `7 < 8` $\implies$ remains idle, returns `{ locked: false, defMult: 1.0, haulMult: 1.0, repPaused: false }`.
- Idle node `0`, `friendlyCount = 21`, `hostileCount = 11`: `thresh = max(8, ceil(10.5)) = 11`, `11 >= 11` $\implies$ sets `anQuorum[0] = 200`, returns `{ locked: true, defMult: 1.25, haulMult: 0.50, repPaused: true }`.
- Active node `0` with `anQuorum[0] = 1`: decrements `anQuorum[0]` to `0`, sets `anQuorumRefract[0] = 450`, and still returns `{ locked: true, defMult: 1.25, haulMult: 0.50, repPaused: true }` on that final tick.
- Next tick (with `anQuorum[0] = 0`, `anQuorumRefract[0] = 450`, even if `hostileCount = 100`): decrements `anQuorumRefract[0]` to `449` and returns `{ locked: false, defMult: 1.0, haulMult: 1.0, repPaused: false }`.

### `stepArchiveInterestWindow(pr, faction, freeCapRatio, cradleState = 'none')`

Updates logistic archive interest $A$ for faction `f = faction & 15` over one evaluation window.

**Rules:**
1. Determine cap from `cradleState`:
   - `'preserved'` $\implies \text{cap} = 0.25$
   - `'consumed'` $\implies \text{cap} = 0.10$
   - Any other value (including `'none'`) $\implies \text{cap} = 0.20$
2. Read $A = \text{pr.archiveInterest}[f]$ (Float32).
3. Compute next value:
   - If $\text{freeCapRatio} \ge 0.10$:
     $$\text{nextA} = \min\!\left(\text{cap},\; A + 0.35 \cdot A \cdot \left(1 - \frac{A}{\text{cap}}\right) + 0.02 \cdot \min\!\left(1,\; \frac{\text{freeCapRatio}}{0.30}\right)\right)$$
   - Else ($\text{freeCapRatio} < 0.10$):
     $$\text{nextA} = 0.5 \cdot A$$
4. Clamp to $[0, \text{cap}]$ and store into `pr.archiveInterest[f]` (Float32).
5. Return `pr.archiveInterest[f]`.

**Examples:**
- `A = 0`, `freeCapRatio = 0.30`, `cradleState = 'none'` (`cap = 0.20`):
  - `nextA = 0 + 0 + 0.02 * 1 = 0.02`, stored as Float32 `Math.fround(0.02)`.
- `A = 0.10`, `freeCapRatio = 0.05`, `cradleState = 'none'`:
  - `freeCapRatio < 0.10` $\implies$ `nextA = 0.05`, stored as Float32 `Math.fround(0.05)`.
- `A = 0.18`, `freeCapRatio = 0.50`, `cradleState = 'consumed'` (`cap = 0.10`):
  - Clamped to `cap = 0.10`, stored as Float32 `Math.fround(0.10)`.

---

## 9. Horizontal Plasmid Transfer & Recession Reset

### `tryTransferPlasmid(pr, srcIdx, dstIdx, faction, isChainSrc, isChainDst, isMyxococcus, rngVal, isImprovDir = false)`

Attempts horizontal plasmid transfer from probe `srcIdx` to probe `dstIdx` during trophallaxis contact. Returns `true` if transfer occurred, `false` otherwise.

**Guards & Rejection Conditions (checked in this exact order):**
1. If `pr` is falsy, OR `isChainSrc` is truthy, OR `isChainDst` is truthy $\implies$ return `false`.
2. Read `srcB = pr.plas[srcIdx]`. If `srcB === 0` OR `pr.plasTTL[srcIdx] === 0` $\implies$ return `false`.
3. Unpack `src = unpackPlasmid(srcB)`. If `src.gen >= 3` OR `src.transfers >= 3` $\implies$ return `false`.
4. Read `dstB = pr.plas[dstIdx]`. If `dstB !== 0` AND `pr.plasTTL[dstIdx] > 0`:
   - Unpack `dst = unpackPlasmid(dstB)`.
   - If `src.gen + 1 >= dst.gen` $\implies$ return `false` (incoming generation must be strictly lower than existing destination generation to overwrite).
5. **Probability Calculation:**
   - $p = 0.35 \times 0.5^{\text{src.gen}}$.
   - If `isImprovDir` is truthy: $p \leftarrow p \times 1.45$.
   - If `isMyxococcus` is truthy: $p \leftarrow \min(0.65, p \times 1.25)$.
   - If `rngVal >= p` $\implies$ return `false`.

**Mutations on Success (`rngVal < p`):**
1. Let `f = faction & 15`, `isPhage = (src.id >= 12)`, `isDel = (src.id >= 8 && src.id <= 11)`, and `nextGen = src.gen + 1`.
2. Write destination plasmid: `pr.plas[dstIdx] = packPlasmid(src.id, nextGen, 0)`.
3. Write destination TTL (in 0.5 s ticks): `pr.plasTTL[dstIdx] = max(1, round(90 * (0.7 ^ nextGen)))`.
   - For `nextGen = 1` $\to$ `63`; `nextGen = 2` $\to$ `44`; `nextGen = 3` $\to$ `31`.
4. Increment source transfer count: `pr.plas[srcIdx] = packPlasmid(src.id, src.gen, src.transfers + 1)`.
5. Window XP: if `!isPhage` AND `pr.plasWindowXp[f] < 15`, set `pr.plasWindowXp[f] = min(15, pr.plasWindowXp[f] + 0.2)`.
6. Faction counters:
   - If `isDel`: increment `pr.plasDelCount[f]` by `1`.
   - Else if `!isPhage`: increment `pr.plasCarrierCount[f]` by `1`.
   - (Phages with `id` in `12..15` do not modify `plasWindowXp`, `plasDelCount`, or `plasCarrierCount`.)
7. Return `true`.

**Examples:**
- `src` has beneficial plasmid `id=3, gen=0, transfers=0`, `plasTTL[srcIdx]=90`, `dst` is empty, `isChainSrc=false, isChainDst=false, isMyxococcus=false, rngVal=0.34, isImprovDir=false`:
  - $p = 0.35$, `0.34 < 0.35` $\implies$ succeeds (`true`).
  - `dst` gets `packPlasmid(3, 1, 0)` and `plasTTL[dstIdx] = 63`.
  - `src` becomes `packPlasmid(3, 0, 1)`.
  - `plasWindowXp[f]` increases by `0.2` (Float32), `plasCarrierCount[f]` increments by `1`.
- Same setup with `rngVal = 0.35`: `0.35 >= 0.35` $\implies$ returns `false`, no state modified.
- `src` has `gen=1` (`nextGen=2`), `dst` already has live plasmid with `gen=2`: `1 + 1 >= 2` $\implies$ returns `false`.
- `src` has `gen=1` (`nextGen=2`), `dst` has live plasmid with `gen=3`: `1 + 1 < 3` $\implies$ overwrite permitted if `rngVal < p`.
- `src` has phage `id=13, gen=0, transfers=0`, transfer succeeds: `dst` gets `packPlasmid(13, 1, 0)`, `plasTTL[dstIdx] = 63`, `plasWindowXp[f]`, `plasCarrierCount[f]`, and `plasDelCount[f]` remain unchanged.
- `isChainSrc = true` or `isChainDst = true` $\implies$ always returns `false`.

### `clearPlasmidsOnRecession(pr)`

Resets all horizontal plasmid state across all probes and factions.

**Rules:**
- If `pr` is falsy, return `undefined` with no mutation.
- Fill `pr.plas`, `pr.plasTTL`, `pr.plasCarrierCount`, `pr.plasDelCount`, and `pr.plasWindowXp` with `0`.
- Return `undefined`.
