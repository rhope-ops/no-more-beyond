# Cleanroom Behavior Specification: `src/sim/m25.js`

## 1. Module Overview and Dependencies

`src/sim/m25.js` is an ES module implementing the Phase A.5 (M2.5) foundation:
- World-to-flow-grid coordinate projection on a `64 × 48` longitude-wrapped, latitude-clamped grid.
- Initial M2.5 state construction.
- Finite mass ledger initialization for crust trace reservoirs and orbital rocks (zero minted mass).
- Terrain and bridge passability mask construction.
- Multi-goal 8-neighbor geodesic breadth-first-search (BFS) flow field management with budgeted round-robin stepping and zero-allocation sampling.
- Save serialization and hostile-input-safe save restoration / pre-M2.5 migration (`E54`).

### External Dependency
The module imports a single named export, `GAME`, from `../catalog.js`, reading:
- `GAME.m25` (boolean-like feature flag),
- `GAME.geography?.waterThreshold` (numeric elevation threshold; defaults to `-0.05` when null or undefined),
- `GAME.geography?.mountainThreshold` (numeric elevation threshold; defaults to `0.52` when null or undefined).

---

## 2. Exported Constants

All numeric constants are named exports with exact values:

- `M25_VERSION` = `1`
- `M25_FLOW_W` = `64` (grid width in cells)
- `M25_FLOW_H` = `48` (grid height in cells)
- `M25_FLOW_CELLS` = `3072` (`64 × 48`)
- `M25_FLOW_MAX_GOALS` = `64` (total flow slots)
- `M25_FLOW_CORE_SLOTS` = `16` (reserved core slots `0..15`; slots `16..63` are LRU)
- `M25_FLOW_BFS_BUDGET` = `256` (default cells popped per step)
- `M25_UNREACHABLE` = `65535` (`0xFFFF`, sentinel distance for unreachable cells)
- `M25_NULL_PROBE` = `65535` (`0xFFFF`)
- `M25_SEA_LEVEL` = `-0.02`
- `M25_FORD_MIN` = `-0.14`
- `M25_FORD_MAX` = `-0.05`
- `M25_QUARRY_FLOOR_MIN` = `-0.015`

---

## 3. Exported Functions Summary

The module exports exactly these 10 functions:
1. `worldToFlowCell(wx, wy)`
2. `initM25State(seed, config = {})`
3. `initM25MassLedgers(engine, force = false)`
4. `buildM25Passability(engine)`
5. `markAllM25FlowDirty(engine)`
6. `requestM25FlowGoal(engine, goalKey, wx, wy, marine = false, coreSlot = -1)`
7. `stepM25FlowField(engine, budget = M25_FLOW_BFS_BUDGET)`
8. `sampleM25Flow(engine, goalKey, wx, wy, out)`
9. `serializeM25(engine)`
10. `restoreM25(engine, rawM25)`

**Note on `flowCellToWorld`:** `src/sim/m25.js` does **not** define or export `flowCellToWorld`.

---

## 4. Shared Conventions and Helper Semantics

### Integer Clamping (`clampInt(v, lo, hi, fallback)`)
Used by serialization and restoration:
- If `typeof v !== "number"` or `v` is not finite (`NaN`, `+Infinity`, `-Infinity`), return `fallback`.
- Otherwise let `iv` be `v` truncated toward zero (`Math.trunc(v)`).
- If `iv < lo`, return `lo`; if `iv > hi`, return `hi`; otherwise return `iv`.

### Passability Bit Flags
Each byte in `passMask` (`Uint8Array` of length `3072`) stores a bitmask of three flags:
- Bit 0 (value `1`): Ground passable.
- Bit 1 (value `2`): Bridge passable.
- Bit 2 (value `4`): Marine passable.

---

## 5. Function Specifications

### 5.1 `worldToFlowCell(wx, wy)`

Maps world coordinates `(wx, wy)` to a row-major flat cell index in `[0, 3071]`.

**Coordinate domain and formulas:**
- Horizontal (longitude-wrapped over `[-1.0, 1.0)`):
  - `nx_raw = (wx + 1.0) * 0.5`
  - `nx = nx_raw - floor(nx_raw)` (wraps into `[0, 1)`)
  - `gx = clamp(toInt32(nx * 64), 0, 63)`, where `toInt32` is 32-bit signed bitwise truncation (`| 0`, which maps `NaN` to `0`).
