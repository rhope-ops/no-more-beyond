# Card conformance audit

Source commit: `ce4642b15a3c9369289116fb46c9496ed7c76200`. Editor SHA256: `c76b6a26717548b993f94790747ce59f152d16f8c715c1633cf80b5c8891f8dd`.

Run: `python3 tools/audit_cards.py --json docs/audit/cards.json`. Exit 1 means discrepancies were found, not a harness crash.

## Method and limits

All 61 records and every declared rank are inventoried, including inactive catalog cards. Ordinary ranks are exercised at all six numeric tiers. Tiers 4/5 are synthetic probes of editor tierRows: current ringRarity caps natural ordinary offers at tier 3. These extra probes do not establish natural reachability. For each tier, preceding ranks are actually taken in sequence. Special-card prerequisites are established before takeOffer. Each weapon group uses isolated seeded storage, fake time, disabled animation loop and sound. Numeric observations come from player state or actual cast products, never the card preview generator.

The sync script transports text; it does not define the editor baseline generator. Rows are fixed-baseline transitions, not cumulative build values. Multipliers and additive increments are projected onto the printed baseline; runtime before/after are retained in JSON. Printed endpoint precision sets tolerance. Clamped cumulative values can therefore expose a row claiming a gain after a cap. Absolute mode/count claims use actual cast results. Blank or uninstrumented contracts are explicitly NOT MEASURABLE. Static prose and visual fidelity are not comprehensively machine-checked.

The editor still identifies Generation as `_multi`; the runner explicitly measures `_generation` and separately flags the stale ID. Inactive Recurrence records are compared to live Recurrence definitions. Catalog-only cards are reported NOT IMPLEMENTED, not treated as shipped regressions. Unbounded cards receive a finite maxRank+1 eligibility probe; infinity is not asserted.

Editor/design conflict: editor Generation rows include tempo/power and Force rows claim Recurrence milestones; design §5 separates these. SLC/SWP Generation placeholders remain open (O-07/O-13). No source was chosen or repaired by this audit.

Summary (individual claims, not cards): MATCH: 1687, MISMATCH: 973, NOT IMPLEMENTED: 24, NOT MEASURABLE: 361.

Card-level worst status: MISMATCH: 28, NOT IMPLEMENTED: 11, MATCH: 21, NOT MEASURABLE: 1.

## Results

Each row below is one rank/tier; details show every nonmatching claim first. Full matching measurements and tolerances are in cards.json.

### BMR

| Card | Rank / tier | Status | Evidence |
|---|---|---|---|
| BMR_corioliseffect | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Massively increases round range. Significantly increases round penetration.) |
| BMR_force | 10 / 0 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.6 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 10 / 1 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.78 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 10 / 2 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 5.05 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 10 / 3 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 5.44 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 10 / 4 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 5.92 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 10 / 5 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 6.7 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 2 / 5 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.9 vs 4.535147392290249 (multiplicative change at editor baseline) |
| BMR_force | 3 / 3 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.48 vs 4.428854875283446 (multiplicative change at editor baseline) |
| BMR_force | 3 / 4 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.64 vs 4.1286827850442585 (multiplicative change at editor baseline) |
| BMR_force | 3 / 5 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.9 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 4 / 2 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.35 vs 4.319561861440943 (multiplicative change at editor baseline) |
| BMR_force | 4 / 3 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.48 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 4 / 4 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.64 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 4 / 5 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.9 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 5 / 2 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.35 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 5 / 3 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.48 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 5 / 4 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.64 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 5 / 5 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.9 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 6 / 1 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.26 vs 4.054893536227527 (multiplicative change at editor baseline) |
| BMR_force | 6 / 2 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.35 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 6 / 3 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.48 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 6 / 4 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.64 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 6 / 5 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.9 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 7 / 0 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.2 vs 4.145641092425708 (multiplicative change at editor baseline) |
| BMR_force | 7 / 1 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.26 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 7 / 2 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.35 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 7 / 3 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.48 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 7 / 4 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.64 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 7 / 5 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.9 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 8 / 0 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.2 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 8 / 1 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.26 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 8 / 2 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.35 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 8 / 3 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.48 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 8 / 4 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.64 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 8 / 5 | MATCH 2, MISMATCH 1 | ROUND WIDTH: 4.9 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 9 / 0 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.2 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 9 / 1 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.26 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 9 / 2 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.35 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 9 / 3 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.48 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 9 / 4 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.64 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_force | 9 / 5 | MATCH 3, MISMATCH 1 | ROUND WIDTH: 4.9 vs 4.0 (multiplicative change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_generation | 1 / 0 | MISMATCH 1, MATCH 2 | gameId: BLK_multi vs BLK_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.) |
| BMR_generation | 1 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 1 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 1 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 1 / 4 | MISMATCH 2, MATCH 1 | gameId: BLK_multi vs BLK_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 1 / 5 | MISMATCH 2, MATCH 1 | gameId: BLK_multi vs BLK_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 10 / 0 | MISMATCH 2 | PROJECTILES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.071s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 10 / 1 | MISMATCH 2 | PROJECTILES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.067s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 10 / 2 | MISMATCH 2 | PROJECTILES: 7 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.061s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 10 / 3 | MISMATCH 2 | PROJECTILES: 7 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.054s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 10 / 4 | MISMATCH 2 | PROJECTILES: 8 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.047s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 10 / 5 | MISMATCH 2 | PROJECTILES: 8 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.037s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 2 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 2 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 2 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 2 / 4 | MATCH 1, MISMATCH 1 | CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 2 / 5 | MISMATCH 2 | PROJECTILES: 6 vs 3.0 (additive change at editor baseline); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 3 / 0 | MATCH 2, MISMATCH 1 | MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 3 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 3 / 2 | MATCH 1, MISMATCH 2 | CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 3 / 3 | MATCH 1, MISMATCH 2 | CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 3 / 4 | MISMATCH 3 | PROJECTILES: 4 vs 2.0 (additive change at editor baseline); CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 3 / 5 | MISMATCH 3 | PROJECTILES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 4 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 4 / 2 | MISMATCH 2 | PROJECTILES: 3 vs 2.0 (additive change at editor baseline); CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 4 / 3 | MISMATCH 2 | PROJECTILES: 3 vs 2.0 (additive change at editor baseline); CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 4 / 4 | MISMATCH 2 | PROJECTILES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 4 / 5 | MISMATCH 2 | PROJECTILES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 5 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 5 / 2 | MISMATCH 2 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 5 / 3 | MISMATCH 2 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 5 / 4 | MISMATCH 2 | PROJECTILES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 5 / 5 | MISMATCH 2 | PROJECTILES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 6 / 0 | MATCH 2, MISMATCH 1 | MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 6 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 6 / 2 | MISMATCH 3 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 6 / 3 | MISMATCH 3 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 6 / 4 | MISMATCH 3 | PROJECTILES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 6 / 5 | MISMATCH 3 | PROJECTILES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 7 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 7 / 2 | MISMATCH 2 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 7 / 3 | MISMATCH 2 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 7 / 4 | MISMATCH 2 | PROJECTILES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 7 / 5 | MISMATCH 2 | PROJECTILES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 8 / 0 | MISMATCH 1, MATCH 1 | PROJECTILES: 2 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade) |
| BMR_generation | 8 / 1 | MISMATCH 2 | PROJECTILES: 2 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 8 / 2 | MISMATCH 2 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 8 / 3 | MISMATCH 2 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 8 / 4 | MISMATCH 2 | PROJECTILES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 8 / 5 | MISMATCH 2 | PROJECTILES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline) |
| BMR_generation | 9 / 0 | MISMATCH 2, MATCH 1 | PROJECTILES: 2 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 9 / 1 | MISMATCH 3 | PROJECTILES: 2 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.078s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 9 / 2 | MISMATCH 3 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.076s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 9 / 3 | MISMATCH 3 | PROJECTILES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.073s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 9 / 4 | MISMATCH 3 | PROJECTILES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.07s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_generation | 9 / 5 | MISMATCH 3 | PROJECTILES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 0.064s vs 0.085 (multiplicative change at editor baseline); MILESTONE / PIERCE: 2 vs 1.0 (additive change at editor baseline) |
| BMR_recurrence | 1 / 0 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 1 / 4 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 1 / 5 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recursion | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. For every 8 rounds fired, fire 2 additional rounds.) |
| BMR_recursion | 2 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. For every 8 rounds fired, fire 2 additional rounds.) |
| BMR_recursion | 3 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. For every 8 rounds fired, fire 2 additional rounds.) |
| BMR_force | 1 / 0 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 1 / 1 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 1 / 2 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 1 / 3 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 1 / 4 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 1 / 5 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 2 / 0 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 2 / 1 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 2 / 2 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 2 / 3 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 2 / 4 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 3 / 0 | MATCH 4 | All measured claims match (see JSON). |
| BMR_force | 3 / 1 | MATCH 4 | All measured claims match (see JSON). |
| BMR_force | 3 / 2 | MATCH 4 | All measured claims match (see JSON). |
| BMR_force | 4 / 0 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 4 / 1 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 5 / 0 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 5 / 1 | MATCH 3 | All measured claims match (see JSON). |
| BMR_force | 6 / 0 | MATCH 4 | All measured claims match (see JSON). |
| BMR_generation | 2 / 0 | MATCH 2 | All measured claims match (see JSON). |
| BMR_generation | 4 / 0 | MATCH 2 | All measured claims match (see JSON). |
| BMR_generation | 5 / 0 | MATCH 2 | All measured claims match (see JSON). |
| BMR_generation | 7 / 0 | MATCH 2 | All measured claims match (see JSON). |
| BMR_postcognition | 1 / 5 | MATCH 3 | All measured claims match (see JSON). |
| BMR_recurrence | 1 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 1 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 1 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 10 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 10 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 10 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 10 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 10 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 10 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 2 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 2 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 2 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 2 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 2 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 2 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 3 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 3 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 3 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 3 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 3 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 3 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 4 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 4 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 4 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 4 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 4 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 4 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 5 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 5 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 5 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 5 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 5 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 5 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 6 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 6 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 6 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 6 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 6 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 6 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 7 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 7 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 7 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 7 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 7 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 7 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 8 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 8 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 8 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 8 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 8 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 8 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 9 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 9 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 9 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 9 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 9 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_recurrence | 9 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| BMR_short_division | 1 / 4 | MATCH 2 | All measured claims match (see JSON). |
| BMR_short_division | 2 / 4 | MATCH 3 | All measured claims match (see JSON). |
| BMR_short_division | 3 / 4 | MATCH 3 | All measured claims match (see JSON). |

