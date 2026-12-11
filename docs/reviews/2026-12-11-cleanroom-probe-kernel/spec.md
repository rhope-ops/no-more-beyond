# Behavior Specification: `probe_kernel.mjs` (Hot-Path Probe Simulation Kernel)

## 1. Module Contract & Platform Limits

- **File name:** `probe_kernel.mjs`
- **Module format:** Standard ES Module (strict mode), targeting **Node.js 22+ / V8**.
- **Dependencies:** Zero imports, zero external packages, zero DOM/WebGL/clock/RNG/environment access.
- **Determinism & Purity:** Strictly deterministic. Given identical input buffers and scalar arguments, every call produces bit-identical output buffers and return values.
- **State & Memory Discipline:**
  - Zero hidden mutable module-level state (concurrent or interleaved calls with different `ctx` objects must not interfere).
  - Zero per-tick heap allocations inside the hot loops (no object/array/closure allocations per probe or per cell; the single small return object per function call is permitted).
- **Exports:** Exactly two named functions:
  1. `export function binAndMarkContested(ctx)`
  2. `export function integrateOpenLandFast(ctx, dt, tickSeq)`

---

## 2. Export 1: `binAndMarkContested(ctx)`

### 2.1 Purpose
Performs a single-pass spatial hash binning of all alive probes into a 2D regular grid, builds per-cell singly-linked lists and faction occupancy bitmasks, compacts active probe slot indices and occupied cell indices, and marks every occupied cell whose 3x3 neighborhood contains more than one faction as contested.

### 2.2 Input & Output Contract (`ctx`)

All per-probe buffers have length at least `hw = max(0, min(ctx.maxProbes, ctx.highWaterSlot))`. All per-cell buffers have length at least `gridCells = ctx.gridW * ctx.gridH`.

| Property | Type | Direction | Description |
|---|---|---|---|
| `maxProbes` | non-negative integer | Input | Maximum probe pool capacity. |
| `highWaterSlot` | non-negative integer | Input | Exclusive upper bound of probe slot indices to scan. |
| `gridW` | positive integer (typically `64`) | Input | Number of spatial grid columns. |
| `gridH` | positive integer (typically `48`) | Input | Number of spatial grid rows. |
| `alive` | `Uint8Array` | Input | `0` = dead/empty slot; non-zero = live probe. |
| `faction` | `Uint8Array` | Input | Faction identifier: `0` = player, `1..29` = rival factions, `255` = aberrant hostile. |
| `px` | `Float32Array` | Input | Probe world longitude coordinate, nominal range `[-1.0, 1.0]`. |
| `py` | `Float32Array` | Input | Probe world latitude coordinate, nominal range `[-0.85, 0.85]`. |
| `probeGx` | `Uint8Array` or `Uint16Array` | Output | Written with clamped grid column `gx` in `[0, gridW - 1]` for each alive probe. Dead slots untouched. |
| `probeGy` | `Uint8Array` or `Uint16Array` | Output | Written with clamped grid row `gy` in `[0, gridH - 1]` for each alive probe. Dead slots untouched. |
| `probeCell` | `Int16Array` or `Int32Array` | Output | Written with `gy * gridW + gx` for each alive probe. Dead slots untouched. |
| `gridHead` | `Int16Array` or `Int32Array` | Output | Cleared to `-1` over `[0, gridCells)`. After binning, holds the highest-index alive probe in each cell, or `-1` if empty. |
| `gridNext` | `Int16Array` or `Int32Array` | Output | For each alive probe `i`, holds the next lower-index alive probe in the same cell, or `-1` if `i` is the tail of its cell's list. Dead slots untouched. |
| `gridMask` | `Uint32Array` | Output | Cleared to `0` over `[0, gridCells)`. After binning, holds the bitwise OR of faction bits of all alive probes in each cell. |
| `gridContested` | `Uint8Array` | Output | Cleared to `0` over `[0, gridCells)`. After the 3x3 scan, `1` if the cell is occupied and contested, `0` otherwise. |
| `occCells` | `Int16Array` or `Int32Array` | Output | Deduplicated indices of all occupied cells in `[0, occCount)`, ordered by first insertion (lowest-index alive probe in each cell). Entries at `>= occCount` are unspecified. |
| `activeIds` | `Int16Array`, `Int32Array`, or JS `Array` | Output | Slot indices of all alive probes in strictly ascending order at `[0, activeCount)`. If `activeIds` is a plain JS `Array`, its `.length` is set to `activeCount`. |

