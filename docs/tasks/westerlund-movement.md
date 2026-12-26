# Plan: moving, shooting and cooling in one fight

Date: 2026-12-25 · State: draft, refused in part by its fresh review, and older than "Facing, arcs and shields". Nothing is developed before the Maintainer has seen the films (7:44 PM) · It obeys `docs/specs/westerlund-decisions.md`, "Movement" (18 answers) · Every number is a sample

**Problem.** The Maintainer on the first fight: "a lot of clunkiness and overall boring, disconnected ideas". In it a ship pushes, shoots and cools in the same turn, and none of the three costs the other two anything. The dodge at the last second is the only real decision.

**Done means.** In each turn the player gives up something. Test, 400 fights of equal ships: a robot that never cools, one that never burns and one that never folds each lose at least 65 % against the robot that uses all · that robot uses each of shooting, full burn and cooling in 20 to 50 % of its turns, and none two turns in three · an even fight takes 6 to 10 turns (middle half of all fights).

**Designs**
- A. On the present engine: `far-battle.js` changes its orders. The couches (`COUCH`), what each kind of crew bears (`KINDS.g`), the temperature of the coolant, radiators, rocks, sight and the cone are there and stay.
- B. A new, small resolver for turns of 60 s. Easier to balance, but damage, crew and boarding must be written again.
- C. Only a price in heat for each act. Quick, but cradles and folds have no place in it, and they are the order.
- Choice: **A**. What goes: the sudden dodge, the jump of 12 turns, "guns stop when too hot".

**The laws**
| What | Law (sample) |
|---|---|
| Stations or Cradles | One switch for the ship, from the start of the turn. A person works up to 1.5 g and bears 3 g in a cradle; a machine works up to 4.5 g, a Congress body at any g. Each one who bears the burn keeps working; the others lie down |
| In cradles | A shot that was loaded and timed in an earlier turn still leaves, and automatic flak works. Nobody loads. So a ship that burns each turn does not shoot each turn |
| Full thrust from stations | Allowed. Before the turn the page says "about 3 of 12 are hurt" (the law of `COUCH.hurt`) |
| Thrust | None, usual (1 g), full (3 g small, 1.5 g large), in any direction, also to brake. Speed stays from turn to turn |
| Heat, limit 100 | Usual thrust 10, full 35, one heavy shell 15, light 20 a turn, a fold 30 and 15 more for each 100 km. Cooling: closed 15, open 45 a turn. Over 100, each 10 more burn out one part a turn, those that make the heat first |
| Radiators | One switch. Open: no full thrust, easy to hit, seen from far. A shield, plate or rock can stand before them |
| Fold | A folder has a most mass; over it, no fold. Range = 200 km × most mass / mass now, so a full hold or a prize costs range. A size of ship takes a folder of at most one size more. Spool 2 turns: everybody sees that, not where to. A hit on the folder ends it. After it: same speed, very hot, shield down for 20 s |
| Where a fold ends | Within 5 % of its way, half of that with a veteran crew, less with better modules. The straight line must be free at the moment of the fold. If not, the player has chosen before: cancel (the usual), or go, and one time in two the ship is lost |
| Cold | No thrust, closed radiators, no shot, heat under 25: seen up to 400 km, not to 20,000. The others keep the last place and a cone that grows. Aiming at the cone is allowed |
| Escape | 3 turns in a row out of the sight of every enemy. A moment behind a rock is none |
| Burn against a shell | A shell from 1,000 km flies 2 turns, so a burn ordered now makes it miss. The enemy sees the flame and can lead his next shot into it. Under 300 km no burn helps: there plate, shield and first shots decide |

**Why it is one system.** To shoot often needs stations and heat; to be hard to hit needs cradles and heat; to cool needs open radiators, so no burn, and everybody sees you. A fold changes the distance at once, but it needs a cool ship before and leaves a hot, bare one behind. A cold ship hides, but only when it does nothing. Crew and cargo move each of these limits.

**On the page.** Three buttons and one main button stay. New at rest: the heat bar with where it will stand after this turn, and one line with the two switches (Crew: Stations / Cradles · Radiators: open / closed). A fold is a choice under Move. Each switch says its price in one sentence. Change nothing, and the crew takes the choice of its captain.

**Order.** 1 weapons are settled · 2 the laws and a table of all choices in one pure file, with the test "no choice is best against all others" · 3 the engine and the robots · 4 the computer captains: each turn they compare five whole turns (shoot, burn, cool, fold, hide) · 5 the page · 6 balance: 75 % for a good hand, 25 to 30 % for the crew alone, and the order of the factions.

**What can go wrong.** Waiting cold is best for both, and nothing happens: the one who is hidden cannot shoot, and an order has a last day · A fold next to the enemy is the only good opening: it ends hot and bare, and the spool warns him 2 turns before · Machines and the Congress have no cradles to pay for: they pay in heat and are weak against pulses; measure it first · Two switches more are two too many: the new-player test decides.

**Open, REC in the decisions file:** all numbers · "protracted" = 3 turns · special folders: No More Beyond spools in 1 turn, a Xenoform in none · the snippet Old wound: full thrust from stations always hurts you · Captain skill, which saved the dodge: from 2 on the strong side to the enemy, from 3 a burn away from his lead, from 4 it reads the start of his burn.

**Fresh review (2026-12-25), to repair in the next version:** shooting costs nothing with these heat numbers (45 in, 45 out) · a cold ship escapes on turn 3 without doing anything · the chance to hit must count the change of a burn, not the burn · cradles matter only for small ships · ships fly past each other after three burns, and the plan is silent on propellant · one fold is too short and too hot to use · "Done means" can pass a bad game: add robots that only shoot, run or hide, and at least 80 % of fights with a winner. Toy simulation: look-ahead against always-shoot 29 to 51 with these numbers, 96 to 3 with a shell of 30 heat and cooling of 10 and 30.
**Newer words change it:** start near 300 km, fight at 50 to 150 km · destination first, then the final angle · hard thrust turns the nose along the path, gentle thrust leaves it free · three choices a turn.
**Check of one number:** 3 g for 60 s moves a ship by 53 km. That turns the bearing by 3 degrees at 1,000 km, 10 at 300 km and 28 at 100 km.
