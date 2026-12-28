# Hulls with fixed places: what each faction has, and what is missing

December 28, 2026, 12:20 PM Central (first version 9:05 AM). No ship and no fight is changed. A script (`hulls.mjs`, in this folder) reads the 3D models and writes `previews/westerlund/hull-data.js` (ships of today) and `hull-ideas.js` (the 35 proposals). The tab **Hulls** of the shipyard shows both, and the yard of the game can use the first file later.

**The answer:** 225 ships of today stand on 135 hulls. With the 35 proposals it is 159. No ship goes away: look-alikes are variants of one hull. Three of the nine targets do not fit, because the ships really differ.

## What a place is

Each place has a kind, a size, a way that it looks, a number, and its spots on the model. Sizes are the radius in the model: S under 3 m, M under 9 m, L under 24 m, XL over that. Example, the Union gunboat Jackal (160 m): 2 fixed M railguns to the front, 1 M railgun that turns on top, 2 S lasers at the sides, 1 M missile place in the belly, 5 S point defence, 1 folder, 1 reactor.

## How many hulls

The Maintainer, 11:42 AM: "there should be an uneven distribution based on their relative fighting style and general squadron/fleet compositions." The targets were told to him and he has not confirmed them. In brackets: hulls that only a proposal has. Craft is under 60 m, Small under 300, Large under 1,000, Capital under 2,500, and a Sovereign is longer. This goes by real length, so 45 ships stand on another shelf in the tab Ships.

| Faction | Before | Now | Target | Does the target fit? |
|---|---|---|---|---|
| Spacers Guild | 32 | 12 (+2) | 8 | No. Five sizes with two or three frames each need about 12 |
| Union | 18 | 17 (+7) | 25 | Yes, with the 7 new hulls |
| Navy | 27 | 19 (+3) | 22 | Yes |
| No More Beyond | 20 | 18 (+1) | 12 | No. They are 18 real shapes, and under 50% alike |
| UIC | 18 | 15 (+3) | 18 | Yes |
| Federation | 21 | 15 (+3) | 18 | Yes |
| Reach | 21 | 8 (+3) | 8 | Yes for today. The mothers and the biters add 3 |
| Congress | 15 | 14 (+1) | 15 | Yes |
| ASI | 18 | 17 (+1) | 10 | No. Each shard is its own shape |
| **All** | 190 | 135 (+24) | 136 | |

## The rule

Ships share a hull when they have one faction and one size, the shorter one is at least 60% as long as the longer, and their main use is the same. Then half of the score is the outline from the side and from above, and half is the places.

- **70% alike or more:** always one hull.
- **50 to 70%:** one hull only while the faction has more hulls than its target.
- **Under 50%:** never. Such ships really are different.
- **Guild and Reach:** only the outline counts. The Guild welds on what it finds, and the Reach grows a ship to order, so their places are free.

I looked at every group. The rule puts 13 ships together with others that look different to my eye: Sliver, Praxidike, Cronus, Callirrhoe (Navy); Thousand Swords, Grand Levee (Federation); Tranquility, Pax Solaris (Union); Paid in Full, Everybody Home, The Co-op, Three Sisters (Guild); Acquisition Function (ASI). The tab shows them in orange with the reason, and the Maintainer decides.

## The special class

The Maintainer, 11:42 AM: "slightly bigger with more room for modules ... maybe 2, actually. the prototype and then the production version." Each hull has a place for both in the data. Only the Jackal has them drawn, out of the same model (`hull-more.js`): the hull is cut behind the bridge and gets one more section. The prototype is 18 m longer with 4 more places, the production version 10 m longer with 2. These numbers are samples.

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