- Vertical (latitude-clamped over `[-0.85, 0.85]`):
  - `ny = clamp((wy + 0.85) / 1.70, 0, 0.999999)`
  - `gy = clamp(toInt32(ny * 48), 0, 47)`
- **Return value:** integer `gy * 64 + gx`.

**Edge cases:**
- `wx = 1.0` wraps to `nx = 0.0`, producing `gx = 0`.
- Negative `wx` values below `-1.0` wrap cleanly modulo `2.0` in world space (modulo `1.0` in normalized space).
- `wy >= 0.85` clamps `ny` to `0.999999`, producing `gy = 47`.
- `wy <= -0.85` clamps `ny` to `0`, producing `gy = 0`.
- Non-finite inputs (`NaN`): `toInt32(NaN)` evaluates to `0`, so `gx = 0` or `gy = 0`.

**Examples:**
- `worldToFlowCell(0, 0)` -> `gx = 32, gy = 24` -> `1568`
- `worldToFlowCell(-1.0, -0.85)` -> `gx = 0, gy = 0` -> `0`
- `worldToFlowCell(1.0, 0.85)` -> `gx = 0, gy = 47` -> `3008`
- `worldToFlowCell(-1.5, 2.0)` -> `nx = 0.75, gx = 48, gy = 47` -> `3056`
- `worldToFlowCell(0.9999, -2.0)` -> `gx = 63, gy = 0` -> `63`

---

### 5.2 `initM25State(seed, config = {})`

Creates and returns a fresh M2.5 state object. `seed` is accepted for signature consistency and not stored.

**Return shape:**
- `version`: `1`
- `enabled`: `Boolean(GAME.m25 || config?.m25)`
- `tick`: `0`
- `focalChargeQ`: `300` (integer Focal Coherence charge in `[0, 600]`)
- `traceMu`: `Int32Array` of length `576` (`16 × 12 × 3`), all `0`
- `trace0Mu`: `Int32Array` of length `576`, all `0`
- `traceCarved`: `false`
- `rockMassMu`: `Int32Array` of length `24` (`8 × 3`), all `0`
- `rockDiscretized`: `false`
- `ventMu`: `Int32Array` of length `64`, all `0`
- `thermalMu`: `Int32Array` of length `64`, all `0`
- `flow`: object containing:
  - `passMask`: `Uint8Array` of length `3072`, all `0`
  - `passBuilt`: `false`
  - `slots`: `Array` of length `64`, every entry initialized to `null`
  - `keyToSlot`: null-prototype object (`Object.create(null)`)
  - `rrCursor`: `0`
  - `lastTickCells`: `0`
- `perf`: object containing:
  - `simMs`: `0`
  - `flowMs`: `0`
  - `lastBfsCells`: `0`
  - `drawCalls`: `0`
  - `drawAssertViolations`: `0`
- `presence`: `null`
- `coop`: `null`

---

### 5.3 `initM25MassLedgers(engine, force = false)`

Carves finite crust trace reservoirs from `engine.nodes` and discretizes orbital rocks from `engine.orbitalNodes` into integer milli-unit (`1/1000`) ledgers on `engine.m25`.

**Guard:** If `!engine.m25`, returns `undefined` immediately.

