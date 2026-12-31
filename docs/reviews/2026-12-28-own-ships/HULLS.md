# Hulls with fixed places: what each faction has, and what is missing

December 28, 2026, 12:50 PM Central (first version 9:05 AM). No ship and no fight is changed. A script (`hulls.mjs`, in this folder) reads the 3D models and writes `previews/westerlund/hull-data.js` (ships of today) and `hull-ideas.js` (the 35 proposals). The tab **Hulls** of the shipyard shows both, and the yard of the game can use the first file later.

**The answer:** 225 ships of today stand on 146 hulls. With the 35 proposals it is 169. No ship goes away: look-alikes are variants of one hull.

## What a place is

Each place has a kind, a size, a way that it looks, a number, and its spots on the model. Sizes are the radius in the model: S under 3 m, M under 9 m, L under 24 m, XL over that. Example, the Union gunboat Jackal (160 m): 2 fixed M railguns to the front, 1 M railgun that turns on top, 2 S lasers at the sides, 1 M missile place in the belly, 5 S point defence, 1 folder, 1 reactor.

## How many hulls

The Administrator, 11:42 AM: "there should be an uneven distribution based on their relative fighting style and general squadron/fleet compositions." In brackets: hulls that only a proposal has. Craft is under 60 m, Small under 300, Large under 1,000, Capital under 2,500, and a Sovereign is longer. This goes by real length, so 45 ships stand on another shelf in the tab Ships.

| Faction | Before | Now | Why this many |
|---|---|---|---|
| Spacers Guild | 32 | 15 (+2) | Few frames, and anything welded on |
| Union | 18 | 18 (+7) | The deepest line, heavy on large ships |
| Navy | 27 | 22 (+3) | Many, small and fast, each with its own trick |
| No More Beyond | 20 | 18 (+1) | Few ships, but each one is its own shape |
| UIC | 18 | 15 (+3) | Shields and science |
| Federation | 21 | 17 (+3) | Built in rows for missiles and boarding |
| Reach | 21 | 8 (+2) | Body plans, each grown to order |
| Congress | 15 | 14 (+1) | One shape for each task |
| ASI | 18 | 19 (+1) | Each shard is its own shape |
| **All** | 190 | 146 (+23) | |

## The rule

Ships share a hull when they have one faction and one size, the shorter one is at least 60% as long as the longer, and their main use is the same. Then half of the score is the outline from the side and from above, and half is the places.

- **70% alike or more:** one hull.
- **60 to 70%:** one hull only while the faction has many more hulls than it needs.
- **Under 60%:** never. Such ships really are different.
- **Guild and Reach:** only the outline counts, from 50% on. The Guild welds on what it finds, and the Reach grows a ship to order, so their places are free.

Then I looked at every group side by side. 18 ships looked different although the numbers agreed, so they do not share that hull (`APART` in the script): Tranquility, Pax Solaris, Jackal and Common Watch (Union); Sliver, Praxidike, Cronus, Callirrhoe, Eukelade, Callisto, Pasithee (Navy); Thousand Swords, Grand Levee (Federation); Paid in Full, The Co-op, Three Sisters, Everybody Owns It (Guild); Acquisition Function (ASI).

Eight pairs stay in doubt. The tab shows each of them beside the first ship of its hull, in orange and with the reason, and the Administrator decides: Everybody Home, Final Notice (Guild); Baikonur (Union); Small Samples, Null Result, Counterexample, Proof by Force (UIC); Divine Right (Federation).

## The special class

The Administrator, 11:42 AM: "slightly bigger with more room for modules ... maybe 2, actually. the prototype and then the production version." Each hull has a place for both in the data. Only the Jackal has them drawn, out of the same model (`hull-more.js`): the hull is cut behind the bridge and gets one more section. The prototype is 18 m longer with 4 more places, and its new section wears test paint (green primer between black and white rings), so a person knows a test ship from afar. The production version is 10 m longer with 2 more places, in the normal colours. These numbers are samples.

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
- **To repair first:** three drone carriers (Callirrhoe, Field Season, Empty Nest) draw their drones, but their data has no bay. For this list I counted them by hand, and the tab says so.
