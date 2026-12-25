# Round 3 state (paused by the coordinator, 2026-12-25)
Base: S/radar, branch local/westerlund-ag3, head 6d6f6224, tree clean. NO code of round 3 is written. Only reading and design are done.

## 5-year pirate tests
crewfix/pir5.sh SEED GUARD runs one seed with the assertions of join-pirates.test.mjs (nice, 1800 s, output pir5-SEED-GUARD.txt). Seeds: 1 2 3 24 with false, 1 2 3 with true. Seed 1 false was started and stopped by me at the pause: no result.

## MAJOR 1: design (join-story.js, game-core.js)
- Entry of my.fuel: { cr, kg, each, until, due, done }. each = price per kg when charged. kg = not burnt yet.
- Core counts nevenite that the player's ships burn (x.use with why jump, escort jump, escape, tow, strike) in a total. All other exits (move, use with another why, x.give of an own ship) are "gone". Core says one event for them, so that story settles at once; also settle in step, before end, before each credit. Check that a new field in w.me breaks no save check.
- settle: gone = had + made - burnt - hold now. Hold = all own ships (a move to the own second ship is no sale). Burning takes mission kg first (cr stays until the end). If the hold is below the open mission kg, the missing kg * each leaves cr and joins state.debt. An entry that is due is in the debt already: only take its kg and cr out, so that it is not forgiven.
- At the end: sum forgiven, but kg on board stays as an entry with done: true (no sum shown, no until). Sold later: kg * each joins the debt. This stops the sale just after the end.
- Sale just before the end: credit() fills up to the need, so own fuel that was sold comes back free. Keep a count of own kg gone (purchases lower it, never below what they paid for); the next credit charges that many kg to the debt at once.
- Open point: a wreck is not a sale; plan is to treat its fuel as burnt.
- view().fuel must not show done entries. owes() in story-start.test.mjs must follow.
Reproduce: node S/rv-start2/s4.mjs exu.officer exu.nomination (reviewer: +9,989; I have not run it).

## MAJOR 2
- pirates-player.js:31 (text) and :44 (claim) use raw reward(); payment is earned() in join-pirates.js:135 and :153 (owed, after a kill). Also min() with the money of the faction. Give the pure module a pay function from join-pirates.js, or let one function make text and payment.
- quests-hand.js:190 "Four hundred thousand credits": option gain is 400000, paid through earned() in join-quests.js:171. "The first payment comes: 40,000" (same line) must be checked too. quests-hand.js:185 "ten times your pay" stays true (both sides have the factor).
- Not checked yet: price on a ship (join-pirates.js:87), rescue, game-life, campaign texts.

## MINOR
- 3: run old() at load: story has v: 1, up: {}; core line 32 runs s.up[v] (my) with only the part, no world, so price needs the world: find a way (for example at first event/act and view, or a price from BASE.nevenite).
- 4: old save with end "stay" and a loan: drop the loan (the old rule cancelled it at the end): verify in the code of b137446b first.
- 6: yard-modules.js:69 repairs(): credits = max(costs(...), quote(whole) - quote(hurt)) in this port.
- 7: story-start.test.mjs:60 has `|| BACKGROUNDS[bg].debt`: compare the exact change.
- Tests: end of a mission in the round test for all backgrounds (now only spc.born).

## Next step
Write MAJOR 1 with its failing test first. Then the rest, one commit for each fault (crewfix/c.sh), advisor, hand back.