**Step 1 — Crust trace carving (executes iff `!engine.m25.traceCarved || force`):**
1. Fill `traceMu` and `trace0Mu` with `0`.
2. Iterate sequentially over `engine.nodes` (if falsy/missing, treat as empty).
3. For each node `nd`:
   - Skip if `nd` is falsy or `nd.amount <= 0`.
   - Skip if `nd.tier < 2` or `nd.tier > 4`. Tier 1 (Uncommon) and all tiers outside `2..4` are untouched.
   - Let tier index `tIdx = nd.tier - 2`:
     - Tier 2 (Rare): `tIdx = 0`, carving ratio `φ = 0.10`
     - Tier 3 (Exotic): `tIdx = 1`, carving ratio `φ = 0.08`
     - Tier 4 (Nevenite): `tIdx = 2`, carving ratio `φ = 0.05`
   - Compute carved milli-units: `mu = floor(nd.amount * φ * 1000)`.
   - If `mu <= 0`, skip (node is untouched).
   - Deduct exact carved mass from the node: `nd.amount = max(0, nd.amount - mu / 1000)`.
   - Project `(nd.x, nd.y)` onto the `16 × 12` block grid:
     - `nx_raw = (nd.x + 1.0) * 0.5`; `nx = nx_raw - floor(nx_raw)`.
     - `bx = clamp(toInt32(nx * 16), 0, 15)`.
     - `by = clamp(toInt32(((nd.y + 0.85) / 1.70) * 12), 0, 11)`.
     - `off = (by * 16 + bx) * 3 + tIdx`.
   - Increment both `traceMu[off]` and `trace0Mu[off]` by `mu`.
4. Set `engine.m25.traceCarved = true`.

**Step 2 — Orbital rock discretization (executes iff `!engine.m25.rockDiscretized || force`):**
1. Fill `rockMassMu` with `0`.
2. Let `orbs` be `engine.orbitalNodes` (if falsy/missing, treat as empty), and `k = min(8, orbs.length)`.
3. For each index `o` from `0` to `k - 1`:
   - Let `on = orbs[o]`. Skip if `on` is falsy or `on.amount <= 0`.
   - Let `tIdx = clamp((on.tier || 2) - 2, 0, 2)` (missing/falsy tier defaults to `2`, yielding `tIdx = 0`; tiers below `2` clamp to `0`; tiers above `4` clamp to `2`).
   - Set `rockMassMu[o * 3 + tIdx] = max(0, round(on.amount * 1000))`.
   - Do **not** modify `on.amount`.
4. Set `engine.m25.rockDiscretized = true`.

**Return value:** `undefined`.

**Example:**
- Input: `nodes = [{ x: 0, y: 0, tier: 2, amount: 100 }, { x: 0, y: 0, tier: 1, amount: 50 }, { x: -1, y: -0.85, tier: 4, amount: 20 }]`, `orbitalNodes = [{ tier: 3, amount: 5.5556 }]`.
- Node 0: `mu = floor(100 * 0.10 * 1000) = 10000`, `nd.amount` becomes `90`, `bx = 8, by = 6, off = (6 * 16 + 8) * 3 + 0 = 312`, `traceMu[312] = trace0Mu[312] = 10000`.
- Node 1: skipped; `amount` remains `50`.
- Node 2: `mu = floor(20 * 0.05 * 1000) = 1000`, `nd.amount` becomes `19`, `bx = 0, by = 0, off = 2`, `traceMu[2] = trace0Mu[2] = 1000`.
- Orbital node 0: `tIdx = 1`, `rockMassMu[1] = round(5555.6) = 5556`; `on.amount` remains `5.5556`.

---

### 5.4 `buildM25Passability(engine)`

Constructs `engine.m25.flow.passMask` from the heightfield `engine._geoGrid` and `engine.bridges`.

**Guard:** If `!engine.m25` or `!engine._geoGrid`, returns `false` without side effects.

**Parameters read from `engine` and `GAME`:**
- `geo = engine._geoGrid` (flat row-major height array)
- `geoW = engine._geoW || 256`
- `geoH = engine._geoH || 192`
- `landThresh = GAME.geography?.waterThreshold ?? -0.05`
- `mtnThresh = GAME.geography?.mountainThreshold ?? 0.52`

**Procedure:**
1. Initialize `changed = !engine.m25.flow.passBuilt`.
2. For each flow row `fy` in `0..47` and flow column `fx` in `0..63`:
   - Sample height at `gx = min(geoW - 1, fx * 4 + 2)` and `gy = min(geoH - 1, fy * 4 + 2)`: `h = geo[gy * geoW + gx]`.
   - Compute `bits = 0`:
     - If `h >= landThresh && h <= mtnThresh`, set bit 0 (`1`, Ground).
     - If `h < -0.02` (`M25_SEA_LEVEL`), set bit 2 (`4`, Marine).
   - Let `idx = fy * 64 + fx`. If `passMask[idx] !== bits`, store `passMask[idx] = bits` and set `changed = true`.
