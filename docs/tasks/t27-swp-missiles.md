# T27: SWP missile artillery

Branch `gpt/t27-swp-missiles`, from main `16d74be`. Baseline smoke PASS.
Queue claim ACTIVE. Deliver a PR after the required decisions and implementation.

## Latest instruction / confirmed behavior

Tyler: take T27, raise O-41/O-45 gaps without deciding them; cover O-41–44 in
bulk first, then proceed. Latest explicit O-45 confirmation: spreading the
fixed payload over a larger footprint thins its damage density. Concentrating
it permits full overlapping damage. Resizing changes neither count nor cost.
This confirms behavior, not missing numerical damage/range/cost/cooldown values.

Pending latest policy ledger: PR #27 at d7f50b6
(`docs/tasks/design-decisions-nov3.md` and corrected design.md). Main still has
older summaries. Preserve already-settled Q1–119 corrections; no duplicate
questionnaire about CLR confirmation, DRN target ordering, SWP minimum-radius
click or Interdict nearest-valid endpoint. First-node/progression guarantee
architecture remains HELD; Claude owns T24–T26 and editor/card definitions.

## Bulk discussion scope

- O-41: DSH provisional distance/cooldown/invulnerability; no-valid-SLC-destination
  behavior; SWP enhanced blast geometry beyond already-approved greater damage
  and counter effectiveness. Node costs/migration/guarantee remain with T24 and
  the explicit hold, not invented here.
- O-42: tutorial reveal/camera pause synchronization and automatic-collection
  handling after reveal. Actual first-NVN collection already completes discovery;
  zero starting fuel without upgrades is already the intended economy direction.
- O-43: numerical harder-aim presets for testing. Baseline0.5%, no aggression
  scaling, CLR hold-second-click/release/cancel and fresh confirmation after pause
  are settled; controller mapping remains deferred.
- O-44: base polygon count/radius; conventional duration/recovery; enhanced fee,
  ongoing drain and shutdown cooldown<2 s; contact damage/slow/tick settings.
  Target order, perfect following, no per-interception fee, ordinary rounds only,
  beam passage by default and OVR restart rules are settled.

The O-41–44 answers below are approved. DSH, tutorial, aim presets and DRN are documentation/handoffs here; their implementations are not added to the SWP PR. SWP numerical approvals follow below; visual tuner defaults alone were not used as gameplay specifications.

## Tyler's bulk answers — O-41–44

Recorded verbatim selections: 1A; 2B with the qualification below; 3B with
"upgrades expand them more"; 4A; 5B; 6A; 7B; 8A; 9A; 10A; 11A.

| Item | Approved result |
|---|---|
| 1 / O-41 DSH | Distance90; cooldown1.5 s; dash motion/invulnerability0.15 s. |
| 2 / O-41 SLC | Cancel/refuse without payment only when the player is physically inside Interdict before SLC tries to trigger. Alert exactly **DISABLED: SLC**. This newest explicit exception supersedes earlier generic BLOCKED wording for this condition. Do not generalize cancellation to every obstructed endpoint. Outside-to-field routes still shorten to the closest valid endpoint and pay when committed. |
| 3 / O-41 SWP | NVN enhancement increases individual explosion radius as well as damage/counter effectiveness; upgrades expand those explosions further. Approved starting blast radii are 12 conventional / 18 enhanced. Footprint size remains separate from explosion radius. |
| 4 / O-42 reveal | Resume the world only after the NVN bar is shown and the camera has returned to the player. |
| 5 / O-42 discovery collection | Require the player to approach the first NVN pickup manually; Magnet/arena-wide collection must not automatically complete this discovery step. |
| 6 / O-43 aim tests | Retain0.5% baseline; test fixed1%,2%,5% simulation-speed presets. No aggression scaling, no controller pass now. |
| 7 / O-44 DRN geometry | Three drones with closed triangular links, radius150. |
| 8 / O-44 conventional DRN | Free deployment lasts5 s; recharge10 s beginning when it ends. |
| 9 / O-44 enhanced DRN | Activation20 NVN plus4 NVN per simulation second; shutdown cooldown1 s. Full100 fuel supports20 s before other gains/reductions. |
| 10 / O-44 contact | Base140 DPS; enhanced280 DPS plus25% slow while touching; per-enemy hit interval0.1 s. Base numbers precede shared scaling/upgrades. |
| 11 / O-44 clocks | DRN deployment, ongoing drain and recovery follow world simulation time, including aiming slowdown. |

These are base-system choices, not Card Editor per-rank rows or new recipes.
Claude's tree costs/migration/guarantee work remains held/owned as previously
specified. Existing saves retain SLC; no guessed activation-node grant.

## T27 numerical and rollout approvals

