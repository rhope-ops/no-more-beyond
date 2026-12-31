# Antigravity Queue — No More Beyond (Westerlund)

Running API cost: `$1.52` / `$60.00` cap (tracked in `../nmb-review/cost-log.jsonl`).

| Job | State | Branch | Head | How to open | Not proved |
|---|---|---|---|---|---|
| 1A. War moves (Parts 1-7) | done (`test: none (Westerlund war-*.test.mjs)`) | `ag/war-moves` | `64474826` | `node previews/westerlund/war-film.mjs` | `cooling.test.mjs` & `join-economy.test.mjs:19` pre-existing red; Part 3/4 multi-year scripts measured pre-Review 2; `war-traffic` worker ms/d proved solo |
| 1B. Gun arcs | done (`test: none (Westerlund gun-list.test.mjs, fleet-count.test.mjs)`) | `ag/gun-arcs` | `2b1ce2c1` | `node previews/westerlund/gun-list.mjs` | Zero open issues; changed older tests noted in report |
| 2. War view | in_progress | `ag/war-view` | `64474826` | `http://localhost:8000/previews/westerlund/war-view.html` | Worker running |
| 3. One combat base | in_progress | `ag/combat` | `aea5c5e4` | `http://localhost:8000/previews/westerlund/ladder.html` | Worker running |
| 4. Shields, bone, Nevenium | queued (waits on 3) | `ag/combat` | — | `http://localhost:8000/previews/westerlund/ladder.html` | Not started |
| 5. Real guns | queued (waits on 1B, 4) | `ag/combat` | — | `http://localhost:8000/previews/westerlund/ladder.html` | Not started |
| 6. Fly into the war | queued (waits on 2, 5) | `ag/war-play` | — | `http://localhost:8000/previews/westerlund/war-view.html` | Not started |
| 7. Firing solution test | queued (waits on 5) | `ag/combat` | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 8. Logistics, factions, XFTs | queued (waits on 6) | `ag/war-minds` | — | `http://localhost:8000/previews/westerlund/index.html` | Not started |
| 9. Start screen | queued | `ag/new-game` | — | `http://localhost:8000/previews/westerlund/new-game.html` | Not started |
| 10. Opening mission | queued (waits on 6, 9) | `ag/opening` | — | `http://localhost:8000/previews/westerlund/index.html` | Not started |
| 11. Ships | queued (waits on 1B) | `ag/ships` | — | `http://localhost:8000/previews/westerlund/shipyard.html` | Not started |
| 12. Films and shipyard | queued | `ag/films` | — | `http://localhost:8000/previews/westerlund/shipyard.html` | Not started |
| 13. Names and text | in_progress | `ag/names` | `c0955c73` | `http://localhost:8000/previews/westerlund/shipyard.html` | Worker running |
| 14. Music, victory, stats | queued | `ag/music` | — | `http://localhost:8000/previews/westerlund/music-compare.html` | Not started |
| 15. Bridges | queued | `ag/bridges` | — | `docs/reviews/2026-12-31-bridges/` | Not started |
| 16. Rest of combat plan | queued (waits on 7) | `ag/combat` (+`ag/modules`) | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 17. After the fight | queued (waits on 16) | `ag/aftermath` | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 18. System battle | queued (waits on 16) | `ag/big-battle` | — | `http://localhost:8000/previews/westerlund/big.html` | Not started |