3. For each truthy bridge `br` in `engine.bridges` (treating missing/falsy as empty):
   - Compute cell `c = worldToFlowCell(br.x ?? 0, br.y ?? 0)`.
   - If bit 1 (`2`, Bridge) is not set in `passMask[c]`, set bit 1 (`passMask[c] |= 2`) and set `changed = true`.
4. Set `engine.m25.flow.passBuilt = true`.
5. If `changed` is `true`, call `markAllM25FlowDirty(engine)`.
6. Return `changed`.

**Edge cases:**
- A cell with `-0.05 <= h < -0.02` (assuming default `landThresh = -0.05`) receives both Ground (`1`) and Marine (`4`), giving `bits = 5`.
- A cell with `h > mtnThresh` receives `0` (impassable to both ground and marine unless a bridge sits on it).
- Because step 2 overwrites each cell's mask without the Bridge bit before step 3 re-applies bridges, calling `buildM25Passability` again when at least one bridge exists always detects a change and returns `true`.

---

### 5.5 `markAllM25FlowDirty(engine)`

Invalidates all active flow slots so their BFS will restart from the beginning.

**Guard:** If `!engine.m25?.flow`, returns `undefined`.

**Procedure:**
- For each index `i` in `0..63`:
  - If `flow.slots[i]` is truthy and `flow.slots[i].key` is truthy:
    - Set `dirty = true`, `ready = false`, `qHead = 0`, `qTail = 0`.
- Returns `undefined`.

---

### 5.6 `requestM25FlowGoal(engine, goalKey, wx, wy, marine = false, coreSlot = -1)`

Allocates or updates a flow slot for `goalKey` targeting world position `(wx, wy)`.

**Guard:** If `!engine.m25`, returns `-1`.

**Procedure:**
1. If `!engine.m25.flow.passBuilt`, call `buildM25Passability(engine)`.
2. Compute `cell = worldToFlowCell(wx, wy)`.
3. **Existing goal lookup:** Check `idx = flow.keyToSlot[goalKey]`.
   - If `idx !== undefined` and `flow.slots[idx]` is truthy:
     - Set `slot.lastUsedTick = engine.m25.tick`.
     - If `slot.goalCell !== cell` or `slot.marine !== marine`:
       - Set `slot.goalCell = cell`, `slot.marine = marine`, `slot.dirty = true`, `slot.ready = false`, `slot.qHead = 0`, `slot.qTail = 0`.
     - Return `idx`.
4. **Slot selection for a new `goalKey`:**
   - If `coreSlot >= 0 && coreSlot < 16`, choose `idx = coreSlot`.
   - Otherwise, scan indices `16..63` in ascending order:
     - If an entry `flow.slots[i]` is `null`/falsy, choose the first such `i` immediately.
     - Otherwise, choose the index `i` in `16..63` with the strictly smallest `lastUsedTick` (ties broken by lowest index).
5. **Eviction & lazy allocation:**
   - If `flow.slots[idx]` exists and `flow.slots[idx].key` is truthy, delete `flow.keyToSlot[flow.slots[idx].key]`.
   - If `flow.slots[idx]` is falsy, allocate a new slot object with fields:
     - `key: ""`, `goalCell: -1`, `marine: false`, `dirty: false`, `ready: false`, `lastUsedTick: 0`, `qHead: 0`, `qTail: 0`,
     - `dirs: Int8Array(6144)` (`3072 × 2`),
     - `dists: Uint16Array(3072)`,
     - `queue: Uint16Array(3072)`.
6. Configure the slot:
   - `slot.key = goalKey`, `slot.goalCell = cell`, `slot.marine = marine`, `slot.dirty = true`, `slot.ready = false`, `slot.lastUsedTick = engine.m25.tick`, `slot.qHead = 0`, `slot.qTail = 0`.
   - Set `flow.keyToSlot[goalKey] = idx`.
7. Return `idx`.