**Index width requirement:** `gridHead`, `gridNext`, `activeIds`, `probeCell`, and `occCells` MUST work identically when supplied as `Int32Array` (supporting > 65,535 probe indices, e.g. 131,072+, with `-1` sentinel) as well as when supplied as `Int16Array` (up to 32,767). No internal assumption may truncate probe slot indices or cell indices to 16 bits.

### 2.3 Behavioral Rules (Exact Order)

1. **Grid Initialization:**
   - Compute `gridCells = gridW * gridH` and `hw = max(0, min(maxProbes, highWaterSlot))`.
   - Set `gridHead[c] = -1`, `gridMask[c] = 0`, and `gridContested[c] = 0` for all `0 <= c < gridCells`.
   - Initialize `activeCount = 0`, `occCount = 0`, `lastAlive = -1`.

2. **Spatial Binning Pass (ascending slot order `i = 0, 1, ..., hw - 1`):**
   - If `alive[i] === 0`, skip slot `i`.
   - Record `lastAlive = i` and `activeIds[activeCount++] = i`.
   - Map `(px[i], py[i])` to integer grid coordinates `(gx, gy)`:
     - Horizontal scale: `invW = 0.5 * gridW`.
     - Vertical scale: `invH = gridH / 1.70`.
     - Raw column: `gx_raw = trunc32((px[i] + 1.0) * invW)`, where `trunc32(v)` is signed 32-bit integer truncation toward zero (ECMAScript `ToInt32`). Clamp `gx` to `[0, gridW - 1]`.
     - Raw row: `gy_raw = trunc32((py[i] + 0.85) * invH)`. Clamp `gy` to `[0, gridH - 1]`.
     - Cell index: `cell = gy * gridW + gx`.
     - Note: World longitude is clamped to `[0, gridW - 1]` during binning (toroidal X-wrapping occurs in step 3, not during binning).
   - Store `probeGx[i] = gx`, `probeGy[i] = gy`, `probeCell[i] = cell`.
   - **Occupied-cell deduplication:** If `gridMask[cell] === 0`, append `cell` to `occCells[occCount++]`.
   - **Singly-linked list prepend:** Set `gridNext[i] = gridHead[cell]`, then `gridHead[cell] = i`. (Traversing `gridHead[cell]` via `gridNext` visits all alive probes in `cell` in strictly descending slot order, terminating at `-1`.)
   - **Faction bitmask update:** Let `f = faction[i]`.
     - If `f === 255` (aberrant hostile), set bit 30 (`2^30 = 0x40000000`).
     - Otherwise, set bit `(f mod 32)` (i.e. unsigned 32-bit `1 << (f & 31)`).
     - Bitwise OR this single-bit mask into `gridMask[cell]`.

3. **Active List Finalization:**
   - If `Array.isArray(activeIds)`, set `activeIds.length = activeCount`.
   - Compute `newHighWaterSlot = lastAlive + 1` (which is `0` when `activeCount === 0`).

4. **Sparse 3x3 Contested Scan (over `k = 0, 1, ..., occCount - 1`):**
   - Let `cell = occCells[k]` and `m = gridMask[cell]` (guaranteed non-zero).
   - **Same-cell multi-faction check:** If `m` has more than one 1-bit set (i.e., `m` is not a power of two; equivalently `(m & (m - 1)) !== 0`), then `cell` is contested.
   - **3x3 neighborhood check (when `m` has exactly one 1-bit set):**
     - Recover `gy = floor(cell / gridW)` and `gx = cell - gy * gridW`.
     - Vertical neighbor rows (polar Y clamp, no Y wrap): `ny` ranges from `max(0, gy - 1)` to `min(gridH - 1, gy + 1)`.
     - Horizontal neighbor columns (toroidal X wrap): the three columns are `xm1 = (gx > 0 ? gx - 1 : gridW - 1)`, `gx`, and `xp1 = (gx + 1 < gridW ? gx + 1 : 0)`.
     - If any cell `nCell = ny * gridW + nx` in this neighborhood has `gridMask[nCell] !== 0` and `gridMask[nCell] !== m`, then `cell` is contested.
   - If `cell` is contested, set `gridContested[cell] = 1`; otherwise it remains `0`.
   - Unoccupied cells (`gridMask[c] === 0`) always have `gridContested[c] === 0`.

