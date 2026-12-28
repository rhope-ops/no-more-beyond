# Hulls with fixed places: what each faction has, and what is missing

December 28, 2026, 9:05 AM Central. A list only: no ship is drawn and no fight is changed. Read from the 3D models by a script (`hulls.mjs`), written as data (`hull-places.js`), both in `docs/reviews/2026-12-28-own-ships/`.

**The answer:** there are enough hulls, but too few different ones. 225 ships are 189 different hulls. Most large sizes give you only one way to fight: at Capital size, 7 of 9 factions have only one kind of hull. 17 new hulls close the gaps that matter.

## What a place is

Each place has a kind, a size, a way that it looks, and a number. Sizes are the radius in the model: S under 3 m, M under 9 m, L under 24 m, XL over that. Example, the Union gunboat Jackal (160 m): 2 fixed M railguns to the front, 1 M railgun that turns on top, 2 S lasers at the sides, 1 M missile place in the belly, 5 S point defence, 1 folder, 1 reactor.

## How many hulls each faction has

Hulls today, then with my 35 proposals. In brackets: how many different main uses. Craft is under 60 m, Small under 300, Large under 1,000, Capital under 2,500, and a Sovereign is longer.

| Faction | Craft | Small | Large | Capital | Sovereign |
|---|---|---|---|---|---|
| Spacers Guild | 4 to 5 (4) | 9 to 10 (3) | 10 to 11 (3) | 6 (1) | 2 (2) |
| Union | 4 (3) | 3 to 5 (5) | 6 to 10 (5) | 3 (1) | 1 (1) |
| Navy | 5 to 6 (4) | 8 (3) | 8 to 10 (4) | 4 (1) | 3 (1) |
| No More Beyond | 5 to 6 (3) | 5 (5) | 7 (4) | 3 (1) | 0 |
| UIC | 2 to 4 (3) | 11 (3) | 3 to 4 (2) | 2 (1) | 0 |
| Federation | 4 to 6 (5) | 6 (5) | 6 to 8 (4) | 3 (1) | 2 (2) |
| Reach | 4 (3) | 4 to 6 (3) | 7 to 8 (3) | 3 (3) | 3 to 4 (2) |
| Congress | 4 to 5 (3) | 1 to 2 (2) | 4 (2) | 5 (4) | 1 (1) |
| ASI | 4 (2) | 5 (4) | 7 to 8 (5) | 1 (1) | 1 (1) |

Main uses: fixed bow gun, turrets, broadside, missiles, fighters, tricks (jam, relay), boarding, load and work, people. The use is the one with the largest places.

## Twins: different ships, the same hull

Two ships are twins when 75% of their places agree and the main use is the same. The ones to decide on:

- **Union:** Common Watch, Jackal, Tranquility and Monitor 31. Also all three Sovereigns: Undivided, Both Hands and Pax Solaris.
- **Guild:** four of five Sovereigns. Six shuttles and tugs. Common Ground and The Co-op. Empty Nest and Final Notice.
- **Navy:** Hegemone and Jupiter Ascending. Pax Iovis and Zeus.
- **UIC:** Last Resort and Unless Provoked. Open Archive and Long Study. Advance Notice and Null Result.
- **Federation:** Commonweal and Ultimatum. Long Parade and Proclamation. The Last Word and Divine Right.
- **Reach:** Power of Attorney and As Instructed. Second Wind and Good Likeness.
- **ASI:** Instrumental Convergence and Loss Function, its only two capital ships.

Twins look different. They only carry the same things in the same places, so as frames they are one choice.

## Gaps to close: 17 hulls

The target I used: three to five hulls in each size, with more than one main use. You decide if that is right.

| Faction | Size | Hull that is missing |
|---|---|---|
| Union | Capital | One great bow gun with little else; a carrier where the fighters are the main thing |
| Union | Sovereign | A second one, built round missiles |
| Navy | Capital | A jammer that stuns a whole group; a drone carrier with real bays |
| Navy | Sovereign | One that jams first and shoots second |
| No More Beyond | Capital | One terrible gun and almost no turrets |
| UIC | Large | A shield ship that covers others; a carrier with bays for its probes |
| UIC | Capital | A laboratory ship with shields and few guns |
| Federation | Capital | A true broadside; a ram ship full of soldiers |
| Reach | Small | One that spits missiles |
| Congress | Small | A beam ship |
| Congress | Large | One that sends darts or fighters |
| ASI | Capital | A swarm carrier; a missile ship |

## Gaps that stay open on purpose

- **Guild:** no capital warship. They are families, and their large ships are homes and markets.
- **No More Beyond and UIC:** no Sovereign over 2,500 m. Theirs are 1.5 to 2 km long.
- **Navy:** no boarding ship. **Congress:** no turrets or railguns. **UIC and Reach:** no robots.

## What it takes to let the places count in a fight

- **Today:** each ship of one size gets the same total of guns, missiles and shields. 117 of 168 ships (Small and larger) get a kind of weapon or shield that their model does not show.
- **Simplest way:** keep the total weight of weapons for each size, and let the model decide the mix. The Congress works like this already, so the code exists.
- **What moves with it:** the strength table of all factions, the saved copies of 55 warships, and 29 test files. All fights must be measured again. Each repaired ship must win between 25% and 80%, as today.
- **To repair first:** three drone carriers (Callirrhoe, Field Season, Empty Nest) have no bay in their data.