Tyler approved the proposed package with one replacement: **1 second**, rather
than 1.75 seconds, from offscreen to impact (world simulation time).

- 16 missiles; 60 base damage per missile; blast radius12 conventional /18 NVN.
- Cast-centre range600; footprint radius45–180; cooldown9 s.
- Future enhanced activation25 NVN, ×2 missile damage; explosion upgrades may
  enlarge blasts further. Resizing never changes count or cost.
- **Ship conventional free SWP first; enhanced activation remains pending T24.**
- **Retain saves; hold incompatible offers pending Claude.** No replacement
  orbital/Automation/transformation card values or recipes invented here.

O-41–44 approvals above are handoffs to their owning tasks. Existing saves and
node IDs remain intact. The old directional-preview hard constraint in CLAUDE.md
and old orbital descriptions on main are superseded for T27 by these explicit
instructions and the corrected PR27 ledger; Claude must update canonical copy.

Q72 resolved by Tyler: use the existing visible bubble boundary and matching
hemispherical height. Descending contact replaces the ground impact and clips
damage outside the OVR interior. No separate radius/height is introduced.

## Implementation / owner handoffs

`weapon-swp.js` replaces the live beam/path owner directly. It uses a bounded,
reused missile/explosion pool under the existing 1,600 friendly-shot budget;
whole salvos are admitted before readiness is consumed. Each missile samples a
uniform-area point inside the selected regular polygon once. Outside samples
are wasted, not rerolled. The centre is fixed; only actual pointer movement
resizes it. The normal control is RMB click → drag → LMB; RMB cancels another
weapon without falling through to SWP. Settings persists an optional hold/release
mode. Pausing/blur cancels targeting. Flight and recharge use world simulation
time; the approved offscreen return is 1 second. No passive enemy attack remains.

Dome collision reuses the existing bubble boundary and its approved matching
hemisphere; contact occurs at positive height, replaces ground damage, and clips
interior recipients. Ground blasts outside the dome also cannot spill inside.
The same missile object owns its terminal explosion, preventing a second hit.

Tuner defaults provide cyan/white cores, trails, cached glow and expanding flash
rings. The approved polygon/radius overlay replaces the tuner's circle and does
not reveal individual impact samples. Visual foot90/flight.7/blast12 are recorded
as presentation reference; actual footprint45–180, blast12 and return1 s come
from Tyler's gameplay approval. T16 still owns missile-body art proposals.

Claude follow-up (no cross-lane files edited):
- Update canonical design.md/CLAUDE.md and Card Editor acquisition copy to the
  approved controls, fixed payload and numeric baseline. Main's old directional
  hard constraint and orbital card claims are superseded by Tyler's instructions.
- T24/T25 provide the enhanced activation unlock; cost25, damage×2 and blast18
  remain approved but inactive here. No guessed node grant or save migration.
- Author compatible missile upgrades, blast-growth values and replacements for
  orbital paths/recasts/Automation/transformation/hybrid offers. All SWP upgrade
  offers are held; acquisition remains available with accurate runtime help.
  Definitions and permanent node ownership are retained. Existing plain damage
  and recovery bonuses still apply; obsolete path/range/trace behavior does not.
- Passive counter-missiles stay pending their unlock/card allowance/recovery
  values; none were invented from the visual tuner. This rollout is the approved
  conventional active salvo, not a claim that the future card system is built.
- O-41–44 DSH/SLC/tutorial/DRN answers above are recorded for their respective
  owners; T27 does not implement those separate systems.

## Validation

- Baseline and final `python3 tools/smoke.py`: SMOKE PASS, all six weapons damage.
- `python3 tests/hardening/run.py --scenario swp_contracts.js --repeat --json docs/audit/t27-swp-contracts.json`:
  26 contracts pass twice, digest `abdf3d27d5161172`.
- `python3 tests/response/run.py --json docs/audit/t27-response.json`: 58 pass.
- `python3 tests/hardening/run.py --scenario swp_unaffected.js --ref 16d74be --repeat --json docs/audit/t27-unaffected.json`:
  reference and working stable twice, identical `f944cf7152496fe7`. Tests real
  BLK/SLC/NAM/DRN/CLR casts and saved SWP node IDs/investment. This is intentionally
  scoped equivalence; the legacy SWP card/directional-cast oracle cannot remain
  equivalent to a new missile weapon. Its obsolete fixture calls were updated.
- Initial canonical BMR samples retained at `bench/results/t27-before-v54.json`
  and `t27-after-v54.json`: 7.64→9.75 ms sim, 7.30→8.96 ms draw, zero terrain
  bakes/errors. Alternating matrix and actual SWP profile pending; no speedup or
  player-device FPS claim from these single observations.