### 2.4 Return Value & Postconditions
Returns `{ occCount, activeCount, highWaterSlot }` where `highWaterSlot === newHighWaterSlot`.
- Every alive probe in `[0, hw)` appears exactly once in `activeIds[0 .. activeCount)` and exactly once in the linked list rooted at `gridHead[probeCell[i]]`.
- Every occupied cell appears exactly once in `occCells[0 .. occCount)`.
- `gridContested[c] === 1` if and only if `c` is occupied and at least two distinct faction bit-slots occupy the closed 3x3 (X-wrapped, Y-clamped) neighborhood of `c`.

---

## 3. Export 2: `integrateOpenLandFast(ctx, dt, tickSeq)`

### 3.1 Purpose
Advances all eligible uncontested open-land probes by one geodesic movement step on the hot path, updating their position, velocity, visual heading angle, and stuck-check timer in place. Any alive probe that is ineligible for the fast path or whose candidate destination falls on impassable terrain is left completely unmodified and appended to `deferredIds` for cold-path handling.

### 3.2 Parameters & Context Contract

- `dt` (number, `dt >= 0`): simulation timestep in seconds.
- `tickSeq` (integer): monotonically increasing simulation tick counter.

| Property | Type | Direction | Description |
|---|---|---|---|
| `activeIds` | `Int16Array`, `Int32Array`, or JS `Array` | Input | Active probe slot indices to process. |
| `activeCount` | non-negative integer | Input | Number of entries in `activeIds` to iterate (`[0, activeCount)`). |
| `geoW` | positive integer (standard `256`) | Input | Terrain elevation grid width. |
| `geoH` | positive integer (standard `192`) | Input | Terrain elevation grid height. |
| `simXAspect` | number (standard `Math.PI / 1.626245`) | Input | Equatorial longitude-to-latitude aspect ratio. |
| `timeWeaveBase` | number (`totalTime * 2.1`) | Input | Global sinusoidal weave phase base (radians). |
| `pBridgeDepth` | number (`-0.14` standard, `-0.20` with bridge span) | Input | Minimum passable terrain height for player (`faction === 0`) probes linked to a chain (`chainPrev[i] >= 0`). |
| `cosLatLut` | `Float64Array` (length `geoH`) | Input | Cosine of latitude for each terrain row `ggy` in `[0, geoH)`. Standard formula: `cos((((ggy + 0.5) / 192) * 1.70 - 0.85) * ((pi * 0.44) / 0.85))`. |
| `sinLut` | `Float32Array` (length `256`) | Input | 256-entry sine table where entry `k` (`0 <= k < 256`) is `Float32(sin((k / 256) * 2 * pi))`. |
| `alive` | `Uint8Array` | Input | `0` = dead; non-zero = alive. |
| `faction` | `Uint8Array` | Input | `0` = player, `1..254` = rivals, `255` = aberrant. |
| `isReplete` | `Uint8Array` | Input | Non-zero if player probe is anchored as a replete battery. |
| `repChannel` | `Float32Array` | Input | `> 0` if probe is currently channeling replication. |
| `isAerial` | `Uint8Array` | Input | `1` if high-altitude flying probe (bypasses ridge deflection and terrain passability). |
| `chainPrev` | `Int16Array` or `Int32Array` | Input | `>= 0` if linked in a bridge/ratchet chain; `-1` if unlinked. |
| `probeCell` | `Int16Array` or `Int32Array` | Input | Spatial grid cell index for probe `i` (from `binAndMarkContested`). |
| `goalX`, `goalY` | `Float32Array` | Input | Current movement target coordinates in world space. |
| `goalR` | `Float32Array` | Input | Arrival stop radius for probe `i`. |
| `goalF` | `Uint8Array` | Input | Goal flags bitfield; bit 0 (`goalF[i] & 1`) indicates direct arrival. |
| `boidX`, `boidY` | `Float32Array` | Input | Precomputed boid separation/flocking steering vector components. |
| `baseSpeed` | `Float32Array` | Input | Precomputed effective speed for probe `i` (world geodesic units/sec). |
| `stuckTimer` | `Float32Array` | Input | Accumulated stuck duration in seconds. |
| `gridContested` | `Uint8Array` | Input | `1` if spatial cell is contested; `0` otherwise. |
| `geoGrid` | `Float32Array` (length `geoW * geoH`) | Input | Terrain elevation heightmap. |
| `geoRidgeFactor` | `Float32Array` (length `geoW * geoH`) | Input | Ridge intensity `[0, 1]` per terrain cell. |
| `geoRidgeNX`, `geoRidgeNY` | `Float32Array` (length `geoW * geoH`) | Input | Ridge tangent/deflection unit vector per terrain cell. |
| `px`, `py` | `Float32Array` | In/Out | Probe world coordinates. Updated only when probe completes fast integration. |
| `vx`, `vy` | `Float32Array` | In/Out | Probe world velocity. Updated only when probe completes fast integration. |
| `ang` | `Float32Array` | In/Out | Probe visual bank angle in `[-0.12, 0.12]`. Updated only when probe completes fast integration. |
| `stuckCheckAge` | `Float32Array` | In/Out | Seconds since last stuck check. Incremented by `dt` only when probe completes fast integration. |
| `deferredIds` | `Int16Array`, `Int32Array`, or JS `Array` | Output | Receives slot indices of alive probes not integrated on the fast path, in input order, at `[0, deferredCount)`. If plain JS `Array`, `.length` is set to `deferredCount`. |

