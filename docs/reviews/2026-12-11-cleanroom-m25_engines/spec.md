# Behavior Specification: `src/sim/m25_engines.js`

## 1. Module Overview and External Imports

This module is an ES module (`src/sim/m25_engines.js`) implementing deterministic simulation state initializers, resource extraction mechanics, ballistic endospore flight, orbital rock claims, mycelial core migration, world mutator seed encoding/decoding, replay input recording/validation, abyssal thermal vent placement/harvesting, regional ecotype resolution, and rogue schism progression.

### External Imports
The module imports three constants from `./m25.js`:
- `M25_VERSION`: version identifier checked and embedded by replay recording and validation.
- `M25_FLOW_W`: integer width of the flow grid, used when scanning and indexing abyssal thermal vents.
- `M25_FLOW_H`: integer height of the flow grid, used when scanning abyssal thermal vents.

### Conventions Used in This Specification
- `ToInt32(x)` denotes standard JavaScript 32-bit signed integer truncation (equivalent to bitwise OR with zero).
- `ToUint32(x)` denotes standard JavaScript 32-bit unsigned integer conversion (equivalent to unsigned right shift by zero).
- Non-negative modulo for modulus $M > 0$ on value $x$ is defined as $(( \text{ToInt32}(x) \bmod M ) + M) \bmod M$, yielding an integer in $[0, M - 1]$.
- Bitwise masks such as `x & 15`, `x & 7`, and `x & 65535` operate on `ToInt32(x)` and yield integers in $[0, 15]$, $[0, 7]$, and $[0, 65535]$ respectively.
- All typed-array writes follow standard ECMAScript typed-array conversion semantics (e.g., `Float32Array` rounds to IEEE-754 single precision; `Uint16Array` wraps modulo 65536; `Int8Array` stores signed 8-bit integers).

---

## 2. Exported Constants

- `ENDOSPORE_MAX`: `256` (fixed capacity of the endospore structure-of-arrays pool).
- `SPORE_FREE`: `0` (endospore slot is unused).
- `SPORE_FLIGHT`: `1` (endospore is in ballistic flight).
- `SPORE_DORMANT`: `2` (endospore has landed and is dormant).
- `ECOTYPE_NONE`: `0` (no regional ecotype).
- `ECOTYPE_DEEP_EXCAVATOR`: `1` (deep quarry ecotype).
- `ECOTYPE_CRYO_HARDENED`: `2` (night cryo ecotype).
- `ECOTYPE_ABYSSAL_SKIMMER`: `3` (abyssal marine ecotype).
- `M25_LINEAGES`: a shallow-frozen (`Object.freeze`) array of length 2 describing the two non-insect lineages:
  1. Index 0 — object with properties: `id` = `"mycelia"`, `name` = `"Mycelia"`, `maxMigrations` = `2`, `hpScale` = array of `[0.80, 0.56, 0.40]`, `fragPerMig` = `0.12`, `maxFrag` = `0.24`, `haulMult` = `1.20`, `speedMult` = `0.85`.
  2. Index 1 — object with properties: `id` = `"myxococcus"`, `name` = `"Myxococcus"`, `phageCost` = `8`, `phageCdSec` = `75`, `crisprSec` = `240`, `plasmidCap` = `0.30`, `delCap` = `0.12`, `wolfpackBonus` = `1.10`, `soloRaid` = `0.85`.

### Internal Domain Constants (Not Exported)
- **Valid mutator tokens** (6 uppercase strings): `TIDAL`, `ARCH`, `BOMB`, `PANTHEON`, `SANDBOX`, `ZEN`.
- **Maximum replay input entries**: `2000`.
- **Maximum replay payload length**: `25600` (string `.length` of serialized JSON).

---

## 3. Exported Functions

### 3.1 `initM25EnginesState(maxFactions = 16)`

Allocates and returns a fresh state container object with pre-allocated typed arrays for all subsystems.

- **Parameters**:
  - `maxFactions` (optional number, default `16`): faction count sizing per-faction arrays.
- **Return shape**: a plain object with the following own properties:
  - `aeMat`: `Uint8Array` of length `1024`, zero-filled.
  - `leachWindowUsed`: `Int32Array` of length `maxFactions * 3`, zero-filled.
  - `spX`: `Float32Array` of length `256` (`ENDOSPORE_MAX`), zero-filled.
  - `spY`: `Float32Array` of length `256`, zero-filled.
  - `spTx`: `Float32Array` of length `256`, zero-filled.
  - `spTy`: `Float32Array` of length `256`, zero-filled.
  - `spT`: `Uint16Array` of length `256`, zero-filled.
  - `spState`: `Uint8Array` of length `256`, zero-filled (`SPORE_FREE`).
  - `spOwner`: `Uint8Array` of length `256`, zero-filled.
  - `spCaste`: `Uint8Array` of length `256`, zero-filled.
  - `rockOwner`: `Int8Array` of length `8`, every element initialized to `-1`.
  - `rockClaimExpires`: `Uint16Array` of length `8`, zero-filled.
  - `myceliaMigrations`: `Uint8Array` of length `maxFactions`, zero-filled.
  - `myceliaExposedTicks`: `Uint16Array` of length `maxFactions`, zero-filled.
  - `myceliaFrag`: `Float32Array` of length `maxFactions`, zero-filled.
  - `ventCount`: integer `0`.
  - `ventCells`: `Uint16Array` of length `64`, zero-filled.
  - `schismTimer`: `Uint16Array` of length `maxFactions`, zero-filled.
  - `schismRetagSlice`: `Int8Array` of length `maxFactions`, every element initialized to `-1`.
  - `schismTargetFac`: `Int8Array` of length `maxFactions`, every element initialized to `-1`.
