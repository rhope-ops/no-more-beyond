# Status: people of the ship hub (part 1 of docs/tasks/westerlund-hub-2.md)

- Branch `claude/westerlund-hub-people`, no pull request: the coordinator session merges it. Plan: `docs/tasks/westerlund-hub-people.md`, reviewed on 2026-12-24 before code (11 findings, repairs in the text).
- Done: 14 bodies, recorded motion, all ways of work, carry, talk, float as an option. test: none (a preview, not the live game; its own tests are `previews/westerlund/human.test.mjs`, in the full lane, and `human-shots.mjs --what=limits`, by hand)
- Made by `tools/people/people.py`; the work folder and the originals are not in the repo. Sources: `previews/westerlund/SOURCES.md`.
- Without weight: the magnet walk is the usual way (`people-2-walk.jpg`), `move: 'float'` of `Staff` is the option (`people-2-float.jpg`).
- Open: the look test is not passed (7 rounds, 14 reviewers; last words: a sleeper under the blanket, a bald head at the edge of the picture, stiff on the way into the bunk, blank faces). The push waits for the Maintainer: a chance match of the content check in older local commits of `human-body-2.js`.
- Look at them: `node human-shots.mjs <three> out.jpg --what=cast` (three, walk, ways, all, faces).
