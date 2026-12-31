# Our own list of missing ships (2026-12-28)

The order of the Administrator (2026-12-28, 6:26 AM Central): "go through the whole list and a. create your own gapfillers b. show me your list". Method: every type of ship that `docs/specs/westerlund-decisions.md` orders, against the catalog in `previews/westerlund/data.js`, faction by faction; then the lengths of all ships of people (238 with a known length) against each other. Lines of the decisions file stand in brackets.

Two holes in the sizes run through the whole fleet:

- **Between 210 and 400 m** the Union, the Navy and the Federation have nothing, and the ASI jumps from 248 to 455 m. A player goes from a small ship to a cruiser that is three times as long, with no step between.
- **Between 700 and 1,000 m** there are three ships in all nine factions. After a cruiser of 600 m comes a flagship of 1,500 m.

So most new ships stand in these two holes.

| # | Faction | Ship | Size | Why it is missing |
|---|---|---|---|---|
| 1 | Reach | Mothership | 21 km when she arrives, larger when she has taken root | She is in the story (1318, 1334 to 1344) and has no model |
| 2 | Reach | The hand: eight arms and a mouth | 180 m | "a squid latching on to a ship and eating through it" (931); only a study exists |
| 3 | Reach | The belly: ribs that are a jaw | 430 m | As 2 |
| 4 | Reach | Feeder that carries flesh to a mother | 90 m | A mother eats, and nobody brings food to her |
| 5 | UIC | Fighter with a pilot | 19 m | Every faction gets a fighter (340); the UIC has a carrier and none |
| 6 | UIC | Hospital and rescue ship | 320 m | They help everybody, and no faction has one |
| 7 | UIC | Sample tender | 36 m | Brings what they find to the laboratories |
| 8 | Navy | Jammer | 340 m | Its way to fight is to stun first (196); it has no ship for it, and it fills the hole |
| 9 | Navy | Supply tender | 42 m | Its warships hide, but nothing supplies them unseen |
| 10 | Union | Gunship *Monitor 31* | 159 m | Approved on 2026-12-22 (261), then lost in the archive. Comes back as it was |
| 11 | Union | Anchor ship: anchors in the hull of the enemy, marines walk over | 120 m | Ordered on 2026-12-24 (778, 779); only a film exists |
| 12 | Union | Destroyer | 330 m | The hole between 209 and 572 m. "destroyer" is in the first list of types (21) |
| 13 | Union | Construction ship | 400 m | "construction ships and crews build the structures" (145). No faction has one; the Union first |
| 14 | Union | Battlecruiser | 950 m | The hole between 628 and 1,488 m |
| 15 | Spacers Guild | Thief: cuts one module off and flees | 38 m | Ordered with 11; only a film exists |
| 16 | Spacers Guild | Foundry ship: digs, refines, makes ammunition on the way | 900 m | "a factory ship of its own" (664); fills their hole too |
| 17 | Federation | Assault ship with ten boarding rams | 300 m | "boarding vessels loaded with military crews", and aggressive (473); it has only the ram itself |
| 18 | Federation | Supply tender | 44 m | The Union and the Guild have one, the Federation has none |
| 19 | Federation | Battlecruiser | 950 m | The hole between 656 and 1,288 m |
| 20 | No More Beyond | Courier for rare goods | 40 m | They sell what fits in one box and send it in a freighter of 690 m |
| 21 | The Congress | Escort that keeps the link of a group | 240 m | Its weak side is the electric pulse, and nothing guards against it |

## Where they are

All 21 have a first form (2026-12-28). Source: `previews/westerlund/fleet-own.js`. Each one waits for the Yes of the Administrator; none of them is in the game.

| # | Name | Length as built | File |
|---|---|---|---|
| 1 | Every Mother's Son | 21 km | mother-mma.js |
| 2 | Laying On | 181 m | own-mma.js |
| 3 | Daily Bread | 432 m | own-mma.js |
| 4 | Grace Before | 110 m | own-mma.js |
| 5 | Standard Deviation | 19 m | own-uic.js |
| 6 | House Call | 327 m | own-uic.js |
| 7 | Sample Size | 36 m | own-uic.js |
| 8 | Pasithee | 340 m | own-jsn.js |
| 9 | Helike | 41 m | own-jsn.js |
| 10 | Monitor 31 | 159 m | roles-exu.js, unchanged: all points are the same as in the approved model |
| 11 | Warm Welcome | 127 m | own-exu.js |
| 12 | Due Process | 342 m | own-exu.js |
| 13 | Public Works | 409 m | own-exu.js |
| 14 | By Force of Law | 950 m | own-exu.js |
| 15 | Just Borrowing | 41 m | own-spc.js |
| 16 | Family Business | 961 m | own-spc.js |
| 17 | Long Live | 329 m | own-gfd.js |
| 18 | Silver Service | 45 m | own-gfd.js |
| 19 | Royal Warrant | 949 m | own-gfd.js |
| 20 | Signed For | 41 m | own-nmb.js |
| 21 | Voice Vote | 240 m tall | own-nmb.js |