- **Examples**:
  1. `initM25EnginesState()` returns an object where `leachWindowUsed.length === 48`, `rockOwner` has 8 entries all equal to `-1`, `schismRetagSlice.length === 16` all equal to `-1`, `spState.length === 256` all equal to `0`, and `ventCount === 0`.
  2. `initM25EnginesState(4)` returns an object where `leachWindowUsed.length === 12`, `myceliaMigrations.length === 4`, `schismTimer.length === 4`, `schismTargetFac` has 4 entries all equal to `-1`, while `aeMat.length === 1024`, `spX.length === 256`, `rockOwner.length === 8`, and `ventCells.length === 64`.

---

### 3.2 `resetMycelialLeachWindow(engState)`

Resets the per-faction, per-tier leach window usage counters to zero.

- **Parameters**:
  - `engState`: state object (or nullish).
- **Behavior**:
  1. If `engState` is falsy or `engState.leachWindowUsed` is falsy, do nothing and return `undefined`.
  2. Otherwise set every element of `engState.leachWindowUsed` to `0` in place and return `undefined`.
- **Examples**:
  1. Given `engState` with `leachWindowUsed[0] = 500` and `leachWindowUsed[7] = 120`, calling `resetMycelialLeachWindow(engState)` sets all entries of `leachWindowUsed` to `0` and returns `undefined`.
  2. Calling `resetMycelialLeachWindow(null)` or `resetMycelialLeachWindow({})` does not throw and returns `undefined`.

---

### 3.3 `stepMycelialLeachBlock(engine, faction, blockIdx, tierIdx, matProbes, Dc, leachMult = 1.0, dtSec = 0.5)`

Computes and deducts finite-emptying mycelial crust-digestion mass (in milli-units) from one block/tier reservoir, subject to a remaining-fraction floor and a per-faction, per-tier window cap.

- **Parameters**:
  - `engine`: object expected to have `engine.m25` containing `traceMu` and `trace0Mu`, and optionally `engine.m25.engines.leachWindowUsed`.
  - `faction`: faction index (normalized via non-negative modulo 16).
  - `blockIdx`: block index (normalized via non-negative modulo 192).
  - `tierIdx`: tier index (normalized via non-negative modulo 3).
  - `matProbes`: number of mat probes on the block.
  - `Dc`: concentration/diffusion scalar.
  - `leachMult` (optional number, default `1.0`): leach rate and cap multiplier.
  - `dtSec` (optional number, default `0.5`): time step in seconds.
- **Validation and Early Exits** (returns `0`, no mutation):
  1. If `engine` or `engine.m25` is missing, or `engine.m25.traceMu` or `engine.m25.trace0Mu` is falsy, return `0`.
  2. If any of `matProbes`, `Dc`, `leachMult`, `dtSec`, `blockIdx`, or `tierIdx` is not a finite number, or if any of `matProbes`, `Dc`, `leachMult`, or `dtSec` is $\le 0$, return `0`.
- **Rules and Order of Operations**:
  1. Compute wrapped indices:
     - $b = ((\text{ToInt32}(\text{blockIdx}) \bmod 192) + 192) \bmod 192 \in [0, 191]$.
     - $t = ((\text{ToInt32}(\text{tierIdx}) \bmod 3) + 3) \bmod 3 \in [0, 2]$.
     - $\text{off} = b \times 3 + t$.
  2. Read $\text{avail} = \text{traceMu}[\text{off}]$. If $\text{avail} \le 0$, return `0`.
  3. Compute demand:
     - $\text{clampedD} = \min(1.0, D_c)$.
     - $\text{orig} = \max(1, \text{trace0Mu}[\text{off}])$.
     - $\text{rf} = \max(0.25, \text{avail} / \text{orig})$.
     - Tier rate $\lambda_t$: `120` if $t = 0$, `50` if $t = 1$, `15` if $t = 2$.
     - $\text{effMult} = \min(2.0, \text{leachMult})$.
     - $\text{want} = \max(0, \lfloor \lambda_t \times \min(6, \text{matProbes}) \times \text{clampedD} \times \text{effMult} \times \text{rf} \times \text{dtSec} \rfloor)$.
     - If $\text{want} \le 0$, return `0`.
  4. Compute per-faction per-tier window remaining cap:
     - Start with $\text{capRem} = \text{avail}$.
     - Let $\text{usedArr} = \text{engine.m25.engines?.leachWindowUsed}$.
     - Let $f = ((\text{ToInt32}(\text{faction}) \bmod 16) + 16) \bmod 16 \in [0, 15]$, and $\text{capSlot} = f \times 3 + t$.
     - If $\text{usedArr}$ is truthy and $\text{capSlot} < \text{usedArr.length}$:
       - Base cap $C_t$: `1500` if $t = 0$, `600` if $t = 1$, `150` if $t = 2$.
       - $\text{capScale} = \min(2.0, \max(1.0, \text{leachMult}))$.
       - $\text{windowCap} = \min(2 C_t, \lfloor C_t \times \text{capScale} \rfloor)$.
       - $\text{capRem} = \max(0, \text{windowCap} - \text{usedArr}[\text{capSlot}])$.
  5. Compute extracted amount:
     - $\text{take} = \max(0, \min(\text{avail}, \text{want}, \text{capRem}))$.
     - If $\text{take} \le 0$, return `0`.
  6. Mutate state and return:
     - Set $\text{traceMu}[\text{off}] = \text{avail} - \text{take}$.
     - If $\text{usedArr}$ is truthy and $\text{capSlot} < \text{usedArr.length}$, increment $\text{usedArr}[\text{capSlot}]$ by $\text{take}$.
     - Return $\text{take}$.
