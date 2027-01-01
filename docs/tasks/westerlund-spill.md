# Westerlund: people who go out of an opened ship, and the Reach that hunts them (2026-12-23)

**Status:** built and measured. The code had two fresh reviews (7 MAJOR, then 1; all worked in; the last repairs had only a self-review and tests). Words of the Administrator (2026-12-23): "when ships are broken open and modules cracked I want to see crew spill out into space"; "some factions can capture crew lost that way, for instance. I want the Reach to enjoy ripping open ships to pull out crew for consumption."; "Other factions would shoot to kill spilled crew, like the Federation"; and then: "depends."

**Problem.** `wound()` marks people in a destroyed part as dead or hurt. Nobody goes out, nobody can be saved, and the Reach takes people only through a boarding.

**Design.** A new file `adrift.js` holds all rules, with its own dice; `battle.js` calls it (law `spill`, a test can switch it off). Refused: the rules inside `battle.js` (two sessions work there), and only a table after the fight (no choice in the fight). The first review of the plan found 8 MAJOR; all are worked in below.

**1. Who goes out.** Every half second the engine looks at the parts that were lost since the last look, whatever broke them. Those who died there or lie there go out with chance .85. Half of those who just died live, outside. Who can still act stays in the ship. So the count of hands does not change, and the fight changes little. No new state word: `m.out` holds the person, `m.state` stays `down` or `dead`. In the mood of a crew somebody outside counts as lost.
Air: person 90 s (law), xenohuman 180 s, metahuman 10 min, cyborg 20 min, robot and Congress body 6 h (battery). Four of five wear a suit: 30 min more.

**2. Boats.** One for each 25 of the crew, 4 seats. Order `pick { whom: own | all | foe }`. Own list `b.boats`, not `fly` (there every line means "arrives at the enemy"). Own people: 25 s each way and 8 s for each person. Foreign people: the way to the other ship. When a boat goes out or in, the own shield has a hole for 2 s (it stays on, so no other rule changes). Flak nearer than 10 km can hit it. Union, UIC and No More Beyond let it work, if their captain is not cruel; nobody spares a boat of the Reach that comes for people.

**3. It depends.** `will(captain, fleet, person, scene)`: the faction leans (`LEAN`), then the captain (`ship.captain`, the shape of leaders.js; nothing there: drawn), the worth of the person, own people near, witnesses, danger and an order of the employer move it. `known()` gives the player words about that captain.
| Faction | leans to | also |
|---|---|---|
| Union | exchange | save |
| No More Beyond | recruit | exchange, save |
| UIC | save | |
| Navy | convert | exchange, save |
| Spacers | ransom | save, recruit |
| Federation | shoot | ransom, save |
| The Congress | join | save |
| ASI | ignore, with much chance in it | study, shoot |
| The Reach | food; valuable ones become pilots | |
Robots are repaired. Nobody exchanges with the Reach. Order `shoot { whom: foe | own }`: one person for each battery every 2 s, nearer than 10 km, for 10 s; in that time this flak stops nothing else. `own` = the captain ends it before the Reach comes.

**4. The Reach.** Nearer than 8 km with the shield off, its guns open the parts with the most people (`rip`). Its boats go from 25 km, take the living, the valuable ones first, and are hard to hit. It is full at 2.5% of its own crew, 3 at least: then it runs, result `fed`, its victory. It keeps 15% of its propellant for that (`home`). Measured, one ship against one, 300 fights each: full in 9 to 11% of its fights with the Union, but then it is mostly shot up (no Folder engine, no drive), so `fed` came in less than 1%. `home` .3 changes nothing, .5 gives `fed` 2% and raises its wins from 73 to 95 of 300, so it stays .15. Crews that meet it have .9 of their nerve, and .02 less for each person taken.

**5. After the fight.** `aftermath(b, [choice, choice], { seen })`: who keeps the field collects until the air ends, a side that breaks off has 5 min, a ship that jumped leaves its people (`over.gone`), and then the side that stays has all the time. A beaten ship gives back whom it held and takes nobody; captives of the boarders go to who wins the ship. A second call returns the first answer. `me` names the side of the player: without a choice nothing is decided for a player, the people come on board. `ship.own` = the faction that flies the ship, when it is not the builder (`pir`: pirates, ransom). choice: `{ first: own | foe, whom: all | own | foe | none, do, order }`. The Reach also empties the beaten ship. Gives the fate of each member (`home`, `taken`, `dead`), food and growth, `deeds` for mood and standing, and `adrift`, one line for each person, for the rescue session: who nobody fetched and who still has an hour of air (robots, Congress bodies) stays alive as `left` and becomes a call. `offers()` gives the page each choice with its gain and its price.
