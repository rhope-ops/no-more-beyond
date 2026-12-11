# Clean-Room Behavioral Specification: `swarm64k` Pure Core

- **Target module**: `src/sim/swarm64k.js` (pure core subset)
- **Date**: 2026-12-11
- **Status**: Drafted from source only (no test files read)
- **Scope**: Exported constants and pure core functions:
  - Constants: `SWARM64K_MAX`, `SWARM64K_MAX_FACTIONS`
  - Bit-packing: `packProbeWord`, `unpackProbeWord`
  - Pool & quota lifecycle: `createSwarm64kPool`, `getFactionSlotQuota`, `spawnSwarm64kProbe`, `killSwarm64kProbe`
  - Day/night terminator & solar trim: `computeSunVector`, `isPointNightside`, `applyNightsideSolarTrim`

> **Naming note**: The task brief referred conceptually to a per-hive quota helper as `computePerHiveQuota`. The exact exported symbol name in `src/sim/swarm64k.js` is `getFactionSlotQuota`. Implementations built to this specification MUST export `getFactionSlotQuota`.

---

## 1. Platform and Module Constants

All functions operate in standard ECMAScript (ES modules, IEEE-754 double-precision numbers, standard TypedArrays).

### Exported Constants
- `SWARM64K_MAX`: integer `65535`. Maximum number of simultaneously live probes in a pool. Live probe indices occupy unsigned 16-bit integers `0` through `65534` inclusive.
- `SWARM64K_MAX_FACTIONS`: integer `16`. Maximum number of distinct factions (`0` through `15` inclusive).

### External Domain Constants (from `m25.js`)
- Null probe sentinel (`M25_NULL_PROBE`): integer `65535` (hexadecimal `0xFFFF`). Returned when a probe cannot be spawned.
- Flow grid dimensions: width `64` (`M25_FLOW_W`), height `48` (`M25_FLOW_H`), total cell count `3072` (`M25_FLOW_CELLS = 64 * 48`).

---

## 2. 32-Bit Packed Probe Word (`P1` Layout)

Each probe carries a compact unsigned 32-bit metadata word with zero spare bits (all 32 bits assigned, bit 0 = least significant bit, bit 31 = most significant bit).

### Bit Allocation (LSB to MSB)
- **Bits 0–2** (3 bits, width 3, shift 0, mask 7): `role` — integer in `0..7` (0–5 standard probe roles, 6 avatar, 7 cluster glyph).
- **Bits 3–5** (3 bits, width 3, shift 3, mask 7): `tier` — integer in `0..7` (typically `0..4`).
- **Bits 6–9** (4 bits, width 4, shift 6, mask 15): `faction` — integer in `0..15`.
- **Bits 10–13** (4 bits, width 4, shift 10, mask 15): `state` — integer in `0..15`.
- **Bits 14–15** (2 bits, width 2, shift 14, mask 3): `ecotype` — integer in `0..3`.
- **Bits 16–18** (3 bits, width 3, shift 16, mask 7): `cargo` — integer in `0..7`.
- **Bits 19–22** (4 bits, width 4, shift 19, mask 15): `repMorph` — integer in `0..15`.
- **Bit 23** (1 bit, shift 23): `airborne` — flag (`0` or `1`).
- **Bit 24** (1 bit, shift 24): `marine` — flag (`0` or `1`).
- **Bit 25** (1 bit, shift 25): `plasmid` — flag (`0` or `1`).
- **Bit 26** (1 bit, shift 26): `phage` — flag (`0` or `1`).
- **Bit 27** (1 bit, shift 27): `isChain` — flag (`0` or `1`).
- **Bits 28–31** (4 bits, width 4, shift 28, mask 15): `heading16` — integer in `0..15` (22.5-degree heading steps when velocity is zero).

---

### 2.1 `packProbeWord(role, tier, faction, state, ecotype, cargo, repMorph, airborne, marine, plasmid, phage, isChain, heading16)`

**Signature**: 13 positional parameters in the exact order listed above.

