# Takeover: what was repaired, what stays open (2026-12-24, 3 AM Central)

Plan: `docs/tasks/westerlund-takeover.md`. Findings: `SECOND-CHECK.md`. Three fresh reviews; each MAJOR finding of the first two is repaired, with a test, and the third has none.

## The numbers of the fights

Auto, the start ship, seeds 101 to 300 (1 against 3: seeds 101 to 160, a small sample). In brackets: the share of the value of 1 against 1. Goals: 40 to 60 % for two enemies, 25 to 40 % for three.

| Enemy, place | 1 against 1 | against 2 | against 3 |
|---|---|---|---|
| Deserters, port | 59.0 % | 34.7 (59) | 24.7 (42, missed) |
| Deserters, border | 49.3 | 23.3 (47) | 20.6 (42, missed) |
| Deserters, deep | 32.9 | 16.1 (49) | 11.7 (36) |
| Pirates, port | 45.9 | 22.5 (49) | 18.9 (41, missed) |
| Pirates, border | 32.8 | 14.3 (44) | 10.8 (33) |
| Pirates, deep | 21.3 | 13.2 (62, missed) | 8.9 (42, missed) |

Flight in the first turn with a hot Folder engine: 40 to 50 % on average (goal 35 to 50). By ship it goes from 9 to 59 %, because each ship has its own jump time (2 to 16 s).

The limits in `fight-groups.test.mjs` are wider than these goals, because the samples of a test are small. A green test does not prove the goals; the table does.

## The balance pass

The new combat rules had moved the strength of some ships away from the ranks of the Administrator. Goal: 50 % for groups of the same value (3 Union ships for 1 of No More Beyond; 4 ships of one size for 1 of the next). 240 fights for each number if no other number is given, `node strength.mjs check`.

| What | Before | Now |
|---|---|---|
| The Congress, large, capital, Sovereign | 43, 38, 32 % (120 fights) | 53, 56, 55 (capital and Sovereign: 400 fights) |
| ASI, large, capital | 29, - | 49, 58 |
| UIC, Spacers Guild, Xenoforms: no change | - | 47 to 58 |
| Perdition's Reach, small, capital | 63, 74 | 49, 52 |
| No More Beyond, small | 69 | 56 |
| One capital ship against 4 large ones | 28 | 53 |
| One Sovereign against 4 capital ships | 45 | 50 |

Measured, **not in the code yet**: Golden Federation small 59, large 63, Sovereign 61 %; Navy capital 65 %. With the levels 1.21, 1.58, .97, 1.25 (Federation) and 1.82 (Navy, capital) they are 50 % (200 to 400 fights). These levels change the course of all long worlds; `intel` 10, `intel-pair` 8, `join-economy` 35 and 39, `join-leaders` 2 and 28, `join-pirates` 1 and `join-story` 1 and 4 then turn red. Cause not proved: probably small samples (guess, medium). Next step: look at each one with 20 worlds, then take the levels.

- The ring (place c2): the enemy had a bonus of 1.65 on mass from the time before ships could be captured. With 1.25 a good player wins 73 % (goal about 75) in two samples of 144 fights; auto wins 19 % in one and 26 % in the other (goal 25 to 30). Before: 3 of 16 and 4 of 16.
- The table of the odds and the news film were made again. The film uses other wars (127 and 15), because the old ones have no such story now.
- The odds of the start ship did not move: 60, 48, 31 % against Deserters and 48, 31, 23 % against pirates (port, border, deep).

## Decisions of the builder (the Administrator may change each)

- A tow is one flight: it pays a toll that the player has the money for, and asks only at a shut gate or with too little money.
- Haul: the ship flies when the load is worth 2 times the tolls there and back, when the hold is full, or when one place is short of something that the other has.
- Trust from supply: at most 1 deed a day. "Join" is refused during an own trip. The ship stays with the host after a battle; the host carries it 1 day for each jump.
- A new salvager costs a faction 4,000 t of plate and 3,600 credits. A den pays 60 % for goods. A ransom ends on day 12. Thanks for a carried person: 4.
- Hide or fly on: with a real find behind the fight, "fly on" is almost never the best choice. The goal of 20 % is missed there.

## The 14 red test files (repaired 2026-12-24, with the yes of the Administrator: "yes, change the red tests")

| Test | What was wrong | What changed |
|---|---|---|
| game-life 3, pirates-deals 5, w5-amnesty 2, melee-world 1, g7-join 1, leaders-great 10, play-world 7 and 11 | They asked for old rules | They check the new rules and, where an action was closed, that it is refused |
| join-story 19 | The crew got no pay for two years and took the ship | The player has money |
| join-economy 17 | The hold of the first ship is smaller than what the port sells in a day | The ship is emptied and buys again until the port sells no more |
| join-supply 3 | World 11: no port in reach lets the player dock. This hid a real fault in world 12: pirates took the air and water out of the tanks of the crew as payment | The player calls the tow that the game offers, at most 3 times in the 20 worlds together. The game is repaired: only cargo is a payment (`facts` in join-pirates.js, new test in pirates-deals) |
| join-leaders 12 | Limit of 20 ms for the longest day; GitHub measured 24.8 ms | Limit of 30 ms |
| join-pirates 1 (red on GitHub at dee0fafe, 41 ms) | It counted the time that the test waits for the processor | It counts work only: 5 to 8 ms for the longest day; the limit is 20 ms, before 40 |
| melee 1 | The stored fights had the ship levels from before the balance pass | Stored again: 17 of 59 fights changed |
| fix-w2-salvagers 1 | The count did not know salvage ships that pirates took | Ships that were taken are left out |
| fix-w4-station 2 | The one pirate ship of the test was gone early | A new pirate ship comes |

## Tests that are green but can turn red with other worlds (not changed; the Administrator decides)

| Test | Why | Recommendation |
|---|---|---|
| join-lost 1 (green now, with other worlds; it can turn red again) | The player of the test (`story-real.mjs`) has no money and flies between two ports for 1,500 days; it never takes the work that the port offers. With work, the campaign ends (day 2,301) | Let the player of the test work when it has no money |
| join-story 1 and 4 (green now, with other worlds; it can turn red again) | The player of the test never buys food; the crew is hungry and takes the ship (day 845). Test 4 needs an event of test 1 | Fill the stores in the test |
| join-economy 35 (green since farms make 5 % more food) | One world of 8 has a famine of 254 days. Over 20 worlds: .72 % of the days are hungry or dark now, .44 % before; a time over 120 days in 1 world of 20, now and before. Cause: farms make only 3 % more than all people eat, and in that world the Spacers Guild keeps 40,000 t while three factions have none | Next balance pass: more food, or a limit to what one faction keeps back |
| pirates-talk 2 (green now, with other worlds; it can turn red again) | "Bluff" must be the best answer in 10 % of the talks: 8 % in its 20 worlds, 14 % over 60 worlds | Use 60 worlds |
| intel-pair 8 (green now, with other worlds; it can turn red again) | The ASI must use 5 doctrines in 5 wars: 4, 6 and 4 in three groups of 5 wars (before: 6, 5, 5); over 15 wars it uses all 6, now and before | Use 15 wars |
| join-leaders 28 | It compares only 4 seeds; over 24 seeds the value is 1.55, asked is 1.4 | Use 12 seeds |

## Not checked

A real graphics card, Firefox, a long game by a person, and the sound of the game page heard by a person (it is measured only).
