# Behavior Specification: `m25_coop_avatar.js`

- **Module path:** `src/sim/m25_coop_avatar.js`
- **Format:** ES Module (`.js`), zero circular imports, zero per-tick hot-loop garbage-collection allocations.
- **Purpose:** Implements pure decision, state-transition, and finite-mass conservation routines for Phase A.5 (M2.5) Wave A5.1: cooperative multi-probe replication (`R48`), contextual hivemind avatars (`R49`), phage sabotage and faction-wide CRISPR immunity (`R53`), orbital bolide impacts and dormant precursor signal spire decoding (`R69`), stigmergic inter-hive truce frontiers (`R71`), geo-engineering seismic quakes and storm steering (`R90`), plus the `S1`–`S12` strain supplement card catalog.

---

## 1. Imported Dependencies (`./m25.js`)

The module imports the following constants and coordinate helper from `./m25.js`:

- `M25_FLOW_W` = `64` (flow-field grid width in cells).
- `M25_FLOW_H` = `48` (flow-field grid height in cells).
- `M25_FLOW_CELLS` = `3072` (`64 * 48`).
- `M25_SEA_LEVEL` = `-0.02` (elevation threshold below which terrain is ocean).
- `M25_QUARRY_FLOOR_MIN` = `-0.015` (minimum allowed crater/quarry floor elevation, strictly above sea level).
- `worldToFlowCell(wx, wy)`:
  - Wraps horizontal world coordinate `wx` periodically into `[0, 1)`: let `nx0 = (wx + 1.0) * 0.5`, then `nx = nx0 - floor(nx0)`.
  - Computes integer column `gx = clamp(trunc(nx * 64), 0, 63)`.
  - Clamps vertical world coordinate `wy` via `ny = clamp((wy + 0.85) / 1.70, 0, 0.999999)`.
  - Computes integer row `gy = clamp(trunc(ny * 48), 0, 47)`.
  - Returns cell index `gy * 64 + gx` in `[0, 3071]`.

---

## 2. Exported Constants and Frozen Catalogs

### 2.1 Cooperative Assembly Slot Constants

- `ASM_SLOTS_PER_FAC` = `16`
- `ASM_FREE` = `0`
- `ASM_GATHER` = `1`
- `ASM_ASSEMBLE` = `2`
- `ASM_SEED` = `3`

### 2.2 `AVATAR_ASPECTS`

An `Object.freeze`-frozen array of 5 aspect descriptor objects, ordered by index `0` through `4`. Each object contains exact keys `id` (string), `name` (string), `exhWeight` (number), `bAV` (number), and `energyMult` (number):

- Index `0`: `id` = `"quarry_sovereign"`, `name` = `"Quarry Sovereign"`, `exhWeight` = `0.80`, `bAV` = `0.10`, `energyMult` = `1.0`.
- Index `1`: `id` = `"vanguard_monolith"`, `name` = `"Vanguard Monolith"`, `exhWeight` = `1.60`, `bAV` = `0.15`, `energyMult` = `3.0`.
- Index `2`: `id` = `"wayfinder_engine"`, `name` = `"Wayfinder Engine"`, `exhWeight` = `0.80`, `bAV` = `0.10`, `energyMult` = `1.0`.
- Index `3`: `id` = `"nexus_loom"`, `name` = `"Nexus Loom"`, `exhWeight` = `1.00`, `bAV` = `0.10`, `energyMult` = `1.0`.
- Index `4`: `id` = `"oracle_catalyst"`, `name` = `"Oracle Catalyst"`, `exhWeight` = `0.60`, `bAV` = `0.10`, `energyMult` = `1.0`.

### 2.3 `M25_STRAIN_CARDS`

An `Object.freeze`-frozen array of 12 strain supplement card objects ordered `S1` through `S12` (indices `0` through `11`). Every object has `id`, `name`, `wave`, plus the exact card-specific properties listed below:

- Index `0`: `id` `"S1"`, `name` `"Conjugation Pilus"`, `wave` `"A5.1"`, `plasmidProbAdd` `0.10`, `plasmidTtlMult` `0.85`.
- Index `1`: `id` `"S2"`, `name` `"Stable Episome"`, `wave` `"A5.1"`, `plasmidTtlMult` `1.40`, `plasmidMaxTransfers` `2`.
- Index `2`: `id` `"S3"`, `name` `"Horizontal Archive"`, `wave` `"A5.1"`, `fixationCarriers` `24`, `volatileDecayMult` `1.20`.
- Index `3`: `id` `"S4"`, `name` `"Restriction Enzymes"`, `wave` `"A5.1"`, `delProbMult` `0.50`, `benProbAdd` `-0.05`.
- Index `4`: `id` `"S5"`, `name` `"Thick Coat"`, `wave` `"A5.1"`, `sporeHullMult` `1.50`, `sporeWakeAddSec` `2.0`.
- Index `5`: `id` `"S6"`, `name` `"Germination Burst"`, `wave` `"A5.1"`, `sporeWakeSpeedBonus` `0.20`, `sporeWakeFidDelta` `-0.02`.
- Index `6`: `id` `"S7"`, `name` `"Lytic Payload"`, `wave` `"A5.1"`, `unlocksPhage` `true`, `aberrMult` `1.10`.
- Index `7`: `id` `"S8"`, `name` `"CRISPR Memory"`, `wave` `"A5.1"`, `phageTtlMult` `0.50`, `crisprSec` `240`, `capDelta` `-10`.
- Index `8`: `id` `"S9"`, `name` `"Anastomosis"`, `wave` `"A5.2"`, `myceliaFrag` `0.08`, `edgeUpkeepMult` `0.90`, `speedMult` `0.95`.
- Index `9`: `id` `"S10"`, `name` `"Sporangiophore"`, `wave` `"A5.3"`, `slingCountAdd` `4`, `slingCdSec` `45`, `minChainLinks` `112`.
- Index `10`: `id` `"S11"`, `name` `"Tensile Lattice"`, `wave` `"A5.3"`, `retractBothHalves` `true`, `chainUpkeepMult` `1.20`.
- Index `11`: `id` `"S12"`, `name` `"Stigmergic Bloom"`, `wave` `"A5.3"`, `conversionDeposit` `8`, `shelterGainMult` `0.75`.