**Behavior**:
1. For each multi-bit integer field (`role`, `tier`, `faction`, `state`, `ecotype`, `cargo`, `repMorph`, `heading16`), coerce to a 32-bit integer and keep only its lowest `width` bits (i.e., modulo `2^width` via bitwise masking with `2^width - 1`). Out-of-range positive or negative numbers wrap via two's-complement bit masking; `undefined`, `null`, and `NaN` produce `0`.
2. For each 1-bit flag field (`airborne`, `marine`, `plasmid`, `phage`, `isChain`), evaluate ECMAScript truthiness: any truthy value contributes `1` at its bit position; any falsy value (`false`, `0`, `null`, `undefined`, `NaN`, `""`) contributes `0`.
3. Shift each field left by its assigned bit offset and combine all 13 fields with bitwise OR.
4. Convert the resulting 32-bit bit pattern to an **unsigned** 32-bit integer in `[0, 4294967295]` (never negative, even when bit 31 is set).

**Return value**: Non-negative integer Number in `[0, 4294967295]`.

**Concrete Examples**:
- All zeros `(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)` -> `0`.
- `(5, 3, 12, 9, 2, 6, 11, 1, 0, 1, 0, 1, 15)` -> `4208895773` (hex `0xFADEA71D`).
- High bit unsigned check `(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8)` -> `2147483648` (hex `0x80000000`, positive).
- Wrapping and truthiness `(8, 9, -1, 16, 4, 8, 17, "yes", false, 2, 0, true, 16)` -> `176686024` (hex `0x0A8803C8`), because `role` wraps to `0`, `tier` to `1`, `faction` to `15`, `state` to `0`, `ecotype` to `0`, `cargo` to `0`, `repMorph` to `1`, `heading16` to `0`, and `airborne`, `plasmid`, `isChain` evaluate to `1`.

---

### 2.2 `unpackProbeWord(w)`

**Signature**: 1 parameter `w` (a 32-bit integer word).

**Behavior**:
Extracts each of the 13 fields from `w` using unsigned bit shifting and masking according to the `P1` bit layout above.

**Return value**: A plain object with exactly these 13 own properties, all non-negative integers:
- `role` (`0..7`)
- `tier` (`0..7`)
- `faction` (`0..15`)
- `state` (`0..15`)
- `ecotype` (`0..3`)
- `cargo` (`0..7`)
- `repMorph` (`0..15`)
- `airborne` (`0` or `1`, numeric — not boolean)
- `marine` (`0` or `1`, numeric — not boolean)
- `plasmid` (`0` or `1`, numeric — not boolean)
- `phage` (`0` or `1`, numeric — not boolean)
- `isChain` (`0` or `1`, numeric — not boolean)
- `heading16` (`0..15`)

**Edge Cases**:
- If `w` is a signed negative 32-bit integer (e.g., `-1`), unsigned right shift treats it as `0xFFFFFFFF` (`4294967295`), returning maximum values for every field (`role: 7`, `tier: 7`, `faction: 15`, `state: 15`, `ecotype: 3`, `cargo: 7`, `repMorph: 15`, all five flags `1`, `heading16: 15`).
- Round-trip: for any 32-bit unsigned integer `w`, re-packing the 13 properties returned by `unpackProbeWord(w)` produces `w`.

**Concrete Examples**:
- `unpackProbeWord(0)` -> `{ role: 0, tier: 0, faction: 0, state: 0, ecotype: 0, cargo: 0, repMorph: 0, airborne: 0, marine: 0, plasmid: 0, phage: 0, isChain: 0, heading16: 0 }`.
- `unpackProbeWord(4208895773)` -> `{ role: 5, tier: 3, faction: 12, state: 9, ecotype: 2, cargo: 6, repMorph: 11, airborne: 1, marine: 0, plasmid: 1, phage: 0, isChain: 1, heading16: 15 }`.
- `unpackProbeWord(2147483648)` -> all fields `0` except `heading16: 8`.

---

## 3. Swarm64k Pool State and Lifecycle

### 3.1 `createSwarm64kPool()`

**Signature**: 0 parameters.

**Behavior**:
Allocates and returns a new pool state object configured for `N = 65535` probes, `F = 16` factions, and `C = 3072` flow-grid cells.