**Examples:**
- Calling `requestM25FlowGoal(engine, "core0", 0, 0, false, 0)` allocates slot `0` and returns `0`.
- Calling `requestM25FlowGoal(engine, "pingA", 0, 0)` (default `coreSlot = -1`) allocates the first free LRU slot `16` and returns `16`.
- Re-calling `requestM25FlowGoal(engine, "pingA", 0, 0, false)` when `slot.goalCell` and `slot.marine` are unchanged updates `lastUsedTick` to `engine.m25.tick`, leaves `dirty`/`ready` unchanged, and returns `16`.
- Calling with `coreSlot = 16` or `coreSlot = -1` falls through to LRU allocation in `16..63`.

---

### 5.7 `stepM25FlowField(engine, budget = M25_FLOW_BFS_BUDGET)`

Runs up to `budget` cell pops of an 8-neighbor weighted BFS on **at most one** dirty flow slot, selected round-robin starting at `flow.rrCursor`.

**Guard:** If `!engine.m25` or `!engine.m25.enabled`, returns `0` immediately (without modifying `flow.lastTickCells` or `perf.lastBfsCells`).

**Procedure:**
1. If `!flow.passBuilt`, call `buildM25Passability(engine)`.
2. Initialize `remaining = budget`, `processed = 0`.
3. For `tries = 0` up to `63` while `remaining > 0`:
   - `idx = (flow.rrCursor + tries) % 64`.
   - Let `sl = flow.slots[idx]`. Skip if `!sl`, `!sl.dirty`, or `sl.goalCell < 0`.
   - **Fresh BFS start:** If `sl.qHead === 0 && sl.qTail === 0`:
     - Fill `sl.dists` with `65535` (`M25_UNREACHABLE`).
     - Fill `sl.dirs` with `0`.
     - Set `sl.dists[sl.goalCell] = 0`.
     - Set `sl.queue[0] = sl.goalCell` and `sl.qTail = 1`.
   - Determine neighbor passability mask `passReq`:
     - If `sl.marine` is truthy: `4` (Marine bit).
     - Else: `3` (Ground bit `1` OR Bridge bit `2`).
   - **Expansion loop:** While `sl.qHead < sl.qTail && remaining > 0`:
     - Pop `cur = sl.queue[sl.qHead++]`; read `curDist = sl.dists[cur]`.
     - Decode `cx = cur % 64`, `cy = floor(cur / 64)`.
     - Decrement `remaining` by `1`; increment `processed` by `1`.
     - Inspect the 8 neighbors in this exact order, with step cost (tenths of a cell) and quantized direction vector `(qx, qy)` pointing **from neighbor toward `cur`** (`(-dx, -dy)` scaled to 127):
       1. `(-1, 0)`, cost `10`, direction `(+127, 0)`
       2. `(+1, 0)`, cost `10`, direction `(-127, 0)`
       3. `(0, -1)`, cost `10`, direction `(0, +127)`
       4. `(0, +1)`, cost `10`, direction `(0, -127)`
       5. `(-1, -1)`, cost `14`, direction `(+90, +90)`
       6. `(+1, -1)`, cost `14`, direction `(-90, +90)`
       7. `(-1, +1)`, cost `14`, direction `(+90, -90)`
       8. `(+1, +1)`, cost `14`, direction `(-90, -90)`
     - For each neighbor `(dx, dy, cost, qx, qy)`:
       - `ny = cy + dy`. If `ny < 0` or `ny >= 48`, skip (no vertical wrap).
       - `nx = cx + dx`. Wrap horizontally: if `nx < 0`, add `64`; else if `nx >= 64`, subtract `64`.
       - `nIdx = ny * 64 + nx`.
       - If `(passMask[nIdx] & passReq) === 0`, skip.
       - `nd = curDist + cost`.
       - If `nd < sl.dists[nIdx]`:
         - Set `sl.dists[nIdx] = nd`.
         - Set `sl.dirs[nIdx * 2] = qx` and `sl.dirs[nIdx * 2 + 1] = qy`.
         - If `sl.qTail < 3072`: set `sl.queue[sl.qTail++] = nIdx`.
   - **Completion check:** If `sl.qHead >= sl.qTail`:
     - Set `sl.dirty = false`, `sl.ready = true`, `sl.qHead = 0`, `sl.qTail = 0`.
   - Advance round-robin cursor: `flow.rrCursor = (idx + 1) % 64`.
   - **Break** out of the outer `tries` loop (at most one slot is stepped per call).