---

## 3. Exported Functions

All tick durations assume a 10 Hz simulation step (10 ticks per second). Bitwise integer coercions use standard JavaScript 32-bit semantics (`x | 0` for signed 32-bit truncation, `x >>> 0` for unsigned 32-bit coercion, `x & mask` for bit-masking).

---

### 3.1 `getHelpersNeeded(tier, isDirector = false, isAvatar = false)`

Computes the number of helper probes required to open a cooperative assembly.

- **Rules (in strict precedence order):**
  1. If `isAvatar` is truthy, return `10`.
  2. Otherwise, if `isDirector` is truthy, return `5`.
  3. Otherwise, truncate `tier` to a 32-bit signed integer (`tier | 0`), subtract `1`, and clamp the result to the closed interval `[0, 4]`.
- **Edge cases:**
  - `isAvatar = true` overrides `isDirector = true` and `tier`.
  - Non-positive or `NaN`/`undefined` `tier` truncates to `0`, subtracts `1` to `-1`, and clamps to `0`.
  - `tier >= 5` clamps to `4`.
- **Examples:**
  1. `getHelpersNeeded(1)` -> `0`.
  2. `getHelpersNeeded(3, false, false)` -> `2`.
  3. `getHelpersNeeded(2, true, false)` -> `5`; `getHelpersNeeded(2, true, true)` -> `10`.

---

### 3.2 `initM25CoopState(maxFactions = 16)`

Allocates and initializes the Structure-of-Arrays (SoA) cooperative, avatar, phage, spire, truce, and geo-engineering state object.

- **Derived size:** `totalSlots = maxFactions * 16`.
- **Return shape:** Plain object with the following exact properties and initial values:
  - **Cooperative Assembly Pool:**
    - `asmCell`: `Uint16Array(totalSlots)` (all `0`)
    - `asmState`: `Uint8Array(totalSlots)` (all `0`, i.e., `ASM_FREE`)
    - `asmTier`: `Uint8Array(totalSlots)` (all `0`)
    - `asmNeed`: `Uint8Array(totalSlots)` (all `0`)
    - `asmHave`: `Uint8Array(totalSlots)` (all `0`)
    - `asmPosture`: `Uint8Array(totalSlots)` (all `0`; `0` = Conservative, `1` = Measured, `2` = Bold)
    - `asmProgress`: `Uint32Array(totalSlots)` (all `0`)
    - `asmWork`: `Uint32Array(totalSlots)` (all `0`)
    - `asmDeadline`: `Uint32Array(totalSlots)` (all `0`)
    - `asmEscrow`: `Uint32Array(totalSlots * 4)` (all `0`)
    - `asmKappaMin`: `Uint16Array(totalSlots)` (all `0`)
    - `asmHasArchitect`: `Uint8Array(totalSlots)` (all `0`)
    - `facLogicalCarry`: `Float32Array(maxFactions)` (all `0`)
    - `facSeedCount`: `Uint8Array(maxFactions)` (all `0`)
  - **Avatar SoA:**
    - `avAlive`: `Uint8Array(maxFactions)` (all `0`)
    - `avAspect`: `Uint8Array(maxFactions)` (all `0`)
    - `avStance`: `Uint8Array(maxFactions)` (all `0`; `0` = Anchor, `1` = Patrol, `2` = Follow)
    - `avMemLock`: `Uint8Array(maxFactions)` (all `0`)
    - `avCell`: `Uint16Array(maxFactions)` (all `0`)
    - `avBornTick`: `Uint32Array(maxFactions)` (all `0`)
    - `avCooldownUntil`: `Uint32Array(maxFactions)` (all `0`)
    - `avImprintRaw`: `Float32Array(maxFactions * 5)` (all `0`)
  - **Phage & CRISPR Immunity:**
    - `phageCdUntil`: `Uint32Array(maxFactions)` (all `0`)
    - `crisprUntil`: `Uint32Array(maxFactions)` (all `0`)
    - `phageWindowCount`: `Uint8Array(maxFactions)` (all `0`)
  - **Precursor Signal Spire & Bolides:**
    - `spireCell`: `0`
    - `spireProgress`: `0`
    - `spireDecodedBy`: `-1`
    - `spireRelicGranted`: `false`
    - `bolideCount`: `0`
  - **Stigmergic Inter-Hive Ecology:**
    - `truceActive`: `Uint8Array(maxFactions)` (all `0`)
    - `truceHostileLock`: `Uint8Array(maxFactions)` (all `0`)
    - `apexCoalitionActive`: `false`
  - **Geo-Engineering (fixed-size arrays regardless of `maxFactions`):**
    - `riftQuakeWindow`: `Int16Array(64)` filled with `-1`
    - `stormSteerRefractUntil`: `Uint32Array(16)` (all `0`)
