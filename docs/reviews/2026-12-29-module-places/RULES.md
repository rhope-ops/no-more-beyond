# Where the modules of a ship belong: the rules of the check

The Administrator, 2026-12-29, 3:52 PM Central: "do a deep audit and ensure the location of modules on hulls is grounded and makes sense. if we have to redesign ships that don't really make sense since their layout didn't take modules into account do that too". The numbers are my samples. `measure.mjs` measures them in the real model, `judge.mjs` decides.

## The rules

| # | Rule | Fails when | Reason in the real world |
|---|---|---|---|
| 1 | The ship has what it needs | No reactor, no bridge (or mind), no engine, no way to lose or store heat; from 60 m on also no fuel tank, no folder, no sensor | Each of them is a line in the mass table of every design for a ship with a reactor |
| 2 | A module is held by the ship | No hull within its own radius: it hangs in space | - |
| 3 | A module inside fits inside | Less than 85% of the reactor or bridge at its normal size lies in the hull, also as a long drum of the same volume, and it is not drawn as a body of its own outside | A submarine is built round its reactor compartment, not the other way |
| 3b | A part is not larger than its hull | A gun, a shield or another part that is only a mark has a size in the data that is larger than the hull that holds it | - |
| 4 | One place, one module | Two bodies share more than 25% of the smaller one | - |
| 5 | Reactor and bridge lie deep | From 60 m on: the middle of the reactor lies under less than 55% of the depth that the hull has there, the middle of the bridge under less than 36% (the mind of the Reach: 20%, under bone). A small second reactor near the skin is a note. From 200 m on, the bridge of a warship stands closer to the tip of the bow than 8% of the length (not the Guild, Congress, ASI). A cab on the roof fails in every faction | "All or nothing" armour since USS Nevada (1916): machinery and magazines low and in the middle. Her conning tower stood high, so a bridge under a thick slope is allowed. Destroyers of today put the combat centre inside the hull |
| 6 | One hit must not kill both | A shot from the side, above or below can go through the only reactor and the only bridge | Since the Benson class (1940) US destroyers have two machinery groups, apart, so that one torpedo leaves one |
| 7 | People keep away from the reactor | Bridge or ring closer to the reactor than 12% of the length or 40 m, whichever is less (crewed ships from 60 m; half of it for the Reach) | The dose falls with distance and with shield. Probes with a reactor (SNAP-10A flew, SP-100 and Prometheus were designs) use a boom and a shadow shield; a submarine uses a thick bulkhead |
| 7b | The bridge is on the cold side of the reactor | In a crewed ship with one reactor, the bridge stands between the reactor and the engines. A reactor that moves stays within 36% of the length of the engines | A shadow shield covers one side only; engine rooms stay together to keep pipes and cables short |
| 8 | Explosives keep away from people | Missile cells are closer to the bridge or the reactor than 5% of the length or 15 m, whichever is less; a fuel tank closer to the bridge than 2% or 8 m | HMS Hood (1941) was lost when a magazine went up. The Arleigh Burke class has its launch cells in two groups, fore and aft |
| 4b | A gun does not touch the bridge, the reactor or the folder | The hidden one of the two moves | The shock of each shot goes into what the mount touches |
| 8b | Reactor, folder and fuel do not touch | The reactor touches the folder or a tank (from 60 m on; the Guild hangs its machines outside, so there it is a note) | A bulkhead and an empty space (a cofferdam) stand between fuel and machinery in every tanker |
| 9 | Push goes through the middle of the mass | From the engines, the middle of the mass lies more than 10.5 degrees beside the line of the push. From 5 degrees on it is a note when engines can swivel, and a small change when all are fixed | The main engines of the Space Shuttle rested at an angle to push through the middle and could swing 10.5 degrees up and down |
| 10 | A jet is free | More than 15% of the push comes from engines that blow on their own ship at rest, or in more than a third of their turn | Limits for thrusters near the panels of the ISS |
| 11 | A barrel is free, and it has room behind | A fixed gun or a launch tube looks at its own hull; a turret sees less than a third of its half of the sky; the hull behind the mount is thinner than half of a gun, or than the tube of a missile | Turrets with cut-outs in their arc; recoil length and magazine under each mount |
| 12 | Point defence covers the ship | Large and up with three or more: together they see less than 80% of the sky | Phalanx mounts fore and aft, because one has blind arcs |
| 13 | Radiators see space | They see less than 30% of the open space on their better side | Radiators of the ISS stand edge-on to the sun and away from other warm parts |
| 14 | Sensors see | All sensors together see less than a third of the sky (under 300 m: 20%). One mast on a skin sees about half | Four fixed faces of the SPY-1 radar, all round |
| 15 | Doors can be reached | The way to a dock, a cargo door or a hangar is blocked over ten times its size | Free approach corridor at each port of the ISS |
| 16 | The model shows what the fight gives | The fight adds a gun, missiles, flak or a shield that the model does not show, or the model shows something that no fight reads. A weapon that the hull neither shows nor has room for is no longer added (see below, "The hull decides the weapons"). The repair puts an added weapon that fits right under the skin with a free line out, never deep inside. Its shut port is not drawn yet | A weapon needs an opening |
| 17 | Each side has something to hit, and no side everything | Less than 5% of the shots at a side touch a module, or more than 60% touch the reactor, the bridge or missiles | The Administrator's order: damage on real modules |

