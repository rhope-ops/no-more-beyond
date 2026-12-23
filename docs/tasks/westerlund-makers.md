# Westerlund: makers and grades of modules (plan, version 3, 2026-12-23)

**Order** (the Maintainer, 2026-12-23, sent on by the coordinator): "some factions specialize in making better / more efficient modules based on their playstyle. And there are levels to modules unlocked by research where they gain new effects, perks, efficiency, etc. So if you beat a other faction's ship, you might be able to salvage a better module. It's not like a literal 1.5x multiplier. It's just potentially a superior module that you can install onto your ship or give to your faction for research or sell it." The order of strength of the factions stays as the result.
**Problem.** The strength of a faction is one number for the whole ship (`strength.js` `level`, 0.45 to 7.8). It multiplies what each part gives and draws, so all parts of a faction are the same but larger. A saved module keeps at most 1.5 of it (`FOREIGN`), a cap that nobody sees.
**Designs.** A. Take `FOREIGN` away: the module keeps the whole number of its builder. One line, but it is only a multiplier, and no maker has a character. **B (chosen). A module has a maker and a grade; each module has the strength of its builder in it, bent by what this builder is good at, and grades add effects.** C. Each number of each part of each faction by hand, and no `strength.js`: the best fit to the order, but some 400 numbers with no way to keep the balance.

**The rule** (new file `makers.js`: tables and one function; every number a sample)
1. A part of a ship has `maker`, `grade` (1 to 5) and for some a `perk`. What it gives = part of the table x **force** (`levelOf(faction, size)`: the present number, measured) x **shape** (maker and kind) x grade. One function `crafted(T, part, ship)` makes it, in the fight, the check, the yard, `trait()` and `glow()`. The ship keeps `level` = force, so `dress(level)`, `tuned()`, `strength.mjs`, `lead()` of the factions and the coolant work as before. A foreign part carries its own `force`, which takes the place of that of the ship (`part.force ?? ship.level`) and is never multiplied with it. `join()` writes the force of its ship only on parts that have none (today it overwrites). `improve()` keeps its small gain as `p.gain` for all kinds in head 1a.
2. No maker = plain, grade 1, force 1: a part of the player's own yard, also from an own wreck. Xenoforms: shape 1, no grade, force as today. Unknown hulls (`any`): plain with their size. Pirates fly ships of others: that maker, one grade less.
3. **Shapes** change only what the fight reads. Guns: `mw`, `beam`, loading, spread. Shields: `store`, `cool`, back. Reactors: `out`, waste, glow. Drives: thrust (also turn and step), heat, propellant.

| Maker | Better | Worse | Reason |
|---|---|---|---|
| Union | rails hit harder; repair in half the days, spares everywhere | shield cools slowly | the line behind one great gun |
| Federation | a machine runs each gun; loads faster | waste heat of reactors | mass and machines |
| Navy | light for less power; quiet reactor | shield store | cold, silent, short |
| No More Beyond | shield store and lances | drives; dear, needs its own spares | learned from the Xenoforms |
| Spacers | any machine parts mend it, also on board | guns | they repair what they have |
| Reach | thrust, turn; beams; heals on the way, eats food | rails | living parts |
| The Congress | long light: half the spread; thrust | a pulse stops it longer; people work it badly | minds, no hands |
| UIC | shield cools fast, comes back early | guns | shield and warn |
| ASI | thrust; light for less power | wears twice as fast | built for one fight |
4. **Grades** (each is an event that the player sees, or 25% and more):

