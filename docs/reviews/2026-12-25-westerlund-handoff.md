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

State at the commit of this file: the 22 tests of `far-law.test.mjs` and `far-battle.test.mjs` pass. Not proved yet: the old tests with the changed `battle.js`, `field-battle.js` and `melee.js`; the shares of wins over 200 fights; the time of a turn on a slow computer. No fresh review, no page.

A separate calculation of the flight numbers: `docs/reviews/2026-12-25-union-law.mjs` (run it with node).

## Next, in this order

1. Finish the engine. Done: its tests and the old tests of battle, field, melee and play pass; over 200 fights each, auto wins about 25 to 30 % against an equal ship and a good hand about 75 %; no piece of work is over 50 ms.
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
