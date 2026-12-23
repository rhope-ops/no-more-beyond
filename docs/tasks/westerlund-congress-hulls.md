# The Congress: notes for the new hulls (2026-12-23)

Written by the builder of the first hulls. Files: `previews/westerlund/` hull-cng.js (tools), fleet-cng.js (ships, carrier, fighter, surface), roles-cng.js (roles, small craft), new-cng.js (only passes station-cng.js on).

**Owner's order.** Equal on both sides and from front to back, more severe angles, four long sharp points with straight edges and a small waist, no "dangling bits" on the sides. Earlier orders that still stand: upright, seamless, no ring, no window, no round form. No text may say AI, automatic or autopilot: a mind drives every body.

**What breaks the order today**
- Uneven outline (top to bottom or front to back): Joint Session, Plenary, Second Reading, Proxy, Delegation, Filibuster, Cooling-Off Period, Good Offices, Whips, Open Letter, Visitors' Pass. Even now: Point of Order, Casting Vote, Last Word. Line Item and Seconder are even in outline only: front and back depth differ (also in Last Word).
- Parts beside the hull: Proxy (2 blades), Cooling-Off Period (6 crystals), Good Offices (2 blades), Whips, Open Letter (6 blades), Visitors' Pass (cabin on arms), Seconder (4 points).
- Soft waists come from `cast(D, melt, soft)`: melt 60 to 90 blends two diamonds, soft 10 to 15 rounds a corner. For the star use small melt and soft 0.

**How a hull works**
- `body(q, cast([[y0, ym, y1, half width, front depth, back depth], ...], melt, soft), edge, o)` makes one closed skin. All slits are cut in it, so nothing is stuck on. `scaled(k, s, fn)` sets the size.
- `o.drive`: engine slits in the back. The owner asked for them: the engine must be easy to see. `o.jets`: small slits for hard turns, near the tips and edges.
- `o.spines`: beam slit in the front ridge, two leaves, a blade behind, mouth `beam` at the tip of the blade. `o.cells`: short slits in the front faces: missiles (default), `ray` (laser), `hold` (fighters), `load` (own cargo, see Good Offices).
- Slits with the same `u` make one column. Keep u ± w/W(y) of two columns apart, or faces cross. A slit too near a point gets no depth.
- `put()` places the mind core, reactor and marks. Every mouth needs a free line forward: `node clip.mjs <three> cng ACR` tests it. `node connect.mjs <three> cng ACR` finds loose parts. Give the set letters: without them the carrier (set C) is not tested, and the missing set B gives exit 1.
- Limits: small ship 8,000 triangles, large 20,000, fighter 2,500.

**Surface: `dress(THREE, group)`.** Keep it. It adds the mineral skin (detail 11 front, 12 back, 13 seams), the exhaust sheets, and slits that open for their own shot only. It must run after `arm()` and skin `L.parts[].home.mat` too. Its `USE_INSTANCING` lines are for the fighters in launch.js: without them a swarm gets wrong reflections.

**Not delivered**
- Heat glow: `group.userData.heat(0 to 1)` works (seams glow, exhaust gets longer and redder), but nothing calls it. The battle knows the heat (`S.T / S.Tmax` in battle.js). The Congress has no radiators, so it must get hot in a long fight.
- Charge: `charge()` in fleet-cng.js gathers light at the tip of the blade. No page uses it; fx-gather.js does this work for all fleets now. Remove `charge()` if it stays unused.
- Weakness against electromagnetic weapons: only in the owner's text, not in the model.
- Whips (role11): only the first shape exists. The idea to keep: seven drones, one mind in all; they hold a dead ship or an empty drone until the mind has moved in.
- Guns of The Congress on the page: own-fire.js and mouths.js read them from the mouths. New hulls need only correct mouths.

**Fighters and carrier.** launch.js reads all from the models. Keep these names: model key `fighter1`, and a carrier with `hold: 1` slits. `cell()` in hull-cng.js calls `p.berth('fighter1', [1, 0, 0], craft)`: [1, 0, 0] is the way out, in the frame of the slit. Each slit needs free space straight out. The parked shape in the slit is a small copy, made in `cell()`: change it with the new fighter. The fighter needs at least one mouth. Today: 84 slits, 22 high, 15 deep, scale 1.25.
