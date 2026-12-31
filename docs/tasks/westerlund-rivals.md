# Plan: rivals who remember (order of the Administrator, 2026-12-23; pure module, no pictures)

Status: reviewed on 2026-12-23 (5 MAJOR, 6 MINOR, all accepted, worked into this text). It needs step 0 of `westerlund-piracy.md` first. Words of the Administrator: "rivals who remember you, and a clear 'this happened because…'."

**To be reworked (the Administrator, 2026-12-28):** one or two rivals in all, only after paths crossed; elite pilots and elite ships come beside them, and factions have rivals among themselves. His words stand in `docs/specs/westerlund-decisions.md`, "Rivals and elite ships". Nothing of it is built: the plan below and the code still say 12.

**Outcome.** Up to 12 named captains and officers live in the world at a time, taken from its real ships. They keep what the player did, grow, change ships, carry scars, and come back at a fitting time to help, hunt or make an offer. Each time the player can see why: "You left me at Tar Heel." Done = the tests below pass in the whole game.

**Problem.** Factions remember (leaders), groups remember a number (pirates), but a captain that the player spared is nobody the next day.

**Designs, simplest first.** (1) A list of scenes with conditions, a rival made when the scene starts: short, but the rival appears beside the player, and the order forbids it. (2) A rival is a person of the core (`x.person`) tied to a real ship; it lives by the moves of that ship, and one table turns deeds into feelings and feelings into acts. (3) Each captain of the world is an agent with plans: rich, slow, and nobody can read why. **Choice: 2.**

**Who becomes one.** Never at the start. A person is made on the day when something happened between it and the player: a fight that both lived through, a robbery, a rescue, a lie, a paid demand, a passed-over call, a crew member who left. Kinds: pirate captain (the `cap` of its group, not a copy), war captain, miner or trader (captain of a ship of a faction), former crew member (event of the crew module). When 12 live, the one with the weakest feeling who was not seen for a year is let go, never one with a scene that waits.

**State**, for each one: { id, person, ship, kind, from, traits (2 words of the crew list), feel: { debt, grudge, respect }, past: [{ day, what, at }] (at most 6), level, scar, due, last }. For a pirate captain the feeling comes from the memory of its group (`x.ask('pirates', 'knows', { ship })`), for a faction from the leaders; it writes no copy. Under 12 KB in the save.

**Deed to feeling** (samples; the traits bend it: kind and honest count a debt double, proud a grudge, cold neither)
| The player … | debt | grudge | respect |
|---|---|---|---|
| spared them in a lost fight | +2 | | +1 |
| beat them, the ship is gone, they got out | | +2 | +1 |
| robbed or took a toll | | +2 | |
| rescued them or their people | +3 | | |
| heard their call and flew on | | +2 | -1 |
| lied (a bluff that they saw later) | | +1 | +1 for the bold |
| kept a promise, paid what was asked | +1 | | +1 |

**Life.** Each 5 days one look at each rival. The ship moves by the module that owns it; the rival orders nothing in the war. A ship or a captain can go without an event (scrap, a quarrel in a group), so the look checks that the ship exists and finds a pirate captain again by its id (`asks.things`). It grows by one level for each fight that its ship wins, and by one for each year. When its ship is lost, a pod can save it (`pods`): then it waits at a port of its people and gets another real ship that has no captain with a name, or it stays ashore. A lost fight leaves a scar. Level and scar count in the `fight` hook: the skill of the crew of its ship, up to +10 % and down to -10 %.

**Return.** Only when the paths cross: its ship is within 3 hexes of the player, or lies in the port where the player docks, or a letter of it comes to a port (a letter needs the days of travel). At most one scene in 20 days, and not in the first 15 days after the deed. The feeling chooses the kind, the place and the traits choose the row:
| Feeling | Scenes | Choices of the player |
|---|---|---|
| debt | warns of a trap · draws an enemy away before the fight (the page plays one ship against one) · sells you what nobody sells · gives you goods from its hold | take it · ask for more (the debt is gone) · let it go (it becomes friendship) |
| grudge | waits for you · tells the law · spoils a deal · asks for a duel | fight · pay · say sorry with goods · use what you know of it |
| respect | offers a job · an exchange of news · wants to serve with you | hire (crew module) · share · refuse |
| debt and grudge | "We are even after this" | end it, or make a friend |

**Ends.** Friend, hired, even, ruined (it lost its ship and its name), dead. Each end stays in the log with its reason. **Why.** Each scene carries `why`: one sentence from `past`, with place and day. No scene without it.
**Rewards that nothing else gives.** An enemy who is drawn off or comes worn; a warning before a trap; a captain with levels who joins; a pardon that a former officer asks for; the den of a pirate who left.
**What can go wrong.** It feels made up: a test follows each rival back to a ship that existed before the deed. · The world bends to the player: no rival gets a move, a ship or luck that others do not get. · Two memories: only `feel` and `past` here; groups and factions are asked. · Too often: the 20 days, counted over all. · A ship is taken by another module: the rival follows events (`ship.lost`, `ship.taken`), and a test loses ships at random.
**Needs.** Step 0: deeds with ship ids, a neutral meeting with an owner of the talk, `crew.join` with one named person. Crew: an event with the name when a member leaves. Campaigns: the act to attack a ship at the same place. A scene whose need is missing is switched off, and the report names it.
**Test, numbers fixed before the code** (whole game, 20 seeds, 5 years, simple player). Never more than 12. Each one has a ship that existed before, and each scene has a `why` that matches the log of deeds. 3 to 25 scenes in 5 years for each seed, never two in 20 days. At least half of the scenes are face to face, not letters. At least 8 of the 12 scenes happen by themselves in the 20 seeds; the others run in a set-up case and are reported apart. Each choice changes something. Over all deeds, spared captains help at least 3 times as often as robbed ones, and robbed ones hunt at least 3 times as often as spared ones (at least 20 helps and 20 hunts, else more seeds). Each kind of rival appears. Books in balance, save and load in the middle give the same end, under 0.5 ms a day, slowest day under 10 ms. `view` shows no feeling as a number, only words that the player can know.
