# Westerlund: strength of the factions and of the ship sizes (plan, 2026-12-23)

**Order** (the Administrator, 2026-12-22, `docs/specs/westerlund-decisions.md`, "Balance targets"): that many Union ships match ONE ship of the same size when both sides play well: XFT 5, NMB 3, Congress 2.5, UIC 2.5, ASI 2, Navy 1.5, Federation 1.25, Union 1, Reach .8, Spacers .6. 4 ships of one size match one of the next size: small, large, capital, Sovereign. A good player wins 75% of even fights, auto 25 to 30%. Done = group fights at 40 to 60% for each line.

**Problem** (measured on the merged tree, 30 fights each, `bout()` of `intel.js`):
1. All ships of a size have the same parts, so technology does not exist. NMB against 3 Union cruisers: 0%, also with three times the mass of arms.
2. Hulls of one size are not equal. A ship gets a shield, a laser or railguns only if its model shows one: 9 of 17 small hulls have no shield, two Navy and two Reach cruisers have none, and one Union cruiser (Baikonur) has no railgun, 1,788 t of arms against 3,350 t. This is why some ships win 12 of 12 and others lose 12 of 12.
3. There are three sizes; a Sovereign (2,900 to 3,350 m) gets the parts of a capital ship.
4. The step of 4 holds today by itself for Union ships: 58% (small against large) and 43% (large against capital).

**Designs.** A: more arms by the factor `mass` in HABITS. Simple, but it has to be tuned for each hull, and 3 times the arms still loses 3 against 1, because reactor, heat and plate stay behind. B: a hidden bonus on damage. Forbidden by the order. **C (chosen): a level of technology for each faction that multiplies what each tonne of a part gives.** Prototype: with level 2.5 to 2.7 one NMB cruiser is even with 3 Union cruisers, so the level follows the owner's number closely.

**What is built** (changed after the review of the plan: equal hulls first, no silent level, war formula)
- `strength.js`, the only table. `STRENGTH[f] = { worth, level: [small, large, capital, Sovereign] }`; `MATCH = 4`; `SIZE`: what a tonne gives in each size. `worth` and `MATCH` are the owner's numbers, `level` and `SIZE` are measured, so that they come true. One level for all sizes was tried first: it fits the large ships only (Navy 0% small, 68% large, 8% capital).
- `better(part, level)` in `parts.js`: reactor, battery, guns and light, shield store and cooling, radiators, cold store, missiles in a cell and flak x level. Plate: as good as level x its steel. Guns: spread / root of the level. Mass, thrust, people and the speed of a slug stay.
- `ranked(ship, faction)` gives a ship the technology of its faction. The war (`dress()` in `intel.js`) calls it. Without it a ship has level 1, so a fight is even: the style tests and the page places are even fights.
- `mass` in HABITS only makes the styles equal at one level (auto 15 to 35%), one number for each faction.
- `shipFrom()`: every hull of a size has the same total of each kind of part (The Congress: the same mass of arms in all). What its model does not show is inside.
- A fourth size in `parts.js`: Sovereign, from 2,500 m, with 4 times the parts of a capital ship. `intel-hulls.js` has one for eight factions. UIC and XFT have none, and their fourth level is the one of the capital ship.
- `strength.mjs` measures: `size`, `level`, `check`. `join()` is in `shipdata.js` now.

**Player.** The page places stay even fights, so auto 25 to 30% and a good plan about 75% hold, and the page says so. An uneven fight (3 Union ships against one of No More Beyond) needs small groups on the page.

**What can go wrong.** The band is narrow: 40 to 60% is a level range of about .2 · small ships have one gun and one reactor, so a group of three kills one ship before its level counts: they may need a higher level than the owner's number · battle.js knows two ships: a joined group has one captain, one shield store and one distance, so numbers count more than in a real group; the numbers hold for this model only · STAFF, habits and odds of the war change: the intelligence session builds its table again after the push · three workers read `cls`: a fourth value can break lists of three.

**Test** (`strength.test.mjs`, seeded, under 60 s, and a long one by hand): energy balance at level 3 · level 1 changes no fight · each faction and size against its number of Union ships, 40 to 60% with 200 fights by hand, 30 to 70% in the short test · 4 against 1 for the three steps · two hulls of one faction and size: 25 to 75% · NMB against each faction one to one: over 50%, also auto against auto · all old suites.

## State, 2026-12-23