4. Set `flow.lastTickCells = processed` and `engine.m25.perf.lastBfsCells = processed`.
5. Return `processed`.

**Edge cases:**
- The goal cell itself is always seeded with distance `0` even if its own `passMask` bit does not match `passReq`.
- Because `queue` is a fixed-length linear buffer of `3072` entries, re-relaxed cells are enqueued only while `sl.qTail < 3072`; once `sl.qTail === 3072`, distance and direction updates still occur, but no further enqueues happen.
- If `budget <= 0` or no dirty slot exists, `processed` is `0`, `flow.rrCursor` is unchanged, and both `lastTickCells` and `perf.lastBfsCells` are set to `0`.

**Example:**
- On an all-ground passable grid with one goal at cell `1568` (`cx = 32, cy = 24`) and `budget = 1`:
  - Pops cell `1568` (`processed = 1`), relaxes all 8 neighbors:
    - Cardinal neighbors `(31,24), (33,24), (32,23), (32,25)` get `dist = 10` and `dirs` pointing toward `(32,24)` with magnitude `127`.
    - Diagonal neighbors `(31,23), (33,23), (31,25), (33,25)` get `dist = 14` and `dirs` with components `±90`.
  - Slot remains `dirty = true`, `ready = false`, `qHead = 1`, `qTail = 9`.
  - `rrCursor` advances to `(idx + 1) % 64`. Returns `1`.

---

### 5.8 `sampleM25Flow(engine, goalKey, wx, wy, out)`

Samples the flow vector and distance for `goalKey` at world coordinates `(wx, wy)`, mutating `out` in place and returning `out`.

**Procedure:**
1. If `!engine.m25?.flow`: set `out.dx = 0`, `out.dy = 0`, `out.dist = 65535`; return `out`.
2. Look up `idx = flow.keyToSlot[goalKey]`. If `idx === undefined` or `!flow.slots[idx]`: set `out.dx = 0`, `out.dy = 0`, `out.dist = 65535`; return `out`.
3. Let `sl = flow.slots[idx]`. Set `sl.lastUsedTick = engine.m25.tick`.
4. Compute `c = worldToFlowCell(wx, wy)` and `d = sl.dists[c]`.
5. Set `out.dist = d`.
6. If `d === 65535` or `d === 0`:
   - Set `out.dx = 0`, `out.dy = 0`.
7. Otherwise:
   - Set `out.dx = sl.dirs[c * 2] / 127`.
   - Set `out.dy = sl.dirs[c * 2 + 1] / 127`.
8. Return `out`.

**Examples:**
- Unknown `goalKey`: `out` becomes `{ dx: 0, dy: 0, dist: 65535 }`.
- At the goal cell itself (`d = 0`): `out` becomes `{ dx: 0, dy: 0, dist: 0 }`.
- One cell west of the goal (`d = 10`, stored `dirs = (+127, 0)`): `out` becomes `{ dx: 1, dy: 0, dist: 10 }`.
- One cell north-west of the goal (`d = 14`, stored `dirs = (+90, +90)`): `out` becomes `{ dx: 90/127, dy: 90/127, dist: 14 }`.

---

### 5.9 `serializeM25(engine)`

Returns a plain, JSON-serializable snapshot of persistent M2.5 state, or `null` if `!engine.m25`.

**Return object keys and values:**
- `m25Version`: `1` (`M25_VERSION`)
- `enabled`: `Boolean(m.enabled)`
- `tick`: `m.tick | 0` (32-bit signed integer truncation)
- `focalChargeQ`: `clampInt(m.focalChargeQ, 0, 600, 300)`
- `traceCarved`: `Boolean(m.traceCarved)`
- `rockDiscretized`: `Boolean(m.rockDiscretized)`
- `traceMu`: plain JS `Array` of 576 integers copied from `m.traceMu`
- `trace0Mu`: plain JS `Array` of 576 integers copied from `m.trace0Mu`
- `rockMassMu`: plain JS `Array` of 24 integers copied from `m.rockMassMu`

