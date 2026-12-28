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

## Pages, branches and what not to do

- Private pages, only he can open them: sandbox https://claude.ai/artifact/VaEWxECZNXGLxKDecdK584 (slug `e763c1b5-a279-44f1-a3e6-059346108959`, `far-union.html` as `index.html`), fight https://claude.ai/artifact/9yha9j3egBg8RuMM2b2pgY (slug `48b3c375-7ef9-4038-8eef-2a6f3bece579`, `duel.html` as `index.html`), shipyard https://claude.ai/artifact/YQ7gRfi49n4fMDaLiV5sGo. In both `index.html` the body has `data-sound`.
- The fight page lacks one small repair in `pass-page.js` (an error in the log when no window is left): send that file with its next update.
- Branches of other threads, never merged by us: `claude/nmb-firing-solution` (playable test of the lock, his private page https://claude.ai/artifact/XpZ3EX37UPgYLu1GPZydjH, kept by that thread), `claude/nmb-my-ships`, `claude/nmb-big-battle`, `claude/nmb-ff-screens` (the screens in the FF look), `claude/nmb-shipyard-pictures`, `claude/nmb-hex-map-views-d0afwi`.
- In game text: nothing on a human ship is "automatic", the UIC's secret is never told as a fact, people use contractions. No new pictures of crew or rooms without an order. No interviews.
- Old tests of this branch that follow the new product, so that he knows: `union-mission.test.mjs`, `union-robot.test.mjs`, `union-map.test.mjs` (the clicks of the flat map are gone), `rooms.test.mjs`, the tests on words, `tests/westerlund_union_visual_e2e.py`.

## How to push, look at pictures and publish a page

- The content check needs the private name list. The Maintainer keeps it in his Google Drive (`pii-guard-denylist.txt`). Search it by title without snippets, the Drive download tool saves it to a file by itself: move that file to the path (mode 600), leave no copy. Put it at a temporary path outside the repo and outside the project files, `export PII_GUARD_DENYLIST_FILE=<path>`, never open, print or quote it, and delete it when the work ends. Nothing needs an install.
- Other threads can't push. They leave a git bundle and a `PUSH*.md` in `/mnt/project-files/<their folder>/` (`nmb-firing-solution`, `nmb-my-ships`, `nmb-big-battle`, `nmb-map-view`). Check that it goes only forward and holds only their files, push it, start its browser run if they ask, put the job log and pictures into the folder that their note names, and tell the coordinator the run number. A thread can't message another thread.
- Copies of the small tools (push, film, fetch pictures, collect a page) with a README: `/mnt/project-files/nmb-handoff/tools/`. On a new computer: clone the whole history, run `scripts/session_checkin.sh` once (it sets the push check), and make the link `/home/claude/no-more-beyond` to the clone; then most tools run as they are.
- GitHub access: the session needs `add_repo` with push access, or every `gh api` call is refused.
- GitHub stops the browser job after 20 minutes, and its computers differ in speed. The laptop round of the sandbox test therefore uses a window of 900 by 550 with the light picture; the full laptop picture passed on 4d6ee8c6 in every step but the one error that is repaired.
- Why the map loads slowly there (run 942: 92 s in the laptop window, 17 s in the phone window, same computer): the page paints its own sky and worlds before it opens (`World` in `hex-maps-world.js`). In a window of 500,000 points or more the sky has four times the points (1024 against 512 a side), and the giant has larger pictures with more steps. A computer without a graphics card does this in software. With the small window of run 943 it took 14 s, and the whole job 16 of its 20 minutes. On a real laptop the time is not measured.
- No browser runs on this computer. Pictures come from GitHub: a manual run of the `browser` workflow (`tests/aa_*_visual_e2e.py` draws and ends red on purpose; take such a file off the branch at the end). `tests/westerlund_union_visual_e2e.py` plays the whole sandbox, `tests/westerlund_shields_visual_e2e.py` draws every shield.
- A page is an artifact with many files: collect the entry with all it loads, compare with `list_files`, send only changed files with `publish_files`, mode `patch`, with the live version as `base_version`. The pages stay private. He may be playing: replace a page only when there is a reason, and say so.

## What waits for the Maintainer

- His yes to merge PR 157 and PR 158.
- To know: the fight's own tests follow the new rules, and `rooms.test.mjs` was adapted when the ASI got its new name.