- **Examples:**
  1. `initM25CoopState()` -> `asmState.length === 256`, `asmEscrow.length === 1024`, `avImprintRaw.length === 80`, `riftQuakeWindow.length === 64` with every element `-1`, `spireDecodedBy === -1`, `spireRelicGranted === false`.
  2. `initM25CoopState(4)` -> `asmState.length === 64`, `avAlive.length === 4`, `avImprintRaw.length === 20`, `riftQuakeWindow.length === 64` (still 64), `stormSteerRefractUntil.length === 16` (still 16).

---

### 3.3 `openCooperativeAssembly(coop, faction, cell, tier, posture, curTick, escrowMu = 1000, kappaQ = 0, isDirector = false, isAvatar = false)`

Opens a cooperative assembly slot for a faction at a given spatial flow cell.

- **Order of operations:**
  1. Compute faction index `f = faction & 15` and slot base `base = f * 16`.
  2. Scan all 16 slots `idx = base + s` for `s = 0` through `15`:
     - If `coop.asmState[idx] === 0` (`ASM_FREE`) and no free slot has been recorded yet, record `freeSlot = idx`.
     - Else if `coop.asmState[idx] !== 0` and `coop.asmCell[idx] === cell`, immediately return `-1` without modifying any state (at most one non-free assembly or seed per cell per faction).
     - Note: scanning continues across all 16 slots even after finding a `freeSlot`, so a duplicate cell in a higher slot still causes rejection.
  3. If no free slot was found, return `-1`.
  4. Compute `need = getHelpersNeeded(tier, isDirector, isAvatar)`.
  5. Write slot `freeSlot`:
     - `asmCell[freeSlot] = cell`
     - `asmState[freeSlot] = (need === 0) ? 2 : 1` (`ASM_ASSEMBLE` if no helpers needed, else `ASM_GATHER`)
     - `asmTier[freeSlot] = tier & 7`
     - `asmNeed[freeSlot] = need`
     - `asmHave[freeSlot] = 0`
     - `asmPosture[freeSlot] = posture & 3`
     - `asmProgress[freeSlot] = 0`
     - `asmWork[freeSlot] = 1000 * max(1, tier)`
     - `asmDeadline[freeSlot] = curTick + 200 + 100 * max(1, tier)`
     - `asmEscrow[freeSlot * 4] = escrowMu >>> 0` (the other 3 sub-entries of the 4-element stride are left unchanged)
     - `asmKappaMin[freeSlot] = kappaQ & 0xFFFF`
     - `asmHasArchitect[freeSlot] = 0`
  6. Return `freeSlot`.
- **Examples:**
  1. Fresh `coop`, `openCooperativeAssembly(coop, 1, 500, 3, 1, 1000, 2500, 120, false, false)` -> returns `16` (`1 * 16 + 0`); `asmState[16] === 1`, `asmNeed[16] === 2`, `asmWork[16] === 3000`, `asmDeadline[16] === 1500`, `asmEscrow[64] === 2500`, `asmKappaMin[16] === 120`.
  2. Calling again for faction `1`, cell `500` while slot `16` is non-free -> returns `-1` and leaves slot `17` untouched.
  3. Fresh `coop`, `openCooperativeAssembly(coop, 0, 42, 1, 0, 500)` -> returns `0`; `need = 0`, so `asmState[0] === 2` (`ASM_ASSEMBLE`), `asmWork[0] === 1000`, `asmDeadline[0] === 800`, `asmEscrow[0] === 1000`.

---

### 3.4 `contributeAssemblyHelper(coop, slotIdx, logicalMult = 1, isArchitect = false)`

Contributes logical helper count to an assembly slot currently in `ASM_GATHER` state.

- **Order of operations:**
  1. If `slotIdx < 0` or `coop.asmState[slotIdx] !== 1` (`ASM_GATHER`), return `0` without mutation.
  2. Read `need = coop.asmNeed[slotIdx]` and `have = coop.asmHave[slotIdx]`. If `have >= need`, return `0`.
  3. Compute base contribution `contrib = max(1, floor(logicalMult))`.
  4. If `isArchitect` is truthy and `coop.asmHasArchitect[slotIdx] === 0`:
     - Set `contrib = max(contrib, 2)`.
     - Set `coop.asmHasArchitect[slotIdx] = 1`.
  5. Clamp added helpers: `add = min(contrib, need - have)`.
  6. Update `coop.asmHave[slotIdx] = have + add`.
  7. If `coop.asmHave[slotIdx] >= need`, set `coop.asmState[slotIdx] = 2` (`ASM_ASSEMBLE`).
  8. Return `add`.
