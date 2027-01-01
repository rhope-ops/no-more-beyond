# Handoff: Westerlund sandbox (for the next agent)

Updated: 2026-12-26, night, Central, by the session that built the Union plan. You cannot see its chat; all that counts is in this repo.

## Goal

A sandbox that the Administrator can play from new game to first reward, as the Extrasolar Union. It is an experiment in `previews/westerlund/`; the live game does not change.

## Read, in this order

1. `AGENTS.md`, then `.claude/skills/nmb-rules/SKILL.md`.
2. `docs/specs/westerlund-decisions.md`, from the section "The sandbox, from new game to wreck" to the end. It holds the Administrator's own words and wins over all older plans.
3. `docs/tasks/westerlund-union.md`: approved 2026-12-25. This is the work.
4. `docs/tasks/westerlund-ports.md`: answered with changes 2026-12-25 and treated as approved. It starts after step 2 of the Union plan.
5. `docs/tasks/westerlund-world.md`: the contract of the one world, before you touch a `join-*.js` file.

## State

- Branch: `claude/loving-turing-ahimfn`. Pull request: https://github.com/rhope-ops/no-more-beyond/pull/157 (open; #156 is merged; lane C: merge only with the Administrator's own yes, with a merge commit).
- The two checks that were red on it are repaired: model tags written again (ac6bdfaf), and the pirate test judges 8 worlds (9f937107, with the Administrator's yes).
- Interviews are finished: do not ask those questions again.
- Private pages (only the account that owns them can update them): shipyard https://claude.ai/artifact/YQ7gRfi49n4fMDaLiV5sGo, screens https://claude.ai/artifact/BsRT1m3sbw6JzB2CGgvSQ7, game https://claude.ai/artifact/AXnMxaaCugbPHxWQK6x8s7. They show the state before the new direction. The two pages of the new direction, with sounds: the fight https://claude.ai/artifact/9yha9j3egBg8RuMM2b2pgY, the sandbox https://claude.ai/artifact/VaEWxECZNXGLxKDecdK584. Each is a copy of the files that its page needs, with `index.html` = `duel.html` or `far-union.html`. A page takes 256 files at most; the sandbox has 251.

## The fight: what the Administrator said

1. 2026-12-25, 5:17 PM: they refused the flat page of the first fight. Point 5 of the order asks for the photoreal 3D space of that place. The decisions win over any plan.
2. 5:42 PM: "make the UI not totally dense And incomprehensibly complex for this, please. it doesn't need to look fancy but it does need to be relatively straightforward".
3. 7:03 to 7:44 PM: new rules for movement, facing, shields and heat, word for word in `docs/specs/westerlund-decisions.md`, "Movement" and "Facing, arcs and shields".
4. 8:25 PM: "those 3 look excellent" (the films); 8:44 PM: shields stop only what comes in, a dodge works only far away, and the fight is a good ship of the Union against a ship of The Congress.

The fight of today: plan, laws, table of results and what is not proved: `docs/tasks/westerlund-movement.md`. The six steps of the night of 2026-12-26 stand there and in the text of pull request 157.

**Where the pages still differ from the Administrator's words**

| Words | Now |
|---|---|
| Point 5: the 3D fight | `duel.html`: one ship against one, in 3D, with the new rules, rocks and lines of sight. Mines are not in it, and the crew of the player's ship is always people |
| Answers 20 to 22: orders to own ships | The rules `fleet-orders.js` are there; no page uses them since the old fight page left |
| Answer 26: visitors are real ships of the system | One fixed visitor, and it is always the same thing |
| Answer 28: taking from a wreck can be a crime | Not in the pages. In the first order Harrow allows it |
| Answers 1 and 4: the built systems run unseen, everybody else moves too | The map has a few liners that move. The pages are not joined to the systems of the world |
| Answer 13: each snippet changes a rule | 9 of 20 rules work (`NOW` in `start-union.js`); the page says so on the others |
| Sounds | The fight has the sounds of the shipyard, but only where the files lie beside the page (`duel-sound.js`: `audio/pack.json`, `audio/pack/`, and `<body data-sound>`). The files are not in the repository. Hex, wreck and new game are silent, and there is no music |

## What is built (2026-12-25, PR #157, not merged)

Open `previews/westerlund/far-union.html`: new game in six steps, a map of 20 hexes to click, the hex with a ship of The Congress and the wreck, the thing that comes, three questions, rating, one reward that does something, the next order to take or refuse. The shell opens the other pages in frames and gets plain messages back.

| Step | Rules (pure, tested in node) | Page |
|---|---|---|
| 1 Fight | `duel-law` `duel` `duel-mind` `duel-desk` `duel-ships` `own-ship` | `duel.html`, with `duel-page` `duel-stage` (the 3D space) `duel-reel` (the film of a turn) `duel-fx` `duel-marks` |
| 2 Hex | `hex-sense` `hex-scene` `visit` | `far-hex.html` |
| 3 Wreck | `wreck-work` | `far-wreck.html` |
| 4 New game | `start-union` | `far-start.html` |
| 5 Own ships | `fleet-orders`, on the older rules `far-battle` `far-law` `far-plan` | none |
| 6 Mission | `union-mission` `union-map` | `far-union.html` |

Proof: `union-robot.test.mjs` plays 21 worlds to the reward. `tests/westerlund_{duel,hex,wreck,start,union}_visual_e2e.py` play the pages in a headless browser at 390 and 1,366 px (GitHub job `browser`, which has 20 minutes for all tests). In the night of 2026-12-26 three more fresh reviewers played the whole way in node (about 300 random ways, all to the reward) and one checked the repairs: all MAJOR findings are repaired, the last one (a wrong line over the hex after a won fight) without a further fresh review.

Later in the same night eight faults from pictures of every screen were repaired (names on names, two looks of one ship, a first fight of 20 turns, an escape after one turn, an old text on the sudden dodge, the beaten ship outside of the picture, a card over names, a double sentence), and the enemy of the fight page got a gun that can be dodged. Two fresh reviewers looked at these repairs, and what they found is repaired too. The duel test proves the free point with a mouse and with a finger, that no name lies on another, and that the beaten ship is in the picture.

Measured: `node tools/duel_table.mjs 40 70000` (about three minutes) prints the table of the fights; `node tools/duel_table.mjs 40 71000 --skill` the captain.

Known limits:
- The next order can be taken or refused, but it cannot be played yet.
- Most rules of the past come later (the page marks them), and so does the wingman of Academy command.
- Own ships are in the test fight only: the first order has one ship.
- Two hours of repairs mend all damage after the first fight. The dead stay dead.
- A reload during a fight begins that fight again, with the same seed.
- About 17 % of the fights between two fixed plans have no winner after 25 turns.
- Facing is a choice since version 6 (nose first in 69 to 73 % of the turns of a good captain, 92 to 99 % before). The folder is of use only to get away. A player who never turns a side to the enemy loses six of ten first fights. The counts are in `docs/tasks/westerlund-movement.md`.

## Next, in this order

1. The Administrator plays the fight and the sandbox; their words come first.
2. What a person finds and the test captains did not: `docs/tasks/westerlund-movement.md`, "What is not proved".
3. The next order as a second mission.
4. The ports plan, `docs/tasks/westerlund-ports.md`, steps 1 to 6.

## Needs the Administrator

- Their own play of the sandbox, and a yes before pull request 157 is merged (lane C, merge commit).
- The form of the Innumerable Vanguard, before: Pathos (six directions were refused) and their true name: later, not now.

## Do not

- Do not ask for approval of pictures or sounds. The Administrator asked for that to stop; write each such question in `docs/tasks/westerlund-waiting.md` (next row 75).
- Do not build new rules or screens before the plan of that step says so: that drift stopped the old work on 2026-12-25.
- Do not write where the Innumerable Vanguard comes from. Do not solve the mystery of the Demiurges and the Xenoforms.
- Do not continue the paused work (paint, weapon marks, limits 1 to 5, gun heads, the 32 screens, the tour) without the Administrator's word.
- Do not change a test to make it green without the Administrator's yes. Do not change `.check`.
- Do not judge your own work: the tests, a fresh reviewer and the Administrator's play are the proof.

## How the Administrator wants to be answered

Short, in plain English, answer first. Questions in numbered batches with lettered options, the recommended one first. Times in Central. Say what is not done.