- **Examples**:
  1. `blockIdx = 0, tierIdx = 0, faction = 0, matProbes = 4, Dc = 1.0, leachMult = 1.0, dtSec = 0.5`, with `traceMu[0] = 1000`, `trace0Mu[0] = 1000`, `leachWindowUsed[0] = 0`:
     $\text{rf} = 1.0$, $\text{want} = \lfloor 120 \times 4 \times 1.0 \times 1.0 \times 1.0 \times 0.5 \rfloor = 240$, $\text{windowCap} = 1500$, $\text{take} = 240$. `traceMu[0]` becomes `760`, `leachWindowUsed[0]` becomes `240`, returns `240`.
  2. `blockIdx = 1, tierIdx = 2, faction = 0, matProbes = 10, Dc = 2.0, leachMult = 3.0, dtSec = 1.0`, with `traceMu[5] = 10`, `trace0Mu[5] = 1000`, `leachWindowUsed[2] = 295`:
     `matProbes` clamps to `6`, `Dc` clamps to `1.0`, `effMult` clamps to `2.0`, `rf` floors at `0.25`. $\text{want} = \lfloor 15 \times 6 \times 1.0 \times 2.0 \times 0.25 \times 1.0 \rfloor = 45$. $\text{windowCap} = 300$, $\text{capRem} = 5$. $\text{take} = \min(10, 45, 5) = 5$. `traceMu[5]` becomes `5`, `leachWindowUsed[2]` becomes `300`, returns `5`.
  3. `matProbes = 0` or `Dc = NaN` or `dtSec = -0.5`: returns `0` with no mutations.

---

### 3.4 `verifyPlanetMassLedger(ledger)`

Checks the unified planet mass conservation identity:
$$\text{M0} + \text{rockIn} = \text{veins} + \text{traceMu} + \text{ventMu} + \text{thermalMu} + \text{inventories} + \text{probeBodies} + \text{structures} + \text{wrecks} + \text{burned} + \text{exported}$$

- **Parameters**:
  - `ledger`: plain object mapping ledger bucket names to non-negative safe integers.
- **Behavior**:
  1. If `ledger` is falsy, `typeof ledger !== "object"`, or `Array.isArray(ledger)` is true, return `{ balanced: false, delta: NaN, lhs: 0, rhs: 0 }`.
  2. Initialize `lhs = 0`, `rhs = 0`, `valid = true`.
  3. For each LHS property (`M0`, `rockIn`):
     - Let $v$ be `0` if `ledger[key] === undefined`, else `ledger[key]`.
     - If $v$ is a safe integer (`Number.isSafeInteger(v)`) and $v \ge 0$, add $v$ to `lhs`; otherwise set `valid = false`.
  4. For each RHS property (`veins`, `traceMu`, `ventMu`, `thermalMu`, `inventories`, `probeBodies`, `structures`, `wrecks`, `burned`, `exported`):
     - Let $v$ be `0` if `ledger[key] === undefined`, else `ledger[key]`.
     - If $v$ is a safe integer (`Number.isSafeInteger(v)`) and $v \ge 0$, add $v$ to `rhs`; otherwise set `valid = false`.
  5. Extra keys not in the 2 LHS or 10 RHS names are ignored.
  6. If `valid` is false, return `{ balanced: false, delta: lhs - rhs, lhs, rhs }`.
  7. Otherwise return `{ balanced: lhs === rhs, delta: lhs - rhs, lhs, rhs }`.
- **Examples**:
  1. `verifyPlanetMassLedger({ M0: 1000, rockIn: 200, veins: 500, traceMu: 300, inventories: 400 })` -> `{ balanced: true, delta: 0, lhs: 1200, rhs: 1200 }`.
  2. `verifyPlanetMassLedger({ M0: 1000, veins: 950 })` -> `{ balanced: false, delta: 50, lhs: 1000, rhs: 950 }`.
  3. `verifyPlanetMassLedger({ M0: 100, veins: 100, burned: -5 })` -> `{ balanced: false, delta: 0, lhs: 100, rhs: 100 }` (invalid negative value forces `balanced: false` and is excluded from the sum).
  4. `verifyPlanetMassLedger(null)` or `verifyPlanetMassLedger([])` -> `{ balanced: false, delta: NaN, lhs: 0, rhs: 0 }`.

---

### 3.5 `launchEndospore(engState, owner, caste, sx, sy, tx, ty, hostileCoreDist, inHostileRelay = false, maxSporeCap = 12)`

Allocates a free slot in the 256-slot endospore pool and launches a ballistic endospore if all payload, exclusion, range, and per-faction cap rules pass.

- **Parameters**:
  - `engState`: engine state object.
  - `owner`: faction identifier (masked to `owner & 15`).
  - `caste`: numeric caste code.
  - `sx`, `sy`: launch coordinates.
  - `tx`, `ty`: target coordinates.
  - `hostileCoreDist`: distance from target to nearest hostile core.
  - `inHostileRelay` (optional boolean-like, default `false`): whether the target is inside hostile relay coverage.
  - `maxSporeCap` (optional number, default `12`): per-faction active endospore cap.
