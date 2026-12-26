# Handoff: Westerlund sandbox (for the next agent)

Updated: 2026-12-25 7:30 PM Central, by the session that built the Union plan. You cannot see its chat; all that counts is in this repo.

## Goal

A sandbox that the Maintainer can play from new game to first reward, as the Extrasolar Union. It is an experiment in `previews/westerlund/`; the live game does not change.

## Read, in this order

1. `AGENTS.md`, then `.claude/skills/nmb-rules/SKILL.md`.
2. `docs/specs/westerlund-decisions.md`, from the section "The sandbox, from new game to wreck" to the end. It holds the Maintainer's own words and wins over all older plans.
3. `docs/tasks/westerlund-union.md`: approved 2026-12-25. This is the work.
4. `docs/tasks/westerlund-ports.md`: answered with changes 2026-12-25 and treated as approved. It starts after step 2 of the Union plan.
5. `docs/tasks/westerlund-world.md`: the contract of the one world, before you touch a `join-*.js` file.

## State

- Branch: `claude/loving-turing-ahimfn`. Pull request: https://github.com/rhope-ops/no-more-beyond/pull/157 (open; #156 is merged; lane C: merge only with the Maintainer's own yes, with a merge commit).
- The two checks that were red on it are repaired: model tags written again (ac6bdfaf), and the pirate test judges 8 worlds (9f937107, with the Maintainer's yes).
- Interviews are finished: do not ask those questions again.
- Private pages (only the account that owns them can update them): shipyard https://claude.ai/artifact/YQ7gRfi49n4fMDaLiV5sGo, screens https://claude.ai/artifact/BsRT1m3sbw6JzB2CGgvSQ7, game https://claude.ai/artifact/AXnMxaaCugbPHxWQK6x8s7. They show the state before the new direction.

## The fight: what the Maintainer said on 2026-12-25

1. 5:17 PM: they refused the first page of the long fight. It was a flat map with a form; order point 5 asks for the photoreal 3D space of that place. The decisions win over the plan.
2. 5:19 PM: "A": keep the rules, rebuild the fight in 3D. Plan: `docs/tasks/westerlund-fight-3d.md`.
3. 5:42 PM: "make the UI not totally dense And incomprehensibly complex for this, please. it doesn't need to look fancy but it does need to be relatively straightforward".
4. 7:03 PM: they change how the systems of a fight work together, and start with movement: `docs/specs/westerlund-decisions.md`, "Movement", interview open. **On hold until the answers are there:** moves, dodge, jump, flee, thrust, heat, their numbers and their panels. "Keep the rules" no longer covers them. No page of the fight or of the sandbox goes to the Maintainer before that.

Free to go on: the 3D stage, cameras, telescope, sky, marks, speed, and the pages of the hex, the wreck, the new game and the mission.

**Where the pages still differ from the Maintainer's words**

| Words | Now |
|---|---|
| Point 5, answers 5 to 7, 18, 19, 23, 24: the 3D fight | Built with the rules of before 7:03 PM (`far-fight.html`) and played in a browser on both sizes. Not yet compared with the words by a fresh reviewer; the rules of movement change |
| Answers 20 to 22: orders to own ships | Only in the test fight of three against three |
| Answer 26: visitors are real ships of the system | One fixed visitor, and it is always the same thing |
| Answer 28: taking from a wreck can be a crime | Not in the pages. In the first order Harrow allows it |
| Answers 1 and 4: the built systems run unseen, everybody else moves too | The map has a few liners that move. The pages are not joined to the systems of the world |
| Answer 13: each snippet changes a rule | 9 of 20 rules work (`NOW` in `start-union.js`); the page says so on the others |
| Sounds | The pages are silent |

## What is built (2026-12-25, PR #157, not merged)

Open `previews/westerlund/far-union.html`: new game in six steps, a map of 20 hexes to click, the hex with raider and wreck, the thing that comes, three questions, rating, one reward that does something, the next order to take or refuse. The shell opens the other pages in frames and gets plain messages back.

| Step | Rules (pure, tested in node) | Page |
|---|---|---|
| 1 Fight | `far-law` `far-battle` `far-plan` `far-desk` `own-ship` `far-place` | `far-fight.html`, with `far-stage` (the 3D space) `far-hud` `far-signs` `far-sheets` |
| 2 Hex | `hex-sense` `hex-scene` `visit` | `far-hex.html` |
| 3 Wreck | `wreck-work` | `far-wreck.html` |
| 4 New game | `start-union` | `far-start.html` |
| 5 Own ships | `fleet-orders` (tried in the fight page: three against three) | `far-fight.html` |
| 6 Mission | `union-mission` `union-map` | `far-union.html` |

Proof: `union-robot.test.mjs` plays 21 worlds to the reward. `tests/westerlund_{far_fight,hex,wreck,start,union}_visual_e2e.py` play the pages in a headless browser at 390 and 1,366 px (GitHub job `browser`, which has 20 minutes for all tests; the fight goes the whole way at one size only). Three fresh reviews of steps 2 to 6: all MAJOR findings are repaired; the repairs of the third (a reload keeps the wreck and the end of a fight) have tests and random play, and no further fresh review.

Measured with the rules of before 7:03 PM: Jackal against Jackal, 200 seeds, different heights at the start: a good hand wins 72 %, the crew alone 28 %. Three against three: captains alone win 43 %, all on one ship 27 %.

Known limits:
- The next order can be taken or refused, but it cannot be played yet.
- Most rules of the past come later (the page marks them), and so does the wingman of Academy command.
- Own ships are in the test fight only: the first order has one ship.
- Two hours of repairs mend all damage after the first fight. The dead stay dead.
- A reload during a fight begins that fight again, with the same seed.
- Large ships often end with no winner. `forecast()` does not know the long fight.

## Next, in this order

1. The answers on movement, then on weapons: a short plan, a fresh review of it, then the rules, their panels and the balance.
2. A fresh reviewer compares every page with the Maintainer's words, on pictures, and plays the first turn of the fight as a new player, without instructions. Only then a link goes to the Maintainer.
3. The next order as a second mission.
4. The ports plan, `docs/tasks/westerlund-ports.md`, steps 1 to 6.

## Needs the Maintainer

- Their own play of the sandbox, and a yes before pull request 157 is merged (lane C, merge commit).
- The form of the Pathos (six directions were refused) and their true name: later, not now.

## Do not

- Do not ask for approval of pictures or sounds. The Maintainer asked for that to stop; write each such question in `docs/tasks/westerlund-waiting.md` (next row 75).
- Do not build new rules or screens before the plan of that step says so: that drift stopped the old work on 2026-12-25.
- Do not write where the Pathos come from. Do not solve the mystery of the Demiurges and the Xenoforms.
- Do not continue the paused work (paint, weapon marks, limits 1 to 5, gun heads, the 32 screens, the tour) without the Maintainer's word.
- Do not change a test to make it green without the Maintainer's yes. Do not change `.check`.
- Do not judge your own work: the tests, a fresh reviewer and the Maintainer's play are the proof.

## How the Maintainer wants to be answered

Short, in plain English, answer first. Questions in numbered batches with lettered options, the recommended one first. Times in Central. Say what is not done.