**Return Shape and Initial Values**:
- `maxProbes`: `65535`
- `activeCount`: `0`
- `highWater`: `0`
- `freeTop`: `65535`
- `freeStack`: `Uint16Array` of length `65535`, initialized in descending order such that element `i` equals `65534 - i` (so `freeStack[0] = 65534` and `freeStack[65534] = 0`). Popping from index `freeTop - 1` yields slot `0` first, then `1`, `2`, ..., up to `65534`.
- `vboFloat`: `Float32Array` of length `262140` (`65535 * 4`), zero-initialized. Stores 4 floats per probe (`[px, py, vx, vy]`, or `[px, py, alt, phase]` for airborne/chain probes).
- `vboPacked`: `Uint32Array` of length `65535`, zero-initialized.
- `alive`: `Uint8Array` of length `65535`, zero-initialized (`0` = inactive, `1` = active).
- `hp`: `Float32Array` of length `65535`, zero-initialized.
- `goalSlot`: `Uint8Array` of length `65535`, zero-initialized.
- `probeCell`: `Uint16Array` of length `65535`, zero-initialized.
- `factionCounts`: `Int32Array` of length `16`, zero-initialized.
- `lineageOfFaction`: `Uint8Array` of length `16`, zero-initialized.
- `activeHives`: `1`
- `cellFactionCounts`: `Int32Array` of length `49152` (`3072 * 16`), zero-initialized.
- `cellTotalCounts`: `Int32Array` of length `3072`, zero-initialized.
- `cellGradX`: `Float32Array` of length `3072`, zero-initialized.
- `cellGradY`: `Float32Array` of length `3072`, zero-initialized.
- `cellCasualtyQuota`: `Uint16Array` of length `49152` (`3072 * 16`), zero-initialized.
- `contestedCells`: `Uint16Array` of length `3072`, zero-initialized.
- `contestedCount`: `0`
- `halfRateParity`: `false`
- `tick`: `0`
- `renderStride`: `1`
- `lastIntegrateMs`: `0`
- `lastCombatMs`: `0`
- `lastDecisionMs`: `0`
- `totalCasualties`: `0`

---

### 3.2 `getFactionSlotQuota(pool)`

**Signature**: 1 parameter `pool` (pool object containing `activeHives` and `maxProbes`).

**Behavior**:
Computes the guaranteed per-hive slot quota as an integer:
- Let `hives = pool.activeHives` if `pool.activeHives > 0`, otherwise `1`.
- Return the 32-bit integer truncation toward zero of `pool.maxProbes / hives` (for non-negative `maxProbes` and positive `hives`, this is $\lfloor \text{maxProbes} / \text{hives} \rfloor$).

**Concrete Examples** (with `maxProbes = 65535`):
- `activeHives = 1` -> `65535`
- `activeHives = 0` -> `65535`
- `activeHives = -5` -> `65535`
- `activeHives = 2` -> `32767`
- `activeHives = 3` -> `21845`
- `activeHives = 4` -> `16383`
- `activeHives = 16` -> `4095`

---

### 3.3 `spawnSwarm64kProbe(pool, px, py, faction, role = 0, tier = 0, goalIdx = 0)`

**Signature**: 7 parameters: `pool`, `px`, `py`, `faction`, and optional `role` (default `0`), `tier` (default `0`), `goalIdx` (default `0`).

**Order of Operations**:
1. **Global pool exhaustion check**: If `pool.freeTop <= 0`, return `65535` (`M25_NULL_PROBE`) immediately without modifying `pool`.
2. **Faction normalization**: Let `fac = faction & 15` (lowest 4 bits, integer in `0..15`).
3. **Multi-hive anti-starvation reserve check**:
   - Compute `quota = getFactionSlotQuota(pool)`.
   - Only when `pool.activeHives > 1` AND `pool.factionCounts[fac] >= quota`:
     - Let `neededOther = (pool.activeHives - 1) * quota`.
     - Let `usedOther = pool.activeCount - pool.factionCounts[fac]`.
     - Let `reserveOther = neededOther - usedOther` if `neededOther > usedOther`, else `0`.
     - If `pool.freeTop <= reserveOther`, deny the spawn and return `65535` (`M25_NULL_PROBE`) without modifying `pool`.
     - Otherwise (`pool.freeTop > reserveOther`), allow borrowing a spare global slot.
   - Note: When `pool.activeHives <= 1`, no reserve check is applied.
4. **Slot allocation and state writes**:
   - Decrement `pool.freeTop` by `1`, and let `idx = pool.freeStack[pool.freeTop]`.
   - Set `pool.alive[idx] = 1`.
   - Set `pool.hp[idx] = 10 + tier * 6` (computed from the unmasked `tier` argument, stored as a 32-bit float in `pool.hp`).
   - Set `pool.goalSlot[idx] = goalIdx & 63` (lowest 6 bits, `0..63`).
   - Write 4 floats at `off = idx * 4`: `vboFloat[off] = px`, `vboFloat[off + 1] = py`, `vboFloat[off + 2] = 0`, `vboFloat[off + 3] = 0`.
   - Write `pool.vboPacked[idx] = packProbeWord(role, tier, fac, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)`.
   - Increment `pool.factionCounts[fac]` by `1`.
   - Increment `pool.activeCount` by `1`.
   - If `idx + 1 > pool.highWater`, set `pool.highWater = idx + 1`.
   - Return `idx`.

