# Hulls with fixed places: what each faction has, and what is missing

December 28, 2026, 9:05 AM Central. A list only: no ship is drawn and no fight is changed. Read from the 3D models by a script (`hulls.mjs`), written as data (`hull-places.js`), both in `docs/reviews/2026-12-28-own-ships/`.

**The answer:** there are enough hulls, but too few different ones. 225 ships are about 190 different hulls. At Capital size, 7 of 9 factions have only one main use for a hull. 13 new hulls close the gaps that matter.

## What a place is

Each place has a kind, a size, a way that it looks, and a number. Sizes are the radius in the model: S under 3 m, M under 9 m, L under 24 m, XL over that. Example, the Union gunboat Jackal (160 m): 2 fixed M railguns to the front, 1 M railgun that turns on top, 2 S lasers at the sides, 1 M missile place in the belly, 5 S point defence, 1 folder, 1 reactor.

## How many hulls each faction has

Hulls today, then with my 35 proposals where that changes something. In brackets: how many different main uses. Craft is under 60 m, Small under 300, Large under 1,000, Capital under 2,500, and a Sovereign is longer. This goes by real length, so a few ships stand one size away from their place in the shipyard.

| Faction | Craft | Small | Large | Capital | Sovereign |
|---|---|---|---|---|---|
| Spacers Guild | 4 (4) to 5 (4) | 9 (3) to 10 (3) | 10 (3) to 11 (3) | 7 (1) | 2 (2) |
| Union | 4 (3) | 4 (3) to 7 (5) | 6 (4) to 10 (5) | 3 (1) | 1 (1) |
| Navy | 5 (3) to 6 (4) | 8 (3) | 8 (3) to 10 (4) | 3 (1) | 3 (1) |
| No More Beyond | 5 (3) to 6 (3) | 5 (5) | 7 (4) | 3 (1) | 0 |
| UIC | 2 (1) to 4 (3) | 11 (3) | 3 (1) to 4 (2) | 2 (1) | 0 |
| Federation | 4 (4) to 6 (5) | 6 (5) | 6 (3) to 8 (4) | 3 (1) | 2 (2) |
| Reach | 4 (3) | 4 (2) to 6 (3) | 7 (3) to 8 (3) | 3 (3) | 3 (1) to 4 (2) |
| Congress | 4 (3) to 5 (3) | 1 (1) to 2 (2) | 4 (2) | 5 (4) | 1 (1) |
| ASI | 4 (2) | 5 (4) | 7 (4) to 8 (5) | 1 (1) | 1 (1) |

Main uses: fixed bow gun, turrets, broadside, missiles, fighters, rock thrower, tricks (jam, relay), boarding, load and work, people. The use is the one with the largest places.

## Twins: different ships, the same hull

Ships are twins when at least 75% of their places agree and the main use is the same. The ones to decide on:

- **Union:** Common Watch and Tranquility. Also all three Sovereigns: Undivided, Both Hands and Pax Solaris.
- **Guild:** four of five Sovereigns. Six shuttles and tugs. Common Ground and The Co-op.
- **Navy:** Hegemone, Jupiter Ascending and Praxidike. Pax Iovis and Zeus.
- **UIC:** Last Resort and Unless Provoked. Open Archive and Long Study. Advance Notice and Null Result.
- **Federation:** Commonweal and Ultimatum. Long Parade and Proclamation. The Last Word and Divine Right.
- **Reach:** Power of Attorney and As Instructed. Second Wind and Good Likeness.
- **ASI:** Instrumental Convergence and Loss Function, its only two capital ships.

Twins look different. They only carry the same things in the same places, so as frames they are one choice.

## Gaps to close: 13 hulls

The target I used: three to five hulls in each size, with more than one main use. You decide if that is right.

| Faction | Size | Hull that is missing |
|---|---|---|
| Union | Capital | One great bow gun with little else; a carrier where the fighters are the main thing |
| Navy | Capital | A jammer that stuns a whole group |
| No More Beyond | Capital | One terrible gun and almost no turrets |
| UIC | Large | A shield ship that covers others |
| UIC | Capital | A laboratory ship with shields and few guns |
| Federation | Capital | A true broadside; a ram ship full of soldiers |
| Reach | Small | One that spits missiles |
| Congress | Small | A beam ship |
| Congress | Large | One that sends darts or fighters |
| ASI | Capital | A swarm carrier; a missile ship |

## Gaps that stay open on purpose

- **Sovereigns:** no new ones. Each faction has only one at a time, so one good hull is enough.
- **Guild:** its Capital hulls all have a load as the main use. They are families, so no warship as a flagship.
- **Navy:** no boarding ship. **Congress:** no turrets. **UIC and Reach:** no robots.

## What it takes to let the places count in a fight

- **Today:** each ship of one size gets the same total of guns, missiles and shields. About 7 in 10 ships get a kind of weapon or shield that their model does not show (117 of 168 models, Small and larger, without The Congress).
- **Simplest way:** keep the total weight of weapons for each size, and let the model decide the mix. The Congress works like this already, so the code exists.
- **What moves with it:** the strength table of all factions, the saved copies of 55 warships, and about 30 test files. All fights must be measured again. Each repaired ship must win between 25% and 80%, as today.
- **To repair first:** three drone carriers (Callirrhoe, Field Season, Empty Nest) draw their drones, but their data has no bay. For this list I counted them by hand.
