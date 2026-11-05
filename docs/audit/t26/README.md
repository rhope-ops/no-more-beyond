# T26 Echo income (Nov 5)

Command (sequential seeds, one browser): `python3 tools/balance_sim.py out.json --curve --seeds 11 29 47 --seconds 900 --immortal --slc --movement loot --policy focused`.
Timing: 180 s took 50 s wall (seed 11, `timing-180s-seed11.json`); 900 s took 26–27 min per seed (swarm saturates at 45,000 alive from ~4:30; ~70 s wall per 30 s simulated). Total 82 min for three seeds.
The JSON report was not written: `earned.py`'s source-fingerprint guard tripped because `catalog.js` (Echo constants) was edited during the run. Kills per 30 s come from the progress lines (`curve-900s-seeds-11-29-47.log`); the edits do not touch gameplay with empty permanent skills. `tools/echo_income.py` reads that log directly.

| Seed | Kills 3:00 | 8:00 | 15:00 | Old Echoes 3 / 8 / 15 (1 per 25 kills, 1 per 60 s, +10 victory) | New Echoes 3 / 8 / 15 |
|---|---|---|---|---|---|
| 11 | 42,248 | 189,777 | 543,285 | 1,692 / 7,599 / 21,756 | 7 / 21 / 41 |
| 29 | 5,579 | 34,564 | 69,854 | 226 / 1,390 / 2,819 | 5 / 14 / 36 |
| 47 | 17,388 | 111,870 | 227,531 | 698 / 4,482 / 9,126 | 5 / 18 / 41 |

New formula: floor(seconds / 36) + min(8, floor(kills / 20,000)) + 8 on victory (`GAME.progression`).
- First weapon capstone on the built T24 tree (216): 12 runs ending at 8:00 (mean 17.7), 5.3 victory runs. Target 8–12: met at the top end.
- Full tree (2,020): 114 runs ending at 8:00, 52 victories. Target 50+: met.
- T29 field (proposal, 138 to a first capstone) would take ~8 runs; D26f proposes ×1.5 costs if T29 ships.
Limits: bots are immortal, so kills are an upper bound and seed spread is 6–8×; human income is the time term plus a few kill Echoes. T13 (not on main yet) slows spawns before 5:00, which lowers only the capped kill term.
