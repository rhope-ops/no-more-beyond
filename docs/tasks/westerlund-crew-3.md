# Westerlund: crew, the fight side (plan, 2026-12-23; no code before the coordinator names the commit)

**Order** (the coordinator, 2026-12-23): the 17 timed abilities of `abilities.js`, an effect in a fight for Command, Helm, Sensors and Deck, and hurt or dead special people in `intel.js`. How the ships of a group follow their captain is work of the playable session.
**Problem.** `abilities.js` is data that no rule reads. Four departments with a bad leader cost nothing in a fight. A special person who dies in one duel of the war is whole in the next.
**Designs.** A. A `case` in `obey()` and a flag for each ability. Simple, but 17 flags in a file that four sessions edit. **B (chosen). One order `{ do: 'use', id, at }`, one small table of the times on each side, and one question `fx(S, word)` that gives a number (1 when nothing works), at the lines that have the rule already.** The numbers stand in `abilities.js`. C. Each ability as a function that changes the battle from outside. No lines in `battle.js`, but it would write into its inner state.

**Rules**
1. `ship.can` = list of ids, set by `aboard()` from leaders and perks. A ship without the list can use only what is `all: true`. So an average crew, all enemies and all present tests change nothing until somebody gives the order.
2. `use` costs one order of the turn, like each other order. It fails, and says why, when it is unknown, still waits (`rest`), was used (`rest: 0`), when its leader is down, or when its part is lost.
3. Time: `S.use[id] = { end, ready }` in seconds of the battle. Two abilities that change the same number do not add up: the stronger one counts.
4. The log says `order` with `do: 'use'` and the id, so the screen, the sound and `fought()` can read it. A failed one teaches nothing.
5. Departments: the factor of `ship.teams` with the weight `TEAM`, as for Gunnery and Engineering. Command: delay of the orders in `take()`. Helm: `agile()` (roll, turn, dodge). Sensors: `eye` in `look()`, so what the captain sees is less exact. Deck: time until a boarding craft leaves. Factor 1 = the same number as today, bit by bit.

**Which rule each one changes**
| Kind | Abilities | Line |
|---|---|---|
| A number for some seconds | hard burn, spray cooling, perfect salvo, hot loading, short fuses, second repair team, every hand a rifle, ward in the corridor | `push()`, heat of the drives, heat to space, `spread()`, load of the rails, `flak()`, `mend()`, `brawl()` through `pace` |
| A state that exists already | dead ship (like decoys: silent, shield off), offer terms (nerve in `leave()`), with me (worst team = 1), couches (rule of the movement session) | `obey()`, `leave()`, `team()` |
| Something new | blow the section, ghost echo, read their orders, breaching charge, roll with the hit | `lose()` and `S.party`, `aimAt()`, leaks in `look()`, door time in `brawl()`, choice of the roll before a hit |

**Steps.** (1) departments and the order with its times; (2) the eight numbers; (3) the states; (4) the five new ones, each alone; (5) `intel.js`: `wear` keeps the state of `ship.notable` by name: dead is dead, hurt works at half speed in the next duel. Each step is one commit with its measure.
**Who uses them.** The player by hand. `plan()` of an enemy does not, at first: then the tuned odds hold. `auto()` neither. Question for later: one signature ability for each faction.

**What can go wrong**
- One ability decides the fight: measure each one, used at a fixed simple moment, 600 even fights: at most 10 points, and with a bad moment it must cost. All together at most 15.
- The price is forgotten: each test checks the gain and the price.
- Dice: no new roll of `this.r()` before an order is given, else all seeds move. A roll of an ability has its own dice from seed, side and time.
- A joined group: `can` is the union, but the leader must be on a ship that still works (after the playable session).
- `offer terms` as a sure win: not under half of the strength lost, one time, never for the Reach, the ASI and Xenoforms.
- A save in a fight does not exist (the world holds the state before it), so `S.use` needs no save.

**Test.** Without an order: logs of 40 fights (all factions, three sizes, hull model on and off) equal to those of the start commit. For each ability: refused in each case of rule 2, gain, price, end, waiting time. Departments: factor .33 in each of the four alone, measured. `intel`: a dead special person does not come back after 10 duels.