### CLR

| Card | Rank / tier | Status | Evidence |
|---|---|---|---|
| CLR_aftershock | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Follow-up ruptures deal 75% of the initial fan’s damage.) |
| CLR_aftershock | 2 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Follow-up ruptures deal 75% of the initial fan’s damage.) |
| CLR_aftershock | 3 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Follow-up ruptures deal 75% of the initial fan’s damage.) |
| CLR_force | 10 / 4 | MATCH 2, MISMATCH 1 | FAN ANGLE: 59.2° vs 44.70200659970978 (multiplicative change at editor baseline) |
| CLR_force | 10 / 5 | MATCH 2, MISMATCH 1 | FAN ANGLE: 67° vs 40.0 (multiplicative change at editor baseline) |
| CLR_force | 3 / 0 | MATCH 3, MISMATCH 1 | FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_force | 3 / 1 | MATCH 3, MISMATCH 1 | FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_force | 3 / 2 | MATCH 3, MISMATCH 1 | FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_force | 3 / 3 | MATCH 3, MISMATCH 1 | FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_force | 3 / 4 | MATCH 3, MISMATCH 1 | FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_force | 3 / 5 | MATCH 3, MISMATCH 1 | FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_force | 6 / 0 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_force | 6 / 1 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_force | 6 / 2 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_force | 6 / 3 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_force | 6 / 4 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_force | 6 / 5 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_force | 8 / 5 | MATCH 2, MISMATCH 1 | FAN ANGLE: 49° vs 41.06731415520738 (multiplicative change at editor baseline) |
| CLR_force | 9 / 0 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_force | 9 / 1 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_force | 9 / 2 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_force | 9 / 3 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_force | 9 / 4 | MATCH 3, MISMATCH 1 | FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_force | 9 / 5 | MATCH 2, MISMATCH 2 | FAN ANGLE: 49° vs 40.0 (multiplicative change at editor baseline); FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_generation | 1 / 0 | MISMATCH 2, MATCH 1 | gameId: CLR_multi vs CLR_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 1 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 1 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 1 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 1 / 4 | MISMATCH 2, MATCH 1 | gameId: CLR_multi vs CLR_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 1 / 5 | MISMATCH 2, MATCH 1 | gameId: CLR_multi vs CLR_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 10 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 7.475s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 10 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 7.07s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 10 / 2 | MISMATCH 2 | FOLLOW-UP RUPTURES: 6 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.504s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 10 / 3 | MISMATCH 2 | FOLLOW-UP RUPTURES: 6 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 5.765s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 10 / 4 | MISMATCH 2 | FOLLOW-UP RUPTURES: 9 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 4.969s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 10 / 5 | MISMATCH 2 | FOLLOW-UP RUPTURES: 12 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 3.904s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 2 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 2 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 2 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 2 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 2 / 4 | MATCH 1, MISMATCH 1 | CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 2 / 5 | MATCH 1, MISMATCH 1 | CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 3 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_generation | 3 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_generation | 3 / 2 | MATCH 1, MISMATCH 2 | CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_generation | 3 / 3 | MATCH 1, MISMATCH 2 | CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_generation | 3 / 4 | MATCH 1, MISMATCH 2 | CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_generation | 3 / 5 | MISMATCH 3 | FOLLOW-UP RUPTURES: 5 vs 2.0 (additive change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 1.17s vs 1.5 (multiplicative change at editor baseline) |
| CLR_generation | 4 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 4 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 4 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 4 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 4 / 4 | MATCH 1, MISMATCH 1 | CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 4 / 5 | MISMATCH 2 | FOLLOW-UP RUPTURES: 5 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 5 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 5 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 5 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 5 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 5 / 4 | MISMATCH 2 | FOLLOW-UP RUPTURES: 3 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 5 / 5 | MISMATCH 2 | FOLLOW-UP RUPTURES: 5 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 6 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_generation | 6 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_generation | 6 / 2 | MATCH 1, MISMATCH 2 | CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_generation | 6 / 3 | MATCH 1, MISMATCH 2 | CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_generation | 6 / 4 | MISMATCH 3 | FOLLOW-UP RUPTURES: 3 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_generation | 6 / 5 | MISMATCH 3 | FOLLOW-UP RUPTURES: 5 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.84s vs 1.17 (multiplicative change at editor baseline) |
| CLR_generation | 7 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 7 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 7 / 2 | MISMATCH 2 | FOLLOW-UP RUPTURES: 2 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 7 / 3 | MISMATCH 2 | FOLLOW-UP RUPTURES: 2 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 7 / 4 | MISMATCH 2 | FOLLOW-UP RUPTURES: 3 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 7 / 5 | MISMATCH 2 | FOLLOW-UP RUPTURES: 5 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 8 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 8 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 8 / 2 | MISMATCH 2 | FOLLOW-UP RUPTURES: 2 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 8 / 3 | MISMATCH 2 | FOLLOW-UP RUPTURES: 2 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 8 / 4 | MISMATCH 2 | FOLLOW-UP RUPTURES: 3 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 8 / 5 | MISMATCH 2 | FOLLOW-UP RUPTURES: 5 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| CLR_generation | 9 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_generation | 9 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_generation | 9 / 2 | MISMATCH 3 | FOLLOW-UP RUPTURES: 2 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_generation | 9 / 3 | MISMATCH 3 | FOLLOW-UP RUPTURES: 2 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_generation | 9 / 4 | MISMATCH 3 | FOLLOW-UP RUPTURES: 3 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_generation | 9 / 5 | MISMATCH 3 | FOLLOW-UP RUPTURES: 5 vs 0.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline); FULL CHARGE: 0.5s vs 0.84 (multiplicative change at editor baseline) |
| CLR_prompt_critical | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. CLR recharges twice as fast and reaches full charge in 0.25s.) |
| CLR_recurrence | 1 / 0 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 1 / 4 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 1 / 5 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_culmination | 1 / 5 | MATCH 1 | All measured claims match (see JSON). |
| CLR_delta_p | 1 / 4 | MATCH 2, NOT MEASURABLE 1 | transfer-range scope: TRANSFER RANGE 130 (unscoped) vs {'shield': 130, 'exposed': 100} (Measured shield transfer is 130; the exposed-unit job reaches 100. The editor does not scope its range row. Clarify which recipients the row describes; do not silently choose a code change.) |
| CLR_force | 1 / 0 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 1 / 1 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 1 / 2 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 1 / 3 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 1 / 4 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 1 / 5 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 10 / 0 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 10 / 1 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 10 / 2 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 10 / 3 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 2 / 0 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 2 / 1 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 2 / 2 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 2 / 3 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 2 / 4 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 2 / 5 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 4 / 0 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 4 / 1 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 4 / 2 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 4 / 3 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 4 / 4 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 4 / 5 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 5 / 0 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 5 / 1 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 5 / 2 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 5 / 3 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 5 / 4 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 5 / 5 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 7 / 0 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 7 / 1 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 7 / 2 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 7 / 3 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 7 / 4 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 7 / 5 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 8 / 0 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 8 / 1 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 8 / 2 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 8 / 3 | MATCH 3 | All measured claims match (see JSON). |
| CLR_force | 8 / 4 | MATCH 3 | All measured claims match (see JSON). |
| CLR_recurrence | 1 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 1 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 1 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 10 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 10 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 10 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 10 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 10 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 10 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 2 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 2 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 2 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 2 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 2 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 2 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 3 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 3 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 3 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 3 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 3 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 3 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 4 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 4 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 4 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 4 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 4 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 4 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 5 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 5 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 5 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 5 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 5 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 5 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 6 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 6 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 6 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 6 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 6 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 6 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 7 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 7 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 7 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 7 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 7 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 7 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 8 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 8 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 8 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 8 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 8 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 8 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 9 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 9 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 9 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 9 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 9 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| CLR_recurrence | 9 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| acquire_CLR | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |

### DRN

| Card | Rank / tier | Status | Evidence |
|---|---|---|---|
| DRN_closed_circuit | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Passive drones fire twice as fast. Manual laser deployment recharges twice as fast.) |
| DRN_coherent_array | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase sniper and ground-laser damage by 50%. Includes micro-drones.) |
| DRN_diffraction | 1 / 4 | MISMATCH 1 | ORBIT INTERIOR: NULLIFY vs UNPROTECTED (Observed runtime mode/state.) |
| DRN_diffraction | 2 / 4 | MISMATCH 1 | ORBIT INTERIOR: REFLECT vs UNPROTECTED (Observed runtime mode/state.) |
| DRN_force | 1 / 2 | MATCH 2, MISMATCH 1 | SOURCE RANGE: 205 vs 204.9625 (multiplicative change at editor baseline) |
| DRN_force | 2 / 2 | MATCH 2, MISMATCH 1 | SOURCE RANGE: 205 vs 204.9625 (multiplicative change at editor baseline) |
| DRN_force | 3 / 0 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_force | 3 / 1 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_force | 3 / 2 | MATCH 2, MISMATCH 2 | SOURCE RANGE: 205 vs 204.9625 (multiplicative change at editor baseline); MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_force | 3 / 3 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_force | 3 / 4 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_force | 3 / 5 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_force | 4 / 2 | MATCH 2, MISMATCH 1 | SOURCE RANGE: 205 vs 204.96250000000003 (multiplicative change at editor baseline) |
| DRN_force | 5 / 2 | MATCH 2, MISMATCH 1 | SOURCE RANGE: 205 vs 204.96250000000003 (multiplicative change at editor baseline) |
| DRN_force | 6 / 0 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_force | 6 / 1 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_force | 6 / 2 | MATCH 2, MISMATCH 2 | SOURCE RANGE: 205 vs 204.9625 (multiplicative change at editor baseline); MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_force | 6 / 3 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_force | 6 / 4 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_force | 6 / 5 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_force | 7 / 2 | MATCH 2, MISMATCH 1 | SOURCE RANGE: 205 vs 204.9625 (multiplicative change at editor baseline) |
| DRN_force | 8 / 2 | MATCH 2, MISMATCH 1 | SOURCE RANGE: 205 vs 204.9625 (multiplicative change at editor baseline) |
| DRN_force | 9 / 0 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_force | 9 / 1 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_force | 9 / 2 | MATCH 2, MISMATCH 2 | SOURCE RANGE: 205 vs 204.96250000000003 (multiplicative change at editor baseline); MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_force | 9 / 3 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_force | 9 / 4 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_force | 9 / 5 | MATCH 3, MISMATCH 1 | MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_generation | 1 / 0 | MISMATCH 2, MATCH 1 | gameId: DRN_multi vs DRN_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 1 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 1 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 1 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 1 / 4 | MISMATCH 2, MATCH 1 | gameId: DRN_multi vs DRN_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 1 / 5 | MISMATCH 2, MATCH 1 | gameId: DRN_multi vs DRN_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 10 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 11.628s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 10 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 10.998s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 10 / 2 | MISMATCH 2 | DRONES: 7 vs 6.0 (additive change at editor baseline); CYCLE: 10.117s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 10 / 3 | MISMATCH 2 | DRONES: 7 vs 6.0 (additive change at editor baseline); CYCLE: 8.967s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 10 / 4 | MISMATCH 2 | DRONES: 10 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.73s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 10 / 5 | MISMATCH 2 | DRONES: 16 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.072s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 2 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 2 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 2 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 2 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 2 / 4 | MATCH 1, MISMATCH 1 | CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 2 / 5 | MATCH 1, MISMATCH 1 | CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 3 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_generation | 3 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_generation | 3 / 2 | MATCH 1, MISMATCH 2 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_generation | 3 / 3 | MATCH 1, MISMATCH 2 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_generation | 3 / 4 | MATCH 1, MISMATCH 2 | CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_generation | 3 / 5 | MATCH 1, MISMATCH 2 | CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 3 vs 2.0 (additive change at editor baseline) |
| DRN_generation | 4 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 4 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 4 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 4 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 4 / 4 | MATCH 1, MISMATCH 1 | CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 4 / 5 | MATCH 1, MISMATCH 1 | CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 5 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 5 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 5 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 5 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 5 / 4 | MATCH 1, MISMATCH 1 | CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 5 / 5 | MISMATCH 2 | DRONES: 6 vs 4.0 (additive change at editor baseline); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 6 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_generation | 6 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_generation | 6 / 2 | MATCH 1, MISMATCH 2 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_generation | 6 / 3 | MATCH 1, MISMATCH 2 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_generation | 6 / 4 | MATCH 1, MISMATCH 2 | CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_generation | 6 / 5 | MISMATCH 3 | DRONES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 4 vs 3.0 (additive change at editor baseline) |
| DRN_generation | 7 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 7 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 7 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 7 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 7 / 4 | MATCH 1, MISMATCH 1 | CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 7 / 5 | MISMATCH 2 | DRONES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 8 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 8 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 8 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 8 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 8 / 4 | MISMATCH 2 | DRONES: 4 vs 3.0 (additive change at editor baseline); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 8 / 5 | MISMATCH 2 | DRONES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| DRN_generation | 9 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_generation | 9 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_generation | 9 / 2 | MATCH 1, MISMATCH 2 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_generation | 9 / 3 | MATCH 1, MISMATCH 2 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_generation | 9 / 4 | MISMATCH 3 | DRONES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_generation | 9 / 5 | MISMATCH 3 | DRONES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline); MANUAL ORBITS: 5 vs 4.0 (additive change at editor baseline) |
| DRN_lightcrown | 1 / 5 | MATCH 2, MISMATCH 1 | DRONES: 3 vs 9.0 (additive change at editor baseline) |
| DRN_recurrence | 1 / 0 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 1 / 4 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 1 / 5 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_force | 1 / 0 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 1 / 1 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 1 / 3 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 1 / 4 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 1 / 5 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 10 / 0 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 10 / 1 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 10 / 2 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 10 / 3 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 10 / 4 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 10 / 5 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 2 / 0 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 2 / 1 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 2 / 3 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 2 / 4 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 2 / 5 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 4 / 0 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 4 / 1 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 4 / 3 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 4 / 4 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 4 / 5 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 5 / 0 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 5 / 1 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 5 / 3 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 5 / 4 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 5 / 5 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 7 / 0 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 7 / 1 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 7 / 3 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 7 / 4 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 7 / 5 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 8 / 0 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 8 / 1 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 8 / 3 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 8 / 4 | MATCH 3 | All measured claims match (see JSON). |
| DRN_force | 8 / 5 | MATCH 3 | All measured claims match (see JSON). |
| DRN_recurrence | 1 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 1 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 1 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 10 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 10 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 10 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 10 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 10 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 10 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 2 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 2 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 2 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 2 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 2 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 2 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 3 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 3 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 3 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 3 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 3 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 3 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 4 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 4 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 4 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 4 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 4 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 4 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 5 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 5 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 5 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 5 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 5 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 5 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 6 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 6 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 6 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 6 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 6 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 6 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 7 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 7 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 7 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 7 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 7 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 7 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 8 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 8 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 8 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 8 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 8 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 8 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 9 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 9 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 9 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 9 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 9 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| DRN_recurrence | 9 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| acquire_DRN | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |
| drnAutomation | 1 / 4 | MATCH 2 | All measured claims match (see JSON). |

