# The firing solution: any faction against any faction (version 21)

The Maintainer, 2026-12-29: "yes, all factions." and "i want to test out squadron-size battles and play as any faction vs any faction."

**What it is.** The setup page asks who you are and whom you fight: nine factions, three sizes. A duel has a size of its own for the enemy. "Surprise me" picks both sides and both sizes. The table is `lock-fleets.js`: models, names, colours, and what an enemy shot is to the eye and the ear (`arms`).

**The rules are the same for all.** A ship has the numbers of its size (`KIND` in `lock-ships.js`). Only the hull, the guns that are seen, the shield, the colours and the sounds differ. A test plays the same fight with each faction and compares all events. Factions get a behaviour of their own later.

| What fits itself to a hull | Where |
|---|---|
| places of the guns, engines, eyes and radiators: from the modules of the model | `sitesOf` in `lock-shot.js` |
| muzzles: the first kind of gun that the model has. A star fires from its points | `FROM`, `fires1` in `lock-stage.js` |
| what breaks: the real module nearest to the hit. Only a star loses a point | `breaks0`, `lose` |
| the Navy keeps its guns inside, they come out when it fires | `door` |
| the eye goes by the true length, the rules by the size | `long`, `len` |

**The Guild builds no cruiser.** Its cruiser button is off. In a fight with cruisers a small ship takes that place, with 62 % of the hull (`foesOf`). No freighter is drawn as a warship.

**An enemy capital ship** (`flag`): hull 560, shield 130. It fights on with everything broken until 40 % of its hull are left. Its shield still is one piece. Four sides come with the hardening.

**Sound.** Package v5 of the sound task: weapon, shield, hull and end of each maker, and three songs each for Congress, ASI, Navy and Union. The other five have the common battle songs.

**Measured** (average hand, 16 fights each): duel against an escort 100 %, a cruiser 94 %, a capital ship 88 %. With a small ship against either 100 %, in 30 s. Three 75 %, five 63 %, a battle line 94 %. Against the Guild 81, 63 and 81 %.

**Not proved here:** the real picture of each hull. The quick browser run draws five fights with all nine factions.
