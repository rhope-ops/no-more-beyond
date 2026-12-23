# The kilo structures (plan; order of the Maintainer, 2026-12-23)

**Problem.** Every faction wants the home world of the Demiurges, but the war and the economy have no first goal yet, and the search (`run.js`) belongs to the player alone.
**Done.** `join-kilo.js` in the real core, with the economy: 20 seeds, 20 years, no player: 7 to 10 seeds finish at least one structure (first light; the table also shows the finds), none before year 3, at least 4 different factions are first, none is first in more than half of them. A player who helps: clearly sooner. Under 1 ms for a day. Save and load give one game. Books in balance. No kg and no ship from nothing.
**Designs, simplest first.** A. *A meter for each faction* that rises with its income. Short, but no goods move, so no war is about it. B. *A structure with a bill*: it takes real goods out of the store of its capital, stands at a real hex, and is struck by real ships. C. *A site of `build.js`* with sections and gangs. True to the picture, but too slow for 20 years, and a save cannot hold it.
**Choice: B.** The economy feels it without a change: an empty store raises the price, and the convoys follow. The pictures can read `stage` and `hp`.

**Who builds what, and why it fits** (names are proposals; data: `kilo-data.js`)
| Faction | Version | Why | Eats most (build · run) |
|---|---|---|---|
| Golden Federation | The Crown: ten thousand dishes, flown by machines, in the rings of a giant | mass and robots | plate, electronics · gas |
| No More Beyond | The Due Date: a temporal window | exotic technology, few hands | nevenite, electronics, salvage · nevenite, gas |
| UIC | Open Question: a telescope; each result is public | science for all | rare metals, electronics, salvage · supplies, electronics |
| Jovian Systems Navy | The Long Watch: a listening device, dark and cold | silence | rare metals, plate · gas; hates noise |
| Extrasolar Union | The Meridian: a telescope in a long line of stations; people read it, no AI | many people | plate, parts, food · food |
| The Congress | Quorum: a listening device; thousands of minds listen as one | minds | electronics, rare metals · electronics, gas; hates noise |
| Perdition's Reach | First Nerve: it grows | flesh | people that it takes in raids and won fights, food, supplies · supplies |
| Spacers Guild | none: one ally, chosen by standing and progress, new choice each 90 days; its own freighters carry goods to the ally, and the ally builds faster | "whoever will take them to the next frontier" | |
| ASI | none: it takes one that is nearly ready or runs | hijack | what the taken one eats |