- **Validation and Rejection Order** (returns `-1`, no state mutation):
  1. If `!engState` or `!engState.spState`, return `-1`.
  2. `caste` must strictly equal `0`, `1`, or `4`; any other value returns `-1`.
  3. `sx`, `sy`, `tx`, and `ty` must all be finite numbers; otherwise return `-1`.
  4. `hostileCoreDist` must be finite and $\ge 0.12$; otherwise return `-1`.
  5. If `inHostileRelay` is truthy, return `-1`.
  6. Compute Euclidean distance $d = \sqrt{(tx - sx)^2 + (ty - sy)^2}$ (`Math.hypot(tx - sx, ty - sy)`). If $d > 0.45 + 10^{-9}$, return `-1`.
  7. Let $\text{own} = \text{owner} \ \& \ 15$.
  8. Let $\text{effCap} = \max(0, \min(12, \text{ToInt32}(\text{maxSporeCap})))$ if `Number.isFinite(maxSporeCap)`, else `12`.
  9. Scan slots $i = 0 \dots 255$:
     - If `engState.spState[i] === 0` (`SPORE_FREE`), record the lowest such index as `slot`.
     - Else if `engState.spOwner[i] === own`, increment `facActive` (both in-flight and dormant spores count toward the faction's active cap).
  10. If `facActive >= effCap` or no free slot was found (`slot === -1`), return `-1`.
- **State Mutation and Return**:
  - Let $\text{clampedD} = \min(0.45, d)$.
  - Write `spX[slot] = sx`, `spY[slot] = sy`, `spTx[slot] = tx`, `spTy[slot] = ty`.
  - Write `spT[slot] = max(1, round((6 + 40 * (clampedD / 0.45)) * 10))`.
  - Write `spState[slot] = 1` (`SPORE_FLIGHT`).
  - Write `spOwner[slot] = own`.
  - Write `spCaste[slot] = caste & 7`.
  - Return `slot` (integer in `[0, 255]`).
- **Examples**:
  1. Fresh `engState`, `launchEndospore(engState, 2, 1, 0, 0, 0.45, 0, 0.25, false, 12)`:
     $d = 0.45$, $\text{spT}[0] = \text{round}((6 + 40) \times 10) = 460$, `spState[0] = 1`, `spOwner[0] = 2`, `spCaste[0] = 1`, returns `0`.
  2. Same `engState`, `launchEndospore(engState, 2, 4, 0.1, 0.1, 0.1, 0.1, 0.12)`:
     $d = 0$, $\text{spT}[1] = \text{round}(6 \times 10) = 60$, `spState[1] = 1`, `spCaste[1] = 4`, returns `1`.
  3. Rejected cases: `caste = 2` returns `-1`; `hostileCoreDist = 0.119` returns `-1`; `inHostileRelay = true` returns `-1`; `tx - sx = 0.46` returns `-1`; `maxSporeCap = 0` returns `-1`.

---

### 3.6 `stepEndospores(engState)`

Advances all in-flight endospores by one simulation tick and transitions arriving endospores to dormant state.

- **Parameters**:
  - `engState`: engine state object.
- **Behavior**:
  1. If `!engState` or `!engState.spState`, return `0`.
  2. Initialize `landed = 0`.
  3. For $i = 0 \dots 255$:
     - If `engState.spState[i] !== 1` (`SPORE_FLIGHT`), skip slot $i$.
     - If `engState.spT[i] > 1`, decrement `engState.spT[i]` by `1`.
     - Else (`spT[i] <= 1`):
       - Set `engState.spT[i] = 0`.
       - Set `engState.spX[i] = engState.spTx[i]`.
       - Set `engState.spY[i] = engState.spTy[i]`.
       - Set `engState.spState[i] = 2` (`SPORE_DORMANT`).
       - Increment `landed` by `1`.
  4. Return `landed`.
- **Examples**:
  1. Slot 0 is in `SPORE_FLIGHT` with `spT[0] = 2`, `spTx[0] = 0.5`, `spTy[0] = 0.25`. First `stepEndospores(engState)` decrements `spT[0]` to `1` and returns `0`. Second `stepEndospores(engState)` sets `spT[0] = 0`, `spX[0] = 0.5`, `spY[0] = 0.25`, `spState[0] = 2`, and returns `1`.
  2. Third `stepEndospores(engState)` skips slot 0 (now `SPORE_DORMANT`) and returns `0`.

---

### 3.7 `claimOrbitalRock(engState, faction, rockIdx, windowNum)`

Expires stale orbital rock claims for the given window and attempts to claim or renew one of the 8 orbital rocks for `faction`.

- **Parameters**:
  - `engState`: engine state object.
  - `faction`: faction identifier (masked to `faction & 15`).
  - `rockIdx`: orbital rock index (masked to `rockIdx & 7`, range `0..7`).
  - `windowNum`: current window number (must be finite; masked to `windowNum & 65535`).
- **Behavior**:
  1. If `!engState`, `!engState.rockOwner`, or `!engState.rockClaimExpires`, return `false`.
  2. If `!Number.isFinite(windowNum)`, return `false`.
  3. Let $f = \text{faction} \ \& \ 15$, $r = \text{rockIdx} \ \& \ 7$, $\text{win} = \text{windowNum} \ \& \ 65535$.
  4. Sweep all 8 rocks ($i = 0 \dots 7$) and count `owned` (starting at `0`):
     - If `engState.rockOwner[i] !== -1` and `win >= engState.rockClaimExpires[i]`, set `engState.rockOwner[i] = -1`.
     - If `engState.rockOwner[i] === f`, increment `owned`.
     - Note: this expiration sweep persists even if the claim below is rejected.
  5. If `engState.rockOwner[r] !== -1` and `engState.rockOwner[r] !== f` (unexpired rival claim), return `false`.
  6. If `engState.rockOwner[r] !== f` and `owned >= 3` (faction already holds 3 other rocks), return `false`.
  7. Set `engState.rockOwner[r] = f` and `engState.rockClaimExpires[r] = (win + 2) & 65535`.
  8. Return `true`.
- **Examples**:
  1. Fresh `engState`: `claimOrbitalRock(engState, 1, 0, 10)` sets `rockOwner[0] = 1`, `rockClaimExpires[0] = 12`, returns `true`.
  2. Rival attempt at window 11: `claimOrbitalRock(engState, 2, 0, 11)` returns `false` because `11 < 12`. Rival attempt at window 12: `claimOrbitalRock(engState, 2, 0, 12)` expires rock 0 (`12 >= 12`), claims it for faction 2 with expiry `14`, and returns `true`.
  3. Faction 1 claims rocks 0, 1, 2 at window 10 (`owned === 3`). Claiming rock 3 at window 11 returns `false`, while renewing rock 1 at window 11 (`claimOrbitalRock(engState, 1, 1, 11)`) returns `true` and updates `rockClaimExpires[1]` to `13`.

---

### 3.8 `attemptMyceliaMigration(engState, faction, eligibleBivouacs, overrunPct, inQuorumLockdown, fragStep = 0.12)`

Evaluates whether a Mycelia faction can perform an acentric core migration to an eligible bivouac when its core is killed, updating migration count, exposure timer, and fragmentation on success.

- **Parameters**:
  - `engState`: engine state object.
  - `faction`: faction identifier (masked to `faction & 15`).
  - `eligibleBivouacs`: array of candidate bivouac objects `{ id, contested, hasConduit, massShare }`.
  - `overrunPct`: fraction of bivouacs overrun.
  - `inQuorumLockdown`: boolean-like flag.
  - `fragStep` (optional number, default `0.12`): fragmentation added per migration.
- **Validation and Rejection Order** (no state mutation on rejection):
  1. If `!engState` or `!engState.myceliaMigrations`, return `{ migrated: false, reason: "invalid_state" }`.
  2. Let $f = \text{faction} \ \& \ 15$.
  3. If `!Number.isFinite(overrunPct)` or `overrunPct >= 0.50`, return `{ migrated: false, reason: "overrun" }`.
  4. If `engState.myceliaMigrations[f] >= 2`, return `{ migrated: false, reason: "max_migrations" }`.
  5. If `!Array.isArray(eligibleBivouacs)` or `eligibleBivouacs.length === 0`, return `{ migrated: false, reason: "no_eligible_bivouac" }`.
  6. Scan `eligibleBivouacs` in order $0 \dots \text{length} - 1$ to choose `best`:
     - Skip element `bv` if `!bv`, `bv.contested` is truthy, or `!bv.hasConduit`.
     - Let $\text{share} = \text{bv.massShare}$ if `Number.isFinite(bv.massShare)`, else `0`.
     - Skip if $\text{share} < 0.15$.
     - Set `best = bv` if `best` is null or $\text{share} > \text{best.massShare}$ (ties keep the first candidate encountered).
  7. If `best` is null, return `{ migrated: false, reason: "no_eligible_bivouac" }`.
- **State Mutation and Return on Success**:
  - Let $\text{step} = \text{fragStep}$ if `Number.isFinite(fragStep) && fragStep > 0`, else `0.12`.
  - Increment `engState.myceliaMigrations[f]` by `1`.
  - Set `engState.myceliaExposedTicks[f] = 450`.
  - Set `engState.myceliaFrag[f] = min(0.24, engState.myceliaFrag[f] + step)` (note: stored in `Float32Array`, so single-precision rounding applies).
  - Let `nextHpMult = 0.56` if `engState.myceliaMigrations[f] === 1`, else `0.40`.
  - Return:
    `{ migrated: true, newCoreId: best.id, nextHpMult, bountyPct: 0.35, lockdownDropped: Boolean(inQuorumLockdown), fragmentation: engState.myceliaFrag[f], archiveHalved: true, schemaXpTrimPct: 0.25, clearPlasmids: true, exposedTicks: 450 }`.
- **Examples**:
  1. Fresh `engState`, `attemptMyceliaMigration(engState, 0, [{ id: "b1", contested: false, hasConduit: true, massShare: 0.20 }, { id: "b2", contested: false, hasConduit: true, massShare: 0.35 }], 0.25, true)`:
     Selects `"b2"`. Sets `myceliaMigrations[0] = 1`, `myceliaExposedTicks[0] = 450`, `myceliaFrag[0] = Math.fround(0.12)`. Returns `{ migrated: true, newCoreId: "b2", nextHpMult: 0.56, bountyPct: 0.35, lockdownDropped: true, fragmentation: engState.myceliaFrag[0], archiveHalved: true, schemaXpTrimPct: 0.25, clearPlasmids: true, exposedTicks: 450 }`.
  2. Calling a second time with a valid bivouac `"b3"` sets `myceliaMigrations[0] = 2`, `nextHpMult: 0.40`, `myceliaFrag[0] = Math.fround(0.24)`. Calling a third time returns `{ migrated: false, reason: "max_migrations" }`.
  3. `overrunPct = 0.50` returns `{ migrated: false, reason: "overrun" }`. All bivouacs having `contested: true` or `massShare < 0.15` or `hasConduit: false` returns `{ migrated: false, reason: "no_eligible_bivouac" }`.

---

### 3.9 `formatMutatorSeed(seed, mutators = [])`

Formats a numeric seed and list of mutator tags into a canonical shareable seed string.

- **Parameters**:
  - `seed`: numeric seed (converted via `ToUint32(seed)`).
  - `mutators` (optional array, default `[]`): candidate mutator names.
- **Behavior**:
  1. Initialize empty list `clean`.
  2. If `Array.isArray(mutators)`:
     - For each element `m`:
       - Convert via `String(m || "")` and uppercase it.
       - If the uppercased token is one of the 6 valid mutators (`TIDAL`, `ARCH`, `BOMB`, `PANTHEON`, `SANDBOX`, `ZEN`) and not already in `clean`, append it to `clean`.
  3. If `clean` is empty, return `"NMB-" + ToUint32(seed)`.
  4. Otherwise return `"NMB-" + ToUint32(seed) + "-" + clean.join("-")`.
- **Examples**:
  1. `formatMutatorSeed(42, ["tidal", "ZEN", "tidal", "BOGUS"])` -> `"NMB-42-TIDAL-ZEN"`.
  2. `formatMutatorSeed(12345)` -> `"NMB-12345"`.
  3. `formatMutatorSeed(-1, ["arch"])` -> `"NMB-4294967295-ARCH"`.

---

### 3.10 `parseMutatorSeed(str)`

Parses a shareable mutator seed string, falling back safely on malformed input or unknown mutator tokens.

- **Parameters**:
  - `str`: input string.
- **Fallback Value**: `{ seed: 20261209, mutators: [], valid: false, warning: "Fallback to Standard worldgen" }`.
- **Behavior**:
  1. If `typeof str !== "string"`, return the fallback value.
  2. Trim leading and trailing whitespace, convert to uppercase, and split on `"-"` into `parts`.
  3. If `parts.length < 2` or `parts[0] !== "NMB"`, return the fallback value.
  4. Verify `parts[1]` is non-empty and every character is an ASCII decimal digit (`0`–`9`). If not, return the fallback value.
  5. Convert `parts[1]` to a JavaScript Number `seedNum`. If `!Number.isSafeInteger(seedNum)` or `seedNum < 0`, return the fallback value.
  6. Initialize empty array `muts`.
  7. For each token `parts[i]` ($i = 2 \dots \text{parts.length} - 1$):
     - If `parts[i]` is not in the 6 valid mutators (`TIDAL`, `ARCH`, `BOMB`, `PANTHEON`, `SANDBOX`, `ZEN`), return `{ seed: ToUint32(seedNum), mutators: [], valid: false, warning: "Unknown mutator " + parts[i] }`.
     - If `parts[i]` is not already in `muts`, append it to `muts`.
  8. Return `{ seed: ToUint32(seedNum), mutators: muts, valid: true, warning: null }`.
- **Examples**:
  1. `parseMutatorSeed("  nmb-777-tidal-bomb-tidal ")` -> `{ seed: 777, mutators: ["TIDAL", "BOMB"], valid: true, warning: null }`.
  2. `parseMutatorSeed("NMB-777-TIDAL-FAKE")` -> `{ seed: 777, mutators: [], valid: false, warning: "Unknown mutator FAKE" }`.
  3. `parseMutatorSeed("BAD-123")` or `parseMutatorSeed("NMB-12a")` or `parseMutatorSeed(null)` -> `{ seed: 20261209, mutators: [], valid: false, warning: "Fallback to Standard worldgen" }`.

---

### 3.11 `createReplayRecorder(seed, mutators = [])`

Creates a new replay input-log recorder object stamped with `M25_VERSION`.

- **Parameters**:
  - `seed`: numeric seed (converted via `ToUint32(seed)`).
  - `mutators` (optional array, default `[]`): mutator list.
- **Return shape**:
  - `m25Version`: `M25_VERSION` (imported from `./m25.js`).
  - `seed`: `ToUint32(seed)`.
  - `mutators`: shallow copy of `mutators` if `Array.isArray(mutators)`, otherwise `[]`.
  - `inputs`: empty array `[]`.
- **Examples**:
  1. `createReplayRecorder(99, ["TIDAL"])` -> `{ m25Version: M25_VERSION, seed: 99, mutators: ["TIDAL"], inputs: [] }` (mutating the input array afterward does not mutate `rec.mutators`).
  2. `createReplayRecorder(-5, null)` -> `{ m25Version: M25_VERSION, seed: 4294967291, mutators: [], inputs: [] }`.

---

### 3.12 `recordReplayInput(rec, tick, typeCode, a = 0, b = 0)`

Appends a compact 4-tuple input event to a replay recorder, enforcing the 2,000-input cap.

- **Parameters**:
  - `rec`: recorder object.
  - `tick`: integer tick (truncated via `ToInt32(tick)`).
  - `typeCode`: integer event type code (truncated via `ToInt32(typeCode)`).
  - `a` (optional, default `0`): first argument (stored without coercion).
  - `b` (optional, default `0`): second argument (stored without coercion).
- **Behavior**:
  1. If `!rec`, `!Array.isArray(rec.inputs)`, or `rec.inputs.length >= 2000`, return `false` without mutating `rec`.
  2. Push `[ToInt32(tick), ToInt32(typeCode), a, b]` onto `rec.inputs` and return `true`.
- **Examples**:
  1. `recordReplayInput(rec, 12.9, 3, 0.5, 0.25)` pushes `[12, 3, 0.5, 0.25]` and returns `true`.
  2. `recordReplayInput(rec, 1, 2)` pushes `[1, 2, 0, 0]` and returns `true`.
  3. When `rec.inputs.length === 2000`, `recordReplayInput(rec, 2001, 1)` returns `false` and leaves `rec.inputs.length === 2000`.

---

### 3.13 `validateReplayPayload(rawJson)`

Validates a replay payload supplied either as a JSON string or as a pre-parsed object.

- **Parameters**:
  - `rawJson`: JSON string or object.
- **Behavior** (any thrown exception during parsing or stringification returns `{ ok: false, reason: "parse_error" }`):
  1. If `typeof rawJson === "string"` and `rawJson.length > 25600`, return `{ ok: false, reason: "too_large" }`.
  2. If `typeof rawJson === "string"`, parse with `JSON.parse(rawJson)` into `data`; otherwise let `data = rawJson`.
  3. If `!data`, `typeof data !== "object"`, or `Array.isArray(data)`, return `{ ok: false, reason: "invalid_json" }`.
  4. If `data.m25Version !== M25_VERSION` (strict equality), return `{ ok: false, reason: "version_mismatch", expected: M25_VERSION, actual: data.m25Version }`.
  5. If `typeof data.seed !== "number"`, `!Number.isFinite(data.seed)`, or `!Array.isArray(data.inputs)`, return `{ ok: false, reason: "malformed" }`.
  6. If `data.inputs.length > 2000`, return `{ ok: false, reason: "too_large" }`.
  7. If `typeof rawJson !== "string"` and `JSON.stringify(data).length > 25600`, return `{ ok: false, reason: "too_large" }`.
  8. Return `{ ok: true, data }`.
- **Examples**:
  1. Valid JSON string of `createReplayRecorder(10, [])`: returns `{ ok: true, data: { m25Version: M25_VERSION, seed: 10, mutators: [], inputs: [] } }`.
  2. Object `{ m25Version: "old", seed: 10, inputs: [] }`: returns `{ ok: false, reason: "version_mismatch", expected: M25_VERSION, actual: "old" }`.
  3. Invalid JSON string `"{bad"` -> `{ ok: false, reason: "parse_error" }`; string `"[]"` -> `{ ok: false, reason: "invalid_json" }`; string of length 25601 -> `{ ok: false, reason: "too_large" }`.

---

### 3.14 `seedAbyssalThermalVents(engine, maxVents = 12)`

Deterministically places finite-mass abyssal thermal vents on submerged flow-grid cells whose sampled terrain elevation is below `-0.15`.

- **Parameters**:
  - `engine`: object expected to contain `engine.m25.ventMu`, `engine.m25.engines.ventCells`, `engine._geoGrid`, and optional `engine._geoW` (defaults to `256` if falsy) and `engine._geoH` (defaults to `192` if falsy).
  - `maxVents` (optional number, default `12`): maximum number of vents to place.
- **Behavior**:
  1. Let `m = engine?.m25`, `engS = m?.engines`.
  2. If `!m`, `!m.ventMu`, `!engS`, `!engS.ventCells`, or `!engine._geoGrid`, return `0`.
  3. Compute $\text{cap} = \max(0, \min(64, \text{ToInt32}(\text{maxVents})))$ if `Number.isFinite(maxVents)`, else `12`.
  4. Zero-fill `engS.ventCells` and `m.ventMu`.
  5. Let `geo = engine._geoGrid`, `geoW = engine._geoW || 256`, `geoH = engine._geoH || 192`.
  6. Initialize `cnt = 0`.
  7. Iterate in row-major order:
     - Outer loop: `fy` starts at `4`, increments by `5`, while `fy < M25_FLOW_H - 4` and `cnt < cap`.
     - Inner loop: `fx` starts at `3`, increments by `7`, while `fx < M25_FLOW_W - 3` and `cnt < cap`.
     - Sample elevation $h = \text{geo}[\min(\text{geoH} - 1, \text{fy} \times 4 + 2) \times \text{geoW} + \min(\text{geoW} - 1, \text{fx} \times 4 + 2)]$.
     - If $h < -0.15$:
       - `engS.ventCells[cnt] = fy * M25_FLOW_W + fx`.
       - `m.ventMu[cnt] = 4000`.
       - Increment `cnt` by `1`.
  8. Set `engS.ventCount = cnt`.
  9. Return `cnt`.
- **Examples**:
  1. Dry planet (`_geoGrid` filled with `0.0` or `-0.15`): places `0` vents, sets `engS.ventCount = 0`, returns `0`.
  2. Ocean planet (`_geoGrid` filled with `-0.5`, `maxVents = 5`): places `5` vents at the first 5 `(fy, fx)` grid points starting with `(4, 3)`, `(4, 10)`, `(4, 17)`, etc., sets each `ventMu[k] = 4000`, sets `engS.ventCount = 5`, returns `5`.
  3. `maxVents = 100` clamps `cap` to `64`. `maxVents = -3` clamps `cap` to `0` and clears existing vents.

---

### 3.15 `harvestAbyssalVent(engine, ventIdx, wantMu)`

Deducts an integer amount of milli-units from a single abyssal thermal vent reservoir.

- **Parameters**:
  - `engine`: object with `engine.m25.ventMu`.
  - `ventIdx`: vent index.
  - `wantMu`: requested milli-units.
- **Behavior**:
  1. Let `m = engine?.m25`. If `!m` or `!m.ventMu`, return `0`.
  2. If `!Number.isFinite(ventIdx)` or `!Number.isFinite(wantMu)`, return `0`.
  3. Let $\text{idx} = \text{ToInt32}(\text{ventIdx})$. If $\text{idx} < 0$ or $\text{idx} \ge \text{m.ventMu.length}$, return `0`.
  4. Let $\text{want} = \lfloor \text{wantMu} \rfloor$. If $\text{want} \le 0$, return `0`.
  5. Let $\text{avail} = \text{m.ventMu}[\text{idx}]$. If $\text{avail} \le 0$, return `0`.
  6. Let $\text{take} = \min(\text{avail}, \text{want})$.
  7. Set $\text{m.ventMu}[\text{idx}] = \text{avail} - \text{take}$.
  8. Return `take`.
- **Examples**:
  1. `ventMu[0] = 4000`, `harvestAbyssalVent(engine, 0, 750.9)`: `want = 750`, `ventMu[0]` becomes `3250`, returns `750`.
  2. `ventMu[0] = 200`, `harvestAbyssalVent(engine, 0, 500)`: `ventMu[0]` becomes `0`, returns `200`.
  3. `ventIdx = -1` or `ventIdx = 64` or `wantMu = 0.5` (`floor` is `0`) or `wantMu = NaN`: returns `0` with no mutation.

---

### 3.16 `resolveRegionalEcotype(inQuarryDepth, isNightCryo, isAbyssalMarine)`

Determines a probe's regional ecotype code according to a fixed priority order.

- **Parameters**:
  - `inQuarryDepth`: numeric quarry depth.
  - `isNightCryo`: boolean-like flag for night cryogenic zone.
  - `isAbyssalMarine`: boolean-like flag for abyssal marine zone.
- **Priority Rules** (evaluated strictly in order):
  1. If `isAbyssalMarine` is truthy, return `3` (`ECOTYPE_ABYSSAL_SKIMMER`).
  2. Else if `Number.isFinite(inQuarryDepth)` and `inQuarryDepth >= 4`, return `1` (`ECOTYPE_DEEP_EXCAVATOR`).
  3. Else if `isNightCryo` is truthy, return `2` (`ECOTYPE_CRYO_HARDENED`).
  4. Else return `0` (`ECOTYPE_NONE`).
- **Examples**:
  1. `resolveRegionalEcotype(6, true, true)` -> `3` (abyssal marine has highest priority).
  2. `resolveRegionalEcotype(4, true, false)` -> `1` (deep excavator beats night cryo).
  3. `resolveRegionalEcotype(3.9, true, false)` -> `2`; `resolveRegionalEcotype(NaN, false, false)` -> `0`.

---

### 3.17 `stepRogueSchismCheck(engState, faction, lambda, fidelity, hasOwnedRelayOrBivouac, activeHives)`

Advances or resets the 600-tick rogue schism telegraph timer for a faction and resolves either an aberration-only state or a full rogue schism spawn once the timer reaches 600 ticks.

- **Parameters**:
  - `engState`: engine state object.
  - `faction`: faction identifier (masked to `faction & 15`).
  - `lambda`: numeric divergence metric.
  - `fidelity`: numeric fidelity metric.
  - `hasOwnedRelayOrBivouac`: boolean-like flag indicating whether an owned relay or bivouac is available to promote to Core.
  - `activeHives`: number of currently active hives.
- **Behavior**:
  1. If `!engState` or `!engState.schismTimer`, return `{ status: "anchored", timer: 0 }`.
  2. Let $f = \text{faction} \ \& \ 15$.
  3. Re-anchor / invalid-telemetry reset:
     - If `!Number.isFinite(lambda)` or `!Number.isFinite(fidelity)` or `lambda <= 0.75` or `fidelity >= 0.65`:
       - Set `engState.schismTimer[f] = 0`.
       - Return `{ status: "anchored", timer: 0 }`.
  4. Increment `engState.schismTimer[f]` by `1`.
  5. If `engState.schismTimer[f] < 600`:
     - Return `{ status: "telegraph", timer: engState.schismTimer[f], remainingTicks: 600 - engState.schismTimer[f] }`.
  6. Threshold reached (`engState.schismTimer[f] >= 600`):
     - Let $\text{hives} = \text{activeHives}$ if `Number.isFinite(activeHives)`, else `16`.
     - If `!hasOwnedRelayOrBivouac` or $\text{hives} \ge 16$:
       - Clamp `engState.schismTimer[f] = 600`.
       - Return `{ status: "aberration_only", reason: (hives >= 16 ? "hive_cap" : "no_anchor") }`. (Note: if both conditions fail, `"hive_cap"` takes precedence.)
     - Otherwise (spawn schism):
       - Reset `engState.schismTimer[f] = 0`.
       - Set `engState.schismRetagSlice[f] = 0`.
       - If `engState.schismTargetFac` is truthy, set `engState.schismTargetFac[f] = hives & 15`.
       - Return `{ status: "schism_spawned", bountyOnReconquest: 0, schemaOnReconquest: 0, imprintOnReconquest: 0, retagTicks: 8 }`.
- **Examples**:
  1. Fresh `engState`, `stepRogueSchismCheck(engState, 1, 0.80, 0.50, true, 4)`:
     Increments `schismTimer[1]` to `1`, returns `{ status: "telegraph", timer: 1, remainingTicks: 599 }`.
  2. Next tick with `lambda = 0.75` (or `fidelity = 0.65` or `lambda = NaN`):
     Resets `schismTimer[1]` to `0`, returns `{ status: "anchored", timer: 0 }`.
  3. With `schismTimer[1] = 599`, `lambda = 0.90`, `fidelity = 0.40`:
     - If `hasOwnedRelayOrBivouac = true` and `activeHives = 5`: resets `schismTimer[1] = 0`, sets `schismRetagSlice[1] = 0`, sets `schismTargetFac[1] = 5`, returns `{ status: "schism_spawned", bountyOnReconquest: 0, schemaOnReconquest: 0, imprintOnReconquest: 0, retagTicks: 8 }`.
     - If `hasOwnedRelayOrBivouac = false` and `activeHives = 5`: clamps `schismTimer[1] = 600`, returns `{ status: "aberration_only", reason: "no_anchor" }`.
     - If `hasOwnedRelayOrBivouac = false` and `activeHives = 16`: clamps `schismTimer[1] = 600`, returns `{ status: "aberration_only", reason: "hive_cap" }`.