- **Edge cases:**
  - A second architect contributing to the same slot does not get the minimum-2 boost because `asmHasArchitect[slotIdx]` is already `1`.
  - Fractional or sub-1 `logicalMult` (e.g., `0.5` or `0`) still contributes at least `1`.
  - Over-contributing is clamped to `need - have`; the return value is the clamped `add`.
- **Examples:**
  1. Slot `0` in `ASM_GATHER` with `need = 3`, `have = 0`, `asmHasArchitect = 0`: `contributeAssemblyHelper(coop, 0, 1, true)` -> returns `2`; `asmHave[0] === 2`, `asmHasArchitect[0] === 1`, `asmState[0] === 1`.
  2. Continuing from Example 1: `contributeAssemblyHelper(coop, 0, 1, true)` -> second architect gets no boost, `contrib = 1`, `add = 1`; returns `1`; `asmHave[0] === 3`, `asmState[0] === 2` (`ASM_ASSEMBLE`).
  3. Continuing from Example 2: `contributeAssemblyHelper(coop, 0, 5, false)` -> state is no longer `ASM_GATHER`, returns `0`.

---

### 3.5 `resolveAssemblyTimeout(coop, slotIdx, curTick)`

Resolves a gathering assembly slot when its deadline is reached.

- **Order of operations:**
  1. Compute faction index `f = trunc(slotIdx / 16)`.
  2. If `coop.asmState[slotIdx] !== 1` (`ASM_GATHER`) or `curTick < coop.asmDeadline[slotIdx]`, mutate nothing and return `{ action: 'none', fidelityDelta: 0 }`.
  3. Read `posture = coop.asmPosture[slotIdx]`, `need = coop.asmNeed[slotIdx]`, `have = coop.asmHave[slotIdx]`.
  4. **Conservative or Measured-under-half branch:** if `posture === 0`, or (`posture === 1` and `have < ceil(need / 2)`):
     - If `coop.facSeedCount[f] < 2`:
       - Set `coop.asmState[slotIdx] = 3` (`ASM_SEED`).
       - Set `coop.asmDeadline[slotIdx] = curTick + 1800`.
       - Increment `coop.facSeedCount[f]` by `1`.
       - Return `{ action: 'seed', fidelityDelta: 0 }`.
     - Otherwise (`facSeedCount[f] >= 2`):
       - Set `coop.asmState[slotIdx] = 0` (`ASM_FREE`).
       - Compute `refundMu = floor(coop.asmEscrow[slotIdx * 4] * 0.9)`.
       - Return `{ action: 'cancel_refund', fidelityDelta: 0, refundMu }`.
  5. **Measured-at-least-half branch:** else if `posture === 1`:
     - Set `coop.asmState[slotIdx] = 2` (`ASM_ASSEMBLE`).
     - Return `{ action: 'extend', fidelityDelta: 0 }`.
  6. **Bold branch** (any other posture value, e.g., `2` or `3`):
     - Set `coop.asmState[slotIdx] = 2` (`ASM_ASSEMBLE`).
     - Compute `fidLoss = -0.08 * (need - have) - (have === 0 ? 0.20 : 0)`.
     - Return `{ action: 'bold_solo', fidelityDelta: fidLoss }`.
- **Examples:**
  1. Slot `0` in `ASM_GATHER`, `deadline = 500`, `posture = 0`, `facSeedCount[0] = 0`: `resolveAssemblyTimeout(coop, 0, 499)` -> `{ action: 'none', fidelityDelta: 0 }`; `resolveAssemblyTimeout(coop, 0, 500)` -> `{ action: 'seed', fidelityDelta: 0 }` with `asmState[0] = 3`, `asmDeadline[0] = 2300`, `facSeedCount[0] = 1`.
  2. Same as above except `facSeedCount[0] = 2` and `asmEscrow[0] = 1005`: `resolveAssemblyTimeout(coop, 0, 500)` -> `{ action: 'cancel_refund', fidelityDelta: 0, refundMu: 904 }` with `asmState[0] = 0`.
  3. Slot `0` in `ASM_GATHER`, `deadline = 500`, `posture = 2` (Bold), `need = 4`, `have = 0`: `resolveAssemblyTimeout(coop, 0, 500)` -> `{ action: 'bold_solo', fidelityDelta: -0.52 }` (exact IEEE-754 value of `-0.08 * 4 - 0.20`) with `asmState[0] = 2`.
  4. Slot `0` in `ASM_GATHER`, `deadline = 500`, `posture = 1` (Measured), `need = 3`, `have = 2` (`ceil(3/2) = 2`, so `have >= 2`): `resolveAssemblyTimeout(coop, 0, 500)` -> `{ action: 'extend', fidelityDelta: 0 }` with `asmState[0] = 2`.

---

### 3.6 `scoreAvatarImprint(roleCounts6, subFracs5)`

Computes deterministic Q16 integer imprint scores across the 5 avatar aspects from a 6-element role count vector and a 5-element substrate fraction vector, and selects the winning aspect.