Built and tested (`strength.test.mjs`, 9 tests). Large ships, 32 fights each: every faction wins 41 to 59% against its number of Union ships (The Congress 47% with 160 fights), the step of 4 gives 56, 38 and 58%. `node strength.mjs check` before the last small changes of the levels, 60 fights each, all four sizes: 36 to 75%, and 30 of 36 faction lines at 40 to 60%, and the step of 4 at 54, 50 and 48%; the lines outside were corrected (Navy small and large, UIC capital, Reach small, Spacers capital, ASI). One to one, No More Beyond wins 82 to 100% in three sizes against everybody but the Xenoforms, 70% against small ASI ships, and 100% with auto on both sides. In a group each part keeps the level of its own ship.

The ASI builds for its enemy: `armed()` takes the enemy, `HABITS.asi.against` says which fit. Against an unknown enemy it takes the first. Two lines changed after measuring: light against the Union (95% of large fights at the same level, 45% with the great guns), and more light and flak against No More Beyond, because small ASI ships won there.

Not equal yet: two hulls of one size have the same parts, but a hull that splits its guns differently still wins more (Union small ships 95% to 5%, Federation cruisers 96% to 4%). The test of the plan for this, 25 to 75%, does not hold and is not in the suite. The levels of small, capital and Sovereign ships come from 60 fights for each step and have no test in the suite: `node strength.mjs check`.

Long tests (`balance.hand.mjs`, before the last ASI change): 16 pass, 10 are red. Five were red in 8f9c181 already (timing alone, careful, the beam, machines are taken, length of a fight). The others: the counter of the ASI and of The Congress, the usual plan against the Federation 69% (limit 65), boarders in 15% of fights, and auto (26.0% in total, the Union at 35.5%). No limit was moved.

Open for the war (the intelligence session): `chance()` with MORE and BIG, the odds table, the films, the price of a ship with a high level.

**The red long tests, 2026-12-23** (no limit and no test changed; more fights with the light model, 160 to 300 each):

| Test | Measured | Why it is red |
|---|---|---|
| 3 timing alone | without defenses, waiting wins 38% and loses 54%; with defenses on both sides it wins 25 to 15 | a ship that defends nothing is best when it fires at once: needs a rule, not a number |
| 8 careful | wins enough, but with the hull model 16 of 29 prizes are whole | the damage model breaks more than the plan expects |
| 10 the beam | 60% against people, 48% against machines | the effect is real, 12 points and not 20 |
| 11 machines are taken | 45 of 160 | on board only numbers count, and more boarders come than machines defend |
| 12 length of a fight | 135 of 292 fights take 8 to 15 turns, 123 are shorter | weapons are strong against bare parts |
| 16, 17 counters of the ASI and The Congress | with a pulse antenna every plan wins 51 to 96% | the pulse decides, not the plan. Proposal: ASI flank against careful (81 and 60%), Congress outlast against careful (94 and 71%) |
| 24 no plan best against all | the usual plan 69% against the Federation | the Federation was the hardest enemy when the test was written. No More Beyond holds full, screen and flank at 48 to 49% now. Proposal: name it in the test, same limit |
| 25 boarders | Federation 4 of 48, Union 1 of 32 | they wait for a quiet enemy, and the fight ends before |
| 26 auto | 26.0% in total, the Union gives it 35.5% (limit 35, error 5) | at the edge; a change of the Union moves every level |

New ship data of 74db93e (2026-12-23): the Federation measured again (1.25, 1.66, .94, 1.30; capital set to .97). Groups after it, 64 fights each: Federation 45, 48 and 53%, UIC capital 62%, small No More Beyond 42%.

**No More Beyond, ship against ship** (2026-12-23, `bout()`, 96 duels for each pair of hulls, 48 for capital): large against the UIC 90 to 96%, against The Congress 91 to 94%; capital against the UIC 78%. The small ship was the weak point: `nmb-P-role1` lost to small ASI ships (45 and 36%). Its level went from 5.2 to 5.3 then (the balance pass of 2026-12-24 made it 5.07; the numbers of today are in `strength.js`): 69% against small ASI ships as a mean of the hulls, 61% against 3 Union ships.

`intel-pair.test.mjs` 2 stays red: it takes 3 ships of the first Union hull (`exu-P-role5`), and they win 1 of 12. With all large hulls mixed it is 56% for No More Beyond, but 86% against role5 and 52% against role4. A lower level (3.45) helps that pair and spoils the mean (32%). Equal hulls of one size is a question for the owner.

