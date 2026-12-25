# Handoff: Westerlund sandbox (for the next agent)

Updated: 2026-12-25 1:05 PM Central, by the coordinator session. Reason: its usage limit is near. You cannot see its chat; all that counts is in this repo.

## Goal

A sandbox that the Maintainer can play from new game to first reward, as the Extrasolar Union. It is an experiment in `previews/westerlund/`; the live game does not change.

## Read, in this order

1. `AGENTS.md`, then `.claude/skills/nmb-rules/SKILL.md`.
2. `docs/specs/westerlund-decisions.md`, from the section "The sandbox, from new game to wreck" to the end. It holds the Maintainer's own words and wins over all older plans.
3. `docs/tasks/westerlund-union.md`: approved 2026-12-25. This is the work.
4. `docs/tasks/westerlund-ports.md`: answered with changes 2026-12-25 and treated as approved. It starts after step 2 of the Union plan.
5. `docs/tasks/westerlund-world.md`: the contract of the one world, before you touch a `join-*.js` file.

## State

- Branch: `claude/loving-turing-ahimfn`. Pull request: https://github.com/rhope-ops/no-more-beyond/pull/156 (open, lane C: merge only with the Maintainer's own yes, with a merge commit).
- The two checks that were red on it are repaired: model tags written again (ac6bdfaf), and the pirate test judges 8 worlds (9f937107, with the Maintainer's yes).
- Interviews are finished: do not ask those questions again.
- Private pages (only the account that owns them can update them): shipyard https://claude.ai/artifact/YQ7gRfi49n4fMDaLiV5sGo, screens https://claude.ai/artifact/BsRT1m3sbw6JzB2CGgvSQ7, game https://claude.ai/artifact/AXnMxaaCugbPHxWQK6x8s7. They show the state before the new direction.

## Step 1 of the Union plan: the fight at 1,000 km (in work)

Files: `far-law.js` (law of flight, hit chance, cone, dodge, jump), `far-battle.js`, `far-plan.js`, their tests, and small changes in `battle.js`, `field-battle.js` and `melee.js`. Design: a battle gets a set of laws at its start (`far`), so the short fights and their tests stay as they are.

Checked: 22 of 22 new tests pass. 19 old fight test files passed with the changed old engine, and a hash of old fights is the same as before. Two small ships: a turn takes 15 ms on average, 48 at most. Four against four: up to 104 ms, so a page must step in pieces with `begin`, `tock`, `end`.

Shares of wins against the enemy captain (600 fights each, measured BEFORE the last change, so measure again):

| Hand | Wins | Losses | Goal |
|---|---|---|---|
| good | 83 % | 14 % | 75 % |
| auto | 20 % | 76 % | 25 to 30 % |
| captain against captain | 40 % | 55 % | equal |

Known faults:
- Two equal captains did not win equally often. The cause was perhaps the start angles; both are the same now, but nobody has shown that it helped.
- Missile bait decides most of the skill (without it the good hand fell from about 77 to 47 %). Timed shots and timed dodges gave only 0 to 8 points each. The Maintainer wants timing and closing in to decide.
- The start angle moves the result by 10 to 15 points.
- Captain skill 2 is almost no better than 0 (40 and 38 %); skill 4 gives 47 %.
- Groups: one test (2 against 2). Two of four larger fights had no end after 35 turns. `forecast()` does not know the long fight.

Choices of the builder, not in the plan, all samples: shields cool at a tenth of the old rate; a ship with no usable weapon for 2 turns is beaten; at turn 40 the side with 1.5 times the firepower wins; both captains fight at 80 km; a hit on the shield also sets the jump back; laser light on armor falls with the fourth power beyond 100 km; the direction of a dodge does not matter.

Scripts: `docs/reviews/2026-12-25-far-fight/`. Shares of wins: `bash far-many.sh <absolute path of previews/westerlund> captain captain 600 300001`, then with `good captain` and `auto captain`. `union-law.mjs` is the separate calculation of the flight numbers.

## Next, in this order

1. Finish the engine: measure again, make timing worth more than bait, tune on one set of seeds and confirm on another. Done: its tests and the old tests of battle, field, melee and play pass; over 200 fights each, auto wins about 25 to 30 % against an equal ship and a good hand about 75 %; no piece of work is over 50 ms.
2. A fresh review of the engine by an agent that did not write it.
3. A plain test page with two ships that the Maintainer can open. Done: a fight from 1,000 km to its end in a browser with no error.
4. Steps 2 to 6 of the Union plan, each with a test, a fresh review and a page.
5. The ports plan, steps 1 to 6.

## Needs the Maintainer

- A yes before pull request 156 is merged.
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
