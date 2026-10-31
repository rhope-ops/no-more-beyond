# Combat integration review — October 31, 2026

This checkpoint fixes two confirmed interaction defects. It is not balance acceptance.

## Changes

- Recruitment now respects a stripped defender's recovery timer even when another brain attempts takeover. Previously only the recruiting brain's timer was checked.
- Artillery pocket selection now checks SLC charges and NVN, the real Interdict stop, terrain at arrival, walking distance with reaction allowance, current arena bounds, and existing elite telegraphs. A blocked dash can fall back to walking. High-intelligence warning windows have a provisional 1.2-second minimum and .3-second walking reaction allowance. Earlier probe cells cannot cover the selected pocket. When routes are unavailable the pocket may remain at the player; a field is withheld if that fallback is already threatened by an elite telegraph. Already committed probes remain.
- These checks do not predict future overlapping enemy attacks or prove a human can execute the move. Walking-path terrain sampling currently uses nearby terrain at the departure point; long routes and moving enemies still require playtesting.

## Diagnostics

`tests/response/integration.py` drives natural runs to death or the encounter limit using real update/draw calls. All six weapons are granted and initial path ranks are 0/3/9; these are declared synthetic builds, not measured typical player builds. The controller circles, aims BMR, attempts DRN/NAM and selects first earned draft offers. It does not refill resources or grant invulnerability. Simulation uses .1-second steps, so timing conclusions are diagnostic only.

| Setup | Death at simulated seconds | Kills | Peak population | Peak aggression tier |
|---|---:|---:|---:|---:|
| Weak (rank 0) | 84.4 | 144 | 580 | 1 |
| Typical label (rank 3) | 89.7 | 635 | 1,279 | 5 |
| Strong label (rank 9) | 68.5 | 811 | 335 | 6 |

The first observed runs spent 75 NVN and collected approximately 29.89 / 5.30 / 0 net NVN respectively. Net samples can miss simultaneous expenditure/income. The follow-up harness instruments payment and collection separately, but its repeat aborted on a missing `radiantFrames` script global after completing the weak setup. Exact-ledger results for all three builds remain unfinished. No run reached the boss naturally. These results demonstrate response escalation and poor controller survivability, not a justification to lower enemy damage. Progression was level 3/1/1; poor pickup collection makes this unsuitable for calibrating earned late-run builds. Existing targeted contracts separately verify aggression decay, finite shared reserves, external-target advantage, and regeneration suppression.

`tests/response/boss_diagnostics.py` separately forces a final encounter at 900 seconds, with declared average intelligence .1/.5/.9. The unranked setup remained in play after 210 seconds; rank 3 defeated the boss at about 163.4 seconds with 8 HP; rank 9 defeated it at about 2.1 seconds with 76 HP. Artificially granting all path upgrades produces an enormous spread. Calibrate against representative earned builds before changing health, pulse damage or the deadline. These encounters do not establish complete-run boss accessibility. Raw output: `boss-runs.json`.

## Performance and readability

The 4,000-enemy diagnostic includes four NAM fields, 81 links, 24 elite telegraphs and 547 artillery cells. Coordinates and budgets pass. Separate draw samples and sampled heap allocations are now collected. The first sample measured p95 27.5 ms simulation / 31.4 ms drawing; a later allocation-profiled run measured 49.1 / 53 ms. These noisy runs overlapped other browser diagnostics and include instrumentation overhead. They are not comparable paired optimization evidence or real-device FPS. The rifle benchmark measured 31.39 ms simulation / 4.44 ms drawing under that load versus the earlier 10.67 / 1.58 baseline; the workload environment is confounded, so no regression percentage is claimed.

The first allocation profile included lazy enemy response initialization (~1 MB); this must not be mistaken for continuous per-frame allocation. The harness now initializes response records before sampling. Other sampled allocations include spatial grid maintenance and swarm updates; no allocation optimization is claimed without a controlled comparison.

`busy-combat.png` was visually inspected. Overlapping warnings/enemy geometry heavily obscure the player in this synthetic worst case. Alert visibility, safe-pocket recognition and Spire emergence under this pressure are **not accepted**. Existing door timing and emergence contracts pass; the visual scene needs a controlled, representative playtest and reduced clutter before release.

## Verification and remaining work

- Baseline and post-change smoke: **SMOKE PASS**, all weapons/OVR/drafting.
- Final targeted contracts: **39 PASS**, including recovery across brains and unavailable/Interdicted SLC escape rejection. Longer-warning tests observe after .36 seconds rather than .3, matching the committed .35-second follow-up.
- Repeated broad scenarios confirmed stable saves, skills and finale. The bosses attempt failed on incomplete script loading (`GAME is not defined`); the remaining suite was stopped after heavy renderer/server instability; do not treat this as seven repeated passes. Prior seven single-observation passes remain historical evidence.
- No old-game equivalence claim: these are intentional gameplay changes. No generated conformance reports or Card Editor files changed.
- Claude's exact migration checklist: `docs/tasks/combat-card-migration.md`.
- Next: representative earned-build controllers, exact resource ledgers over sustained late combat, controlled CPU/draw profiles without competing renderers, remaining broad stability checks, and human validation of warning readability/door sequences. Boss tuning and NAM external-target profitability remain provisional.
