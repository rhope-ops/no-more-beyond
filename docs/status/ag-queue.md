# Antigravity Queue — No More Beyond (Westerlund)

Running API cost: `$16.21` / `$60.00` cap (tracked in `../nmb-review/cost-log.jsonl`).

| Job | State | Branch | Head | How to open | Not proved |
|---|---|---|---|---|---|
| 1A. War moves (Parts 1-7) | done (`test: none (Westerlund war-*.test.mjs)`) | `ag/war-moves` | `64474826` | `node previews/westerlund/war-film.mjs` | `cooling.test.mjs` & `join-economy.test.mjs:19` pre-existing red; Part 3/4 multi-year scripts measured pre-Review 2; `war-traffic` worker ms/d proved solo |
| 1B. Gun arcs | done (`test: none (Westerlund gun-list.test.mjs, fleet-count.test.mjs)`) | `ag/gun-arcs` | `2b1ce2c1` | `node previews/westerlund/gun-list.mjs` | Zero open issues; changed older tests noted in report |
| 2. War view | done (`test: none (Westerlund war-view/war-traffic/war-way tests + 30d Chrome)`) | `ag/war-view` | `b4eea31d` | `http://localhost:8000/previews/westerlund/war-view.html` | Hardware GPU raster ms not measured (SwiftShader VM; JS CPU 2.1-3.7 ms, 77 draws) |
| 3. One combat base | done (`test: none (Westerlund ladder-run/lock-*/fx-tiles tests + 12-battle Chrome)`) | `ag/combat` | `8cc0030e` | `http://localhost:8000/previews/westerlund/ladder.html` | Real-GPU ms, human feel, audio, full GH browser workflow; pre-existing UIC cloud half-res pop edge |
| 4. Shields, bone, Nevenium | done (`test: none (Westerlund lock-shields-neven/mix/few/warn/ladder-run tests)`) | `ag/combat` | `cc844b2d` | `http://localhost:8000/previews/westerlund/ladder.html` | Real-GPU ms, 3rd code review pass, 4th visual check after #keys strip, full GH browser workflow, human sign-off |
| 5. Real guns | in_progress | `ag/combat` | `cc844b2d` | `http://localhost:8000/previews/westerlund/ladder.html` | Worker running |
| 6. Fly into the war | queued (waits on 2, 5) | `ag/war-play` | — | `http://localhost:8000/previews/westerlund/war-view.html` | Not started |
| 7. Firing solution test | queued (waits on 5) | `ag/combat` | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 8. Logistics, factions, XFTs | queued (waits on 6) | `ag/war-minds` | — | `http://localhost:8000/previews/westerlund/index.html` | Not started |
| 9. Start screen | done (`test: none (Westerlund 60/60 new-game E2E + 43/43 node tests)`) | `ag/new-game` | `7491e9fe` | `http://localhost:8000/previews/westerlund/new-game.html` | Real-GPU ms, human listening to Deep Transit MP3, 3rd code review pass, full 8-part sim & GH browser workflow |
| 10. Opening mission | queued (waits on 6, 9) | `ag/opening` | — | `http://localhost:8000/previews/westerlund/index.html` | Not started |
| 11. Ships | done (`test: none (Westerlund 97/97 ship/solid/cooling/gun-list/fleet-count tests)`) | `ag/ships` | `d6f3bd2e` | `http://localhost:8000/previews/westerlund/shipyard.html` | Real-GPU ms, human aesthetic sign-off, 3rd code review pass, full GH browser workflow, non-Navy gunboat/gunship pairs |
| 12. Films and shipyard | done (`test: none (Westerlund fx-surge/names-yard/hulls/shipyard tests)`) | `ag/films` | `9fe8272f` | `http://localhost:8000/previews/westerlund/shipyard.html` | Pre-existing model/film visual minors outside Job 12 scope noted in report |
| 13. Names and text | done (`test: none (Westerlund names/tags/game/battle tests)`) | `ag/names` | `4e0c9a74` | `http://localhost:8000/previews/westerlund/shipyard.html` | Browser load not manually opened; all 400+ node tests + Review 2 (0 MAJOR) pass |
| 14. Music, victory, stats | done (`test: none (Westerlund victory-stats/lock-ears/music-catalog + 37-render DSP)`) | `ag/music` | `d8186871` | `http://localhost:8000/previews/westerlund/music-compare.html` | Human musical ear review, hardware WebAudio playback, 3rd code review pass, owner confirmation of 60/85 cutoffs |
| 15. Bridges | in_progress | `ag/bridges` | `origin/claude/nmb-bridges` | `docs/reviews/2026-12-31-bridges/` | Worker starting |
| 16. Rest of combat plan | queued (waits on 7) | `ag/combat` (+`ag/modules`) | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 17. After the fight | queued (waits on 16) | `ag/aftermath` | — | `http://localhost:8000/previews/westerlund/lock.html` | Not started |
| 18. System battle | queued (waits on 16) | `ag/big-battle` | — | `http://localhost:8000/previews/westerlund/big.html` | Not started |
