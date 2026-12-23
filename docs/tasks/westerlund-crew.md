# Westerlund: the core of the crew system (plan, 2026-12-23)

**Order**: `docs/specs/westerlund-decisions.md`, "New systems and orders" and "Interview: crew, experience, economy" (answers 1 to 9). Core only, no pictures. Not built until the next answers come: pay, mood, leaving, mutiny, traits, perks, rare people, hiring, what stays between runs.

**Problem.** Today a crew is a list of kinds at stations. Nobody has a name, a level or a leader, and nothing learns between fights (`service()` in `crew.js`: no caller found in `previews/westerlund` outside the tests). A Sovereign has 640 people or more, and the win rates are tuned to a crew that is all "skill at the start".

**Designs**
- A. One object for each person with all fields. Simplest, but a save of 640 people is about 100 kB, and each later system adds fields to each person.
- **B (chosen). One seed for each person, columns for what changes.** Name comes from the seed when somebody asks. Kind, department, rank, experience and days of recovery are columns of small numbers. A later system adds a column, or a line in `more` for the few special people.
- C. Only teams with a mean level, people made for show. Cheapest, but against answer 1 (each person has a level and experience) and against final death.

**Modules** (pure, new; no three.js)
- `people.js`: names by faction and kind (made from syllables), growth by kind and faction, `Crew` (columns), save and load.
- `staff.js`: the nine departments, which ones a ship needs, leaders, deputies, span, the factor; `aboard(ship, crew)` gives the ship for `Battle`, `after(crew, side)` takes the dead and the wounded back.
- `deeds.js`: what each department did (from the log of a fight, or a job), what it is worth, experience; the player.

**Rules** (every number is a sample)
1. `ship.crew` is a list of places, and `armed()` and `join()` make a new one. So `aboard()` gives each place a person (own department and kind first) and says who sits where; call it after `armed()`, before `join()`. Level 1 = `KINDS.skill`, level at the cap = `KINDS.best`, between them a straight line. Cap: baseline human lowest, then cybernetic, digital, metahuman, xenohuman; a faction shifts cap and speed a little, and a higher cap goes on above `best`. A robot stays at its level.
2. Department from the station: bridge = Command, then Helm and Sensors from its other seats; guns, flak, magazines = Gunnery; reactor, drive, shield = Engineering; long array = Sensors; tools = Deck; the reserve = Damage control, Marines, Medical, Deck. Command, Engineering and Gunnery always. The others open with their module and the crew number; a capital ship has all nine. The people of a closed department work in its parent: Helm, Sensors, Medical in Command; Damage control, Deck in Engineering; Marines in Gunnery.
3. Span = number by rank x skill of the leader; each deputy adds half of their own, and a leader can use as many deputies as the own rank. With x = people / span: up to 1 the factor is 1; above it the work of the team is x - (x - 1)²/2, most at x = 2 (each extra person helps less), then it falls to 1 at x = 3 (the whole team gets worse), and stays there. Factor = work / x, never under .25. No leader: the span of a beginner.
4. The fight reads the factor as a field `team` on the member: `pace()` and `craft()` in `crew.js` multiply by it, each one time. So lock time, flak reload, spread, repair and the fight on board all feel it. `muster()` copies the field. Three lines in `crew.js`, none in `battle.js` and `doctrine.js`.
5. An average crew: all at level 1, each department with a leader and deputies of enough rank. Factor exactly 1, skill exactly as today. This is the crew that `Crew.make()` gives without options.
6. Experience of a department = points of its deeds x danger x novelty. Danger: 0 against a foe of a quarter of the own strength, 1 for an even one, 2 at most. Novelty halves with each repeat of the same thing (a fight: same faction and size), down to 5%. Each other thing brings a fifth of it back. At most 100 points for each department and fight.
7. The player: own skill in each department from own deeds, a free point every 3 levels, can lead one department, title from the ships they command. A separate object, so that a later answer can keep it between runs.
8. Dead is final. But `battle.js` marks nearly all who fall as dead (24 fights: 307 dead, 4 hurt), so half of them live when a medic comes, more with good medics. Hurt or down = wounded, back after days. A prisoner is gone; a pulse or a faint is nothing. A lost ship: left (who could act is in the pods), taken (prisoners) or destroyed (all dead).

**What can go wrong.** Gaps in the crew leave a station empty: `aboard()` moves people from the reserve first · two people with one name on a ship · a save that a later version cannot read: it has a version number · a leader who dies in the fight: the deputy leads after it, not during it · branch -boarding changes the lines next to `muster()`, `craft()` and `pace()`: one easy conflict, tried in a copy by the reviewer; its `ship.notable` is filled from `more`.

**Test.** Average crew: for all test ships and all factions, whole fights with and without `Crew` end in the same state and the same log. Span curve by hand. Grind: 50 easy fights give less than 2 even ones. Save and load give the same crew; 640 people under 15 kB and under 20 ms. All present tests of battle, balance, doctrine and strength stay green, unchanged.

## State, 2026-12-23

Built: `people.js`, `staff.js`, `deeds.js`, `staff.test.mjs`. No page uses them yet. The plan above has the changes of its review.
- Fights read Gunnery (aim, spread, loading of guns, flak reload), Engineering (cooling, repair), Damage control (repair) and everybody against boarders. Command, Helm, Sensors and Deck have no own effect in a fight yet: `DEPARTMENTS[d].later` names the place in `battle.js` for each. It waits for the merges of -boarding, -intelligence and -movement (the coordinator, 2026-12-23).
- Weight of the factor (400 even fights each, wins to losses; `TEAM` = .1 in `battle.js`). Bad in Gunnery, Engineering and Damage control:

| Ship | 1 (average) | .9 | .75 | .33 |
|---|---|---|---|---|
| Resolution, large, Union | 44 to 44 | 38 to 51 | 31 to 61 | 9 to 88 |
| Compound Interest, large, No More Beyond | 32 to 32 | | 27 to 44 | 12 to 64 |
| Great Red, capital, Navy | 13 to 13 | | 10 to 20 | 4 to 45 |

- `service()` is removed with its test (no other caller in the repo).
- The fight text says "down" for who falls. Who really died shows after the fight.
- A destroyed ship: who reaches a pod in time lives (warning time, department, seats). The other rules of a lost ship are as above.
- Checks: `staff.test.mjs` 23 pass; battle, balance, doctrine, strength, training, play, tags 121 pass. `intel-pair.test.mjs` 2 and 8 are red with the same numbers on d9d9d775, before this work.
- Known: `battle.js` marks nobody as a prisoner before branch -boarding is merged, so until then people whom the Reach takes count as wounded. A burn or a scan that does nothing is not marked as failed, so it gives a few points.