### 3.3 Behavioral Rules (Per Entry `ai = 0, 1, ..., activeCount - 1`)

Let `i = activeIds[ai]`.

1. **Dead-slot filter:**
   - If `alive[i] === 0`, skip `i` completely (neither integrated nor appended to `deferredIds`).

2. **Fast-Path Eligibility Gate:**
   Let `pxI = px[i]`, `pyI = py[i]`, `dx = goalX[i] - pxI`, `dy = goalY[i] - pyI`, `dist2 = dx * dx + dy * dy`, `r = goalR[i]`, and `scaNext = stuckCheckAge[i] + dt`.
   Probe `i` is **deferred** (`deferredIds[deferredCount++] = i`, no mutations) if ANY of the following conditions is true:
   - `faction[i] === 255` (aberrant probe)
   - `faction[i] === 0` AND `isReplete[i] !== 0` (player replete battery)
   - `repChannel[i] > 0` (channeling replication)
   - `(goalF[i] & 1) !== 0` (direct arrival flag set)
   - `dist2 <= r * r` (already within arrival stop radius)
   - `gridContested[probeCell[i]] === 1` (occupies a contested cell)
   - `stuckTimer[i] >= 0.8` (stuck probe requires cold-path steering)
   - `((i + tickSeq) & 7) === 0` (1-in-8 tick full-steering cadence)
   - `scaNext >= 0.6` (due for periodic stuck check)

   *(Note: Because `stuckTimer[i] < 0.8` holds for all eligible probes, emergency fording — which requires `stuckTimer >= 4.8` — is never active on the fast path.)*

3. **Terrain Cell Lookup for Current Position:**
   - `ggx = clamp(trunc32((pxI + 1.0) * 128), 0, geoW - 1)`
   - `ggy = clamp(trunc32((pyI + 0.85) * 112.94), 0, geoH - 1)`
   - `pGeoIdx = ggy * geoW + ggx`
   - *(Note: The vertical scale factor `112.94` is exact for the standard `192`-row terrain grid.)*

4. **Geodesic Direction & Steering:**
   - `cosLatF = cosLatLut[ggy]`
   - `xAspect = simXAspect * max(cosLatF, 0.25)`
   - `invXAspect = 1.0 / xAspect`
   - `dist = sqrt(dist2)`
   - `gDx = dx * xAspect`
   - `gDist = sqrt(gDx * gDx + dy * dy)`; if `gDist === 0`, substitute `1e-6`.
   - Initial unit geodesic direction: `dirX = gDx / gDist`, `dirY = dy / gDist`.
   - **Ridge deflection (ground probes only):**
     - Let `aerial = (isAerial[i] === 1)`.
     - Let `ridgeF = aerial ? 0 : geoRidgeFactor[pGeoIdx]`.
     - If `ridgeF > 0.15`:
       - Let `rnx = geoRidgeNX[pGeoIdx]`, `rny = geoRidgeNY[pGeoIdx]`.
       - `sign = (dirX * rnx + dirY * rny >= 0) ? 1 : -1`.
       - `dirX = dirX * 0.72 + rnx * sign * 0.28`
       - `dirY = dirY * 0.72 + rny * sign * 0.28`
   - **Sinusoidal weave & boid perturbation:**
     - `weaveAmp = (dist < 0.018) ? 0.04 : 0.10`
     - `radToLut = 256 / (2 * pi)`
     - `lutIdx = trunc32((timeWeaveBase + i * 1.73) * radToLut) & 255`
     - `weave = sinLut[lutIdx] * weaveAmp`
     - `wx = dirX - dirY * weave + boidX[i]`
     - `wy = dirY + dirX * weave + boidY[i]`
     - `norm = sqrt(wx * wx + wy * wy)`; if `norm === 0`, substitute `1`.
     - `dirX = wx / norm`, `dirY = wy / norm`.