- **Inputs:**
  - `roleCounts6`: 6-element indexable collection for roles `0` = Collector, `1` = Explorer, `2` = Logistics, `3` = Soldier, `4` = Architect, `5` = Director. Falsy/missing elements are treated as `0`.
  - `subFracs5`: 5-element indexable collection for substrates `0` = vein/quarry, `1` = battlefield/wreck, `2` = frontier/strait, `3` = relay/conduit, `4` = storm/spire. Falsy/missing elements are treated as `0`.
- **Weight matrices:**
  - Role weight `W(a, c)` for aspect `a` in `0..4` and role `c` in `0..5`:
    - `a = 0` (Quarry Sovereign): `0.70, 0.05, 0.15, 0.00, 0.10, 0.00`
    - `a = 1` (Vanguard Monolith): `0.05, 0.10, 0.05, 0.70, 0.05, 0.05`
    - `a = 2` (Wayfinder Engine): `0.10, 0.65, 0.10, 0.05, 0.10, 0.00`
    - `a = 3` (Nexus Loom): `0.10, 0.05, 0.45, 0.05, 0.25, 0.10`
    - `a = 4` (Oracle Catalyst): `0.05, 0.05, 0.05, 0.05, 0.15, 0.65`
  - Substrate affinity `B(a, s)` for aspect `a` in `0..4` and substrate `s` in `0..4`:
    - `B(a, s) = 0.80` when `a === s`, and `0.05` when `a !== s`.
