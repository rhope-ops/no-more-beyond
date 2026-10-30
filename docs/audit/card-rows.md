# Card Editor rows measured from the game

Part A is complete on `gpt/card-rows`, based on `ea39337f1000fdbd907b67c2a495dc5dd273dd54`. Part B proof and the detailed handoff follow in a separate commit. No game files, source catalog, design document or editor were changed.

Run from the repository root with Python 3 and Playwright Chromium installed:

```sh
python3 tools/card_rows.py --merge /tmp/cards-with-rows.json
python3 tools/audit_cards.py --cards /tmp/cards-with-rows.json --rows-only --json /tmp/card-rows-proof.json --report /tmp/card-rows-proof.md
```

The generator covers all 44 active cards, each declared rank, and all six stored ordinary-card tiers. Fifteen cards change; 1,227 row changes count added, removed and modified rows by card/rank/tier, without double-counting the default `rows` mirror. Six Generation identifiers change from `_multi` to `_generation`. Twenty-one cards already MATCH in the original audit retain all their row values. Rows use actual sequential acquisitions and effective state/cast measurements, including caps; no preview formulas supply gains.

The source catalog remains read-only. `--merge` writes a scratch catalog. `--rows-only` verifies active stat-row contracts; it deliberately does not claim to verify prose, active flags, unbounded metadata or inactive catalog records. SLC/SWP Generation remain measured placeholders (O-07/O-13). Six inactive Recurrence records remain untouched. Delta P has one unresolved row scope: shields reach 130, exposed enemies 100. No numeric endpoint is invented for that decision.

Baseline smoke, equivalence against `60dc0c4` and all seven stable scenario comparisons against the branch base pass. A fresh scratch merged audit currently reports 43 MATCH, one NOT MEASURABLE (Delta P scope), and zero mismatches. Final proof, timing, examples and limitations will be recorded in Part B.