5. **Step Integration & World-Bounds Clamping:**
   - `spd = baseSpeed[i]`
   - `rawStep = min(gDist + 0.004, spd * dt)`
   - `step = min(rawStep, 0.0039)` (maximum per-tick geodesic step cap prevents tunneling across terrain cells)
   - Convert direction from geodesic space back to world coordinates: `wDirX = dirX * invXAspect`, `wDirY = dirY`.
   - Candidate destination (world-bounds clamped):
     - `nextX = clamp(pxI + wDirX * step, -0.95, 0.95)`
     - `nextY = clamp(pyI + wDirY * step, -0.85, 0.85)`

6. **Destination Terrain Passability Check (ground probes only):**
   - If `!aerial`:
     - `ngx = clamp(trunc32((nextX + 1.0) * 128), 0, geoW - 1)`
     - `ngy = clamp(trunc32((nextY + 0.85) * 112.94), 0, geoH - 1)`
     - `ngh = geoGrid[ngy * geoW + ngx]`
     - `bDepth = (faction[i] === 0) ? pBridgeDepth : -0.14`
     - `minPassH = (chainPrev[i] >= 0) ? bDepth : -0.05`
     - `maxPassH = 0.48`
     - If `ngh < minPassH || ngh > maxPassH`:
       - **Defer** probe `i` (`deferredIds[deferredCount++] = i`), leave `px[i]`, `py[i]`, `vx[i]`, `vy[i]`, `ang[i]`, and `stuckCheckAge[i]` unchanged, and proceed to the next probe.

7. **State Commit (fast path succeeded):**
   - `vxi = wDirX * spd`
   - `vx[i] = vxi`
   - `vy[i] = wDirY * spd`
   - `px[i] = nextX`
   - `py[i] = nextY`
   - `ang[i] = clamp(vxi * xAspect * 8.5, -0.12, 0.12)`
   - `stuckCheckAge[i] = scaNext`
   - Increment `fastCount`.

### 3.4 Return Value & Postconditions
- If `Array.isArray(deferredIds)`, set `deferredIds.length = deferredCount`.
- Returns `{ fastCount, deferredCount }`.
- `fastCount + deferredCount` equals the count of entries in `activeIds[0 .. activeCount)` with `alive[i] !== 0`.
- No probe in `deferredIds` has had its `px`, `py`, `vx`, `vy`, `ang`, or `stuckCheckAge` modified.

---

## 4. Edge Cases & Known Limits

1. **Empty pool (`highWaterSlot === 0` or all `alive[i] === 0`):**
   - `binAndMarkContested` still clears `gridHead` to `-1`, `gridMask` to `0`, and `gridContested` to `0`, and returns `{ occCount: 0, activeCount: 0, highWaterSlot: 0 }`.
   - `integrateOpenLandFast` with `activeCount === 0` returns `{ fastCount: 0, deferredCount: 0 }`.
2. **Dead slots interspersed with alive slots:**
   - Dead slots are skipped without modifying `probeGx`, `probeGy`, `probeCell`, `gridNext`, or any motion buffers. Trailing dead slots shrink the returned `highWaterSlot` to `lastAlive + 1`.
3. **Out-of-range world coordinates:**
   - In `binAndMarkContested`: `px < -1.0` clamps to `gx = 0`; `px >= 1.0` clamps to `gx = gridW - 1`; `py < -0.85` clamps to `gy = 0`; `py >= 0.85` clamps to `gy = gridH - 1`.
   - In `integrateOpenLandFast`: `nextX` is clamped to `[-0.95, 0.95]` and `nextY` is clamped to `[-0.85, 0.85]`.
4. **Toroidal X-wrap vs. Polar Y-clamp in 3x3 contested scan:**
   - A probe in column `gx = 0` and an enemy probe in column `gx = gridW - 1` on the same row (or adjacent rows `|gy1 - gy2| <= 1`) mark BOTH cells contested.
   - A probe in row `gy = 0` and an enemy probe in row `gy = gridH - 1` (with `gridH >= 3`) are NOT adjacent and do NOT mark each other contested.
   - If `gridW === 1`, `xm1 = gx = xp1 = 0` (self-cell only); if `gridH === 1`, `y0 = y1 = 0`.
