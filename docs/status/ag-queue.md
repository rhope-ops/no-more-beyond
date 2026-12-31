# Antigravity Queue — No More Beyond (Westerlund)

Running API cost: `$0.00` / `$60.00` cap (tracked in `../nmb-review/cost-log.jsonl`).

| Job | State | Branch | Head | How to open | Not proved |
|---|---|---|---|---|---|
| 1A. War moves (Parts 1-7) | in_progress (review 1 running) | `ag/war-moves` | `74590938` | `node previews/westerlund/war-film.mjs` | Review 1 + final report + docs/westerlund update |
| 1B. Gun arcs | in_progress | `ag/gun-arcs` | `4cedd195` | `node previews/westerlund/gun-list.mjs` | Pending run |
| 2. War view | queued (waits on 1A) | `ag/war-view` | — | `http://localhost:8000/previews/westerlund/war-view.html` | Not started |
| 3. One combat base | in_progress | `ag/combat` | `10f2996c` | `http://localhost:8000/previews/westerlund/ladder.html` | Not started |
| 4. Shields, bone, Nevenium | queued (waits on 3) | `ag/combat` | — | `http://localhost:8000/previews/westerlund/ladder.html` | Not started |
| 5. Real guns | queued (waits on 1B, 4) | `ag/combat` | — | `http://localhost:8000/previews/westerlund/ladder.html` | Not started |
| 6. Fly into the war | queued (waits on 2, 5) | `ag/war-play` | — | `http://localhost:8000/previews/westerlund/war-view.html` | Not started |
| 7. Firing solution test | queued (waits on 5) | `ag/combat` | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 8. Logistics, factions, XFTs | queued (waits on 6) | `ag/war-minds` | — | `http://localhost:8000/previews/westerlund/index.html` | Not started |
| 9. Start screen | queued | `ag/new-game` | — | `http://localhost:8000/previews/westerlund/new-game.html` | Not started |
| 10. Opening mission | queued (waits on 6, 9) | `ag/opening` | — | `http://localhost:8000/previews/westerlund/index.html` | Not started |
| 11. Ships | queued (waits on 1B) | `ag/ships` | — | `http://localhost:8000/previews/westerlund/shipyard.html` | Not started |
| 12. Films and shipyard | queued | `ag/films` | — | `http://localhost:8000/previews/westerlund/shipyard.html` | Not started |
| 13. Names and text | queued | `ag/names` | — | `http://localhost:8000/previews/westerlund/shipyard.html` | Not started |
| 14. Music, victory, stats | queued | `ag/music` | — | `http://localhost:8000/previews/westerlund/music-compare.html` | Not started |
| 15. Bridges | queued | `ag/bridges` | — | `docs/reviews/2026-12-31-bridges/` | Not started |
| 16. Rest of combat plan | queued (waits on 7) | `ag/combat` (+`ag/modules`) | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 17. After the fight | queued (waits on 16) | `ag/aftermath` | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 18. System battle | queued (waits on 16) | `ag/big-battle` | — | `http://localhost:8000/previews/westerlund/big.html` | Not started |