**Stages.** 1 drawings, 2 hidden yards, 3 frame, 4 organs, 5 first light; at least 1,100 days together. 1 and 2 are secret: rumours, spies, the Spacers. From 3 on it stands at a hex beside the capital, and everybody sees it. It is not a place of the core: a place without `site` breaks the roads of the war, gets veins and pays taxes. Goods go from the store of the capital into the structure (`x.use`), and only what lies above a small reserve, so the fleet can live. People are not a good: the Reach has a count of those it took.
**The run.** It thinks until it finds: 300 to 800 good days, drawn from the seed, hidden. A good day = hull x food for it (power, cooling, minds: the goods of the last column) x quiet (each fight or raid in its field makes noise that fades). On the way it reports leads, true and false; a poor day gives more false ones. A false lead costs its builder some days.
**Loss.** A strike breaks at most 22 % of the hull, and at most half of what was thought since the last strike, so the thinking always goes forward. 150 days of rest after a strike that did harm, 75 after one that was beaten or a theft. Crews mend the hull with plate. A hungry one stands still and loses nothing. Destroyed when the hull is under 15 %: back to stage 2, the new one costs 60 %, half of the thinking stays in the records. After the third fall the faction gives up. Who takes the capital holds the structure beside it. Stolen: the thief runs it on; the builder can take it back, or begins again after one year.
**War.** With the leaders in the world they decide about quarrels, how much is given and who is spared (`x.ask('leaders', 'kilo')`); without them: the good that a structure lacks most decides the quarrels: a holder of its sources that does not sell to the builder loses standing; one that sells it gains and is never punished. The ASI stands outside, it chooses anew each 15 days. A strike uses real fleets that wait at home: they fly (state `away`, so the war leaves them alone), fight the guard by the odds, and come home. The Union, the Federation, the Reach, No More Beyond and The Congress break, the Navy only disables, the UIC and the Spacers never strike, the ASI takes.
**The player.** `claim`: find a moon, a wreck or a rock field and give it to the builder (one small ship cannot carry 6 million t, but it can find them). `bring` goods for a share (for money the player sells at the port as before: a second price would be a money pump), `invest`, `guard` (you meet the first attacker yourself), `spy`, `sabotage`, `steal` the results, `sell` them to a rival (it thinks faster), `buy` them, `hijack` (you open the door for the ASI), `urge` the Spacers. A share, membership, friendship or theft gives the leads. The UIC gives them to all.
**The search and the end.** A structure sees; it cannot carry. A checked true lead does one open step of `run.js` that is knowledge, never a key that is carried. A find does all of "where it is". So it is a second road into the same search. A faction that finds the home world stands before a closed gate: only who has the keys passes, so no find ends the game of the player. One home world, one last gate. Interface: event `kilo.report { to: 'me', all }`, only for a true lead that the player checked; a lead without an open step waits (`join-run.js` of the run session has it). No text says what the makers or the Xenoforms are.
**An older start:** `options.kilo = { exu: { stage: 3, done: .4 } }`; the goods are booked as a part of the first stock.
**Far star systems** get one step of 30 days in place of six of 5.
**Leaders.** Each faction has its own lines for start, run, lead, false lead, strike, theft and find: `x.ask('kilo', 'words', { f, what })`.
**What can go wrong.** It eats the war: reserve, and the 5-year test with it. One faction is always first: bills are tuned one by one, by measured income. All depends on ore that ends in about 10 years: then nobody finishes late; the table shows it. Fleets stuck in `away`: a test counts them. A leak in `view`: tests read it.
**Test.** `join-kilo.test.mjs`: one seed one game, save in the middle, guard mode, books, cost, each act and each refusal, strike, theft, fall and rebuild, secrecy; `kilo-long.mjs`: the table of 20 seeds, with and without a helper.

**Questions for the Maintainer** (built as REC)
1. A faction finds the home world before the player. A: it waits at the closed gate and wants the keys of the player (REC). B: the game ends for the player. C: it goes through and is gone from the war.
2. Can a structure also find the keys? A: no, only knowledge (REC). B: yes, everything.
3. How often does somebody finish without the player? A: a third to a half of the games in 20 years (REC, as ordered). B: almost always, a real race against time. C: almost never.
4. Names of the seven structures: A: as in the table (REC). B: the Maintainer gives others.

**Measured** (2026-12-23, `kilo-long.mjs`; joined = with the leaders `5ece3bee` and the search `6e3c8e46` in a copy; without a player, if the column does not say so)
| | Joined, seeds 1 to 20, 14 years | Joined, 21 to 40, 14 years | This branch, 1 to 20, 20 years | This branch, 21 to 40, 20 years | Joined, a player helps No More Beyond, 1 to 20, 10 years |
|---|---|---|---|---|---|
| Games in which somebody finishes (first light) | 9 | 11 | 11 | 14 | 18 |
| First to finish | Navy 3, The Congress 2, No More Beyond 2, UIC 1, ASI 1 | Navy 3, UIC 3, ASI 3, The Congress 2 | Navy 3, The Congress 2, Union 2, No More Beyond 1, Reach 1, ASI 1, Federation 1 | UIC 4, Navy 4, Federation 2, ASI 2, Union 1, No More Beyond 1 | No More Beyond 15, Navy 2, UIC 1 |
| Earliest | year 3.4 | year 3.3 | year 3.6 | year 3.2 | year 3.2 |
| Games with a find | 9 | 9 | 9 | 12 | 17 |
The bills are tuned for the joined world. One lever, `SIZE` in `kilo-data.js`, moves how many finish: measure again when the war or the economy changes.
A day costs 0.03 ms alone and 0.14 ms joined, at most 16 ms; the save grows by 9 KB; the books close; no ship and no fleet is stuck.
**Known limits.** The rock of the one star system ends: also without the structures only 1.3 of 9 factions still have a warship in year 20 (8 seeds). More star systems or new rock must mend this, not this file. A hex that the player claims can still be mined one time by hand on the same visit (about 50 t): `game-me.js` must look at `hexes[h].done`.
