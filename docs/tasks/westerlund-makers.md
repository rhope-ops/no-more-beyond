# Westerlund: makers and grades of modules (plan, version 1, 2026-12-23)

**Order** (the Maintainer, 2026-12-23, sent on by the coordinator): "some factions specialize in making better / more efficient modules based on their playstyle. And there are levels to modules unlocked by research where they gain new effects, perks, efficiency, etc. So if you beat a other faction's ship, you might be able to salvage a better module. It's not like a literal 1.5x multiplier. It's just potentially a superior module that you can install onto your ship or give to your faction for research or sell it." The order of strength of the factions stays as the result.
**Problem.** The strength of a faction is one number for the whole ship (`strength.js` `level`, 0.45 to 7.8). It multiplies what each part gives and draws, so all parts of a faction are the same but larger. A saved module keeps at most 1.5 of it (`FOREIGN`), a cap that nobody sees.
**Designs.** A. Take `FOREIGN` away: the module keeps the whole number of its builder. One line, but it is only a multiplier, and no maker has a character. **B (chosen). A module has a maker and a grade; the number moves from the ship into the modules, kind by kind, and grades add effects.** C. Each number of each part of each faction by hand, and no `strength.js`: the best fit to the order, but some 400 numbers with no way to keep the balance.

**The rule** (new file `makers.js`: tables and one function; every number a sample)
1. A part of a ship has `maker` and `grade` (1 to 5), and for some a `perk`. `made(T, { maker, grade, perk, cls })` gives the changed part. It takes the place of `better(T, level)` in the fight, the check, the yard and `trait()` of `intel.js`, so all use the same data. No maker = plain, grade 1: today's numbers.
2. **Makers.** `MAKERS[faction][kind]` = { up, and changes of heat, power, mass, loading, spread, repair, hands, line }. `up` = how much more it gives for each tonne; it draws as much more power and makes as much more heat, as today. The mean of `up` over a usual ship is the present number of the faction and its size, so the result stays. What is over it in one kind is under it in another.

| Maker | Best at | What a player notices | Worse at |
|---|---|---|---|
| Union | rails, plate | cheap, spares everywhere, repair in half the days | shields, light |
| Federation | missiles, drives | machines run them, no hands and no beds; 20% heavier | heat |
| Navy | lasers, pulses | cold and silent: 35% less heat | long fights: small stores |
| No More Beyond | shields, lances | the most for each tonne; wants much power and spares of its maker | price |
| Spacers | tools, small drives | mended with any machine parts, on board | all weapons |
| Reach | beams | living parts: they heal by themselves, slowly, and eat | rails, light |
| The Congress | long lasers | exact at long range; a pulse stops them longer | hands: a person works them badly |
| UIC | sensors, shields | shields cool quickly; rest for hurt people | guns |
| ASI | drives, light guns | 25% lighter; they do not last: twice the wear | repair |
3. **Grades.** One sentence for each; the third asks for a choice when it is built, and a found module has the choice of its maker. 1: plain, for all.

| | 2 | 3: one of two | 4 | 5 |
|---|---|---|---|---|
| Gun | 20% less heat | 25% less spread, or loads 20% faster for 20% more power | the first shot is ready | goes through 15% more steel |
| Shield | cools 25% faster | back at 30%, or 20% more store and 15% less cooling | an overload burns half as much | one more overload can be taken in each fight |
| Reactor | 15% less waste heat | 40% less glow for 10% less power, or 15% more power for 20% more heat | gives half when it is damaged | starts again one time |
| Drive | 20% less heat | 15% more push, or 20% more propellant | turns well with half its nozzles | the jump is ready 3 s sooner |
4. **Usual grade** of a faction: No More Beyond 4; Congress, UIC, ASI 3; Navy, Federation, Union 2; Reach, Spacers 1; large ships of a faction one more. Then `up` is measured again (`strength.mjs level`), so grades take a part of today's number and are not added on top.
5. **Research.** `craft:<line>:1 to 3` opens grade 2 to 4 of that line for what the player builds. Grade 5 comes only from the study of a module of grade 5. A studied module gives a step to the next grade of its line, and at grade 3 and more its maker's trick for that kind (`maker` may then be chosen in the own yard). `gain()` and its 5% go for these four kinds. A faction that gets a module or drawing nears that grade in the same way.
6. **Limits are physical.** `check()` reads maker and grade: power, heat, mass, hands. A part of another maker needs its spares: repair costs two times as much without a port of that maker, and people who do not know it work at .8 until they have studied it. No cap.
7. **Saved modules** keep maker, grade, perk and damage. `FOREIGN` goes. `my.fitted[ship]` keeps these fields; the design text does not change, so old designs load. An old entry or mark gets its maker from `fleet` and the usual grade of that faction. Before the cut, `asks modules` shows maker and, after the survey, grade and perk.
8. One line for the screens: `lineOf(part)`, for example "No More Beyond, grade 4: holds 3 times as much, needs 18 MW more".
**The abstract war** (`might`, `chance`, `CAP`): stays on `worth` in this step; a faction that rises a grade gets what the table measures for it, not more.
**Measured.** (a) `strength.mjs check`: each faction and size within 40 to 60% at its `worth`, before and after. (b) The start ship with one saved module of each maker against a Union ship: share of wins, and that it never passes the check without room for its power and heat. (c) No maker is best in all kinds; for each kind the best one gives at least 20% more than the median. (d) Each perk changes the result or a number that the player sees.
**What can go wrong.** Tables of `intel-odds.js` are made with the old ships: the intelligence session makes them again (about 15 minutes). · One laser of a No More Beyond ship draws 150 MW: right, and the check says so. · Too much text: one line for each module.
**Asks.** Intelligence session (battle.js): `better(T, own)` becomes `made(T, q)`; hooks for spread, first shot, overload, half reactor, restart, jump. World: none. Hub, interface: `lineOf`.
**Steps.** 1 (first head): gun, shield, reactor, drive in the fight, the check and the yard, with the table of (a). 2: missiles, radiators, sensors, Folder engines, workshops, sickbay. 3: the war rises by grades.