Ephemeral/non-serialized fields (`ventMu`, `thermalMu`, `flow`, `perf`, `presence`, `coop`) are omitted.

---

### 5.10 `restoreM25(engine, rawM25)`

Restores persistent M2.5 state onto `engine.m25` with hostile-save clamping (`E54`) and pre-M2.5 migration fallback.

**Guard:** If `!engine.m25`, returns `undefined`.

**Case 1 — Missing or non-object payload (`!rawM25 || typeof rawM25 !== "object" || Array.isArray(rawM25)`):**
- Treat as a pre-M2.5 save migration:
  - Set `m.focalChargeQ = 300`, `m.tick = 0`, `m.traceCarved = false`, `m.rockDiscretized = false`.
  - If `m.enabled` is truthy, call `initM25MassLedgers(engine, true)`.
  - Return `undefined`.

**Case 2 — Plain object payload:**
1. Set `m.version = 1`.
2. Set `m.enabled = Boolean(GAME.m25 || engine.config?.m25 || rawM25.enabled)`.
3. Set `m.tick = clampInt(rawM25.tick, 0, 1073741823, 0)` (upper bound `0x3FFFFFFF`).
4. Set `m.focalChargeQ = clampInt(rawM25.focalChargeQ, 0, 600, 300)`.
5. **`traceMu`:**
   - If `Array.isArray(rawM25.traceMu)` and `rawM25.traceMu.length === 576`:
     - For `i = 0..575`: `m.traceMu[i] = clampInt(rawM25.traceMu[i], 0, 1073741823, 0)`.
     - Set `m.traceCarved = Boolean(rawM25.traceCarved)`.
   - Else:
     - Set `m.traceCarved = false`.
6. **`trace0Mu`:**
   - If `Array.isArray(rawM25.trace0Mu)` and `rawM25.trace0Mu.length === 576`:
     - For `i = 0..575`: `m.trace0Mu[i] = max(m.traceMu[i], clampInt(rawM25.trace0Mu[i], 0, 1073741823, 0))`.
     - Enforces the conservation invariant `trace0Mu[i] >= traceMu[i]`.
7. **`rockMassMu`:**
   - If `Array.isArray(rawM25.rockMassMu)` and `rawM25.rockMassMu.length === 24`:
     - For `i = 0..23`: `m.rockMassMu[i] = clampInt(rawM25.rockMassMu[i], 0, 1073741823, 0)`.
     - Set `m.rockDiscretized = Boolean(rawM25.rockDiscretized)`.
   - Else:
     - Set `m.rockDiscretized = false`.
8. **Post-restore ledger completion:**
   - If `m.enabled && (!m.traceCarved || !m.rockDiscretized)`:
     - Call `initM25MassLedgers(engine, false)`.
9. Return `undefined`.

**Hostile-save examples (`E54`):**
- `restoreM25(engine, null)` with `m.enabled = true`: sets `focalChargeQ = 300`, `tick = 0`, and carves/discretizes ledgers from current `engine.nodes` and `engine.orbitalNodes`.
- `restoreM25(engine, { enabled: true, tick: -99, focalChargeQ: 9999, traceMu: [ ... ], trace0Mu: [ ... ], traceCarved: true, rockMassMu: [ ... ], rockDiscretized: true })`:
  - `tick` clamps to `0`.
  - `focalChargeQ` clamps to `600`.
  - Any `NaN`, `Infinity`, string, or negative entry in `traceMu` / `rockMassMu` becomes `0`; any entry above `1073741823` clamps to `1073741823`; fractional numbers truncate toward zero.
  - If `trace0Mu[i]` is smaller than the clamped `traceMu[i]`, `trace0Mu[i]` is raised to `traceMu[i]`.
- `restoreM25(engine, { enabled: true, focalChargeQ: NaN, tick: "bad", traceMu: [1, 2] })`:
  - `focalChargeQ` falls back to `300`, `tick` falls back to `0`.
  - Because `traceMu.length !== 576`, `traceCarved` becomes `false`; because `rockMassMu` is missing, `rockDiscretized` becomes `false`; because `m.enabled` is `true`, `initM25MassLedgers(engine, false)` runs to populate both ledgers.