5. **Faction bitmask aliasing (known limit):**
   - Aberrant faction `255` uses bit `30` (`0x40000000`). Non-aberrant factions use `1 << (f & 31)`. Thus faction `30` aliases with aberrant `255`, and factions `>= 32` (other than `255`) alias modulo `32`. Valid non-aberrant faction IDs are `0..29`.
   - Faction `31` sets bit `31` (`0x80000000` in `Uint32Array`). The multi-faction check `(m & (m - 1)) !== 0` still yields `false` for `0x80000000` alone and `true` if any other bit is also set.
6. **Zero-length / degenerate vectors:**
   - If `dx === 0 && dy === 0` (already at goal with `goalR >= 0`), `dist2 <= r * r` defers the probe before division.
   - If `gDist === 0` (e.g., underflow), `gDist` falls back to `1e-6`.
   - If boid + weave cancellation yields `wx === 0 && wy === 0`, `norm` falls back to `1`, producing `(dirX, dirY) = (0, 0)` with zero displacement and zero velocity.
7. **Impassable destination terrain:**
   - Ground probe (`isAerial[i] === 0`) stepping onto `ngh < minPassH` (deep water) or `ngh > 0.48` (high mountain) is deferred without mutating `px`, `py`, `vx`, `vy`, `ang`, or `stuckCheckAge`.
   - Chained ground probe (`chainPrev[i] >= 0`) lowers `minPassH` to `pBridgeDepth` (player) or `-0.14` (rival).
   - Aerial probe (`isAerial[i] === 1`) ignores both ridge deflection and terrain passability checks.
8. **Large probe pools (`> 65,535` probes, e.g. `100,000`–`131,072+`):**
   - When `gridHead`, `gridNext`, `activeIds`, `deferredIds`, `chainPrev` are `Int32Array`, slot indices up to `2^31 - 1` (with `-1` sentinel) are preserved without truncation or sign-wrap.
9. **Timestep `dt === 0`:**
   - `rawStep = 0`, `step = 0`, position stays clamped to `[-0.95, 0.95] x [-0.85, 0.85]`, velocity and heading angle are still updated from `wDir * spd`, and `stuckCheckAge[i]` is unchanged (`+ 0`).

---

## 5. Worked Examples

### Example 1: `binAndMarkContested` — Same-Cell Linked List, Dead Slots, and Non-Wrapping Poles
- **Inputs:**
  - `gridW = 4`, `gridH = 4`, `maxProbes = 5`, `highWaterSlot = 5`
  - `alive = [1, 0, 1, 1, 0]`
  - `faction = [0, 0, 0, 1, 0]`
  - `px = Float32([-0.9, 0.0, -0.8, 0.9, 0.0])`
  - `py = Float32([-0.8, 0.0, -0.7, 0.8, 0.0])`
- **Expected Outputs:**
  - Return value: `{ occCount: 2, activeCount: 3, highWaterSlot: 4 }`
  - `activeIds[0..2] = [0, 2, 3]`
  - `probeGx[0] = 0, probeGy[0] = 0, probeCell[0] = 0`
  - `probeGx[2] = 0, probeGy[2] = 0, probeCell[2] = 0`
  - `probeGx[3] = 3, probeGy[3] = 3, probeCell[3] = 15`
  - `occCells[0..1] = [0, 15]`
  - `gridHead[0] = 2`, `gridNext[2] = 0`, `gridNext[0] = -1`
  - `gridHead[15] = 3`, `gridNext[3] = -1` (all other `gridHead` entries `-1`)
  - `gridMask[0] = 1` (`1 << 0`), `gridMask[15] = 2` (`1 << 1`)
  - `gridContested[0] = 0`, `gridContested[15] = 0` (rows `0` and `3` do not wrap vertically, so cells `0` and `15` are not 3x3 neighbors).

### Example 2: `binAndMarkContested` — Toroidal X-Wrap Contested & Aberrant Faction `255`
- **Inputs:**
  - `gridW = 8`, `gridH = 4`, `maxProbes = 3`, `highWaterSlot = 3`
  - `alive = [1, 1, 1]`
  - `faction = [0, 255, 1]`
  - `px = Float32([-0.99, 0.99, 0.0])`
  - `py = Float32([0.0, 0.0, -0.85])`