| | 2 | 3: one of two | 4 |
|---|---|---|---|
| Rail | the first shot is ready | half the spread · loads 30% faster for 30% more power | goes through 30% more steel |
| Light, beam, pulse | the same for 25% less power | half the spread · 30% more light for 30% more power | burns on for 3 s after a hit on its power |
| Shield | cools 40% faster | back at 25% of its store · 35% more store | an overload burns out no coils |
| Reactor | 25% less waste heat | half the glow for 10% less power · 25% more power for 25% more waste | starts again one time |
| Drive | 30% less heat | 25% more thrust · 30% more propellant | the jump is ready 5 s sooner |
Grade 5 comes later, for each kind one trick of its best maker. Usual grade: No More Beyond 3 (perk by maker), all others 2, Reach and Spacers 1; capital ships and larger one more.
5. **Balance.** Set shapes and grades; then `strength.mjs size` (the Union has a shape and grades too, so the step between sizes moves), then `level` finds the force of each faction and size again, 200 fights each. A shape that no force brings to 40 to 60% is made flatter. So the order of strength is measured, and its cause is in the modules. A saved module keeps the force that it was saved with.
6. **Research** (head 2) opens grades (`craft:<line>:1 to 3` = grade 2 to 4) and, after the study of a module, its maker's shape for the own yard. A part built so gets a mark with `built: true`: it has a price, gives money back and never goes to the list of saved modules. It never opens force: that is only in the saved module itself. So one find is strong and does not multiply. The 5% of `gain()` goes for these kinds.
7. **Limits are physical.** The marks go into `sheet(d, marks)`, in all four calls of `check()`: a small No More Beyond shield has force 7.5 and draws 90 MW, and the start ship has 85 free without its own shield. A gun fires from the battery and the reactor, so the check says for how long. Repair of a foreign part costs two times as much away from ports of its maker. No cap.
8. **Saved modules:** entry and mark have maker, grade, perk, force. The key of a pool has all four; `refit { design, use: [entry ids], off: [mark ids] }`: a saved module can take the place of an equal part while the design stays the same; the old part goes to the list (a mark) or gives the price of a used one. Without `use`: the first entry that fits, as now. Price: `value()` x force x shape, to the power .7, x (1 + .25 for each grade over 1). `asks modules`: maker before the survey, all after it. Old saves: `level` becomes `force` (what the entry has, at most 1.5), maker = `fleet`, usual grade; with `mine`: no maker, grade 1, force 1; the same for marks and for open orders; the yard part gets a new version, so this runs one time; the design text does not change.
9. One line for the screens: `sayOf(part)` -> { gain, perk, cost }, sentences with units, against the usual module.
**Measured.** (a) `strength.mjs check` before and after, all factions and sizes. (b) The start ship with one saved shield or gun of each maker, after the check, against the first enemies at their reduced arms: share of wins, in a table for the Maintainer. (c) Each perk: a number or an event in the log differs, for each weapon type. (d) No maker is best in more than two kinds.
**What can go wrong.** One module decides the first fights (review: x3 wins 100% against the weakest enemy). That is a find of the Maintainer's kind, (b) has a limit: with the best saved module that the check allows, the start ship wins at most 90% against the weakest enemy of its size at reduced arms and at most 60% against a usual Union ship at full arms; else its draw of power and heat goes up, not its gift down. · `intel-odds.js` must be made again by the intelligence session. · The fight page takes the ship of the world only with `play-world.js` (playable session).
**Steps.** Head 1a: `crafted()`, shapes and usual grades of guns and shields of the factions, saved modules with their fields, marks in the check, `join()`, refit by id, old saves, price, one line, tables (a) and (b). 1b: reactors and drives, grade 4. 2: own building of grades by research, other kinds, cargo bays, grade 5, spares. 3: the abstract war by grades.
**Asks.** Intelligence session (battle.js, intel.js): `crafted()` in `side()`, and hooks for spread, first shot, back, coils. Rescue: maker and grade in `module.saved`, `value()`.

**Review of version 1** (fresh reviewer, with fights): 8 MAJOR, 4 MINOR, all taken in. Version 2: 9 closed, 5 new MAJOR, taken in here.

**State** (2026-12-23): `makers.js` with guns and shields, grades 1 to 4 (`makers.test.mjs`); saved modules have maker, grade, perk and force, the check reads them, `refit { design, use }`, asks `module`, price by what a module gives. `FOREIGN` is gone. The ships of the factions do not use it yet: `ON` in `makers.js` is false until size and force are measured. Not built: the rest of 1a (tables (a) and (b)), 1b, 2, 3.
