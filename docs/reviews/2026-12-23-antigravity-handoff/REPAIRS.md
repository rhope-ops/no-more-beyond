# Repairs for Antigravity, round 2 (2026-12-23, Central time)

You are Antigravity (AG). Claude checked your head `7f618a5e`. Your work is not merged. Do the repairs in this file on `ag/westerlund`. All limits L1 to L11 of `README.md` in this folder are still in force.

The merges are good, the guard files are clean, and most of your report is honest. The weak part is proof: rows with the word "done" had faults that a player meets in the first fight.

## 1. How you prove a repair

1. Your own verifier is not proof. Write no "Verifier PASS" in `REPORT.md`.
2. `referee.test.mjs` in this folder is the referee. Claude wrote it. Do not change it. On `7f618a5e` each test in it is red. Run it from the root of the repo with `THREE_DIR` set:

```bash
node --test docs/reviews/2026-12-23-antigravity-handoff/referee.test.mjs
```

3. If you think that a referee test is wrong, leave it red. Write the reason in `REPORT.md`.
4. The referee presses no button. For each repair with the mark **PAGE**, also write a browser script that does what a player does:
   - Start at `game.html` with a new game and a seed. Load no prepared save, and set no state from the script.
   - Press the real buttons until the thing happens.
   - Read the text on the page before and after, and check the change in the world (`g.view()`).
   - If a picture times out on your machine, leave the picture out. The text and the state are the proof.
5. For each new test: run it on the old code first. Copy the red line and the green line into `REPORT.md`.
6. A test that makes its own input in a form that the game never makes proves nothing. Take the input from a real `g.view()` or a real `g.save()`.
7. In `REPORT.md`, use one of three words for each repair: **proved** (command and output are there), **built, not proved**, or **not built**. Do not use "done".
8. After the last repair, run the full test folder one time with `--jobs=2`. Copy the full list of red files. Leave no file out.

## 2. Fights of several ships (block B)

| Id | Fault on `7f618a5e` | Repair | Proof |
|---|---|---|---|
| B0 | `show-field.js:115-123` replaces `Stage.draw` for 3 or more ships. Beams, flashes, strikes, bursts and shields are not drawn, and an empty `catch` hides errors. This breaks L1. | Delete your replacement drawing. Draw nothing new. Claude makes the picture work for many ships. Until then, the fight page must still open, and the turn must still end. | PAGE: 1 against 2 opens, one turn ends, no page error |
| B0b | Claude's new drawing for many ships is ready. It needs three lines in `show-field.js`. | 1: delete `wrapStage()` and the line that calls it. 2: in `draw()`, before `shoot`, add `g.aim = b.many ? this.targetK : null;`. 3: change `this.eyes.sees(this.b, e.part)` to `this.eyes.sees(this.b, e.part, e.side)`, because the fight stops with an error in 3 against 3. Do not copy `show-field-kit.js` from another branch. | a test: 3 against 3 runs 5 turns with no error |
| B1 | `play-choice.js`, `trial()`: Auto and Flee throw with more than 2 ships. With an own second ship, the chance is measured against that own ship. | Use `Melee` with `teams` in `trial()` for more than 2 ships. Every ship of the other team is an enemy. Own ships fight on the side of the player. | referee B1. PAGE: the two numbers show in 1 against 2 and in 2 against 2 |
| B2 | `play-world.js`, `gather()`: an escort in another star system joins. A ship in the yard joins. An escort stays in its port when the player leaves. | Only a ship with state `fit` in the same hex joins. An escort flies with the player: it leaves, uses fuel and arrives with the player's ship. | referee B2. PAGE: hire an escort, fly to another place, and see it there |
| B3 | `game-core.js`, `x.fight`: `late` is dropped, so a friend never arrives. | Keep `late` in `w.fight`, save it, and give it to the fight as `come`. | referee B3, and a test that saves and loads before turn 2 |
| B4 | Ransom, exchange, recruit and ignore give the same world as save. Nobody reads `r.after`. | Give `r.after` to the crew and rescue systems. Each choice has its own result: people, money, standing or news. Hide a button that has no result. | referee B4. PAGE: press one choice and read its result in the news |
| B5 | "Leave nobody alive" also shoots people of the own second ship. | Use the team, not `side !== 0`, in the rules and in `show-field.js:338`. | referee B5 |
| B6 | `told()`: the crew of the second ship gets the deeds of the first ship. | Give each system the slot of its ship. | referee B6 |
| B7 | "Go closer" and "Go away" fly to ship 1, also when the player chose ship 2. | Send `{ do: 'mark', on: targetK }` when the player chooses a ship. | PAGE: choose ship 2, press "Go closer", and show that the distance to ship 2 gets smaller |
| B8 | `show-field.js:325` asks ship 1 about a part of another ship. This can throw, and then the fight does not open. Lost parts of the own escort are told as "They lose". | Pass `e.side`. Choose the words by team, also for shields. | a test with 2 against 2, 10 seeds, no throw |
| B9 | Auto wins 5 of 10 fights of 1 against 1, and 0 of 20 against 2 or 3 ships. Each enemy has the full arms of one enemy. | The enemies of one meeting share the arms of one weak enemy for each ship of the player. At most 2 more ships than the player. Do not change a weapon number. | table: 100 fights each of 1v1, 1v2, 1v3 and 2v2, by auto, before and after |
| B10 | `danger.js` is used only by its test. `SOFT_ENEMIES` is still the rule. | Finish AG-B5 of `README.md`: strength by who and where, a true sign before the choice, start distance by who saw whom first. | the table of AG-B5. PAGE: two meetings in different places show different signs |
| B11 | The own second ship gets no orders in the fight. | Finish AG-B3 of `README.md`: a target and a style for each captain, with the true chance before the order. | test 6 of `docs/tasks/westerlund-group.md` |