- **Expected Outputs:**
  - Return value: `{ occCount: 3, activeCount: 3, highWaterSlot: 3 }`
  - Slot `0`: `gx = 0, gy = 2, cell = 16`, `gridMask[16] = 1`
  - Slot `1`: `gx = 7, gy = 2, cell = 23`, `gridMask[23] = 1073741824` (`0x40000000`)
  - Slot `2`: `gx = 4, gy = 0, cell = 4`, `gridMask[4] = 2`
  - `occCells[0..2] = [16, 23, 4]`
  - `gridContested[16] = 1` and `gridContested[23] = 1` (columns `0` and `7` wrap toroidally on `gridW = 8`, same row `2`).
  - `gridContested[4] = 0` (no enemy in rows `{0, 1}` × cols `{3, 4, 5}`).

### Example 3: `binAndMarkContested` — Empty Pool & High Index (`> 65,535`) with `Int32Array`
- **Case 3a (Empty Pool):**
  - `gridW = 4`, `gridH = 4`, `maxProbes = 8`, `highWaterSlot = 0`
  - Return value: `{ occCount: 0, activeCount: 0, highWaterSlot: 0 }`; all 16 `gridHead` entries `-1`, all `gridMask` and `gridContested` entries `0`.
- **Case 3b (Index `70000` in `Int32Array`):**
  - `gridW = 64`, `gridH = 48`, `maxProbes = 70001`, `highWaterSlot = 70001`
  - Only slot `70000` has `alive[70000] = 1`, `faction[70000] = 2`, `px[70000] = 0.0`, `py[70000] = 0.0`.
  - Return value: `{ occCount: 1, activeCount: 1, highWaterSlot: 70001 }`
  - `probeGx[70000] = 32`, `probeGy[70000] = 24`, `probeCell[70000] = 1568`
  - `activeIds[0] = 70000`, `gridHead[1568] = 70000`, `gridNext[70000] = -1`, `gridMask[1568] = 4`, `gridContested[1568] = 0`.

### Example 4: `integrateOpenLandFast` — Exact Open-Land Geodesic Integration
- **Inputs:**
  - `dt = 0.05`, `tickSeq = 0`, `geoW = 256`, `geoH = 192`, `simXAspect = Math.PI / 1.626245`, `timeWeaveBase = 0.0`, `pBridgeDepth = -0.14`
  - Standard `cosLatLut` (192-entry `Float64Array`) and `sinLut` (256-entry `Float32Array`)
  - `activeIds = Int32Array([1])`, `activeCount = 1`
  - Slot `1`: `alive = 1`, `faction = 0`, `isReplete = 0`, `repChannel = 0`, `isAerial = 0`, `chainPrev = -1`, `probeCell = 0`, `px = 0.0`, `py = 0.0`, `goalX = 0.2`, `goalY = 0.1`, `goalR = 0.01`, `goalF = 8`, `boidX = 0.0`, `boidY = 0.0`, `baseSpeed = 0.02`, `stuckTimer = 0.0`, `stuckCheckAge = 0.1`
  - `gridContested[0] = 0`, `geoGrid` filled with `0.15`, `geoRidgeFactor` filled with `0.0`.
- **Intermediate Verification Values:**
  - `ggx = 128`, `ggy = 95` (`trunc32(0.85 * 112.94) = 95`)
  - `cosLatLut[95] ≈ 0.9999740838330242`, `xAspect ≈ 1.931757659854458`
  - `lutIdx = 70`, `weave ≈ 0.09891765117645264`, `step ≈ 0.001` (`Float32(0.02) * 0.05`)
- **Expected Outputs (`Float32` stored values):**
  - Return value: `{ fastCount: 1, deferredCount: 0 }`
  - `px[1] = Float32(0.0004859459004364908)`
  - `py[1] = Float32(0.0003446540795266628)`
  - `vx[1] = Float32(0.00971891824156046)`
  - `vy[1] = Float32(0.0068930815905332565)`
  - `ang[1] = Float32(0.12)` (`0.11999999731779099`, clamped to `+0.12`)
  - `stuckCheckAge[1] = Float32(0.15)` (`0.15000000596046448`)

