# Westerlund: crew, the fight side (plan, 2026-12-23, version 2 after its review; no code before the coordinator names the commit)

**Order** (the coordinator, 2026-12-23): the 17 timed abilities of `abilities.js`, an effect in a fight for Command, Helm, Sensors and Deck, and hurt or dead special people in the war. How the ships of a group follow their captain is work of the playable session.
**Problem.** `abilities.js` is data that no rule reads. Four departments with a bad leader cost nothing in a fight. The war forgets what happened to a special person.
**Designs.** A. A flag for each ability in `obey()`: simple, but 17 flags in a file that four sessions edit. **B (chosen). One order `{ do: 'use', id, at }`, one small clock for each ability on a side, and one question `fx(S, word)` (1 when nothing works) at the lines that have the rule already. The numbers stand in `abilities.js`.** C. Functions that change the battle from outside: they would write into its inner state.

**Rules**
1. `ship.can = [{ id, who }]`: who = place of the leader in the order of `muster()`, or null for a perk of the player. `aboard()` makes it, `join()` puts the lists together and shifts `who` (people of `crew` and of `notable` shift by different numbers), `muster()` copies `dept`. A ship without the list has only `all: true`. Nobody gives the order by itself (`plan()`, `auto()`), so the present fights stay equal.
2. `use` costs one order. It fails, and says why: unknown, still waits, used up, leader down, part lost, or the case in the table. A refused order also uses the dice of `take()`, so abilities are measured over many seeds, never as pairs.
3. Clock: `S.use[id] = { from, end, after, ready }`, in seconds: a time before it works, the work, an after-effect, and `ready` = end + rest (as for couches). What `look()` reads works by turn number, like `S.scan`. Two abilities on one number: the stronger one counts.
4. `use couches` passes on to the order `couches` of the movement session: one clock. Each ability is tested in `Battle` and in `FieldBattle`.
5. Departments: factor of `ship.teams` (a closed department: that of its parent) with the weight `TEAM`: Command = delay in `take()`, Helm = `agile()`, Sensors = `eye` in `look()`, Deck = time until a boarding craft leaves. .33 is only 7% at this weight, so each one is measured and may get an own weight.

| Ability | Gain: line | Price: line | Refused |
|---|---|---|---|
| Hot loading | load of the rails x 1.4 | heat of that load x 2, 1 of 20 shots: hurt + .2 | no rail works |
| Short fuses | chance in `flak()` x 1.5 | `S.reload` + 10 s, set at the end | flak loads |
| Second repair team | `WORK.mend` x 2.5 in two parts | people of Marines do not count in `brawl()` | boarders inside |
| Hard burn | `push()` x 1.5, also over the limit of the crew in `surge()` | `dv` x 4/3 on top, drive heat x 2, hurt + .05 | no drive, no `dv` |
| Perfect salvo | `spread()` x .5, light: spot in `shine()` x .7 | no gun for 6 s before, no dodge and roll | guns hot |
| Every hand a rifle | hand in `brawl()` x 1.8 | load, flak and `mend()` x .5 | no boarders inside |
| Roll with the hit | the side with the most plate meets the next hit in `land()` | energy of a roll, `lock` + 2 s | no battery, no drive |
| Dead ship | silent like decoys | shield off (keeps `why` and `held` of one that failed, `raise` refused), no load, 5 s after-effect | while it flees |
| With me | worst team = 1 | two orders fewer in the NEXT two turns | |
| Offer terms | nerve of the other captain - .2 in `leave()` | all guns hold for one turn | the other side has over half of its strength; Reach, ASI, Xenoforms |
| Breaching charge | the next door in `brawl()` opens in 1 s: a charge that waits, it has no seconds | one boarding craft stays | no craft left |
| Spray cooling | heat to space x 1.6 | the enemy's `spread()` x .7; the fight tells `after()`: mood - 3 | ship with a cold store |
| Read their orders | all leaks in the next `look()` | an active scan: `S.bright` | no sensor |
| Ghost echo | `aimAt()` and the place in `shine()` are 60 m off | own `eye` = .2 for that turn | no sensor |
| Blow the section | boarders within half a section die, at most 12 | a working part with people in it is lost, and `after()` counts them dead for good | part lost or empty, no boarders near it |
| Couches | as built by the movement session | as built there | as there |
| Ward in the corridor | hurt people at full speed | medics stand at the wounded and are hit there, `rest` 0 | no medic fit |

**Steps**, each one commit with its measure: (1) order, clock, `can`, departments; (2) the first four of the table, they fit one number each; (3) the others one by one, the new rules last. An ability whose price does not hold in the measure is dropped and reported. (4) The war: today no ship of the war has special people, so nothing can be forgotten yet. When a session puts them there, they stand on the ship record beside `wear` (a repair clears `wear`): dead stays dead, hurt = half speed until healed. Until then this step waits.
**What can go wrong.** One ability decides fights: used at a fixed simple moment, 600 even fights: at most 10 points, all together at most 15, and a bad moment must cost · lines that move with the merges: each step starts from the newest base · `offer terms` as a sure win: the limit in the table.
**Test.** No order given: logs of 40 fights equal to the start commit. Each ability: every refusal, gain, price, end, wait, use at the last tick of a turn, leader falls while it works. Departments: .33 in each of the four alone. A joined group: each `who` is the right person.