### NAM

| Card | Rank / tier | Status | Evidence |
|---|---|---|---|
| NAM_event_horizon | 2 / 4 | MATCH 1, MISMATCH 1 | text versus stat-row conflict: text: triple base 110 = 330; row: 110 → 165 vs 330 (Code triples original radius; row shows only the 1.5× transition applied to original 110. Requires editor resolution.) |
| NAM_force | 3 / 0 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_force | 3 / 1 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_force | 3 / 2 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_force | 3 / 3 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_force | 3 / 4 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_force | 3 / 5 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_force | 6 / 0 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_force | 6 / 1 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_force | 6 / 2 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_force | 6 / 3 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_force | 6 / 4 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_force | 6 / 5 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_force | 9 / 0 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_force | 9 / 1 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_force | 9 / 2 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_force | 9 / 3 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_force | 9 / 4 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_force | 9 / 5 | MATCH 3, MISMATCH 1 | PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_generation | 1 / 0 | MISMATCH 2, MATCH 1 | gameId: NAM_multi vs NAM_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 1 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 1 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 1 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 1 / 4 | MISMATCH 2, MATCH 1 | gameId: NAM_multi vs NAM_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 1 / 5 | MISMATCH 2, MATCH 1 | gameId: NAM_multi vs NAM_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 10 / 0 | MISMATCH 2 | CORES: 4 vs 3.0 (additive change at editor baseline); CYCLE: 11.628s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 10 / 1 | MISMATCH 2 | CORES: 4 vs 3.0 (additive change at editor baseline); CYCLE: 10.998s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 10 / 2 | MISMATCH 2 | CORES: 7 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.117s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 10 / 3 | MISMATCH 2 | CORES: 7 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 8.967s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 10 / 4 | MISMATCH 2 | CORES: 10 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 7.73s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 10 / 5 | MISMATCH 2 | CORES: 12 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 6.072s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 2 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 2 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 2 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 2 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 2 / 4 | MATCH 1, MISMATCH 1 | CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 2 / 5 | MATCH 1, MISMATCH 1 | CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 3 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_generation | 3 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_generation | 3 / 2 | MATCH 1, MISMATCH 2 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_generation | 3 / 3 | MATCH 1, MISMATCH 2 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_generation | 3 / 4 | MATCH 1, MISMATCH 2 | CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_generation | 3 / 5 | MISMATCH 3 | CORES: 6 vs 2.0 (additive change at editor baseline); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.33s vs 2.0 (multiplicative change at editor baseline) |
| NAM_generation | 4 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 4 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 4 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 4 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 4 / 4 | MISMATCH 2 | CORES: 4 vs 3.0 (additive change at editor baseline); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 4 / 5 | MISMATCH 2 | CORES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 5 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 5 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 5 / 2 | MATCH 1, MISMATCH 1 | CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 5 / 3 | MATCH 1, MISMATCH 1 | CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 5 / 4 | MISMATCH 2 | CORES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 5 / 5 | MISMATCH 2 | CORES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 6 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_generation | 6 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_generation | 6 / 2 | MISMATCH 3 | CORES: 3 vs 2.0 (additive change at editor baseline); CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_generation | 6 / 3 | MISMATCH 3 | CORES: 3 vs 2.0 (additive change at editor baseline); CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_generation | 6 / 4 | MISMATCH 3 | CORES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_generation | 6 / 5 | MISMATCH 3 | CORES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.66s vs 2.33 (multiplicative change at editor baseline) |
| NAM_generation | 7 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 7 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 7 / 2 | MISMATCH 2 | CORES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 7 / 3 | MISMATCH 2 | CORES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 7 / 4 | MISMATCH 2 | CORES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 7 / 5 | MISMATCH 2 | CORES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 8 / 0 | MATCH 1, MISMATCH 1 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 8 / 1 | MATCH 1, MISMATCH 1 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 8 / 2 | MISMATCH 2 | CORES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 8 / 3 | MISMATCH 2 | CORES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 8 / 4 | MISMATCH 2 | CORES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 8 / 5 | MISMATCH 2 | CORES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline) |
| NAM_generation | 9 / 0 | MATCH 1, MISMATCH 2 | CYCLE: 13.16s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_generation | 9 / 1 | MATCH 1, MISMATCH 2 | CYCLE: 12.918s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_generation | 9 / 2 | MISMATCH 3 | CORES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 12.563s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_generation | 9 / 3 | MISMATCH 3 | CORES: 3 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 12.068s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_generation | 9 / 4 | MISMATCH 3 | CORES: 4 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 11.485s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_generation | 9 / 5 | MISMATCH 3 | CORES: 6 vs 1.0 (additive change at editor baseline; saturated effective value: fixed-baseline row applicability/cap needs review, not automatically a missing upgrade); CYCLE: 10.597s vs 14.0 (multiplicative change at editor baseline); PULL DURATION: 2.99s vs 2.66 (multiplicative change at editor baseline) |
| NAM_recurrence | 1 / 0 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 1 / 4 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 1 / 5 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_timewell | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. NAM recharges twice as fast. Gravitational pull lasts an additional 0.66s.) |
| NAM_event_horizon | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| NAM_force | 1 / 0 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 1 / 1 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 1 / 2 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 1 / 3 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 1 / 4 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 1 / 5 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 10 / 0 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 10 / 1 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 10 / 2 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 10 / 3 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 10 / 4 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 10 / 5 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 2 / 0 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 2 / 1 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 2 / 2 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 2 / 3 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 2 / 4 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 2 / 5 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 4 / 0 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 4 / 1 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 4 / 2 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 4 / 3 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 4 / 4 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 4 / 5 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 5 / 0 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 5 / 1 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 5 / 2 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 5 / 3 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 5 / 4 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 5 / 5 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 7 / 0 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 7 / 1 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 7 / 2 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 7 / 3 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 7 / 4 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 7 / 5 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 8 / 0 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 8 / 1 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 8 / 2 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 8 / 3 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 8 / 4 | MATCH 3 | All measured claims match (see JSON). |
| NAM_force | 8 / 5 | MATCH 3 | All measured claims match (see JSON). |
| NAM_recurrence | 1 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 1 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 1 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 10 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 10 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 10 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 10 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 10 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 10 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 2 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 2 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 2 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 2 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 2 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 2 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 3 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 3 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 3 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 3 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 3 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 3 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 4 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 4 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 4 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 4 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 4 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 4 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 5 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 5 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 5 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 5 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 5 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 5 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 6 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 6 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 6 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 6 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 6 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 6 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 7 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 7 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 7 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 7 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 7 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 7 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 8 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 8 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 8 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 8 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 8 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 8 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 9 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 9 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 9 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 9 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 9 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_recurrence | 9 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| NAM_singularity | 1 / 5 | MATCH 2 | All measured claims match (see JSON). |
| NAM_tidal_lock | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| acquire_NAM | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |

### SLC

| Card | Rank / tier | Status | Evidence |
|---|---|---|---|
| SLC_force | 3 / 0 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_force | 3 / 1 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_force | 3 / 2 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_force | 3 / 3 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_force | 3 / 4 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_force | 3 / 5 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_force | 6 / 0 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_force | 6 / 1 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_force | 6 / 2 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_force | 6 / 3 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_force | 6 / 4 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_force | 6 / 5 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_force | 9 / 0 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_force | 9 / 1 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_force | 9 / 2 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_force | 9 / 3 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_force | 9 / 4 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_force | 9 / 5 | MATCH 3, MISMATCH 1 | REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_generation | 1 / 0 | MISMATCH 4 | gameId: SLC_multi vs SLC_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 1 / 1 | MISMATCH 3 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 1 / 2 | MISMATCH 3 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 1 / 3 | MISMATCH 3 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 1 / 4 | MISMATCH 4 | gameId: SLC_multi vs SLC_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 1 / 5 | MISMATCH 4 | gameId: SLC_multi vs SLC_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 10 / 0 | MISMATCH 3 | ROUTE DAMAGE: 144.36k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 86k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.153s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 10 / 1 | MISMATCH 3 | ROUTE DAMAGE: 155.83k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 92.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.928s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 10 / 2 | MISMATCH 3 | ROUTE DAMAGE: 173.02k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 103.08k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.613s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 10 / 3 | MISMATCH 3 | ROUTE DAMAGE: 197.86k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 117.87k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.203s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 10 / 4 | MISMATCH 3 | ROUTE DAMAGE: 228.43k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 136.09k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 2.761s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 10 / 5 | MISMATCH 3 | ROUTE DAMAGE: 278.11k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 165.68k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 2.169s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 2 / 0 | MISMATCH 3 | ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 2 / 1 | MISMATCH 3 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 2 / 2 | MISMATCH 3 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 2 / 3 | MISMATCH 3 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 2 / 4 | MISMATCH 3 | ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 2 / 5 | MISMATCH 3 | ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 3 / 0 | MISMATCH 4 | ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_generation | 3 / 1 | MISMATCH 4 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_generation | 3 / 2 | MISMATCH 4 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_generation | 3 / 3 | MISMATCH 4 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_generation | 3 / 4 | MISMATCH 4 | ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_generation | 3 / 5 | MISMATCH 4 | ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 1% vs 0.0 (additive change at editor baseline) |
| SLC_generation | 4 / 0 | MISMATCH 3 | ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 4 / 1 | MISMATCH 3 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 4 / 2 | MISMATCH 3 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 4 / 3 | MISMATCH 3 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 4 / 4 | MISMATCH 3 | ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 4 / 5 | MISMATCH 3 | ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 5 / 0 | MISMATCH 3 | ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 5 / 1 | MISMATCH 3 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 5 / 2 | MISMATCH 3 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 5 / 3 | MISMATCH 3 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 5 / 4 | MISMATCH 3 | ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 5 / 5 | MISMATCH 3 | ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 6 / 0 | MISMATCH 4 | ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_generation | 6 / 1 | MISMATCH 4 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_generation | 6 / 2 | MISMATCH 4 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_generation | 6 / 3 | MISMATCH 4 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_generation | 6 / 4 | MISMATCH 4 | ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_generation | 6 / 5 | MISMATCH 4 | ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 2% vs 1.0 (additive change at editor baseline) |
| SLC_generation | 7 / 0 | MISMATCH 3 | ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 7 / 1 | MISMATCH 3 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 7 / 2 | MISMATCH 3 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 7 / 3 | MISMATCH 3 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 7 / 4 | MISMATCH 3 | ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 7 / 5 | MISMATCH 3 | ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 8 / 0 | MISMATCH 3 | ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 8 / 1 | MISMATCH 3 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 8 / 2 | MISMATCH 3 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 8 / 3 | MISMATCH 3 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 8 / 4 | MISMATCH 3 | ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 8 / 5 | MISMATCH 3 | ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline) |
| SLC_generation | 9 / 0 | MISMATCH 4 | ROUTE DAMAGE: 118.89k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 70.83k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.7s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_generation | 9 / 1 | MISMATCH 4 | ROUTE DAMAGE: 122.71k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 73.1k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.614s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_generation | 9 / 2 | MISMATCH 4 | ROUTE DAMAGE: 128.44k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 76.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.487s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_generation | 9 / 3 | MISMATCH 4 | ROUTE DAMAGE: 136.72k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 81.45k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.31s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_generation | 9 / 4 | MISMATCH 4 | ROUTE DAMAGE: 146.91k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 87.52k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 4.102s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_generation | 9 / 5 | MISMATCH 4 | ROUTE DAMAGE: 163.47k vs 106150.0 (multiplicative change at editor baseline); BLAST DAMAGE: 97.39k vs 63240.0 (multiplicative change at editor baseline); CHARGE RECOVERY: 3.785s vs 5.0 (multiplicative change at editor baseline); REFUND / ENEMY: 3% vs 2.0 (additive change at editor baseline) |
| SLC_recall | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. SLC charges recover twice as fast.) |
| SLC_recurrence | 1 / 0 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 1 / 4 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 1 / 5 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_terminal_bloom | 1 / 4 | MISMATCH 1 | BLAST BONUS / ENEMY: 5% vs 10.000000000000009 (absolute cast result) |
| SLC_force | 1 / 0 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 1 / 1 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 1 / 2 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 1 / 3 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 1 / 4 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 1 / 5 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 10 / 0 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 10 / 1 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 10 / 2 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 10 / 3 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 10 / 4 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 10 / 5 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 2 / 0 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 2 / 1 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 2 / 2 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 2 / 3 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 2 / 4 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 2 / 5 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 4 / 0 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 4 / 1 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 4 / 2 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 4 / 3 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 4 / 4 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 4 / 5 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 5 / 0 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 5 / 1 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 5 / 2 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 5 / 3 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 5 / 4 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 5 / 5 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 7 / 0 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 7 / 1 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 7 / 2 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 7 / 3 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 7 / 4 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 7 / 5 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 8 / 0 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 8 / 1 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 8 / 2 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 8 / 3 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 8 / 4 | MATCH 3 | All measured claims match (see JSON). |
| SLC_force | 8 / 5 | MATCH 3 | All measured claims match (see JSON). |
| SLC_legion | 1 / 5 | MATCH 1 | All measured claims match (see JSON). |
| SLC_long_goodbye | 1 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SLC_recurrence | 1 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 1 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 1 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 10 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 10 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 10 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 10 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 10 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 10 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 2 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 2 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 2 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 2 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 2 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 2 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 3 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 3 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 3 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 3 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 3 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 3 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 4 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 4 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 4 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 4 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 4 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 4 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 5 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 5 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 5 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 5 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 5 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 5 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 6 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 6 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 6 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 6 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 6 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 6 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 7 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 7 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 7 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 7 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 7 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 7 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 8 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 8 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 8 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 8 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 8 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 8 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 9 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 9 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 9 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 9 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 9 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SLC_recurrence | 9 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |

### SWP

