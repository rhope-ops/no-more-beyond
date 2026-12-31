# Plan: nine campaigns and 20 backgrounds (ordered by the Administrator, 2026-12-23; pure modules, no pictures)

**Outcome.** A player picks one of 18 backgrounds, plays the campaign of that faction from the first lesson to the home world of the Demiurges, and can lead the own faction or go over to another one and lead that. Two more backgrounds start only a sandbox. Done: `campaign.test.mjs` walks every reachable state of each campaign and finds no dead end, no mission or option that nobody can reach, and each ending that the campaign promises.

**Problem.** `training.js` plays one list of missions for one pilot and stops at the promotion. A quest (`quests.js`) has choices and prices, but no memory, no order and no guarantee that its people exist. Nothing joins missions into a story that remembers.

**Designs, simplest first**
1. Nine fixed lists of missions; a choice changes only words and numbers. Easy to prove, but then choices do not count, and a change of faction needs a second list for each pair (72).
2. One graph of missions as data. A mission is a quest of the present shape plus: next, conditions, effects. Each faction has the same blocks (opening for each background, battle, rise, war, join, lead, trail, home). A change of faction jumps to the block `join` of the other one, so each pair costs one option, not a list. A small engine holds one plain state.
3. The generator of quests picks missions by the state of the world. Most alive, but nobody can prove that a story ends, and the voice of a faction gets lost.
**Choice: 2.** Finite, so a test can visit all of it; the war stays alive through casting and through effects on who fights whom.

**Shape**
- `backgrounds.js`: 20 rows: place, ship (a real model id), crew, money, debt, skills (the seven lines), body, standing with 10 factions, views of leaders, strength, burden, reason. Strength and burden are numbers that the engine or the fight reads (pay, price, hull, time, standing, wit), never only text. A debt grows 2% each month, and the lender asks for a part each 30 days (`LEND`).
- `campaign.js`: `begin(bg, seed)`, `now(state)`, `options(state)` (open, or closed with the reason), `finish(state, result)`, `stage(mission, world)`, `asPlay(mission)` (the shape of `PLAY` in training.js, for the playable fights), `faults(story)`. State: plain data, saved as it is.
- `story-<f>.js`: missions and people of one faction, about 20 each. `campaigns.js`: the index.
- *Casting cannot fail:* `stage()` looks for each role in the living world first and adds a fitting model, place or named person when there is none. A pair at war that a story needs is set there too, as an effect that the living war then keeps.
- *A lost fight goes on.* Each mission has a result for success and for failure; failure costs (ship, money, standing) and leads on.
- *Leadership.* A counter with a name in each faction (votes, shares, colleagues) rises only by certain choices. Own people need 4, a newcomer needs 3 of 3. The last step is an act that the player confirms. It calls `seat()` of the leaders session. The Reach and The Congress need a new body first; the ASI can be led only by its splinter, a human envoy becomes at most a partner. One change of faction in each campaign.
- *Demiurge trail.* The search stays in `run.js` (where, open, arrive). Two missions and the last one wait until a thread is complete; `run.test.mjs` proves that a thread always can be. The last choice: leave = `runsave.next()`, New Game+; stay = sandbox.
- *No More Beyond:* its first eight missions stay in training.js, word for word; the story reads them.
- Teaching: each opening teaches the way that its faction fights; the battle asks only for what both backgrounds were taught. New measures (heat, seen, held and so on) go to the playable session as a list.

**What can go wrong**
- The number of states explodes: conditions read only small numbers and flags; states that agree in all that a later condition reads count as one.
- Both backgrounds feel the same: a test takes away each strength and each burden and must see other numbers; each has own first missions and at least one option that only it can open.
- A text tells the truth about Demiurges or Xenoforms: only a named speaker claims, and a test reads all texts for flat claims.
- 180 missions in one voice: one file for each faction, its rules of voice at the top, and a fresh reader for each file.
- Interfaces move: all calls to other sessions sit in one object, `LINKS`.

**Test.** Full walk from 18 backgrounds; each mission staged in 60 worlds; each `until` can be met by a sample in the range of its measure; save and load; the numbers of both backgrounds differ; whole campaigns with the real `run.js` on 40 seeds.

**After the fresh review (8 MAJOR, 2 MINOR, all accepted; this part wins)**
1. A runner in `campaign.js` plays a mission object, not an id: a mistake sends the pilot back, the third one loses the mission. 2. Each battle has 6 or more measured moments and three results with ship, crew and debt; each moment asks for a skill that both openings teach.
3. "Play differently": the openings use other verbs and measures, and each background has options of its own that lead another way. 4. `ACCEPTS`: which bodies each faction takes; `join` teaches the new way to fight in one short mission. A test tries each allowed pair.
5. The hunt can start only at the last trail mission (keep, give or leave the work), so it cannot shut a faction mission; keys of the search are not Demiurge technology. 6. `begin()` takes the save of the last run and `ngPlus()`; a war that the story needs wins over the war of New Game+.
7. Tests play whole steps through the runner, check links and unique ships, and check that a peace made by the player stays. 8. Each mission has an option without a condition; money that is not there becomes debt; the walk includes poverty and the loss of a key while the player waits.
9. The last step to leadership is another act in each faction; `LINKS.seat(faction)` may refuse, with a reason. 10. The player chooses the Spacers family in `begin()`; the two sandbox backgrounds have their own start and test.
**Order.** 1 engine, 20 backgrounds, No More Beyond, UIC, push · 2 Union, Golden Federation, Spacers Guild · 3 Navy, The Congress, the Reach, ASI. Review after each.
**State (2026-12-23).** All three slices are built: `campaign.js` (rules), `campaign-search.js` (search, hunt, seat), `backgrounds.js`, `campaigns.js`, `story-kit.js`, nine `story-<f>.js`, `join-story.js` (the one world). Tests: `campaign.test.mjs`, `join-story.test.mjs`. Code review (2 MAJOR, 4 MINOR) and text review (18 MAJOR, 22 MINOR) are worked in. No screen reads them yet.
