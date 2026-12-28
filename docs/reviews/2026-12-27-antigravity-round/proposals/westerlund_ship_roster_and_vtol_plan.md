# Westerlund Ship Roster, Scale Audit, Archetype Gaps & VTOL Plan

Generated directly from `previews/westerlund/data.js`, `content.js`, `draft-was.json`, and faction hull files (`fleet-*.js`, `new-*.js`, `roles-*.js`, `wing-*.js`) on branch `ag/westerlund-f` (2026-12-27).

## 1. Fighter-to-Capital & Sovereign Scale Comparison

| Faction | Ships | Fighter / Craft | Small (100–423 m) | Large (263–1,645 m) | Capital (441–2,380 m) | Sovereign (1,482–6,400 m) | Capital / Fighter | Sovereign / Fighter |
| --- | ---: | --- | --- | --- | --- | --- | ---: | ---: |
| **SPC** Spacers Guild | 49 | 16 m fighter (5–179 m) | 146–201 m | 364–1,645 m | 1,551–1,723 m | 2,870–3,275 m | 108x | 205x |
| **EXU** Extrasolar Union | 24 | 18 m fighter (4–166 m) | 160–209 m | 572–628 m | 1,488–1,519 m | 3,287–3,406 m | 84x | 189x |
| **JSN** Jovian Systems Navy | 35 | 17 m fighter (3–168 m) | 144–164 m | 406–567 m | 1,236–1,367 m | 2,892–3,129 m | 80x | 184x |
| **NMB** No More Beyond Corp. | 23 | 19 m fighter (7–184 m) | 105–326 m | 336–690 m | 748–1,074 m | 1,488–2,020 m | 57x | 106x |
| **UIC** Ultramarine Interstellar Combine | 27 | No fighter (2–177 m) | 100–103 m | 263–631 m | 612 m | 1,482 m | 34x (vs 18m) | 82x (vs 18m) |
| **GFD** Golden Federation | 32 | 17 m fighter (1–196 m) | 156–180 m | 524–656 m | 441–1,487 m | 2,938–3,321 m | 87x | 195x |
| **MMA** Perdition’s Reach | 27 | 21 m fighter (6–191 m) | 130–423 m | 432–647 m | 1,024–1,414 m | 2,822–3,008 m | 67x | 143x |
| **CNG** The Congress | 34 | 16 m fighter (16–198 m) | 320 m | 600–1,217 m | 1,900–1,925 m | 5,200 m | 120x | 325x |
| **ASI** Aggregated Synthetic Intelligence | 22 | 14 m fighter (5–93 m) | 170–248 m | 455–680 m | 900–2,380 m | 6,400 m | 170x | 457x |
| **XFT** Xenoform Threats | 24 | No fighter (13–162 m) | 154–189 m | 32–600 m | 1,331–1,492 m | 2,909 m | 83x (vs 18m) | 162x (vs 18m) |

**Total live catalog ships across 10 factions:** **297** (plus 3 Demiurge hull studies in `ships-demis.js` and 6 draft alien faction directions in `fleet-mi1.js`–`fleet-mi6.js`).

> [!WARNING]
> **Scale mismatch found in `scale-battle.js`:** Real Westerlund 3D hulls already deliver enormous scale disparity (**57x–170x** fighter-to-capital length, **106x–457x** fighter-to-Sovereign length — e.g., an EXU 18 m *Lamplighter* fighter next to a 1,519 m *Writ of Sol* flagship or 3,406 m *Pax Solaris* Sovereign, or an ASI 14 m *Sunk Cost* next to a 6,400 m *Objective Function*). However, `previews/westerlund/scale-battle.js` (`SHIP_CLASSES`) currently uses compressed placeholder bounding radii (`fighter: 14 m`, `corvette: 28 m`, `destroyer: 44 m`, `cruiser: 68 m`, `capital: 108 m`, `flagship: 124 m` — only **8.9x**). Rescaling `scale-battle.js` radii (and adding a `sovereign` class) to match real hull scales (`~9 m` fighter half-length vs `~650–750 m` capital half-length vs `~1,500+ m` Sovereign half-length) will make capitals and Sovereigns feel truly enormous in macro combat.

## 2. Why `MMA` Stands for Perdition’s Reach

`MMA` is the repository's internal 3-letter faction key inherited from Perdition's Reach's original working name (**Metahuman Accelerationists**, `docs/specs/westerlund-decisions.md:47, 97` and `previews/westerlund/fleet-mma.js:1`) before the Maintainer renamed the faction to **Perdition’s Reach** ("Reachers"). `previews/westerlund/data.js:10` maps `['f2-mma', 'Perdition’s Reach', ..., 'mma']`, and all model/campaign/doctrine files retain the `mma` suffix (`fleet-mma.js`, `new-mma.js`, `roles-mma.js`, `story-mma.js`, `doctrine.js`).

## 3. Politics-First Archetype Audit (Deliberate Absences vs. Genuine Missing Ships)

Before proposing any missing ship, every absence was checked against `docs/specs/westerlund-decisions.md`, `previews/westerlund/doctrine.js`, `factions.js`, `data.js`, and each faction's `fleet-*.js` / `new-*.js` / `roles-*.js` comments.