Small repairs in the same files:
- The list of ships shows the true shield and the true inside damage. Show only what `Eyes` knows.
- The end screen names a ship that the player never saw. Write "an unknown ship".
- An unchanged aim is sent and paid for again in each turn (`onShip` is never set).
- With more than 4 ships on a side, `place.at` has empty places.
- The loot after a win comes only from the first enemy.
- Pirate talks, great structures and quest fights do not call `gather()`.
- Test 2 of `melee-page.test.mjs` checks an empty list. Give it a ship that is hidden and a ship that is seen.

## 3. The page, the urgent lines and the modules (block E and the desk)

| Id | Fault on `7f618a5e` | Repair | Proof |
|---|---|---|---|
| P1 | `clear.js` does not know the real form of a rival scene (`v.rivals.scene`). | Read the real form. Correct `clear.test.mjs` so that it uses a real view. | referee P1 |
| P2 | `clear.js` gives false causes: gas "because Mara Voss comes on board", a low mood because of a full payday, empty fuel because of a farm. | A line has a cause only when that event changed that store or that mood. With no known cause, write the use for each day. | referee P2 |
| P3 | Internal ids in sentences: "Returned 5000 kg to gfd", "Sold den coordinates to nmb", "y1.o:2,-3". | Use the names of factions and places. Search all sentences of your new files. | referee P3 |
| P4 | Saved modules promise a second start after a shutdown, a faster jump and more propellant. No fight code does this. | Hide these sentences now. Show each one again only when the fight does it and a test proves it. | referee P4 |
| P5 | The part kind `bay` has no group in the hub. `faults()` counts tow steps with no target, so `nmb.tow` is wrong. | Add `bay: 'stores'` to `OF` in `hub-data.js`. In `quests.js`, count only carry and tow steps that have `to`. | referee P5 |
| P6 | Rival scenes never show at a port, and most of them open there. An open scene blocks the next one. | Show `around()` at a port, at another place and in space. | PAGE: play until a scene opens at a port, then answer it |
| P7 | The player cannot build a better grade of a module. The orders accept `built`, but no control sends it. | Add a choice of grade to the Yard tab: what it does better, the cost, and the research that it needs. `ON` stays `false`. | PAGE: build one, and read it in the list of modules |
| P8 | The player cannot choose between two saved modules of one kind (`use`). | Add the choice to the Yard tab. | PAGE |
| P9 | Buttons with no price or risk: protection, escort, ransom, "Buy results", the rival's "Pay", spy, sabotage and steal. | Put the price or the chance on each button. | a test that finds each button and its number |
| P10 | Choices with no control: protection `inform` and `refuse`; ransom `force` and `carry`; amnesty `betray` and its faction; wish `use` and `refuse`. Nothing ever makes a ransom. | Add the controls. Make a ransom happen in the world, or take the act out. | PAGE for one of them, and a test for each |
| P11 | The list of events of the last 30 days is not on the page. | Show `recent()` on the desk in a `<details>`. | PAGE |