### Example 5: `integrateOpenLandFast` — Deferral Gates & Aerial Terrain Override
- **Inputs:**
  - Same standard `geoW = 256`, `geoH = 192`, `simXAspect`, `cosLatLut`, `sinLut`, `dt = 0.05`, `tickSeq = 0`, `timeWeaveBase = 0.0`, `pBridgeDepth = -0.14`.
  - `activeIds = Int32Array([0, 1, 2, 3])`, `activeCount = 4`; all 4 slots alive, `faction = 0`, `isReplete = 0`, `repChannel = 0`, `chainPrev = -1`, `px = 0.0`, `py = 0.0`, `goalX = 0.2`, `goalY = 0.0`, `goalR = 0.01`, `goalF = 8`, `boidX = 0`, `boidY = 0`, `baseSpeed = 0.02`, `stuckTimer = 0.0`, `stuckCheckAge = 0.0`, `geoRidgeFactor = 0.0`.
  - Per-slot differences:
    - Slot `0`: `probeCell = 0`, `gridContested[0] = 0`, `isAerial = 0` — fails cadence gate `((0 + 0) & 7) === 0`.
    - Slot `1`: `probeCell = 1`, `gridContested[1] = 1`, `isAerial = 0` — fails contested gate.
    - Slot `2`: `probeCell = 0`, `gridContested[0] = 0`, `isAerial = 0`, terrain `geoGrid` filled with `-0.20` (deep water `< -0.05`) — fails passability check.
    - Slot `3`: `probeCell = 0`, `gridContested[0] = 0`, `isAerial = 1`, same `geoGrid` filled with `-0.20` — aerial bypasses terrain check!
- **Expected Outputs:**
  - Return value: `{ fastCount: 1, deferredCount: 3 }`
  - `deferredIds[0..2] = [0, 1, 2]`
  - Slots `0`, `1`, `2`: `px`, `py`, `vx`, `vy`, `ang`, `stuckCheckAge` remain all `0.0` (unmodified).
  - Slot `3` (`Float32` stored values):
    - `px[3] = Float32(0.0005156104452908039)`
    - `py[3] = Float32(-0.00008896821964299306)`
    - `vx[3] = Float32(0.010312208905816078)`
    - `vy[3] = Float32(-0.0017793643055483699)`
    - `ang[3] = Float32(0.12)` (`0.11999999731779099`)
    - `stuckCheckAge[3] = Float32(0.05)` (`0.05000000074505806`)

---

## 6. Performance & Size Limits

### 6.1 Supported Pool Sizes & Optimization Target
- **Capacity Floor:** `65,535` real simulated probes.
- **Scaling & Optimization Target:** Push to `100,000`–`131,072+` real probes using 32-bit `Int32Array` indices (`-1` sentinel) with zero 16-bit index truncation or overflow, and minimal `p50` / `p99` single-step latency targeting well below the mandatory upper bounds below.
- **Zero Per-Tick Heap Allocations:** Hot loops in both `binAndMarkContested` and `integrateOpenLandFast` must allocate zero objects, arrays, or closures per probe or per cell.

### 6.2 Mandatory Latency Ceilings
Measured on a single combined kernel step (`binAndMarkContested` + `integrateOpenLandFast`, `dt = 0.05`, Node.js 22+ V8, 8 warmup + 30 measured ticks, uncontested open-land workload):

| Probe Pool Size `N` | Mandatory `p50` Ceiling | Mandatory `p99` Ceiling |
|---:|---:|---:|
| `8,192` | `<= 2.5 ms` | `<= 5.0 ms` |
| `65,535` | `<= 12.0 ms` | `<= 20.0 ms` |
| `100,000` | `<= 18.0 ms` | `<= 35.0 ms` |
| `131,072` | `<= 25.0 ms` | `<= 40.0 ms` |

Implementations should aim to beat these upper bounds by as wide a margin as possible while remaining strictly compliant with all behavioral rules in Sections 1–5.

### 6.3 Determinism & Float32 Storage Semantics
- **Determinism:** Bit-for-bit identical output state (`px`, `py`, `vx`, `vy`, `ang`, `gridMask`, `gridContested`, linked lists, and return counts) across repeated runs on identical inputs, with zero `NaN` or `Infinity`.
- **Float32 Storage Semantics:** Position, velocity, and heading angle outputs are written to `Float32Array`; boundary clamps `[-0.95, 0.95]`, `[-0.85, 0.85]`, and `[-0.12, 0.12]` round to their `Math.fround(...)` IEEE-754 Float32 representations upon storage.