## Factions change the rules

- **Navy:** nothing shows outside, weapons sit inside behind doors, heat goes into ice. So rule 1 accepts a cold store, rule 13 is off, rules 12 and 14 are only noted, and rule 11 counts only the barrel behind an open door. Her ships are monoliths; a **few** may be something else, but never like the ASI (the Administrator, 2026-12-29: "the JSN can have just a few ships that arent monoliths--but they cant be like ASI"): no shards, no blades beside each other, no two parts that float apart.
- **Congress:** one closed body; beams leave through the skin, and heat is stored. No people: rule 7 is off. Rules 11 to 14 are off when nothing is drawn outside.
- **ASI:** no people, no reactor: power cells count as one. Rule 7 is off, but the mind keeps 5% of the length away from its power.
- **Reach:** organs. The core with the mind is the bridge, and it must lie under bone. Rule 7 counts half: the pilot still has a living brain.
- **Spacers Guild:** welds things on. A reactor or a tank outside is right for them, so rule 5 counts only for the bridge; rules 2, 6 and 7 count.
- **Federation:** the bridge lies under the blade of the spine. **No More Beyond:** the bridge lies deep inside. No faction has a bridge as a cab on the roof.
- **Xenoforms:** nobody can read them, so they are not judged.
- **Craft under 60 m:** rules 5, 6, 7, 12 and 17 are off: there is no room, and a hit ends them anyway.

## Where the repair puts a part

- The part stays near its old place. A reactor stays within 16% of the length of it. The pilot of a craft under 60 m stays under the canopy.
- Wide distances first: reactor to folder or tank 2% of the length (10 m at most), folder to tank 1%, bridge to folder 2%, bridge to the breech of a long gun 3% (15 m at most), a new part 2% from the next one. Without such a place the distances get smaller.
- When no place is large enough, a machine gets 80% or 64% of its normal size. The plan says so (scale).
- An added weapon stands right under the skin with a free line out. It keeps away from the reactor, from the barrel and the line of fire of another gun, and from a jet.
- A hull with only a tight place gets the verdict "small change".

## The hull decides the weapons

The words of the Administrator, 2026-12-29, 6:54 PM: "yes, a hull should decide the weapons. it's the future, and it's war. mass production is key. the ASI and Reach will experiment much more due to their unique natures. NMB can be unpredictable, as their ships are so advanced, just like the XFTs. the UIC prefers to be more structured, but can experiment. the Guild cobbles together what it can for its fleets. for everyone else, standardization. they'll have several hulls within each class [...] that are fitted for a specific role in their squadrons and fleets. they're modular with swappable parts. grill me on this."

What the check does with it now: a weapon that the fight adds, that the model does not show and that does not fit into the hull (ARMS.md, column "Goes"; the list is goes.json) gets no place and counts as no fault. A weapon that fits still gets a place. The details are open, because he asked for questions first. The fight has not changed.

## The verdict

The script first looks for a free legal place for each part that fails (rules 3 to 8 together), and judges again. It counts parts that must move, never rules, because one bad bridge can break four rules.

- **Fine:** nothing fails.
- **Data only:** what fails is not drawn outside (a bare mark, or a body that nobody can see), and the hull has a legal place for it. Rule 16 is data too: each part that the fight gives gets a place inside the hull, or the fight follows the model.
- **Small change:** a drawn part must move, or a part must be added; the shape of the ship stays.
- **Redesign:** the hull has no legal place for its reactor or bridge at normal size, or the push misses the middle by more than 10 degrees, or drawn parts of four or more kinds must move.
- **Not known:** a rule could not be measured. Never counted as fine.

Rule 17 never decides alone. *Pasithee* stays as it is (the Administrator, 2026-12-28, 7:02 PM), so a finding there is only reported. A fresh reviewer read these rules once on 2026-12-29; ten points, nine taken. Not taken: 5% distance for tanks, because real tanks often lie round the crew as a shield.
