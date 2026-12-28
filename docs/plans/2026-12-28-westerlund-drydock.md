# Plan: the yard as a real drydock (2026-12-28, after a fresh review)

**Problem.** The Maintainer: "the spacer dock doesn't have a shipyard / drydock. I should be able to browse all available modules and install them as desired plus change the configurations of my current guns." His older rules: you see your real ship and touch the part, "but don't overcomplicate this" (ports, answer 13); fixed places for each hull (12-28); gun fixed, narrow or wide, shield in front or all round, set in dock (12-25).

**Done** = rules tested in node against the fight, the visit plays with 0 page errors, each fit has its own picture, and a fresh reader fits a gun, sets how far it turns and says what it costs the ship, without help.

**Designs.** A: a list of parts with columns, and slots. He refuses it. B (chosen): the ship is the screen. Touch a place and the camera goes there; what fits lies along the lower edge as real modules; the new one stands on the hull at once. C: live 3D. Too slow for his laptop; the same rules can drive it later.

**Rules (`guild-dock.js`, pure).** The ship is the Jackal of the fight (`intel-hulls.js`): 4,000 t, 500 t free under the Folder engine, a battery for four minutes of all guns. Twelve places: nine on the hull, three inside (reactor, battery, shield). A place has room for so many tonnes, and a part takes a share of its full size, as on every hull of the fight. The sums are those of `measure()` in `ship-rules.js`, which is too large for the page: a test compares both for 300 random plans.
- The Guild welds any weapon or small module into any place that isn't needed to live. The page marks what no other yard would do. Engines, reactor and radiators can't stay empty.
- The work is a plan: change and take back freely, then one button with money and hours. Trade-in comes first; a new part heals a broken place.
- A used part gives 80 %, a foreign one half until somebody on board knows it (Ozzly from the crew hall for the Guild's). The factor scales what a part gives, never what it eats.
- No money pump: 2,000 random visits never earn.

**Guns and shield.** Fixed, turns a little, turns far (`MOUNT` in `duel-law.js`); in front or all round (`SHIELD`). The bow guns can't turn far. Setting costs hours and a little money, no part.

**What it does to the ship.** Three sentences with one number at most: how long the battery lasts with all guns firing; cool, hot but holding, or when she overheats; how much more the Folder engine can lift. At a place only the sentences that change are shown, better ones green and worse ones red. A fourth one when more guns need a hand than there are people.

**Pictures.** One near picture for each of the seven places where a module can be seen (two weapon places on the blades, the top, the bow, the belly, the guard guns, the mast). Each fit is a cut-out over it: the ship is built once more without its guns, and each module of the stock is built alone and stands at the mount, with its own foot for each setting. The same cut-outs, small, lie over the picture of the whole ship. Only the part of the picture round the mount is drawn, so the 144 fits take two runs. The modules on the shelf are the same models alone. What sits inside has words, no picture.

**Not in it.** Whole hulls (they wait for the ships branch), research, forbidden modules, other ports, a film for a refit.

**What can go wrong**
- Dense lists: six modules at a time, and the way to the rest.
- Two cuts that overlap (top gun and belly are 62 px apart): each holds only what differs from the ship as she came, inside a mask round its own mount.
- Pictures late: without them the page stays on the whole ship and works.

**Test.** `guild-dock.test.mjs`; the visit in `tests/westerlund_guild_visual_e2e.py` (fit, set, take back, pay, by mouse and keys); a fresh code review; a fresh reader.