**Edge Cases & Concrete Examples**:
- Fresh pool (`activeHives = 1`): first call `spawnSwarm64kProbe(pool, 0.25, -0.5, 2, 1, 3, 70)` returns `0`; `alive[0] === 1`, `hp[0] === 28`, `goalSlot[0] === 6` (`70 & 63`), `vboFloat[0..3] === [0.25, -0.5, 0, 0]`, `factionCounts[2] === 1`, `activeCount === 1`, `highWater === 1`, `freeTop === 65534`.
- Faction wrapping: `faction = 18` maps to `fac = 2` (`18 & 15`).
- Two-hive remainder borrowing: with `maxProbes = 65535` and `activeHives = 2`, `quota = 32767`. Faction 0 can spawn `32767` probes under its own quota, plus `1` spare remainder slot (because `65535 - 2 * 32767 = 1`, leaving `freeTop = 32767 == reserveOther`), for a total of `32768`. Its 32769th spawn attempt returns `65535` (`M25_NULL_PROBE`). Faction 1 can still spawn all `32767` of its guaranteed probes.
- Small custom pool example: if `maxProbes = 4`, `activeHives = 2`, `freeTop = 4`, `quota = 2`: Faction 0 spawns slots `0` and `1` (`freeTop = 2`, `reserveOther = 2`). A 3rd spawn for Faction 0 sees `freeTop (2) <= reserveOther (2)` and returns `65535`. Faction 1 can then spawn slots `2` and `3`.

---

### 3.4 `killSwarm64kProbe(pool, idx)`

**Signature**: 2 parameters: `pool`, `idx`.

**Order of Operations**:
1. **Validity and liveness check**: If `idx >= pool.maxProbes` OR `!pool.alive[idx]` (which is also true for negative indices, `NaN`, or already-dead slots), return `false` without modifying `pool`.
2. **Deallocation**:
   - Set `pool.alive[idx] = 0`.
   - Extract faction from the slot's packed word: `fac = (pool.vboPacked[idx] >>> 6) & 15`.
   - If `pool.factionCounts[fac] > 0`, decrement `pool.factionCounts[fac]` by `1` (clamped at 0; never goes negative).
   - Decrement `pool.activeCount` by `1`.
   - Push `idx` back onto the free stack: set `pool.freeStack[pool.freeTop] = idx`, then increment `pool.freeTop` by `1`.
   - Return `true`.

**Invariants & Edge Cases**:
- `pool.highWater` is NOT reduced when a probe is killed.
- `vboFloat`, `vboPacked`, `hp`, `goalSlot`, and `probeCell` at `idx` are NOT zeroed on kill (they are overwritten on next spawn into `idx`).
- Double-killing the same `idx` returns `false` on the second call and leaves `activeCount`, `factionCounts`, and `freeTop` unchanged.
- Killing `65535` (`M25_NULL_PROBE`) or `-1` returns `false`.
- LIFO reuse: after spawning `0`, `1`, `2` and killing `1`, the next `spawnSwarm64kProbe` returns `1`.

---

## 4. Rotating Day/Night Terminator and Solar Trim

### 4.1 `computeSunVector(totalTimeSec, reducedMotion = false, tidallyLocked = false)`

**Signature**: 3 parameters: `totalTimeSec` (number, elapsed time in seconds), optional `reducedMotion` (default `false`), optional `tidallyLocked` (default `false`).

**Mathematical Definition**:
- Axial tilt constant: $\theta = 0.28\text{ rad}$ ($\approx 16.04^\circ$).
- Orbital phase angle $\alpha$ (in radians):
  - If `reducedMotion` is truthy OR `tidallyLocked` is truthy: $\alpha = 0.45$.
  - Otherwise: $\alpha = \frac{\text{totalTimeSec}}{360.0} \cdot 2\pi$ (one complete revolution every `360.0` seconds).