Engines that swivel (the Administrator, 2026-12-28, 6:47 AM Central: how many ships of a faction have them, not how strong they are). On this list: the Reach hand, belly and feeder; the UIC fighter and tender; the Navy jammer and tender; the Union anchor ship; the thief; the courier; the Federation's assault ship and tender. No ship of 900 m or more has them: a capital ship does not dance. The three Congress ships have none that you can see: "no separate parts at the sides" (398). They turn with the slits in their closed hull.

## What stays out on purpose

| Faction | Not made, and why |
|---|---|
| Spacers Guild | A warship as flagship (they are families), drones (they prefer people), a third miner |
| Union | Drones and robots (346) |
| Navy | A boarding ship: it never boards (473) |
| No More Beyond | A large carrier, a boarding ship (473): few ships, small ships |
| UIC | A boarding ship, robots |
| Federation | Nothing: an empire has everything |
| Reach | Robots (351), a shuttle with windows |
| The Congress | Missiles and railguns, a crew shuttle: nobody on board breathes |
| ASI | A crew shuttle. A trap that stops a jump: no rule for that is approved (408 is a proposal) |
| Xenoforms | Nothing: nobody orders them |

Not on this list, but in the refined versions of Antigravity's ships: *Signal Mast*, *Paydirt*, *Second Motion*, *Heat Ledger*, *Sunk Trap*.

## Antigravity's proposals, refined (first form of all 14, 2026-12-28)

"a, then refine its too" (the Administrator). Files: `refined.js`, `refined2.js`. The idea and the outline stay Antigravity's. Seen in the real renderer, and compared with the words of the Administrator by two fresh critics (2026-12-28).

| Ship | What stays | What changed |
|---|---|---|
| *First Mother* | Calm body, sons in valleys along the flanks | 18 km in place of 2.8 km; bow opens; great frames between the valleys |
| *Peer Guard* | Needle, glass, two shield emitters, two stunners | No wings and no intakes: two slim blades with the coils, on arms that turn |
| *Blind Eye* | Four slabs that part | Three great slots in place of 33 equal horns |
| *Monitor 44* | Flat hull, two prongs, one railgun | 192 m with the barrel, which stands ahead of the prongs. New number, because *Monitor 31* is an approved ship |
| *Signal Mast* | Six bays along the back | One flat panel full of emitters stands in each bay |
| *Sunk Trap* | A black sliver that holds a ship in place | No jaws: two blades part. The rule for such a trap is still NOT approved |
| *Second Motion* | A relay, 240 m tall | One tall sharp diamond in place of a star and a diamond; new name, because *Quorum* is their listening world |
| *Paydirt* | Two long arms, round belly | Lasers in place of saws; a cage for the catch. The Guild still has two miners already |
| *Silent Watch* | Two slabs | No lit windows; the belly slides open |
| *Bonded Courier* | Arrow with a heavy band | The band is a sealed vault; three engines at the tail |
| *Sample Return* | Four vaults on a frame | One thick hull closes over them. You see four hatches, each for another kind of find; a shield closes the bow |
| *Privy Purse* | The Emperor's money ship, 44 m | No brow, no crates at the sides: four strongrooms in a row |
| *Wet Nurse* | Four sacs in one body | Bone closes over them; you see them through bars. The hose hangs from the middle of the belly |
| *Heat Ledger* | A diamond that brings cold mass | The diamond is as sharp, and you see the cold mass in four open slits |

New swivel engines here: *Peer Guard*, *Sample Return*, *Blind Eye*, *Silent Watch*, *Monitor 44*, *Paydirt*, *Bonded Courier*, *Privy Purse*, and front muscles on the Reach ships.

The shipyard shows all of them on one shelf, "New ships, side by side" (`fleet-agf.js`, `data.js`, `app.js`): the ships for the same job stand in one group, mine first, then the refined one, then Antigravity's. The keys of Antigravity's ships did not change, so each Yes and No that is already there stays. The page is not published.