| Card | Rank / tier | Status | Evidence |
|---|---|---|---|
| SWP_continuity | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Manual sweep charges and automatic sweeps recharge twice as fast.) |
| SWP_farpoint | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase sweep damage and maximum path length by 50%.) |
| SWP_force | 1 / 5 | MATCH 1, MISMATCH 1 | MAX RANGE: 505 vs 505.04999999999995 (multiplicative change at editor baseline) |
| SWP_force | 2 / 5 | MATCH 1, MISMATCH 1 | MAX RANGE: 505 vs 505.05 (multiplicative change at editor baseline) |
| SWP_force | 3 / 0 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 1 vs 0.0 (additive change at editor baseline) |
| SWP_force | 3 / 1 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 1 vs 0.0 (additive change at editor baseline) |
| SWP_force | 3 / 2 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 1 vs 0.0 (additive change at editor baseline) |
| SWP_force | 3 / 3 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 1 vs 0.0 (additive change at editor baseline) |
| SWP_force | 3 / 4 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 1 vs 0.0 (additive change at editor baseline) |
| SWP_force | 3 / 5 | MATCH 1, MISMATCH 2 | MAX RANGE: 505 vs 505.04999999999995 (multiplicative change at editor baseline); SAME-PATH RECASTS: 1 vs 0.0 (additive change at editor baseline) |
| SWP_force | 4 / 5 | MATCH 1, MISMATCH 1 | MAX RANGE: 505 vs 505.0499999999999 (multiplicative change at editor baseline) |
| SWP_force | 5 / 5 | MATCH 1, MISMATCH 1 | MAX RANGE: 505 vs 505.04999999999995 (multiplicative change at editor baseline) |
| SWP_force | 6 / 0 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 2 vs 1.0 (additive change at editor baseline) |
| SWP_force | 6 / 1 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 2 vs 1.0 (additive change at editor baseline) |
| SWP_force | 6 / 2 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 2 vs 1.0 (additive change at editor baseline) |
| SWP_force | 6 / 3 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 2 vs 1.0 (additive change at editor baseline) |
| SWP_force | 6 / 4 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 2 vs 1.0 (additive change at editor baseline) |
| SWP_force | 6 / 5 | MATCH 1, MISMATCH 2 | MAX RANGE: 505 vs 505.0499999999999 (multiplicative change at editor baseline); SAME-PATH RECASTS: 2 vs 1.0 (additive change at editor baseline) |
| SWP_force | 7 / 5 | MATCH 1, MISMATCH 1 | MAX RANGE: 505 vs 505.04999999999995 (multiplicative change at editor baseline) |
| SWP_force | 8 / 5 | MATCH 1, MISMATCH 1 | MAX RANGE: 505 vs 505.04999999999995 (multiplicative change at editor baseline) |
| SWP_force | 9 / 0 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 3 vs 2.0 (additive change at editor baseline) |
| SWP_force | 9 / 1 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 3 vs 2.0 (additive change at editor baseline) |
| SWP_force | 9 / 2 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 3 vs 2.0 (additive change at editor baseline) |
| SWP_force | 9 / 3 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 3 vs 2.0 (additive change at editor baseline) |
| SWP_force | 9 / 4 | MATCH 2, MISMATCH 1 | SAME-PATH RECASTS: 3 vs 2.0 (additive change at editor baseline) |
| SWP_force | 9 / 5 | MATCH 1, MISMATCH 2 | MAX RANGE: 505 vs 505.04999999999995 (multiplicative change at editor baseline); SAME-PATH RECASTS: 3 vs 2.0 (additive change at editor baseline) |
| SWP_generation | 1 / 0 | MISMATCH 3 | gameId: SWP_multi vs SWP_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 1 / 1 | MISMATCH 2 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 1 / 2 | MISMATCH 2 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 1 / 3 | MISMATCH 2 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 1 / 4 | MISMATCH 3 | gameId: SWP_multi vs SWP_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 1 / 5 | MISMATCH 3 | gameId: SWP_multi vs SWP_generation (Legacy _multi identifier; measured renamed _generation card explicitly, not silently skipped.); PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 10 / 0 | MISMATCH 2 | PATH DAMAGE: 141.29k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.475s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 10 / 1 | MISMATCH 2 | PATH DAMAGE: 152.51k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.07s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 10 / 2 | MISMATCH 2 | PATH DAMAGE: 169.34k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.504s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 10 / 3 | MISMATCH 2 | PATH DAMAGE: 193.65k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 5.765s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 10 / 4 | MISMATCH 2 | PATH DAMAGE: 223.57k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 4.969s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 10 / 5 | MISMATCH 2 | PATH DAMAGE: 272.19k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 3.904s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 2 / 0 | MISMATCH 2 | PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 2 / 1 | MISMATCH 2 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 2 / 2 | MISMATCH 2 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 2 / 3 | MISMATCH 2 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 2 / 4 | MISMATCH 2 | PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 2 / 5 | MISMATCH 2 | PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 3 / 0 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 3 / 1 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 3 / 2 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 3 / 3 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 3 / 4 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 3 / 5 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 4 / 0 | MISMATCH 2 | PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 4 / 1 | MISMATCH 2 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 4 / 2 | MISMATCH 2 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 4 / 3 | MISMATCH 2 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 4 / 4 | MISMATCH 2 | PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 4 / 5 | MISMATCH 2 | PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 5 / 0 | MISMATCH 2 | PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 5 / 1 | MISMATCH 2 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 5 / 2 | MISMATCH 2 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 5 / 3 | MISMATCH 2 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 5 / 4 | MISMATCH 2 | PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 5 / 5 | MISMATCH 2 | PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 6 / 0 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 6 / 1 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 6 / 2 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 6 / 3 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 6 / 4 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 6 / 5 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 7 / 0 | MISMATCH 2 | PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 7 / 1 | MISMATCH 2 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 7 / 2 | MISMATCH 2 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 7 / 3 | MISMATCH 2 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 7 / 4 | MISMATCH 2 | PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 7 / 5 | MISMATCH 2 | PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 8 / 0 | MISMATCH 2 | PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 8 / 1 | MISMATCH 2 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 8 / 2 | MISMATCH 2 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 8 / 3 | MISMATCH 2 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 8 / 4 | MISMATCH 2 | PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 8 / 5 | MISMATCH 2 | PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 9 / 0 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 116.36k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.46s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 9 / 1 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 120.1k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.304s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 9 / 2 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 125.71k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 8.076s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 9 / 3 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 133.81k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.758s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 9 / 4 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 143.78k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 7.383s vs 9.0 (multiplicative change at editor baseline) |
| SWP_generation | 9 / 5 | MISMATCH 2, MATCH 1 | PATH DAMAGE: 159.99k vs 103890.0 (multiplicative change at editor baseline); CYCLE: 6.813s vs 9.0 (multiplicative change at editor baseline) |
| SWP_recurrence | 1 / 0 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 1 / 4 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 1 / 5 | MISMATCH 1, NOT MEASURABLE 1 | active flag: False vs True (Inactive editor recurrence definition exists and is eligible in runtime.); per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_force | 1 / 0 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 1 / 1 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 1 / 2 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 1 / 3 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 1 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 10 / 0 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 10 / 1 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 10 / 2 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 10 / 3 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 10 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 10 / 5 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 2 / 0 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 2 / 1 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 2 / 2 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 2 / 3 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 2 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 4 / 0 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 4 / 1 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 4 / 2 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 4 / 3 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 4 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 5 / 0 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 5 / 1 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 5 / 2 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 5 / 3 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 5 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 7 / 0 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 7 / 1 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 7 / 2 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 7 / 3 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 7 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 8 / 0 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 8 / 1 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 8 / 2 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 8 / 3 | MATCH 2 | All measured claims match (see JSON). |
| SWP_force | 8 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_recurrence | 1 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 1 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 1 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 10 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 10 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 10 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 10 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 10 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 10 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 2 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 2 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 2 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 2 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 2 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 2 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 3 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 3 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 3 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 3 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 3 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 3 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 4 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 4 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 4 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 4 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 4 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 4 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 5 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 5 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 5 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 5 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 5 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 5 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 6 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 6 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 6 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 6 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 6 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 6 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 7 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 7 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 7 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 7 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 7 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 7 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 8 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 8 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 8 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 8 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 8 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 8 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 9 / 0 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 9 / 1 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 9 / 2 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 9 / 3 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 9 / 4 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_recurrence | 9 / 5 | NOT MEASURABLE 1 | per-rank numeric contract: — vs — (No editor stat rows; acquisition was measured, but prose does not specify per-rank numeric gains.) |
| SWP_refraction | 1 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_refraction | 2 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_refraction | 3 / 4 | MATCH 2 | All measured claims match (see JSON). |
| SWP_sunshard | 1 / 5 | MATCH 3 | All measured claims match (see JSON). |
| acquire_SWP | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |
| swpAutomation | 1 / 4 | MATCH 2 | All measured claims match (see JSON). |

### SYSTEM