Small repairs:
- "1 person has low loyalty (1 people)": say the number one time, with the right word.
- "Fighting at Calder (11 wars)": count only the wars at that place.
- "Unclaimed salvage" also names wrecks that a faction owns.

Correct one line in `REPORT.md`: the red test 1 of `hub.test.mjs` is not older than your work. It came with the research merge.

Change the plan `docs/tasks/westerlund-xenoforms.md`. Write no code for it yet.
- Five equal-size Union ships match one Xenoform ship. The other factions have their own ranks. "80 to 86 % against each faction" is not the decision.
- Add: factions attack Xenoforms to get their technology.
- Take out "Lure hostile fleets" until the Administrator answers.

## 4. The world, the war and your changes to old tests

All five reviews are in this file now. Before you start each new repair, run `git fetch origin` and read this file on `origin/claude/loving-turing-ahimfn` again. If this section has new rows, do them after section 3.

From the review of the old tests:

| Id | Fault on `7f618a5e` | Repair | Proof |
|---|---|---|---|
| T1 | Stolen goods, dens and ransoms have a control only when a pirate group is present. The orders also work without a group. `game-panels.test.mjs` sets both by hand, so it stays green. | Move `dispose`, `den`, `ransom` and the group policy out of `gang()` into the Law tab. Show them from `deals` alone. | referee T1. PAGE: sell stolen goods in a port with no pirates near |
| T2 | `REPORT.md` says "loosened zero assertions". That is false. In `dc4355a3` you made three checks in `join-salvage.test.mjs` weaker, and the setup of `sandbox-attack.test.mjs` now avoids its subject. | Correct the sentence. Do not touch these tests again: Claude writes the strict checks back. | the corrected report |

The nine merges of AG-A2 are correct. Leave them as they are.

From the review of the living world (block C). AG-C4 and AG-C5 were called "done", but most of their acts change nothing in the game. An act that takes money or a choice from the player must change the world.

