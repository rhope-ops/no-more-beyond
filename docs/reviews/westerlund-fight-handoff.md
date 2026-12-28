# Handoff: the eight points of 2026-12-27 (Westerlund fight and sandbox)

Branch `claude/loving-turing-ahimfn`, PR 157 (open, not merged; the merge waits for the Maintainer's yes, and so does PR 158). The rules that hold today, in short: `docs/specs/westerlund-now.md` (read this first). His words, word for word: `docs/specs/westerlund-decisions.md`, section "Eight points after playing the guided sandbox" and the parts after it. Updated at each larger step; the newest commit counts more than this file.

## State of the points

| Point | State | Files in `previews/westerlund/` |
|---|---|---|
| 1 Camera comes back to the own ship | built, seen in pictures of both fights | `pass-stage.js` (`VIEW`, `scene`, `look`) |
| 2 Lines for each weapon, a gate at a random place, time to the next window | built and seen; the ring stands round the enemy (strike) or the own ship (defence). The name and the distance of each enemy stand below it at all times | `gate.js` (rules), `pass-hud.js` (picture), `pass-page.js` (`open2`, `press`, `head`) |
| 3 Medium distance, darting small ships, engines, thrusters, trails | built, seen; the trails were too much like string and are wider and softer now. A large real world (`horizon()` in `fx-planet.js`) replaces the small ball behind the ships | `flight.js`, `pass-kin.js`, `fx-trail.js`, `duel-reel.js` (`KM`) |
| 4 Three windows, clear orders | built and seen in the look "3 In the place" | `pass-page.js` (`orders`), `pass.css`, `pass.js` (`STRIKES`, `REST`) |
| 5 Shields of each faction | built; the shield of The Congress hid the ship and is clearer now. The shields of the Federation, the visitors and No More Beyond never showed until 2026-12-28 (a name given twice in the program); `fx-veil.test.mjs` and `tests/westerlund_shields_visual_e2e.py` hold it now | `fx-veil.js` |
| 6 Lag, missing strike text | programs are made behind the loading text (`stage.warm`); a run counted none in the fight after the first second; the word is timed from the first picture that shows it. The speed on a laptop is not proven | `duel-reel.js` (`warm`), `pass-stage.js`, `pass-page.js` (`paint`) |
| 7, 8 Map and flying | built from `docs/plans/2026-12-28-westerlund-map-and-flying.md`: one place, one page, one clock, from the whole ring to the hull of the ship. Seen in films; two reviewers and one fresh reader found faults, and they are repaired | `voyage.js` (rules, `voyage.test.mjs`), `map-view.js` (picture), `far-map.js` (page), `hex-maps-*.js` (world and grid), `union-mission.js` |
| Waiting has a price | built; computer players win with early strikes and with waiting (`pass.test.mjs`) | `gate.js`, `pass.js` |
| The enemy's read as arcs round the ship | built; a reader without an explanation said "the enemy's aim closing on me" | `pass-hud.js` |
| All text of the sandbox | rewritten in each file that shows words in the sandbox; a fresh reader marked 56 lines and they are repaired | `pass-words.js`, `union-mission.js`, `hex-scene.js`, `start-union.js`, `data.js` (factions) and the pages |

## What two film reviews found, and what was done

- The ship that shoots next always comes into the picture (`stage.from`, `stage.aimed` in `pass-page.js`; `way()` in `pass-stage.js`). The turn of the eye starts and stops softly: `tests/westerlund_duel_visual_e2e.py` measures it.
- Close range looked like contact: `KM` is 50 now and the views are further round and further back.
- One volley ended a healthy ship: an enemy volley now breaks at most 38% of the hull (`MOST` in `pass.js`), more only for the one huge shot that an enemy winds up. The test "no single volley of an enemy ends a healthy ship" holds it.
- A lost fight says who did it. "The shield holds" no longer stands beside "The rest got through".
- The second fight has new numbers (`foes.js`): the cruiser hits less, the small ship as before.

## Left to do

1. Not proven: how smooth the map and the fight run on a laptop. The pictures come from a computer without a graphics card.
2. Not built: the second mission of the sandbox, modules that need a person strapped in, and ships that turn by aimed rear engines. The flying keeps room for them (`voyage.js`, `slide`).
3. The firing solution (`docs/specs/westerlund-decisions.md`, 2026-12-28) is a test of its own on another branch. The fight here changes only after the Maintainer has played it.
4. Rivals, elite pilots and elite ships: his words are in the decisions file, and `docs/tasks/westerlund-rivals.md` is to be reworked.

## How to update the two private pages

Both pages are private artifacts of the Maintainer: the sandbox (entry `far-union.html`) and the fight alone (entry `duel.html`, served as `index.html`). Collect the entry pages with every file that they load, compare with the files on the page (`list_files`), and send the changed and new files with `publish_files`, mode `patch`, with the live version as `base_version`. The pages stay private.

## What waits for the Maintainer

- His yes to merge PR 157 and PR 158.
- To know: the fight's own tests follow the new rules, and `rooms.test.mjs` was adapted when the ASI got its new name.