| Faction | Ships | Deliberate Absences by Politics, Style & Crew Rules (DO NOT BUILD) | Genuine Missing Ships (Shown in 3D in `missing_ships_design_language.html`) |
| --- | ---: | --- | --- |
| **EXU** Extrasolar Union | 24 | **No AI Drones:** humans only, zero robots/AI (`westerlund-decisions.md:346`). `role11` *Ratings* are crewed 1-pilot attack boats. | 1. **Small Gunship (`P/role2` — *Monitor 31*):** archived with old Set R and not rebuilt in Set P.<br>2. **EW / Jammer Cruiser (`P/role15` — *Signal Mast*):** crewed counter-EW escort. |
| **SPC** Spacers Guild | 49 | **No Set P Drones** (`new-spc.js:2`: *"The Guild flies no drones"*). **No Patrol / Flagship labels** (intentionally family Traders, Clan Ships, and Home Ships). | 1. **Set P Mining Ship (`P/craft2` — *Paydirt*):** Set P rebuilt `craft1/3/4` but skipped `craft2`. |
| **JSN** Jovian Systems Navy | 35 | **No Assault Boarding Ship** (`doctrine.js:19`: `board.count = 0` — cops disable guns). **No Robot Fighters** (`westerlund-decisions.md:348`: cybernetic human pilots fly *Isonoe*). | 1. **Covert Supply Tender (`P/craft4` — *Silent Watch*)**.<br>2. **Police Interdictor / Jammer (`P/role15` — *Blind Eye*)** matching JSN's ambush pulse doctrine. |
| **NMB** No More Beyond Corp. | 23 | **No Bloated Capital Carrier (`role7`):** creed *"Few ships, small ships, terrible power"* (`data.js:7`); uses Small Carrier *Human Resources* (244 m) + 7-fighter chin bay on *Economies of Scale*. | 1. **Automated High-Value Tender (`P/craft4` — *Bonded Courier*)** for nevenite & Xenoform salvage. |
| **UIC** Ultramarine Interstellar Combine | 27 | **No AI Drones** (pacifist guilt over birthing ASI -> human-teleoperated `Nine Questions` remote probes). **No Boarding Suit / Ship** (`board.count = 0`). **No Warship Flagship** (converted into research freighters). | 1. **Crewed Defense Interceptor (`A/fighter1` — *Peer Guard*):** only human/machine faction without `fighter1` (DEC L340); human pilot, shields + EMP disabler, zero AI.<br>2. **Research Specimen Tender (`A/craft4` — *Sample Return*)**. |
| **GFD** Golden Federation | 32 | **None:** orthodox full imperial navy (fields both human command fighters and robot fighters). | 1. **Imperial Supply Tender (`B/craft4` — *Privy Purse*)**. |
| **MMA** Perdition’s Reach | 27 | **No Mechanical Robots** (*Small Vows* are biological puppet bodies). **No Passenger Shuttle** (replaced by *Polite Knock* Mind Ferry). **No Static Colonies/Drydocks** (DEC L1336). | 1. **Living Mothership (`P/mothership1` — *First Mother*, 2,400 m):** explicitly canon DEC 2026-12-26 (`westerlund-decisions.md:1336`), not yet modeled.<br>2. **Biomass Feeder Tender (`P/craft4` — *Wet Nurse*)**. |
| **CNG** The Congress | 34 | **No Missile Ship (`role4`) or Railgun Gunboat (`role1`):** `doctrine.js:23` (`missiles: 0, rail: 0` — internal beams & X-ray radiation only). **No Freighter / Salvage Ship** (*Cooling-Off Period* cold-mass tender & *Good Offices* boarding ship). **No Crew Shuttle** (*Visitors' Pass* is the only hull with air). | 1. **EM-Hardened Relay Frigate (`O/role3` Diamond & `A/role3` Star — *Quorum*, 240 m tall):** screens 2–5 ship pods against Congress's canonical EMP weakness.<br>2. **Cold-Mass Courier (`A/craft4` — *Heat Ledger*)**. |
| **ASI** Aggregated Synthetic Intelligence | 22 | **No Crew Shuttle (`craft1`)** (zero humans ever aboard). **No Human Suits (`rig1/2`)** (autonomous Mining & Boarding Bodies). **No Gunboat/Frigate** (*Suicide Ship* & *Stealth Scout*). | 1. **Folder-Anchor Interdictor Sliver (`R/role16` — *Sunk Trap*, 390 m):** zero broken catalog slots; fills open Folder Anchor role from DEC L408. |
| **XFT** Xenoform Threats | 24 | **No Human Ship Roles:** deliberately unreadable alien Forms spanning all 5 size tiers (`Craft:6, Small:5, Large:6, Capital:4, Sovereign:3`). | **0 missing ships.** |

## 4. VTOL / Variable-Thruster Retrofit Plan (Small & Medium Ships)

Tilting / gimbaled vector-drive nacelles let selected small (100–245 m) and medium (245–450 m) ships fire high-thrust lateral bursts **without performing a slow 180-degree flip-and-burn**.

| Faction | Existing Small / Medium Ships | Length | VTOL Engine Mount (Grounded in Existing Hulls) | Tactical Role & Tradeoff |
| --- | --- | ---: | --- | --- |
| **EXU** | *Jackal* (`exu-P-role1`), *Common Watch* (`exu-P-ship1`), *Tranquility* (`exu-P-role3`) | 160–209 m | Twin outboard armored wing-root drive pods (upgrading fixed side thrusters in `fleet-exu.js:97` / `new-exu-roles.js`) on 2-axis trunnion gimbals (`±110 deg`). | Rapid lateral jink while keeping nose railgun on target; exposed trunnion joints take `+35%` pre-snap `joint-strain` on side hits. |
| **NMB** | *Due Diligence* (`nmb-P-ship1`), *Small Print* (`nmb-P-role1`), *Human Resources* (`nmb-P-carrier1`) | 105–244 m | Three radial carbon-shrouded vector bells nested between the triangular scale flanks (`new-nmb.js:26`, `wing-nmb.js:57`) that splay outward for `360 deg` lateral vectoring. | Highest angular dodge; shreds Enemy Firing Solution fast; heavy heat spike forces droplet radiator exposure. |
| **SPC** | *Big Ask* (`spc-P-role1`), *Fair Share* (`spc-P-ship1`), *Full House* (`spc-P-carrier1`) | 157–364 m | Four external tug-derived swivel bells bolted on truss outriggers (`new-spc.js:60`). | Lets civilian/salvage hulls jink capital fire and brake hard in debris fields; lower top forward acceleration. |
| **JSN** | *Aitne* (`jsn-P-ship1`), *Ananke* (`jsn-R-role2`), *Eukelade* (`jsn-P-ship2`) | 144–406 m | Flush retractable dorsal/ventral vector shutters (matching `wing-jsn.js:12`) behind armor doors. | Low-signature stealth jinks until doors open; limited burst count before cold-store/shutter cycle. |
| **GFD** | *Petty Sessions* (`gfd-R-role1`), *Writ of Entry* (`gfd-R-role2`), *Stylus* (`gfd-R-role3`) | 156–168 m | Brass-hooped petal nozzles (`fleet-gfd.js:50`) on articulated aft wing-stubs that cant `±65 deg` like thrust-vectoring flaps. | Preserves arrow silhouette while sharpening flank agility; narrower vector cone than full-gimbal pods. |
| **MMA** | *First Impression* (`mma-P-ship1`), *Repeat After Me* (`mma-P-role2`), *Canticle* (`mma-P-role3`) | 161–423 m | Living gill-sphincter lateral reaction vents along dorsal/ventral ribcage firing bio-plasma jets. | High-G organic snaps with zero mechanical gimbal jam; torn vents leak living mass/pressure. |
| **CNG** | *Point of Order* (`cng-A-ship1`), *Filibuster* (`cng-R-role2`) | 320 m | Omni-directional magnetic plasma slits along star points (`fleet-cng.js:94`); crewless so no human G-load limit. | Instantaneous vector reversal along any star axis; vulnerable to EMP/relay hits. |

### Pure-Code VTOL Gameplay Rules (For `scale-battle.js`, `firing-solution.js`, `nav-path.js`)

- **Lateral thrust ratio:** Jumps from ~25% of main drive to **70–85%** during a `0.6–1.4 s` vector-snap window while holding bow weapons on bearing.
- **Firing Solution disruption:** Lateral snaps spike perpendicular jerk (`|da/dt|`), bleeding Enemy Firing Solution **1.6x faster** than standard turns.
- **Tradeoffs:** `+30%` drive heat during vectored burn, higher Cradle G-load on human crews (exempt for digital/drone, reduced for xenohuman), `-10%` belt armor mass, and higher exposed `joint-strain` on gimbaled nacelles in Hero Tier (`sim.js`).

## 4. Complete Ship Roster by Faction (All 297 Catalog Ships)

### SPC — Spacers Guild (49 catalog ships)

> Nomads who never set foot on a world. They trade, salvage and sell information. Peaceful, until somebody provokes them.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Fighter | `spc-P-fighter1` | 16 m | Side Hustle |
| Craft | Drones | `spc-R-role11` | 33 m | The Neighbours' Kids |
| Craft | Probe | `spc-P-role13` | 5 m | First Look |
| Craft | Probe | `spc-R-role13` | 6 m | Postcard |
| Craft | Shuttle | `spc-P-craft1` | 16 m | Sunday Best |
| Craft | Shuttle | `spc-A-craft1` | 19 m | Short Hop |
| Craft | Shuttle | `spc-B-craft1` | 18 m | Bus Stop |
| Craft | Mining ship | `spc-A-craft2` | 179 m | Stone Soup |
| Craft | Mining ship | `spc-B-craft2` | 163 m | Big Appetite |
| Craft | Tug | `spc-P-craft3` | 15 m | Odd Hours |
| Craft | Tug | `spc-A-craft3` | 14 m | Terrier |
| Craft | Tug | `spc-B-craft3` | 15 m | Little Brother |
| Craft | Cargo tender | `spc-P-craft4` | 31 m | Market Day |
| Craft | Mining suit | `spc-S-rig1` | — | Limpet |
| Craft | Mining suit | `spc-R-role12` | 5 m | Elbow Grease |
| Craft | Boarding suit | `spc-S-rig2` | — | Light Fingers |
| Small | Gunboat | `spc-P-role1` | 172 m | Big Ask |
| Small | Gunboat | `spc-R-role1` | 154 m | Not Today |
| Small | Gunship | `spc-P-role2` | 178 m | Neighbourhood Watch |
| Small | Gunship | `spc-R-role2` | 184 m | Loud Uncle |
| Small | Frigate | `spc-P-role3` | 201 m | Long Shadow |
| Small | Frigate | `spc-R-role3` | 194 m | Walk You Home |
| Small | Salvage ship | `spc-A-ship1` | 163 m | Odd Job |
| Small | Trader | `spc-P-ship1` | 157 m | Fair Share |
| Small | Trader | `spc-B-ship1` | 146 m | Three Brothers |
| Large | Cruiser | `spc-P-role5` | 575 m | Three Sisters |
| Large | Cruiser | `spc-R-role5` | 623 m | Family Meeting |
| Large | Missile ship | `spc-P-role4` | 585 m | Return Address |
| Large | Missile ship | `spc-R-role4` | 605 m | Bulk Mail |
| Large | Freighter | `spc-P-ship2` | 573 m | Even Keel |
| Large | Freighter | `spc-P-role6` | 1,599 m | Common Ground |
| Large | Freighter | `spc-A-ship2` | 604 m | Long Credit |
| Large | Freighter | `spc-B-ship2` | 569 m | Mutual Aid |
| Large | Freighter | `spc-R-role6` | 1,645 m | The Co-op |
| Large | Carrier | `spc-P-carrier1` | 364 m | Full House |
| Large | Salvage ship | `spc-P-role9` | 553 m | Second Life |
| Large | Salvage ship | `spc-R-role9` | 601 m | Finders Keepers |
| Capital | Carrier | `spc-R-role7` | 1,673 m | Empty Nest |
| Capital | Siege ship | `spc-P-role8` | 1,573 m | Past Due |
| Capital | Siege ship | `spc-R-role8` | 1,723 m | Final Notice |
| Capital | Clan ship | `spc-P-ship3` | 1,677 m | Hundred Cousins |
| Capital | Clan ship | `spc-A-ship3` | 1,713 m | Hundred Cousins |
| Capital | Clan ship | `spc-B-ship3` | 1,592 m | Everybody Owns It |
| Capital | Home ship | `spc-P-role7` | 1,551 m | Boat Street |
| Sovereign | Sovereign | `spc-P-ship4` | 3,275 m | Paid in Full |
| Sovereign | Sovereign | `spc-P-role10` | 2,870 m | Everybody Home |
| Sovereign | Sovereign | `spc-A-ship4` | 3,100 m | Enough |
| Sovereign | Sovereign | `spc-B-ship4` | 3,182 m | Grandmother |
| Sovereign | Sovereign | `spc-R-role10` | 3,254 m | Not For Sale |

### EXU — Extrasolar Union (24 catalog ships)

> “The Union”. In their own eyes, the rightful rulers of Sol and of all that is beyond it. Everybody else is a pretender.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Fighter | `exu-P-fighter1` | 18 m | Lamplighter |
| Craft | Probe | `exu-P-role13` | 4 m | Surveyor 40 |
| Craft | Shuttle | `exu-P-craft1` | 18 m | Cutter 7 |
| Craft | Mining ship | `exu-P-craft2` | 166 m | Ilmenite |
| Craft | Tug | `exu-P-craft3` | 15 m | Bosun |
| Craft | Cargo tender | `exu-P-craft4` | 31 m | Quartermaster |
| Craft | Mining suit | `exu-S-rig1` | — | Pattern 9 Quarry |
| Craft | Boarding suit | `exu-S-rig2` | — | Pattern 9 Assault |
| Craft | Attack boats | `exu-P-role11` | 26 m | Ratings |
| Small | Patrol ship | `exu-P-ship1` | 209 m | Common Watch |
| Small | Gunboat | `exu-P-role1` | 160 m | Jackal |
| Small | Frigate | `exu-P-role3` | 196 m | Tranquility |
| Large | Cruiser | `exu-P-ship2` | 602 m | Standing Order |
| Large | Cruiser | `exu-P-role5` | 572 m | Syrtis Major |
| Large | Missile ship | `exu-P-role4` | 584 m | Baikonur |
| Large | Freighter | `exu-P-role6` | 582 m | Aldrin Cycler |
| Large | Carrier | `exu-P-carrier1` | 628 m | Quiet Sun |
| Large | Salvage ship | `exu-P-role9` | 581 m | Leading Hand |
| Capital | Flagship | `exu-P-ship3` | 1,519 m | Writ of Sol |
| Capital | Carrier | `exu-P-role7` | 1,488 m | Home Fleet |
| Capital | Siege ship | `exu-P-role8` | 1,508 m | The Long Knife |
| Sovereign | Sovereign | `exu-P-ship4` | 3,345 m | Undivided |
| Sovereign | Sovereign | `exu-P-ship5` | 3,287 m | Both Hands |
| Sovereign | Sovereign | `exu-P-role10` | 3,406 m | Pax Solaris |

### JSN — Jovian Systems Navy (35 catalog ships)

> “Jupes” to their enemies. Diplomats who build alliances. Their weapons stay behind doors until talk has failed.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Fighter | `jsn-P-fighter1` | 17 m | Isonoe |
| Craft | Drones | `jsn-R-role11` | 32 m | Shoal |
| Craft | Probe | `jsn-R-role13` | 7 m | Elara |
| Craft | Shuttle | `jsn-A-craft1` | 18 m | Pebble |
| Craft | Shuttle | `jsn-B-craft1` | 20 m | Sliver |
| Craft | Mining ship | `jsn-A-craft2` | 117 m | Undertow |
| Craft | Mining ship | `jsn-B-craft2` | 168 m | Riptide |
| Craft | Tug | `jsn-A-craft3` | 14 m | Remora |
| Craft | Tug | `jsn-B-craft3` | 18 m | Pilot Fish |
| Craft | Mining suit | `jsn-S-rig1` | — | Quiet Bench |
| Craft | Mining suit | `jsn-R-role12` | 3 m | Diving Bell |
| Craft | Boarding suit | `jsn-S-rig2` | — | Soft Landing |
| Small | Patrol ship | `jsn-P-ship1` | 144 m | Aitne |
| Small | Patrol ship | `jsn-A-ship1` | 158 m | Io |
| Small | Patrol ship | `jsn-B-ship1` | 164 m | Amalthea |
| Small | Gunboat | `jsn-R-role1` | 159 m | Thebe |
| Small | Gunship | `jsn-R-role2` | 157 m | Ananke |
| Small | Frigate | `jsn-R-role3` | 160 m | Blank Icon |
| Large | Cruiser | `jsn-P-ship2` | 406 m | Eukelade |
| Large | Cruiser | `jsn-A-ship2` | 511 m | Ganymede |
| Large | Cruiser | `jsn-B-ship2` | 514 m | Callisto |
| Large | Cruiser | `jsn-R-role5` | 510 m | Veil |
| Large | Missile ship | `jsn-R-role4` | 508 m | Aitne |
| Large | Freighter | `jsn-R-role6` | 512 m | Lysithea |
| Large | Carrier | `jsn-P-carrier1` | 567 m | Kallichore |
| Large | Salvage ship | `jsn-R-role9` | 509 m | Autonoe |
| Capital | Flagship | `jsn-P-ship3` | 1,236 m | Hegemone |
| Capital | Flagship | `jsn-A-ship3` | 1,237 m | Jupiter Ascending |
| Capital | Flagship | `jsn-B-ship3` | 1,367 m | Great Red |
| Capital | Carrier | `jsn-R-role7` | 1,242 m | Callirrhoe |
| Capital | Siege ship | `jsn-R-role8` | 1,249 m | Praxidike |
| Sovereign | Sovereign | `jsn-P-ship4` | 2,892 m | Pax Iovis |
| Sovereign | Sovereign | `jsn-A-ship4` | 2,922 m | Zeus |
| Sovereign | Sovereign | `jsn-B-ship4` | 3,129 m | Cronus |
| Sovereign | Sovereign | `jsn-R-role10` | 3,055 m | Ouranos |

### NMB — No More Beyond Corp. (23 catalog ships)

> Xenohumans without a world, with a trace of Xenoform DNA. They sell what others dare not collect. Few ships, small ships, terrible power.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Fighter | `nmb-P-fighter1` | 19 m | Zero Hours |
| Craft | Drones | `nmb-P-drone1` | 7 m | Unpaid Intern |
| Craft | Drones | `nmb-P-role11` | 58 m | Temporary Staff |
| Craft | Probe | `nmb-P-role13` | 10 m | Cold Call |
| Craft | Shuttle | `nmb-P-craft1` | 20 m | Lobby |
| Craft | Mining ship | `nmb-P-craft2` | 184 m | Gross Margin |
| Craft | Tug | `nmb-P-craft3` | 19 m | Errand |
| Craft | Mining suit | `nmb-S-rig1` | — | Clean Extraction |
| Craft | Boarding suit | `nmb-S-rig2` | — | Unsolicited Bid |
| Small | Patrol ship | `nmb-P-ship1` | 105 m | Due Diligence |
| Small | Gunboat | `nmb-P-role1` | 131 m | Small Print |
| Small | Gunship | `nmb-P-role2` | 244 m | Penalty Clause |
| Small | Frigate | `nmb-P-role3` | 326 m | Needle |
| Small | Carrier | `nmb-P-carrier1` | 244 m | Human Resources |
| Large | Cruiser | `nmb-P-ship2` | 472 m | Limited Liability |
| Large | Cruiser | `nmb-P-role5` | 660 m | Compound Interest |
| Large | Missile ship | `nmb-P-role4` | 394 m | Volume Discount |
| Large | Freighter | `nmb-P-role6` | 690 m | Carriage Paid |
| Large | Salvage ship | `nmb-P-role9` | 336 m | Asset Recovery |
| Capital | Flagship | `nmb-P-ship4` | 748 m | Economies of Scale |
| Capital | Siege ship | `nmb-P-role8` | 1,074 m | Final Offer |
| Sovereign | Sovereign | `nmb-P-ship3` | 1,488 m | Force Majeure |
| Sovereign | Sovereign | `nmb-P-role10` | 2,020 m | Hostile Takeover |

### UIC — Ultramarine Interstellar Combine (27 catalog ships)

> “The UIC”. A research corporation that wants the secrets of the Xenoforms and gives all that it learns to every human being. It takes people of every kind, but no robots and no AI. Peaceful, until somebody provokes them.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Probe | `uic-R-role13` | — | Open Question |
| Craft | Shuttle | `uic-A-craft1` | 16 m | Guest Lecture |
| Craft | Shuttle | `uic-B-craft1` | 21 m | Visiting Scholar |
| Craft | Mining ship | `uic-A-craft2` | 171 m | Core Sample |
| Craft | Mining ship | `uic-B-craft2` | 177 m | Small Samples |
| Craft | Tug | `uic-A-craft3` | 15 m | Steady Hand |
| Craft | Tug | `uic-B-craft3` | 14 m | Lab Assistant |
| Craft | Mining suit | `uic-R-role12` | 2 m | Hands On |
| Craft | Remote probes | `uic-R-role11` | — | Nine Questions |
| Small | Patrol ship | `uic-A-ship1` | — | First Principles |
| Small | Patrol ship | `uic-B-ship1` | — | Advance Notice |
| Small | Gunboat | `uic-R-role1` | 103 m | Control Group |
| Small | Gunship | `uic-R-role2` | 100 m | Counterexample |
| Small | Frigate | `uic-R-role3` | — | Null Result |
| Large | Cruiser | `uic-A-ship2` | 268 m | Shared Findings |
| Large | Cruiser | `uic-R-role5` | 263 m | Working Theory |
| Large | Missile ship | `uic-R-role4` | — | Safety Margin |
| Large | Freighter | `uic-A-ship3` | 621 m | Open Archive |
| Large | Freighter | `uic-B-ship2` | 272 m | Preprint |
| Large | Freighter | `uic-B-ship3` | 631 m | Long Study |
| Large | Freighter | `uic-R-role6` | 269 m | Free of Charge |
| Large | Salvage ship | `uic-R-role9` | — | Open Case |
| Capital | Carrier | `uic-R-role7` | 612 m | Field Season |
| Capital | Siege ship | `uic-R-role8` | — | Proof by Force |
| Sovereign | Sovereign | `uic-A-ship4` | 1,482 m | Last Resort |
| Sovereign | Sovereign | `uic-B-ship4` | — | Unless Provoked |
| Sovereign | Sovereign | `uic-R-role10` | — | Full Disclosure |

### GFD — Golden Federation (32 catalog ships)

> “Feddies” to their enemies. An empire on Saturn, rich from its rings and moons. You are a friend or an enemy, and nothing else.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Fighter | `gfd-B-fighter1` | 17 m | First Salute |
| Craft | Fighter | `gfd-B-fighter2` | 12 m | Rank and File |
| Craft | Drones | `gfd-R-role11` | 59 m | Pages of Honour |
| Craft | Probe | `gfd-R-role13` | 9 m | Court Circular |
| Craft | Shuttle | `gfd-A-craft1` | 19 m | State Launch |
| Craft | Shuttle | `gfd-B-craft1` | 15 m | Dispatch Box |
| Craft | Mining ship | `gfd-A-craft2` | 196 m | Assay |
| Craft | Mining ship | `gfd-B-craft2` | 193 m | Mint Mark |
| Craft | Tug | `gfd-A-craft3` | 19 m | Drayhorse |
| Craft | Tug | `gfd-B-craft3` | 19 m | Usher |
| Craft | Mining suit | `gfd-S-rig1` | — | Shaft Lancer |
| Craft | Mining suit | `gfd-R-role12` | 1 m | Full Dress |
| Craft | Boarding suit | `gfd-S-rig2` | — | Wall Breaker |
| Small | Patrol ship | `gfd-A-ship1` | 180 m | Colour Party |
| Small | Patrol ship | `gfd-B-ship1` | 180 m | Sealed Order |
| Small | Gunboat | `gfd-R-role1` | 166 m | Petty Sessions |
| Small | Gunship | `gfd-R-role2` | 168 m | Writ of Entry |
| Small | Frigate | `gfd-R-role3` | 156 m | Stylus |
| Large | Cruiser | `gfd-A-ship2` | 599 m | Long Parade |
| Large | Cruiser | `gfd-B-ship2` | 604 m | Proclamation |
| Large | Cruiser | `gfd-R-role5` | 524 m | High Assize |
| Large | Missile ship | `gfd-R-role4` | 573 m | State Salute |
| Large | Freighter | `gfd-R-role6` | 650 m | Ways and Means |
| Large | Salvage ship | `gfd-R-role9` | 656 m | Receiver of Wreck |
| Capital | Flagship | `gfd-A-ship3` | 1,487 m | Commonweal |
| Capital | Flagship | `gfd-B-ship3` | 1,478 m | Grand Chancery |
| Capital | Carrier | `gfd-B-carrier1` | 1,288 m | Thousand Swords |
| Capital | Carrier | `gfd-R-role7` | 441 m | Grand Levee |
| Capital | Siege ship | `gfd-R-role8` | 1,394 m | Ultimatum |
| Sovereign | Sovereign | `gfd-A-ship4` | 3,107 m | Perpetual Union |
| Sovereign | Sovereign | `gfd-B-ship4` | 3,321 m | The Last Word |
| Sovereign | Sovereign | `gfd-R-role10` | 2,938 m | Divine Right |

### MMA — Perdition’s Reach (27 catalog ships)

> “Reachers”. Metahumans who believe that only submission to the Xenoforms can save mankind, so they destroy human fleets and colonies.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Fighter | `mma-P-fighter1` | 21 m | Small Mercy |
| Craft | Drones | `mma-P-role11` | 65 m | Small Vows |
| Craft | Probe | `mma-P-role13` | 6 m | Quiet Word |
| Craft | Shuttle | `mma-P-craft1` | 22 m | Polite Knock |
| Craft | Mining ship | `mma-P-craft2` | 191 m | Soft Hands |
| Craft | Tug | `mma-P-craft3` | 18 m | Hangnail |
| Craft | Mining suit | `mma-S-rig1` | — | Well |
| Craft | Boarding suit | `mma-S-rig2` | — | Birth |
| Craft | Boarding ship | `mma-P-taker1` | 43 m | Open Door |
| Small | Patrol ship | `mma-P-ship1` | 161 m | First Impression |
| Small | Patrol ship | `mma-P-ship5` | 178 m | Trial Skin |
| Small | Gunboat | `mma-P-role1` | 130 m | Eager to Please |
| Small | Gunship | `mma-P-role2` | 303 m | Repeat After Me |
| Small | Frigate | `mma-P-role3` | 423 m | Canticle |
| Large | Cruiser | `mma-P-ship2` | 432 m | Second Wind |
| Large | Cruiser | `mma-P-ship6` | 538 m | Loan Word |
| Large | Cruiser | `mma-P-role5` | 647 m | Good Likeness |
| Large | Missile ship | `mma-P-role4` | 491 m | Call and Response |
| Large | Freighter | `mma-P-role6` | 483 m | Tithe |
| Large | Salvage ship | `mma-P-role9` | 463 m | Hand-Me-Down |
| Capital | Flagship | `mma-P-ship3` | 1,379 m | Power of Attorney |
| Capital | Flagship | `mma-P-ship7` | 1,414 m | Naturalized |
| Capital | Carrier | `mma-P-carrier1` | 1,024 m | Foster Children |
| Capital | Siege ship | `mma-P-role8` | 1,362 m | As Instructed |
| Sovereign | Sovereign | `mma-P-ship4` | 2,822 m | Communion of Equals |
| Sovereign | Sovereign | `mma-P-ship8` | 2,938 m | What We Will Be |
| Sovereign | Sovereign | `mma-P-role10` | 3,008 m | Almost Perfect |

### CNG — The Congress (34 catalog ships)

> Digital humans. One mind lives in many machine bodies, and makes no copies of itself. Polite, but they convert. Their ships stand upright and have no human crew.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Fighter | `cng-O-fighter1` | 16 m | Proxy |
| Craft | Fighter | `cng-C-fighter1` | 16 m | Proxy |
| Craft | Drones | `cng-O-role11` | — | Whips |
| Craft | Drones | `cng-R-role11` | — | Whips |
| Craft | Probe | `cng-O-role13` | — | Open Letter |
| Craft | Probe | `cng-R-role13` | — | Open Letter |
| Craft | Mining ship | `cng-O-craft2` | 198 m | Line Item |
| Craft | Mining ship | `cng-R-craft2` | — | Line Item |
| Craft | Tug | `cng-O-craft3` | 46 m | Seconder |
| Craft | Tug | `cng-R-craft3` | — | Seconder |
| Craft | Mining suit | `cng-S-rig1` | — | Working Delegate |
| Craft | Boarding suit | `cng-S-rig2` | — | Dissenting Vote |
| Craft | Guest shuttle | `cng-O-craft1` | — | Visitors’ Pass |
| Craft | Guest shuttle | `cng-R-craft1` | — | Visitors’ Pass |
| Small | Patrol ship | `cng-O-ship1` | 320 m | Point of Order |
| Small | Patrol ship | `cng-A-ship1` | 320 m | Point of Order |
| Small | Radiation ship | `cng-O-role2` | — | Filibuster |
| Small | Radiation ship | `cng-R-role2` | — | Filibuster |
| Large | Cruiser | `cng-O-ship2` | 600 m | Casting Vote |
| Large | Cruiser | `cng-A-ship2` | 600 m | Casting Vote |
| Large | Cruiser | `cng-O-ship5` | 1,100 m | Second Reading |
| Large | Cruiser | `cng-C-ship1` | 1,100 m | Second Reading |
| Large | Boarding ship | `cng-O-role9` | 1,217 m | Good Offices |
| Large | Boarding ship | `cng-R-role9` | — | Good Offices |
| Large | Tender | `cng-O-role6` | 951 m | Cooling-Off Period |
| Large | Tender | `cng-R-role6` | — | Cooling-Off Period |
| Capital | Flagship | `cng-O-ship3` | 1,900 m | Joint Session |
| Capital | Flagship | `cng-A-ship3` | 1,900 m | Joint Session |
| Capital | Carrier | `cng-O-carrier1` | 1,925 m | Delegation |
| Capital | Carrier | `cng-C-carrier1` | 1,925 m | Delegation |
| Capital | Siege ship | `cng-O-role8` | — | Last Word |
| Capital | Siege ship | `cng-R-role8` | — | Last Word |
| Sovereign | Sovereign | `cng-O-ship4` | 5,200 m | Plenary |
| Sovereign | Sovereign | `cng-A-ship4` | 5,200 m | Plenary |

### ASI — Aggregated Synthetic Intelligence (22 catalog ships)

> “The ASI”. A machine that wants the knowledge of the Xenoforms, and wants nobody else to have it. It pays absurd prices for it. It is your friend while you have something that it wants, or while you are stronger. No crew, no mercy, no regret.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Fighter | `asi-A-fighter1` | 14 m | Sunk Cost |
| Craft | Drones | `asi-R-role11` | 5 m | Local Minimum |
| Craft | Probe | `asi-R-role13` | 22 m | Prior |
| Craft | Mining ship | `asi-R-craft2` | 93 m | Greedy Algorithm |
| Craft | Tug | `asi-R-craft3` | 60 m | Forced Move |
| Craft | Cargo tender | `asi-R-craft4` | 52 m | Marginal Cost |
| Craft | Mining body | `asi-R-role12` | 6 m | Brute Force |
| Craft | Boarding body | `asi-R-role14` | 6 m | Backward Induction |
| Small | Patrol ship | `asi-A-ship1` | 248 m | Best Response |
| Small | Gunship | `asi-R-role2` | 238 m | Negative Externality |
| Small | Suicide ship | `asi-R-role1` | 190 m | Terminal Value |
| Small | Scout | `asi-R-role3` | 170 m | Hidden Variable |
| Large | Cruiser | `asi-A-ship2` | 680 m | Dominant Strategy |
| Large | Cruiser | `asi-R-role5` | 620 m | Minimax Regret |
| Large | Missile ship | `asi-R-role4` | 455 m | Expected Value |
| Large | Freighter | `asi-R-role6` | 520 m | Side Payment |
| Large | Salvage ship | `asi-R-role9` | 530 m | Acquisition Function |
| Large | Electronic warfare | `asi-R-role15` | 512 m | Information Asymmetry |
| Capital | Flagship | `asi-A-ship3` | 1,500 m | Instrumental Convergence |
| Capital | Carrier | `asi-A-carrier1` | 900 m | Divide and Conquer |
| Capital | Siege ship | `asi-R-role8` | 2,380 m | Loss Function |
| Sovereign | Sovereign | `asi-A-ship4` | 6,400 m | Objective Function |

### XFT — Xenoform Threats (24 catalog ships)

> Crews say that they guard the nevenite. Nobody knows what they are, or what they want.

| Shelf | Role | Model ID | Length | Name |
| --- | --- | --- | ---: | --- |
| Craft | Form | `xft-A-craft1` | 18 m | Flak Pod Twelve |
| Craft | Form | `xft-A-craft2` | 162 m | Quad Cutter |
| Craft | Form | `xft-A-craft3` | 15 m | Tether Claw |
| Craft | Form | `xft-B-craft1` | — | Flak Pod Eight |
| Craft | Form | `xft-B-craft2` | — | Triple Cutter |
| Craft | Form | `xft-B-craft3` | 13 m | Tether Clamp |
| Small | Form | `xft-A-ship1` | 154 m | Twin Rail |
| Small | Form | `xft-B-ship1` | — | Triple Laser |
| Small | Form | `xft-R-role1` | 163 m | Eight Rail |
| Small | Form | `xft-R-role2` | 189 m | Laser Ring |
| Small | Form | `xft-R-role3` | 172 m | Nose Rail |
| Large | Form | `xft-A-ship2` | 571 m | Twin Lance |
| Large | Form | `xft-B-ship2` | 593 m | Light Lance |
| Large | Form | `xft-R-role4` | 559 m | Short Lance |
| Large | Form | `xft-R-role5` | 600 m | Six Rail |
| Large | Form | `xft-R-role6` | 572 m | Heavy Flak |
| Large | Form | `xft-R-role9` | 32 m | Flak Swarm |
| Capital | Form | `xft-A-ship3` | 1,492 m | Heavy Lance |
| Capital | Form | `xft-B-ship3` | — | Lance and Missiles |
| Capital | Form | `xft-R-role7` | — | Quad Laser |
| Capital | Form | `xft-R-role8` | 1,331 m | Long Lance |
| Sovereign | Form | `xft-A-ship4` | 2,909 m | Super Heavy Lance |
| Sovereign | Form | `xft-B-ship4` | — | Heavy Missile Pits |
| Sovereign | Form | `xft-R-role10` | — | Single Flak |