- **Mathematical rules:**
  1. Total probe count: $n = \sum_{c=0}^{5} \max(0, \text{roleCounts6}[c] \lor 0)$.
  2. Small-sample damping factor: $\text{damp} = \min(n, 8) / 8$.
  3. Allocate `scoresQ16 = new Int32Array(5)`. Initialize `bestIdx = 0`, `bestScore = -1`.
  4. For each aspect `a = 0` through `4`:
     - If $n > 0$: $r_a = \sum_{c=0}^{5} W(a, c) \cdot ((\text{roleCounts6}[c] \lor 0) / n)$; else $r_a = 0$.
     - Damped role score: $r' = \text{damp} \cdot r_a + (1 - \text{damp}) \cdot 0.2$.
     - Substrate score: $b_a = \sum_{s=0}^{4} B(a, s) \cdot (\text{subFracs5}[s] \lor 0)$.
     - Quantized Q16 score: $s_a = \text{Math.round}((0.70 \cdot r' + 0.30 \cdot b_a) \cdot 65536)$.
     - Store `scoresQ16[a] = sa`.
     - If `sa > bestScore` (strict inequality, so ties deterministically keep the lowest aspect index), set `bestScore = sa` and `bestIdx = a`.
  5. Return `{ aspectIdx: bestIdx, aspect: AVATAR_ASPECTS[bestIdx], scoresQ16 }`.
- **Examples:**
  1. `scoreAvatarImprint([0,0,0,0,0,0], [0,0,0,0,0])` -> `n = 0`, `damp = 0`, `r' = 0.2`, `ba = 0`, `sa = Math.round(0.14 * 65536) = 9175` for all 5 aspects; returns `aspectIdx = 0`, `aspect = AVATAR_ASPECTS[0]`, `scoresQ16 = Int32Array([9175, 9175, 9175, 9175, 9175])`.
  2. `scoreAvatarImprint([0,0,0,10,0,0], [0,1,0,0,0])` -> `n = 10`, `damp = 1`; `scoresQ16 = Int32Array([983, 47841, 3277, 3277, 3277])`; returns `aspectIdx = 1` (`vanguard_monolith`).
  3. `scoreAvatarImprint([0,0,0,0,0,4], [0,0,0,0,1])` -> `n = 4`, `damp = 0.5`; for aspect 4, `r' = 0.425`, `ba = 0.80`, `sa = Math.round(0.5375 * 65536) = 35226`; returns `aspectIdx = 4` (`oracle_catalyst`).

---

### 3.7 `getAvatarMemoryLock(tier)`

Returns the probe memory-lock cost of an active avatar for a given tier.

- **Formula:** `min(50, 35 + 5 * max(0, (tier | 0) - 1))`.
- **Examples:**
  1. `getAvatarMemoryLock(1)` -> `35`.
  2. `getAvatarMemoryLock(3)` -> `45`.
  3. `getAvatarMemoryLock(5)` -> `50` (clamped at `50`); `getAvatarMemoryLock(0)` -> `35`.

---

### 3.8 `reabsorbAvatar(coop, faction, curTick, forcedByGambleLoss = false)`

Reabsorbs a faction's active avatar, clearing its alive flag and memory lock, and optionally crediting persistent raw imprint bonus.

- **Order of operations:**
  1. Compute `f = faction & 15`.
  2. If `!coop.avAlive[f]`, mutate nothing and return `{ reabsorbed: false, imprintGain: 0 }`.
  3. Read `aspect = coop.avAspect[f]`.
  4. Compute active duration in seconds: `activeSec = max(0, (curTick - coop.avBornTick[f]) / 10)`.
  5. Clear `coop.avAlive[f] = 0` and `coop.avMemLock[f] = 0`.
  6. If `forcedByGambleLoss` is truthy or `activeSec < 60`, return `{ reabsorbed: true, imprintGain: 0 }` (anti-farming and over-cap gamble-loss rule).
  7. Compute `gain = 0.02 * min(5, floor(activeSec / 60))` (ranges from `0.02` at 60 s up to `0.10` at 300+ s).
  8. Let `off = f * 5 + aspect` and `prev = coop.avImprintRaw[off]`.
  9. Write `coop.avImprintRaw[off] = min(0.40, prev + gain)` (subject to `Float32Array` single-precision rounding).
  10. Return `{ reabsorbed: true, imprintGain: coop.avImprintRaw[off] - prev }`.
- **Examples:**
  1. `avAlive[2] = 0`: `reabsorbAvatar(coop, 2, 5000)` -> `{ reabsorbed: false, imprintGain: 0 }`.
  2. `avAlive[2] = 1`, `avAspect[2] = 1`, `avBornTick[2] = 1000`, `avImprintRaw[11] = 0`: `reabsorbAvatar(coop, 2, 1599, false)` -> `activeSec = 59.9 < 60`; sets `avAlive[2] = 0`, `avMemLock[2] = 0`, returns `{ reabsorbed: true, imprintGain: 0 }`.
  3. Same setup, `reabsorbAvatar(coop, 2, 4600, false)` -> `activeSec = 360`, `min(5, floor(360/60)) = 5`, `gain = 0.10`; sets `avImprintRaw[11] = Math.fround(0.10)`, returns `{ reabsorbed: true, imprintGain: coop.avImprintRaw[11] }`. If `forcedByGambleLoss = true`, returns `{ reabsorbed: true, imprintGain: 0 }`.

---

### 3.9 `attemptPhageInjection(coop, attackerFac, victimFac, curTick, victimProbeCount, victimInRecession, targetDehydrated)`

Evaluates and, if permitted, executes a phage sabotage spore injection from an attacker faction against a victim faction.

- **Order of operations (strict guard precedence; zero state mutation on any failure):**
  1. Mask factions: `att = attackerFac & 15`, `vic = victimFac & 15`.
  2. If `targetDehydrated` is truthy -> return `{ ok: false, reason: 'dehydrated', refundPct: 1.0 }`.
  3. If `victimInRecession` is truthy -> return `{ ok: false, reason: 'recession', refundPct: 0.5 }`.
  4. If `victimProbeCount < 40` -> return `{ ok: false, reason: 'victim_small', refundPct: 1.0 }`.
  5. If `curTick < coop.phageCdUntil[att]` or `coop.phageWindowCount[att] >= 2` -> return `{ ok: false, reason: 'attacker_cd', refundPct: 1.0 }`.
  6. If `curTick < coop.crisprUntil[vic]` -> return `{ ok: false, reason: 'crispr_immune', refundPct: 1.0 }`.
  7. On success:
     - Set `coop.phageCdUntil[att] = curTick + 900` (90 s attacker cooldown).
     - Increment `coop.phageWindowCount[att]` by `1`.
     - Set `coop.crisprUntil[vic] = curTick + 1800` (180 s faction-wide victim CRISPR immunity).
     - Compute `maxInfected = min(78, floor(victimProbeCount * 0.10))`.
     - Return `{ ok: true, maxInfected, minVictimFloor: 40, fidelityFloor: 0.55 }`.
- **Examples:**
  1. Fresh `coop`, `attemptPhageInjection(coop, 0, 1, 1000, 100, false, true)` -> `{ ok: false, reason: 'dehydrated', refundPct: 1.0 }` (no cooldown set).
  2. Fresh `coop`, `attemptPhageInjection(coop, 0, 1, 1000, 100, true, false)` -> `{ ok: false, reason: 'recession', refundPct: 0.5 }`.
  3. Fresh `coop`, `attemptPhageInjection(coop, 0, 1, 1000, 1000, false, false)` -> `{ ok: true, maxInfected: 78, minVictimFloor: 40, fidelityFloor: 0.55 }`, with `phageCdUntil[0] = 1900`, `phageWindowCount[0] = 1`, `crisprUntil[1] = 2800`. A second attempt by faction `2` against faction `1` at tick `2000` returns `{ ok: false, reason: 'crispr_immune', refundPct: 1.0 }`.

---

### 3.10 `resolveBolideImpact(engine, wx, wy, rockIdx, depositMu)`

Validates an orbital bolide impact location, strictly debits mass from one unclaimed orbital rock (zero minted mass), carves the crater floor above sea level, and increments the bolide counter.

- **Expected `engine` shape:**
  - `engine.m25`: object containing `rockMassMu` (typed/numeric array of at least `24` elements: 8 rocks x 3 tiers `[Rare, Exotic, Nevenite]`), and optionally `coop` (with `spireCell` and `bolideCount`).
  - `engine.bivouacs`: optional array of objects with numeric `{ x, y }` coordinates representing active Hive Cores.
  - `engine._geoGrid`: optional numeric/typed array of length `192 * 256` (`49152`) storing terrain elevations.
- **Order of operations (strict guard precedence; zero state mutation on any failure):**
  1. Let `m = engine.m25`. If `!m || !m.rockMassMu` -> return `{ ok: false, reason: 'no_ledger' }`.
  2. Core exclusion: iterate `anchors = engine.bivouacs || []`. If any anchor satisfies `Math.hypot(wx - anchor.x, wy - anchor.y) < 0.14` -> return `{ ok: false, reason: 'core_excluded' }`.
  3. Compute flow cell `c = worldToFlowCell(wx, wy)`.
  4. Spire exclusion: if `m.coop && c === m.coop.spireCell` -> return `{ ok: false, reason: 'spire_excluded' }`.
  5. Compute terrain grid index:
     - `fx = c % 64`, `fy = trunc(c / 64)`.
     - `gIdx = min(191, fy * 4 + 2) * 256 + min(255, fx * 4 + 2)`.
     - `h0 = engine._geoGrid ? engine._geoGrid[gIdx] : 0.1`.
     - If `h0 < -0.02` (`M25_SEA_LEVEL`) -> return `{ ok: false, reason: 'ocean_excluded' }`.
  6. Rock mass availability:
     - `rOff = (rockIdx & 7) * 3`.
     - `avail = m.rockMassMu[rOff + 1] + m.rockMassMu[rOff + 2]` (Exotic + Nevenite only; Rare at `rOff + 0` is never debited).
     - If `avail <= 0` -> return `{ ok: false, reason: 'empty_rock' }`.
  7. Conservation debit and terrain carving:
     - `take = min(avail, max(0, depositMu | 0))`.
     - Debit Nevenite (`rOff + 2`) first, then Exotic (`rOff + 1`):
       - `takeNvn = min(m.rockMassMu[rOff + 2], take)`
       - `takeExo = min(m.rockMassMu[rOff + 1], take - takeNvn)`
       - `m.rockMassMu[rOff + 2] -= takeNvn`
       - `m.rockMassMu[rOff + 1] -= takeExo`
     - Compute `floorH = max(h0 - 0.12, -0.015)` (`M25_QUARRY_FLOOR_MIN`).
     - If `engine._geoGrid` is truthy, set `engine._geoGrid[gIdx] = floorH`.
     - If `m.coop` is truthy, increment `m.coop.bolideCount` by `1`.
     - Return `{ ok: true, cell: c, floorH, depositedMu: takeNvn + takeExo }`.
- **Examples:**
  1. `engine = { m25: null }` -> `{ ok: false, reason: 'no_ledger' }`.
  2. `bivouacs = [{ x: 0.2, y: 0.1 }]`, impact at `(0.25, 0.1)` (`hypot = 0.05 < 0.14`) -> `{ ok: false, reason: 'core_excluded' }`.
  3. Valid land cell `c` with `h0 = 0.05`, `rockMassMu = [500, 300, 200, ...]`, `rockIdx = 0`, `depositMu = 350` -> `take = 350`, `takeNvn = 200`, `takeExo = 150`; rock becomes `[500, 150, 0]`, `floorH = max(0.05 - 0.12, -0.015) = -0.015`, `bolideCount` increments by `1`, returns `{ ok: true, cell: c, floorH: -0.015, depositedMu: 350 }`.

---

### 3.11 `advancePrecursorSpireDecode(coop, faction, deltaProgress)`

Advances cumulative decoding progress on the dormant precursor signal spire and awards the relic once progress reaches `1000`.

- **Order of operations:**
  1. If `!coop` or `coop.spireRelicGranted` is truthy, mutate nothing and return `{ decoded: false, progress: (coop && coop.spireProgress) ? coop.spireProgress : 0 }` (specifically `coop?.spireProgress || 0`).
  2. Update `coop.spireProgress = min(1000, coop.spireProgress + max(0, deltaProgress | 0))`.
  3. If `coop.spireProgress >= 1000`:
     - Set `coop.spireDecodedBy = faction & 15`.
     - Set `coop.spireRelicGranted = true`.
     - Return `{ decoded: true, winner: coop.spireDecodedBy, progress: 1000 }`.
  4. Otherwise return `{ decoded: false, progress: coop.spireProgress }`.
- **Examples:**
  1. Fresh `coop`, `advancePrecursorSpireDecode(coop, 3, 400)` -> `{ decoded: false, progress: 400 }`; `spireDecodedBy` remains `-1`.
  2. Continuing from Example 1: `advancePrecursorSpireDecode(coop, 19, 750)` -> `19 & 15 = 3`; returns `{ decoded: true, winner: 3, progress: 1000 }`, `spireRelicGranted === true`.
  3. Continuing from Example 2: `advancePrecursorSpireDecode(coop, 5, 100)` -> already granted; returns `{ decoded: false, progress: 1000 }`, `spireDecodedBy` stays `3`.

---

### 3.12 `updateTruceFrontier(coop, rivalFac, hostileAct, peacefulWindows)`

Updates the stigmergic truce state and hostility lock for a rival faction.

- **Order of operations:**
  1. Compute `f = rivalFac & 15`.
  2. If `hostileAct` is truthy:
     - Set `coop.truceActive[f] = 0`.
     - Set `coop.truceHostileLock[f] = 2` (2-window hostility lock).
     - Return `false`.
  3. If `coop.truceHostileLock[f] > 0`:
     - Do not mutate `truceHostileLock[f]` or `truceActive[f]`.
     - Return `false`.
  4. If `peacefulWindows >= 1`:
     - Set `coop.truceActive[f] = 1`.
     - Return `true`.
  5. Otherwise return `coop.truceActive[f] === 1` without mutation.
- **Examples:**
  1. Fresh `coop`, `updateTruceFrontier(coop, 2, false, 1)` -> sets `truceActive[2] = 1`, returns `true`.
  2. Continuing from Example 1: `updateTruceFrontier(coop, 2, true, 5)` -> hostile act overrides peaceful windows; sets `truceActive[2] = 0`, `truceHostileLock[2] = 2`, returns `false`.
  3. Continuing from Example 2: `updateTruceFrontier(coop, 2, false, 3)` -> locked (`truceHostileLock[2] === 2 > 0`); returns `false` without changing `truceActive[2]` or `truceHostileLock[2]`.

---

### 3.13 `triggerRiftSeismicQuake(engine, riftIdx, windowNum, targetCell, isCoreCell)`

Triggers a geothermal rift seismic quake, enforcing core protection, the per-rift per-window cap, and finite thermal energy debit.

- **Expected `engine` shape:**
  - `engine.m25`: object containing `coop` (with `riftQuakeWindow: Int16Array(64)`) and `thermalMu` (numeric/typed array of at least 64 entries).
- **Order of operations:**
  1. Read `m = engine.m25` and `coop = m?.coop`.
  2. If `!coop || isCoreCell` -> return `{ ok: false, reason: 'core_protected' }` without mutation.
  3. Compute `ri = riftIdx & 63`.
  4. If `coop.riftQuakeWindow[ri] === windowNum` -> return `{ ok: false, reason: 'window_cap' }` without mutation.
  5. Record `coop.riftQuakeWindow[ri] = windowNum`.
  6. Compute `energyMu = min(m.thermalMu[ri], 250)` and debit `m.thermalMu[ri] -= energyMu`.
  7. (`targetCell` is accepted in the signature and unused in the calculation.)
  8. Return `{ ok: true, radiusCells: 2, energyMu, floorClamp: -0.015 }` (`M25_QUARRY_FLOOR_MIN`).
- **Examples:**
  1. `triggerRiftSeismicQuake(engine, 5, 1, 100, true)` -> `{ ok: false, reason: 'core_protected' }`.
  2. `m.thermalMu[5] = 400`, `coop.riftQuakeWindow[5] = -1`: `triggerRiftSeismicQuake(engine, 5, 1, 100, false)` -> `{ ok: true, radiusCells: 2, energyMu: 250, floorClamp: -0.015 }`, `m.thermalMu[5]` becomes `150`, `coop.riftQuakeWindow[5]` becomes `1`.
  3. Calling again with `riftIdx = 5, windowNum = 1` -> `{ ok: false, reason: 'window_cap' }`. Calling with `riftIdx = 5, windowNum = 2` -> `{ ok: true, radiusCells: 2, energyMu: 150, floorClamp: -0.015 }`, `m.thermalMu[5]` becomes `0`.

---

### 3.14 `attemptStormSteering(coop, stormIdx, curTick, targetCoreDist, pinnedSec)`

Evaluates and applies a storm-steering command with a 1-window (900-tick) refractory cooldown and anti-core-pinning protection.

- **Order of operations:**
  1. Compute `si = stormIdx & 15`.
  2. If `curTick < coop.stormSteerRefractUntil[si]` -> return `{ ok: false, reason: 'refractory' }` without mutation.
  3. If `targetCoreDist < 0.15` and `pinnedSec > 30` -> return `{ ok: false, reason: 'core_pin_blocked' }` without mutation.
  4. Set `coop.stormSteerRefractUntil[si] = curTick + 900`.
  5. Return `{ ok: true, refractoryUntil: coop.stormSteerRefractUntil[si] }`.
- **Edge cases:**
  - `targetCoreDist === 0.15` with `pinnedSec = 40` is allowed (strict `< 0.15`).
  - `targetCoreDist = 0.10` with `pinnedSec === 30` is allowed (strict `> 30`).
  - `curTick === coop.stormSteerRefractUntil[si]` is allowed (strict `<`).
- **Examples:**
  1. Fresh `coop`, `attemptStormSteering(coop, 3, 1000, 0.10, 31)` -> `{ ok: false, reason: 'core_pin_blocked' }`; `stormSteerRefractUntil[3]` stays `0`.
  2. Fresh `coop`, `attemptStormSteering(coop, 3, 1000, 0.10, 30)` -> `{ ok: true, refractoryUntil: 1900 }`, `stormSteerRefractUntil[3] = 1900`.
  3. Continuing from Example 2: `attemptStormSteering(coop, 3, 1899, 0.50, 0)` -> `{ ok: false, reason: 'refractory' }`; at `curTick = 1900` -> `{ ok: true, refractoryUntil: 2800 }`.
