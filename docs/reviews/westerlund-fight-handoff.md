# Handoff: the eight points of 2026-12-27 (Westerlund fight and sandbox)

Branch `claude/loving-turing-ahimfn`, PR 157 (open, not merged; the merge waits for the Maintainer's yes, and so does PR 158). His words, word for word: `docs/specs/westerlund-decisions.md`, section "Eight points after playing the guided sandbox" and the parts after it. Updated at each larger step; the newest commit counts more than this file.

## State of the points

| Point | State | Files in `previews/westerlund/` |
|---|---|---|
| 1 Camera comes back to the own ship | built, seen in pictures of both fights | `pass-stage.js` (`VIEW`, `scene`, `look`) |
| 2 Lines for each weapon, a gate at a random place, time to the next window | built; the ring stands round the enemy (strike) or the own ship (defence) since the last commit, not yet seen in a picture | `gate.js` (rules), `pass-hud.js` (picture), `pass-page.js` (`open2`, `press`, `head`) |
| 3 Medium distance, darting small ships, engines, thrusters, trails | built, seen; the trails were too much like string and are shorter now | `flight.js`, `pass-kin.js`, `fx-trail.js`, `duel-reel.js` (`KM`) |
| 4 Three windows, clear orders | built; the look is "3 In the place" since the last commit, not yet seen | `pass-page.js` (`orders`), `pass.css`, `pass.js` (`STRIKES`, `REST`) |
| 5 Shields of each faction | built; the shield of The Congress hid the ship and is clearer now | `fx-veil.js` |
| 6 Lag, missing strike text | programs are made behind the loading text (`stage.warm`); a run counted none in the fight after the first second; the word is timed from the first picture that shows it. The speed on a laptop is not proven | `duel-reel.js` (`warm`), `pass-stage.js`, `pass-page.js` (`paint`) |
| 7, 8 Map and flying | not begun. The plan waits until he has picked one of the two hex pictures | |
| Waiting has a price | built; computer players win with early strikes and with waiting (`pass.test.mjs`) | `gate.js`, `pass.js` |
| The enemy's read as arcs round the ship | built; a reader without an explanation must still say what they mean | `pass-hud.js` |
| All text of the sandbox | the fight is done (`pass-words.js`, `foes.js`, `pass-set.js`). Not begun in the files: `union-mission.js`, `union-map.js`, `visit.js`, `hex-scene.js`, `hex-sense.js`, `far-hex.js`, `far-hex.html`, `far-wreck.js`, `far-wreck.html`, `wreck-work.js`, `start-union.js`, `far-start.js`, `far-start.html`, `far-union.js` | |

## Left to do

1. Look at the pictures of the last browser runs and repair what is wrong.
2. Bring `tests/westerlund_duel_visual_e2e.py` to the new fight (three windows, new words, no `.set button` boxes), and add a check that no graphics program is made in the fight.
3. Take `tests/aa_play_visual_e2e.py` off the branch before the last commit: it is temporary and draws only in a manual run.
4. Name the new files in `CODEMAP.md`: `gate.js`, `fx-trail.js`, `fx-veil.js`, `pass-kin.js`, `fleet-plates.js`, `fx-pieces.js`.
5. Rewrite the text of the files above. Tests that look at words: `union-mission.test.mjs`, `union-map.test.mjs`, `hex-scene.test.mjs`, `start-union.test.mjs`, `tests/westerlund_union_visual_e2e.py`.
6. Fresh reviewers: one with his words in hand; one who says from the film alone where the enemy is, how far and how large; one who says what the arcs mean; one who marks each line that no person would say.
7. Update both private pages, then report.

## How to update the two private pages

Both pages are private artifacts of the Maintainer: the sandbox (entry `far-union.html`) and the fight alone (entry `duel.html`, served as `index.html`). Collect the entry pages with every file that they load, compare with the files on the page (`list_files`), and send the changed and new files with `publish_files`, mode `patch`, with the live version as `base_version`. The pages stay private.

## What waits for the Maintainer

- His pick of one hex picture (points 7 and 8).
- His yes to merge PR 157 and PR 158.
- To know: the fight's own tests follow the new rules, and `rooms.test.mjs` was adapted when the ASI got its new name.
