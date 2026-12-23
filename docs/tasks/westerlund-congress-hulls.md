# The Congress: notes for the new hulls (2026-12-23)

Written by the builder of the first hulls. Files: `previews/westerlund/` star-cng.js (tools for ships), hull-cng.js (materials and tools for colonies), fleet-cng.js (ships, carrier, fighter, surface), roles-cng.js (roles, small craft), new-cng.js (only passes station-cng.js on).

**Owner's order.** Equal on both sides and from front to back, more severe angles, four long sharp points with straight edges and a small waist, no "dangling bits" on the sides. Earlier orders that still stand: upright, seamless, no ring, no window, no round form. No text may say AI, automatic or autopilot: a mind drives every body.

**How a hull works** (star-cng.js; the hulls before the star are in the Git history)
- `star(H, W, D, corner, { twin, solid })` gives the form: half height, half width, half depth. twin: a second star turned by 45 degrees. solid: six points. One quarter is described and mirrored, so a hull cannot be uneven.
- `diamond(H, W, D, { at, wide, mid })` gives a diamond. Without the last part it has eight faces. With it, it gets a straight middle, a narrow middle or a broad leaf.
- `hull(k, C, edge, { front, back })` makes one closed skin and cuts all slits in it. Kinds: `drive`, `jet`, `gun` (two leaves and a blade), `cell` (missile), `ray`, `bay` (`load`, and `hold: 1` for fighters), `pane` (dark window). `up()` and `side()` give places in the points; `row` puts many slits in one module.
- A long gun slit is a row of leaves (`info.waves`). `dress()` opens it from the middle to both points. Engine slits have plates across them (`vanes`), so the eye can see their size.
- The joints of the cast are in the skin (`mineral()` in fleet-cng.js), in real metres. Do not add lines to a hull as geometry.
- Stations and colonies have the same glass: `dress()` in station-cng.js gives `mineral()` in fleet-cng.js larger blocks, some lit joints and the unit of the model (10 m in a colony). Change the glass in one place only. The ball has its own values, or it looks like a small ball of chrome.
- A leaf goes under the skin beside it, so keep about 2.3 times the half width free on the side toward the thicker part.
- `stars` in fleet-cng.js and `outline()` in star-cng.js give the outline of each ship that docks. The stations must read them.
- Every mouth needs a free line forward: `node clip.mjs <three> cng ACR`. Loose parts: `node connect.mjs <three> cng ACR`. Give the set letters.
- Limits: small ship 8,000 triangles, large 20,000, fighter 2,500.

**Surface: `dress(THREE, group)`.** Keep it. It adds the mineral skin (detail 11 front, 12 back, 13 seams), the exhaust sheets, and slits that open for their own shot only. It must run after `arm()` and skin `L.parts[].home.mat` too. Its `USE_INSTANCING` lines are for the fighters in launch.js: without them a swarm gets wrong reflections.

**Not delivered**
- Heat glow: `group.userData.heat(0 to 1)` works (seams glow, exhaust gets longer and redder), but nothing calls it. The battle knows the heat (`S.T / S.Tmax` in battle.js). The Congress has no radiators, so it must get hot in a long fight.
- Charge: `charge()` in fleet-cng.js gathers light at the tip of the blade. No page uses it; fx-gather.js does this work for all fleets now. Remove `charge()` if it stays unused.
- Weakness against electromagnetic weapons: only in the owner's text, not in the model.
- Whips (role11): only the first shape exists. The idea to keep: seven drones, one mind in all; they hold a dead ship or an empty drone until the mind has moved in.
- Guns of The Congress on the page: own-fire.js and mouths.js read them from the mouths. New hulls need only correct mouths.

**Fighters and carrier.** launch.js reads all from the models. Keep these names: model key `fighter1`, and a carrier with `hold: 1` slits. `slit()` in star-cng.js calls `p.berth('fighter1', [1, 0, 0], craft)`: [1, 0, 0] is the way out, in the frame of the slit. Each slit needs free space straight out. Bays may look to the front, the sides or the back: tested with five trial stars, 900 m to 4.7 km, also with bays along a long point. The parked shape in the slit is a small copy, made by `mini()`: change it with the new fighter. The fighter needs at least one mouth. Today: 84 slits, 27 m high, 19 m deep.