| Card | Rank / tier | Status | Evidence |
|---|---|---|---|
| accumulation | 2 / 0 | MISMATCH 1 | COLLECTION RADIUS: 256.1 vs 154.5578339219854 (multiplicative change at editor baseline) |
| accumulation | 2 / 1 | MISMATCH 1 | COLLECTION RADIUS: 256.1 vs 154.5578339219854 (multiplicative change at editor baseline) |
| accumulation | 2 / 2 | MISMATCH 1 | COLLECTION RADIUS: 256.1 vs 154.5578339219854 (multiplicative change at editor baseline) |
| accumulation | 2 / 3 | MISMATCH 1 | COLLECTION RADIUS: 256.1 vs 154.5578339219854 (multiplicative change at editor baseline) |
| accumulation | 2 / 4 | MISMATCH 1 | COLLECTION RADIUS: 256.1 vs 154.5578339219854 (multiplicative change at editor baseline) |
| accumulation | 2 / 5 | MISMATCH 1 | COLLECTION RADIUS: 256.1 vs 154.5578339219854 (multiplicative change at editor baseline) |
| accumulation | 3 / 0 | MISMATCH 1 | COLLECTION RADIUS: 297.7 vs 139.48329931057555 (multiplicative change at editor baseline) |
| accumulation | 3 / 1 | MISMATCH 1 | COLLECTION RADIUS: 297.7 vs 139.48329931057555 (multiplicative change at editor baseline) |
| accumulation | 3 / 2 | MISMATCH 1 | COLLECTION RADIUS: 297.7 vs 139.48329931057555 (multiplicative change at editor baseline) |
| accumulation | 3 / 3 | MISMATCH 1 | COLLECTION RADIUS: 297.7 vs 139.48329931057555 (multiplicative change at editor baseline) |
| accumulation | 3 / 4 | MISMATCH 1 | COLLECTION RADIUS: 297.7 vs 139.48329931057555 (multiplicative change at editor baseline) |
| accumulation | 3 / 5 | MISMATCH 1 | COLLECTION RADIUS: 297.7 vs 139.48329931057555 (multiplicative change at editor baseline) |
| accumulation | 4 / 0 | MISMATCH 1 | COLLECTION RADIUS: 327.9 vs 132.1715896626947 (multiplicative change at editor baseline) |
| accumulation | 4 / 1 | MISMATCH 1 | COLLECTION RADIUS: 327.9 vs 132.1715896626947 (multiplicative change at editor baseline) |
| accumulation | 4 / 2 | MISMATCH 1 | COLLECTION RADIUS: 327.9 vs 132.1715896626947 (multiplicative change at editor baseline) |
| accumulation | 4 / 3 | MISMATCH 1 | COLLECTION RADIUS: 327.9 vs 132.1715896626947 (multiplicative change at editor baseline) |
| accumulation | 4 / 4 | MISMATCH 1 | COLLECTION RADIUS: 327.9 vs 132.1715896626947 (multiplicative change at editor baseline) |
| accumulation | 4 / 5 | MISMATCH 1 | COLLECTION RADIUS: 327.9 vs 132.1715896626947 (multiplicative change at editor baseline) |
| accumulation | 5 / 0 | MISMATCH 1 | COLLECTION RADIUS: 349.9 vs 128.0244671059289 (multiplicative change at editor baseline) |
| accumulation | 5 / 1 | MISMATCH 1 | COLLECTION RADIUS: 349.9 vs 128.0244671059289 (multiplicative change at editor baseline) |
| accumulation | 5 / 2 | MISMATCH 1 | COLLECTION RADIUS: 349.9 vs 128.0244671059289 (multiplicative change at editor baseline) |
| accumulation | 5 / 3 | MISMATCH 1 | COLLECTION RADIUS: 349.9 vs 128.0244671059289 (multiplicative change at editor baseline) |
| accumulation | 5 / 4 | MISMATCH 1 | COLLECTION RADIUS: 349.9 vs 128.0244671059289 (multiplicative change at editor baseline) |
| accumulation | 5 / 5 | MISMATCH 1 | COLLECTION RADIUS: 349.9 vs 128.0244671059289 (multiplicative change at editor baseline) |
| assimilation | 11 / 0 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| assimilation | 11 / 1 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| assimilation | 11 / 2 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| assimilation | 11 / 3 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| assimilation | 11 / 4 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| assimilation | 11 / 5 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| mobility | 1 / 4 | MISMATCH 1 | MOVE SPEED: 296 vs 295.96 (multiplicative change at editor baseline) |
| mobility | 2 / 4 | MISMATCH 1 | MOVE SPEED: 296 vs 295.96 (multiplicative change at editor baseline) |
| mobility | 3 / 4 | MISMATCH 1 | MOVE SPEED: 296 vs 295.96 (multiplicative change at editor baseline) |
| mobility | 4 / 4 | MISMATCH 1 | MOVE SPEED: 296 vs 295.96 (multiplicative change at editor baseline) |
| mobility | 5 / 0 | MISMATCH 1 | unbounded continuation: eligible beyond 4 vs False (Finite probe at next rank; does not prove infinity.) |
| mobility | 5 / 1 | MISMATCH 1 | unbounded continuation: eligible beyond 4 vs False (Finite probe at next rank; does not prove infinity.) |
| mobility | 5 / 2 | MISMATCH 1 | unbounded continuation: eligible beyond 4 vs False (Finite probe at next rank; does not prove infinity.) |
| mobility | 5 / 3 | MISMATCH 1 | unbounded continuation: eligible beyond 4 vs False (Finite probe at next rank; does not prove infinity.) |
| mobility | 5 / 4 | MISMATCH 1 | unbounded continuation: eligible beyond 4 vs False (Finite probe at next rank; does not prove infinity.) |
| mobility | 5 / 5 | MISMATCH 1 | unbounded continuation: eligible beyond 4 vs False (Finite probe at next rank; does not prove infinity.) |
| nevenite_recovery | 1 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 10 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 2 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 3 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 4 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 5 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 6 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 7 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 8 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| nevenite_recovery | 9 / None | NOT IMPLEMENTED 1 | implementation: — vs — (Catalog-only/inactive; intentionally unavailable. Increase the amount of NVN recovered from enemy drops.) |
| plating | 4 / 5 | MATCH 1, MISMATCH 1 | DAMAGE REDUCTION: 15.75% vs 7.75 (additive change at editor baseline) |
| plating | 5 / 4 | MATCH 1, MISMATCH 1 | DAMAGE REDUCTION: 11.2% vs 10.200000000000003 (additive change at editor baseline) |
| plating | 5 / 5 | MATCH 1, MISMATCH 1 | DAMAGE REDUCTION: 15.75% vs 0.0 (additive change at editor baseline) |
| plating | 6 / 0 | MISMATCH 1 | unbounded continuation: eligible beyond 5 vs False (Finite probe at next rank; does not prove infinity.) |
| plating | 6 / 1 | MISMATCH 1 | unbounded continuation: eligible beyond 5 vs False (Finite probe at next rank; does not prove infinity.) |
| plating | 6 / 2 | MISMATCH 1 | unbounded continuation: eligible beyond 5 vs False (Finite probe at next rank; does not prove infinity.) |
| plating | 6 / 3 | MISMATCH 1 | unbounded continuation: eligible beyond 5 vs False (Finite probe at next rank; does not prove infinity.) |
| plating | 6 / 4 | MISMATCH 1 | unbounded continuation: eligible beyond 5 vs False (Finite probe at next rank; does not prove infinity.) |
| plating | 6 / 5 | MISMATCH 1 | unbounded continuation: eligible beyond 5 vs False (Finite probe at next rank; does not prove infinity.) |
| precision | 11 / 0 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| precision | 11 / 1 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| precision | 11 / 2 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| precision | 11 / 3 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| precision | 11 / 4 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| precision | 11 / 5 | MISMATCH 1 | unbounded continuation: eligible beyond 10 vs False (Finite probe at next rank; does not prove infinity.) |
| vitality | 7 / 0 | MISMATCH 1 | unbounded continuation: eligible beyond 6 vs False (Finite probe at next rank; does not prove infinity.) |
| vitality | 7 / 1 | MISMATCH 1 | unbounded continuation: eligible beyond 6 vs False (Finite probe at next rank; does not prove infinity.) |
| vitality | 7 / 2 | MISMATCH 1 | unbounded continuation: eligible beyond 6 vs False (Finite probe at next rank; does not prove infinity.) |
| vitality | 7 / 3 | MISMATCH 1 | unbounded continuation: eligible beyond 6 vs False (Finite probe at next rank; does not prove infinity.) |
| vitality | 7 / 4 | MISMATCH 1 | unbounded continuation: eligible beyond 6 vs False (Finite probe at next rank; does not prove infinity.) |
| vitality | 7 / 5 | MISMATCH 1 | unbounded continuation: eligible beyond 6 vs False (Finite probe at next rank; does not prove infinity.) |
| accumulation | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |
| accumulation | 1 / 1 | MATCH 1 | All measured claims match (see JSON). |
| accumulation | 1 / 2 | MATCH 1 | All measured claims match (see JSON). |
| accumulation | 1 / 3 | MATCH 1 | All measured claims match (see JSON). |
| accumulation | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| accumulation | 1 / 5 | MATCH 1 | All measured claims match (see JSON). |
| accumulationLegend | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| arenaCollection | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 1 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 1 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 1 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 1 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 10 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 10 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 10 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 10 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 10 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 10 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 2 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 2 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 2 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 2 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 2 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 2 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 3 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 3 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 3 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 3 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 3 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 3 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 4 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 4 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 4 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 4 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 4 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 4 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 5 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 5 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 5 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 5 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 5 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 5 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 6 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 6 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 6 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 6 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 6 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 6 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 7 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 7 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 7 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 7 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 7 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 7 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 8 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 8 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 8 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 8 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 8 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 8 / 5 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 9 / 0 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 9 / 1 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 9 / 2 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 9 / 3 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 9 / 4 | MATCH 1 | All measured claims match (see JSON). |
| assimilation | 9 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 1 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 1 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 1 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 1 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 10 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 10 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 10 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 10 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 10 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 10 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 11 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 11 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 11 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 11 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 11 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 11 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 2 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 2 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 2 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 2 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 2 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 2 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 3 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 3 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 3 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 3 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 3 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 3 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 4 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 4 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 4 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 4 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 4 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 4 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 5 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 5 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 5 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 5 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 5 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 5 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 6 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 6 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 6 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 6 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 6 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 6 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 7 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 7 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 7 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 7 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 7 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 7 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 8 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 8 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 8 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 8 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 8 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 8 / 5 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 9 / 0 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 9 / 1 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 9 / 2 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 9 / 3 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 9 / 4 | MATCH 1 | All measured claims match (see JSON). |
| convergence | 9 / 5 | MATCH 1 | All measured claims match (see JSON). |
| dysonSphere | 1 / 5 | MATCH 1 | All measured claims match (see JSON). |
| dysonSwarm | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 1 / 1 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 1 / 2 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 1 / 3 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 1 / 5 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 2 / 0 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 2 / 1 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 2 / 2 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 2 / 3 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 2 / 5 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 3 / 0 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 3 / 1 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 3 / 2 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 3 / 3 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 3 / 5 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 4 / 0 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 4 / 1 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 4 / 2 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 4 / 3 | MATCH 1 | All measured claims match (see JSON). |
| mobility | 4 / 5 | MATCH 1 | All measured claims match (see JSON). |
| plating | 1 / 0 | MATCH 2 | All measured claims match (see JSON). |
| plating | 1 / 1 | MATCH 2 | All measured claims match (see JSON). |
| plating | 1 / 2 | MATCH 2 | All measured claims match (see JSON). |
| plating | 1 / 3 | MATCH 2 | All measured claims match (see JSON). |
| plating | 1 / 4 | MATCH 2 | All measured claims match (see JSON). |
| plating | 1 / 5 | MATCH 2 | All measured claims match (see JSON). |
| plating | 2 / 0 | MATCH 2 | All measured claims match (see JSON). |
| plating | 2 / 1 | MATCH 2 | All measured claims match (see JSON). |
| plating | 2 / 2 | MATCH 2 | All measured claims match (see JSON). |
| plating | 2 / 3 | MATCH 2 | All measured claims match (see JSON). |
| plating | 2 / 4 | MATCH 2 | All measured claims match (see JSON). |
| plating | 2 / 5 | MATCH 2 | All measured claims match (see JSON). |
| plating | 3 / 0 | MATCH 2 | All measured claims match (see JSON). |
| plating | 3 / 1 | MATCH 2 | All measured claims match (see JSON). |
| plating | 3 / 2 | MATCH 2 | All measured claims match (see JSON). |
| plating | 3 / 3 | MATCH 2 | All measured claims match (see JSON). |
| plating | 3 / 4 | MATCH 2 | All measured claims match (see JSON). |
| plating | 3 / 5 | MATCH 2 | All measured claims match (see JSON). |
| plating | 4 / 0 | MATCH 2 | All measured claims match (see JSON). |
| plating | 4 / 1 | MATCH 2 | All measured claims match (see JSON). |
| plating | 4 / 2 | MATCH 2 | All measured claims match (see JSON). |
| plating | 4 / 3 | MATCH 2 | All measured claims match (see JSON). |
| plating | 4 / 4 | MATCH 2 | All measured claims match (see JSON). |
| plating | 5 / 0 | MATCH 2 | All measured claims match (see JSON). |
| plating | 5 / 1 | MATCH 2 | All measured claims match (see JSON). |
| plating | 5 / 2 | MATCH 2 | All measured claims match (see JSON). |
| plating | 5 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 1 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 1 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 1 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 1 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 1 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 1 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 10 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 10 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 10 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 10 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 10 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 10 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 2 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 2 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 2 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 2 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 2 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 2 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 3 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 3 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 3 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 3 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 3 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 3 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 4 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 4 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 4 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 4 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 4 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 4 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 5 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 5 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 5 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 5 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 5 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 5 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 6 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 6 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 6 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 6 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 6 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 6 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 7 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 7 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 7 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 7 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 7 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 7 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 8 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 8 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 8 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 8 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 8 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 8 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precision | 9 / 0 | MATCH 2 | All measured claims match (see JSON). |
| precision | 9 / 1 | MATCH 2 | All measured claims match (see JSON). |
| precision | 9 / 2 | MATCH 2 | All measured claims match (see JSON). |
| precision | 9 / 3 | MATCH 2 | All measured claims match (see JSON). |
| precision | 9 / 4 | MATCH 2 | All measured claims match (see JSON). |
| precision | 9 / 5 | MATCH 2 | All measured claims match (see JSON). |
| precognition | 1 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 1 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 1 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 1 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 1 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 1 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 10 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 10 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 10 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 10 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 10 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 10 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 2 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 2 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 2 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 2 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 2 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 2 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 3 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 3 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 3 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 3 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 3 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 3 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 4 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 4 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 4 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 4 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 4 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 4 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 5 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 5 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 5 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 5 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 5 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 5 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 6 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 6 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 6 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 6 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 6 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 6 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 7 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 7 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 7 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 7 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 7 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 7 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 8 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 8 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 8 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 8 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 8 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 8 / 5 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 9 / 0 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 9 / 1 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 9 / 2 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 9 / 3 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 9 / 4 | MATCH 1 | All measured claims match (see JSON). |
| precognition | 9 / 5 | MATCH 1 | All measured claims match (see JSON). |
| vitality | 1 / 0 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 1 / 1 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 1 / 2 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 1 / 3 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 1 / 4 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 1 / 5 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 2 / 0 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 2 / 1 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 2 / 2 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 2 / 3 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 2 / 4 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 2 / 5 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 3 / 0 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 3 / 1 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 3 / 2 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 3 / 3 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 3 / 4 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 3 / 5 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 4 / 0 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 4 / 1 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 4 / 2 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 4 / 3 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 4 / 4 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 4 / 5 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 5 / 0 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 5 / 1 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 5 / 2 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 5 / 3 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 5 / 4 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 5 / 5 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 6 / 0 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 6 / 1 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 6 / 2 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 6 / 3 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 6 / 4 | MATCH 3 | All measured claims match (see JSON). |
| vitality | 6 / 5 | MATCH 3 | All measured claims match (see JSON). |