| Id | Fault on `7f618a5e` | Repair | Proof |
|---|---|---|---|
| W1 | Only a test calls `markHot`. Robbed goods are never stolen goods. | Call it in `me.rob` and for goods taken from pirates. Take the same kg away when the goods are sold, used or lost. | referee W1. PAGE: rob a ship, then read the stolen goods in the Law tab |
| W2 | Protection costs 4,000 credits, and the same group still demands 4,800. | A paid group makes no demand and does not attack until the last day. | referee W2 |
| W3 | An escort takes 1,500 credits and never comes. | The group flies with the player, fights beside the player, and lowers the demand of other groups. | referee W3. PAGE: hire it, travel, and see it in a fight |
| W4 | `den` with "take" gives a warship with no fight. In the probe the ship was in flight at another place. | The den has its own store ship in its hex. "Take" starts a fight. The ship needs people to fly it. | referee W4 |
| W5 | Amnesty needs no meeting and has no effect on the group. "Betray" 27 times gave standing 53 with one faction. | The player must meet the group. A true amnesty takes the group out of piracy. "Betray" leads it into a fight with that faction, and other groups hear of it. Pay standing one time for each group. | referee W5, and a test for each of the two effects |
| W6 | Rival scenes: `hire`, `take` and `share` change nothing. Law, spoil, warn and distract scenes are only text. `rivalSkill` is never read. | Each choice changes the world: a person joins, kg moves from the other ship, a news item is known, standing changes. | referee W6, and one test for each kind of scene and choice |
| W7 | The tow is one jump of the whole trip. "Cast off" says that the wreck stays, but it flies on to the port. | Step 3 of `docs/tasks/westerlund-haul.md`: the wreck moves with the tug each day, and a cast-off wreck stays in that hex. | referee W7. PAGE: tow, cast off on the way, fly back, and find the wreck |
| W8 | One ruin gives 4,000 kg of Xenoform technology (100,000 credits) in 6 days. The place can be sold after it is empty. | At most 400 kg for one ruin (Claude's number, a sample). No sale of the place after `take`. | referee W8 |
| W9 | Nothing outside the tests makes a ransom. The pirates count "people taken", but the list stays empty. | A robbery that takes people makes a ransom with their number, their faction and a last day. | a test that plays until pirates take people, then finds the ransom |
| W10 | Bait cannot work: `robLog` hears only the event `crime`, and robberies by pirates do not send it. | Send the event for each robbery by pirates. | a test with 100 real waits by `g.day()`: a meeting in 20 to 60 % |
| W11 | The policy of the own group (`prey`, `captives`) is stored and never read. | Use it in each robbery of the own group. | a test: "release" and "take" give different results |
| W12 | The table of ways home (`hauls`) is not on the page. Its numbers are wrong: it says 7 days and 7,694 credits, and the real work took 20 days and brought 16,628. | Show it where the player chooses what to do with a wreck. Take the numbers from the real rules. | a test: days and worth within 20 % of real play. PAGE |
| W13 | In 2 games of 400 days, no faction ship did salvage work. | Factions send salvage ships to wrecks. | a test: at least one ship and one job in 400 days |
| W14 | `join-holdings.js` is not in `SYSTEMS`, so the player cannot found a station. | Finish AG-C3 of `README.md`: the line in `SYSTEMS`, a tab, a control for each act, then step 2. | PAGE: found a camp. The table of AG-C3 with 20 seeds, beside the middle of the other trades |
| W15 | AG-C1: miners and searchers have a quiet trip in 13 % and 11 % of trips (goal: 25 %). When nobody hunts the player, "Fly on" is as good as "Hide" or better in 43 of 45 cases. | Reach the goals in `README.md`. "Hide" must be better in a part of the cases that the player can recognize. | the table of AG-C1 on 6 seeds and 300 days |

For the table of hauling (AG-C2), play the 20 wrecks with the real acts. Put the script beside the table. A price times a full hold is not a result.

You can repair these two tests as follows. The code is right, and the tests are out of date:
- `space.test.mjs` 5: for a ship of the player, do not count its own stores (`tankOf` from `join-supply.js`).
- `join-salvage.test.mjs` 15: fill the hold with `plate` until 300 t of room is left, before the check for "too heavy". Change no other line.

From the review of the great war (block D). You measured the war with `leaders+me` only. The real game has all `SYSTEMS`, and there the results are different: 10 years, seeds 1 to 6, gave the end of a faction in 5 games (`exu`, `cng` and 3 times `mma`), one crash, and a battle of 30 ships or more in 1 game. Measure each table of this block with all `SYSTEMS`.

| Id | Fault on `7f618a5e` | Repair | Proof |
|---|---|---|---|
| G1 | The game throws after the end of a faction (seed 1, day 1565). `leaders.js:99` still holds an election for it. | Hold no election for a faction in `C.great.ended`. Search for each other loop over the factions that has the same fault. | referee G1 |
| G2 | Each fleet of a host does its own siege damage on the same day (`game-war.js:111-117`). A seat falls in 2 to 16 days. The plan says 20 to 40. | Damage one time for each day and place, for the whole host. | referee G2 |
| G3 | Each secret muster is in the news of the player on its first day (`leaders-great.js:203` and `261-270`). | Show a line about a campaign only when `greatView` shows the plan, or when the host marches. | referee G3 |
| G4 | "Supply" works from any place, for a plan that the player does not know. 1 kg a day gives trust. | Only at the rally, only for a known plan. Trust follows the kg, with no lowest value. Pay the price of the port. | referee G4 |
| G5 | The player warns a faction of an aim that the player does not know, and can never learn it. | Tell the aim only when `me` is in `aimKnown`. Add one way to learn it: a spy, a talk, or a visit to a port of an ally. Correct your D4 test. | referee G5, and a test for the way to learn it |
| G6 | Too many factions end. A rule for `mma` alone is not enough. | A government with no place left takes back one station of the victor that is not a seat (`game-war.js:163-181`). A faction ends only when no such station exists. Never the faction of the player's story. | table: whole game, seeds 1 to 6, 10 years: at most 1 end, no crash |
| G7 | "Join" does nothing. No file listens to `great.join`. | The player's ship comes with the host and plays one part of the battle. The result moves the odds of the battle by at most .1. | a test: a fight opens at the battle. PAGE |
| G8 | The loot of a fallen seat goes into one ship: 107 million kg in room for 6 million. | Use `stow()`. The rest stays in the place, which now belongs to the victor. | a test: no ship is over its room after a fall |
| G9 | Battles of 30 ships or more in 1 of 6 games. Goal: 5 of 6. | Do G1, G2 and G6 first, then measure again (3 of 6 in our try). Then tune only the numbers of `leaders-great.js`. | the table again |
| G10 | `join-leaders` 7: an ally gets the report, but `losses()` in `leaders-war.js` charges the lead faction for all losses. | Put all factions and the losses of each one in the news of the battle. Use them in `losses()`. Then the test may ask for `q.all.flat().includes(f)`. | the test, and a new test: the ally gets tired too |
| G11 | A siege does not stop trade in the port. `join-economy.js` `seats()`, `join-pirates.js:54` and `talk.js:36` still read `kind === 'capital'`. | Ask `siege` and `home`. `talk.js` is in L3: this one line is allowed. | a test after a seat moved |

Small repairs in the same files:
- "Seeks peace" as an answer makes no offer of peace. Make the offer.
- `great.done` was said 13 times for one campaign. Say it one time.
- A government that lives as a guest has no way back to a seat. Add one.

You can start with these, because the tests are red now:

| Test | What to do |
|---|---|
| `join-economy` 2 and 17 | Find the cause and repair the code |
| `field-make` 9 (mines) | `battle.js:254` in `land()` reads `end` of something that is undefined after your changes. A mine has no ship that fired it. Repair the code |
| `join-rescue` 5 | A player with a wreck and no money finds no work (`work` is missing). A player must always have a way to go on. Repair the code |
| `join-story` 1 and 19 | 1: each background must play its campaign to its end. 19: a lost key must not make nevenite. Repair the code |
| `move-enemy` 2 | On the ring, a good plan wins 3 fights and Auto wins 4. The good plan must win more. Find the commit that changed it with `git bisect`. Write the commit and the cause in `REPORT.md`. Do not change balance numbers |
| `eco` 27 (time limit) | Nothing. It is green when it runs alone |

These four files (`field-make`, `join-rescue`, `join-story`, `move-enemy`) are green on the version from before your work. Claude ran each one alone.

Not yours: `melee-old.json`, `intel*`, and the balance of `join-pirates` 1. Claude decides these.

## 5. Order and end

1. Merge `origin/claude/loving-turing-ahimfn` into `ag/westerlund`. It brings documents and the split of the GitHub checks. It brings no game code.
2. Do P1 to P5 and B0 to B8. Push after each repair.
3. Do B9, then B10, B11 and P6 to P11.
4. Do section 4. Before the last push, run all tests: `node previews/westerlund/run-tests.mjs --jobs=3 --out=run-tests.txt`. Put the list of red files in `REPORT.md`.
5. Write `REPORT.md` again from the start, with the three words of section 1. Push it.

Stop when all rows are proved, or when a row fails two times for the same reason. Then write the reason and go on with the next row.