- Unit direction vector components:
  - $x = \cos(0.28)\cos(\alpha)$
  - $y = \sin(0.28)$
  - $z = \cos(0.28)\sin(\alpha)$

**Return value**: Plain object `{ x, y, z, angle }` where `angle` equals $\alpha$.

**Properties & Concrete Examples**:
- Unit length: $x^2 + y^2 + z^2 = 1$ (up to IEEE-754 floating-point precision).
- `computeSunVector(0)` -> `angle = 0`, `x = cos(0.28) ≈ 0.9610554383107709`, `y = sin(0.28) ≈ 0.27635564856411376`, `z = 0`.
- `computeSunVector(90)` -> `angle = pi/2 ≈ 1.5707963267948966`, `x ≈ 0`, `y ≈ 0.27635564856411376`, `z ≈ 0.9610554383107709`.
- `computeSunVector(180, true, false)` and `computeSunVector(999, false, true)` -> both return `angle = 0.45`, `x = cos(0.28)*cos(0.45) ≈ 0.8653800059260292`, `y = sin(0.28) ≈ 0.27635564856411376`, `z = cos(0.28)*sin(0.45) ≈ 0.4180259029760542`.

---

### 4.2 `isPointNightside(wx, wy, sunVec)`

**Signature**: 3 parameters: `wx` (world X coordinate), `wy` (world Y coordinate), `sunVec` (object with numeric properties `x`, `y`, `z`).

**Mathematical Definition**:
- Map `(wx, wy)` to spherical coordinates:
  - Longitude: $\lambda = \text{wx} \cdot \pi$
  - Latitude: $\phi = \text{wy} \cdot \frac{0.44\pi}{0.85}$
- Unit surface normal at $(\lambda, \phi)$:
  - $n_x = \cos(\phi)\sin(\lambda)$
  - $n_y = \sin(\phi)$
  - $n_z = \cos(\phi)\cos(\lambda)$
- Illumination dot product:
  - $d = n_x \cdot \text{sunVec.x} + n_y \cdot \text{sunVec.y} + n_z \cdot \text{sunVec.z}$

**Return value**: Boolean `true` if $d < 0.0$; `false` if $d \ge 0.0$.

**Edge Cases & Concrete Examples**:
- Exact terminator ($d = 0.0$) returns `false` (dayside / illuminated).
- With `sunVec = { x: 1, y: 0, z: 0 }`:
  - `isPointNightside(0.5, 0, sunVec)`: $\lambda = \pi/2, \phi = 0 \implies d = 1.0 \implies$ `false`.
  - `isPointNightside(-0.5, 0, sunVec)`: $\lambda = -\pi/2, \phi = 0 \implies d = -1.0 \implies$ `true`.
  - `isPointNightside(0, 0, sunVec)`: $\lambda = 0, \phi = 0 \implies d = 0.0 \implies$ `false`.

---

### 4.3 `applyNightsideSolarTrim(baseEnergyIn, isNight, nightImmune = false)`

**Signature**: 3 parameters: `baseEnergyIn` (number, baseline energy rate in E/s), `isNight` (boolean/truthy flag), optional `nightImmune` (default `false`).

**Behavior**:
1. If `!isNight` OR `nightImmune` is truthy: return `baseEnergyIn` unchanged (no scaling and no minimum-floor clamping).
2. Otherwise (`isNight` is truthy AND `nightImmune` is falsy):
   - Compute `trimmed = baseEnergyIn * 0.75` (-25% nightside solar reduction).
   - Clamp to a strict minimum baseline of `1.0`: return `1.0` if `trimmed < 1.0`, else `trimmed`.

**Concrete Examples**:
- `applyNightsideSolarTrim(10.0, true, false)` -> `7.5`
- `applyNightsideSolarTrim(1.2, true, false)` -> `1.0` (since `1.2 * 0.75 = 0.9 < 1.0`)
- `applyNightsideSolarTrim(0.5, true, false)` -> `1.0` (since `0.5 * 0.75 = 0.375 < 1.0`)
- `applyNightsideSolarTrim(0.0, true, false)` -> `1.0`
- `applyNightsideSolarTrim(0.5, false, false)` -> `0.5` (dayside: unchanged, not clamped up to `1.0`)
- `applyNightsideSolarTrim(0.5, true, true)` -> `0.5` (night-immune: unchanged, not clamped up to `1.0`)
- `applyNightsideSolarTrim(4.0, false)` -> `4.0`
