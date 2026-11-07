# Combat response implementation

User authorized code implementation on October 31, 2026, including provisional values where tuning remains open. Branch: `gpt/combat-systems`, stacked on the HUD/player fix in `gpt/art-followups` (PR #7). This is a playable implementation for review, not a balanced release or live deployment.

## Current engineering checkpoint

The subsequent rebuild-readiness work consolidates saves/UI/world ownership, fixes walking escape paths that missed middle-route terrain, and removes duplicate artillery drawing geometry. Current validation and all remaining structural/performance deferrals are in [the rebuild audit](../../audit/rebuild-readiness-2026-10-31.md). The original validation numbers below are historical; final executable conformance has 76 passes and four explicit manual Force-policy reviews, zero failures. The broader source-rule manual inventory, human/device acceptance and provisional balance remain separate. Card Editor migration remains Claude-only via [the exact checklist](../combat-card-migration.md).

## Implemented

- Time-based spawning remains. A second spawn stream follows sustained DPS and kill rate relative to expectations for the current simulated minute. Aggression rises along a smoothed curve through all seven named tiers and falls faster when performance drops. Extra spawning and randomized, distributed swarm events increase with aggression. EXP and kill-drop NVN increase modestly.
- The HUD always shows aggression tier and progress toward the next threshold. Major increases use top-centre alerts; swarm events use left-side notices; weapon-ready messages stay right.
- Existing enemies adopt and lose intelligence after committed telegraphs finish. Flanking, Seer scatter/prediction, faster Bulwark facing and screening of ranged allies are implemented. Elite units gain health, speed, damage, armor and firing rate, with ground-telegraphed attacks. Intelligence remains separate from elite rank.
- Conclave links boost defenders, intercept attacks and reduce brain damage by 90/60/30/0 percent at 3+/2/1/0 links. Any non-elite family can be linked, including weaker Conclaves. Two brains increase capacity and recruitment speed by more than 3x. Capacity also grows with age. Brain death frees defenders; depleted survivors can be reclaimed after recovery without minting new extractable NVN.
- NAM no longer captures or consumes enemies. It slows and attracts by size resistance, siphons internal NVN slowly and exposed NVN quickly, then damages through a normal explosion. Only explosion radius grows with fuel. Hitting a brain siphons its network; hitting a subordinate is local. Fuel becomes collectible on detonation. Ordinary reserves remain depleted; elites regenerate after a delay; top elites, Watcher and bosses regenerate immediately after siphoning ends. Regeneration is blocked for the remaining NAM lifetime, including slow-frame gaps and overlapping effects. Mythic repeats start with empty fuel accounting.
- Bulwark shield geometry and rendered arcs agree. CLR bypasses shields entirely. Rear fire and sustained BMR remain effective; broken shields have a vulnerability window. Ordinary regeneration pauses under fire; elite regeneration continues. Appropriate weapon counters bypass 90% of the new percentage armor.
- All live Batteries coordinate across the arena. A barrage can start with one probing marker and follow with predictive placements, or place the field together. Markers never chase. Common-impact and individually timed follow-ups are supported. Success affects later strategy probability through shared intelligence-limited learning. At VERY HIGH intelligence and above the field has one geometric safe pocket, inside current arena bounds and live SLC distance. OVR still provides a distinct time-based escape opportunity.
- The final boss freezes adaptation and uses the simulated-time-weighted run average. Health no longer depends on instantaneous end-of-run DPS or weapon investment. Existing enemies keep their intelligence; Conclave recruitment continues but spawning stops. HIGH average intelligence and above enables arena contraction, periodic unavoidable positional damage and defeat after a three-minute self-destruct deadline. Low-intelligence encounters have no forced deadline. Existing shield-break vulnerability and Interdict remain.
- OVR collapse damages a narrow band near its bubble, without knockback, with a separate OVR damage-ledger entry.
- Normal Spires have visible panels: 0.2 s seam split, 0.5 s retraction, then base-arch emergence. The live `relicCrawlPose` path has been replaced. Boss/Mega doors use longer seam/hold/retract variants as provisional ominous sequences.

## Provisional values and budgets

All new base-system values are in `GAME.response`; door stages are in `GAME.spires.doors`. They are deliberately exposed to Shift+T tuning. They are not Card Editor per-rank values.

| Area | Initial values / limits |
| :---- | :---- |
| Aggression | Score thresholds 0/.5/1/1.5/2.2/3.2/4.5; rise 4 s, fall 1.2 s; 3 s kill-rate window |
| Additional spawning | Base 18/s scaled by intelligence and run time; max 8 new response births/frame within the existing global birth budget |
| Swarm events | Base 32 s interval and 12 units; frequency and size scale with intelligence; groups use actual open Spires |
| Rewards | Up to +18% EXP and kill-drop NVN |
| NVN | Internal extraction .08/unit/s; external extraction 24/unit/s; link reserve 6 per unit lifetime; ordinary reserves do not regenerate |
| NAM | 160 pull speed; 6 base explosion damage per siphoned NVN multiplied by existing potency; +1.2% explosion radius/NVN, max 2.5x; pull radius stays fixed |
| Conclave | 6 initial links, +1 capacity/12 s; nonlinear brain factor; 96 links/brain, depth 8; recruitment scans up to 32 spatial cells/16 candidates on staggered updates; only 96 links drawn |
| Shield | 120/210/280 degree coverage by existing normal/elite/prime flags; 3 s broken window and ordinary damage-free delay |
| Elite telegraphs | 24 active, pooled; 1.2 s base warning and 7 s base interval; warning accelerates with intelligence |
| Artillery | Existing 640-cell budget; cells/volley state pooled; .45 s minimum initial warning; staged follow-ups can have shorter common-impact windows |
| Final boss | HIGH average threshold .5; 180 s deadline; 65% maximum arena contraction; 30 s grace, then 4% raw maximum-health damage every 8 s |
| OVR collapse | 140 base damage in the .88R–1.12R band, no knockback |
| Boss/Mega doors | Boss .45 s split/.4 hold/.9 retract; Mega .8/.6/1.4; provisional visual/movement timing |

The integration follow-up validates candidate escape pockets against SLC charge/NVN, Interdict, terrain, current arena bounds and committed elite telegraphs. High-intelligence initial and follow-up warnings have a provisional 1.2 s floor, with a .3 s reaction allowance for walking. If no distant route is executable the pocket may remain at the player; if that point is already threatened by an elite telegraph, the field is withheld while the committed probe remains. Future enemy movement/attacks and human reaction still require playtesting. Numeric defaults are not claims that the current balance is good.

## Card and design work still requiring review

- Claude must update/sync Card Editor text and stat rows for capture/mass wording, NAM fuel potency, Tidal Lock projectile absorption and repeat collapses. CLR shield-fracture/Delta P text also needs review now that Bulwark shields are bypassed. `data/cards.json` and generated `editor-copy.js` were not edited. The game uses existing potency/upgrade fields with the new NVN formula; it does not invent per-rank card values.
- The legacy permanent NAM roster remains marked for redesign in Appendix A. Existing potency/range/duration nodes still affect the corresponding live parameters, but their old capture/mass labels need migration.
- Aggression-exclusive resources and replacing OVR acquisition are exploratory O-39 ideas, not implemented mechanics.
- Exact intelligence curves, boss grace/damage, learning rates and emergence staging remain playtest decisions, not settled balance.

## Validation

- **37 behavior checks pass**, including slow frames, overlapping NAM, depleted-unit relinking, shield vulnerabilities, distributed waves and arena-bounded escape pockets.
- **SMOKE PASS**: all six weapons, OVR damage and drafting exercised.
- All seven existing broad scenarios passed in a single-observation run (`--jobs 1 --fast`); this is contract coverage, not an old-game equivalence or repeated stability proof.
- Rifle benchmark on this machine: unchanged baseline **10.82 ms sim / 1.61 ms draw**, new build **10.67 / 1.58 ms**. This initial pair is within noise. A final confirmation measured 5.20 ms sim / .80 ms draw under lighter machine load; no speedup is claimed from these variable headless runs, and these are not device FPS.
- High-intelligence 4,000-enemy workload: 81 live links, 24 elite telegraphs, 547 artillery cells and four NAM fields exercised without invalid coordinates, capture flags or budget overflow. CPU median **2.8 ms**, p95 **16.1 ms**, excluding drawing. The tail is close to a frame budget; real-device high-intelligence playtesting is required before release.
- The same five stale conformance checks remain; no new conformance failures were observed.

Screenshots: [Conclave/NAM](../../audit/combat-response/conclave-nam.png), [artillery](../../audit/combat-response/artillery.png), [doors](../../audit/combat-response/spire-doors.png). Raw validation summary: [validation.json](../../audit/combat-response/validation.json).

Run `tests/response/run.py` for the new behavior contracts and `tests/response/stress.py` for the bounded high-intelligence CPU workload. The existing smoke and scenario suites remain required. Old-reference equivalence is intentionally not expected for this gameplay redesign; it remains appropriate for unrelated refactors.

The existing conformance suite still has five retired limit failures (`limits`, `force-limits-*`). Boss-resistance and NVN-merge fixtures were updated to the approved contracts rather than preserving obsolete expectations. Generated conformance reports stay under ignored `.venv/`.

## Integration follow-up, October 31

- Fixed cross-brain recruitment bypassing a stripped defender's recovery window.
- Added executable artillery escape checks and provisional warning floor described above. Existing markers remain fixed and retain launch intelligence.
- Added full-run scripted diagnostics, separate staged boss diagnostics, draw/heap allocation sampling, and two focused regressions. Detailed evidence and limitations: [integration review](../../audit/combat-response/integration-review.md).
- Exact Claude-only editor checklist: [combat-card-migration.md](../combat-card-migration.md). Source/generated cards remain untouched.
