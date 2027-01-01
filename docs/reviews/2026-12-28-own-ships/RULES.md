# Own ships and own firing solution: the rules before the build (2026-12-28)

The order of the Administrator (2026-12-28, 5:17 AM Central): "you must put your versions of the ships and firing solution up for review." This sheet holds what each version must respect. Nothing is built from it before the answers of the Administrator. Source of every rule: `docs/specs/westerlund-decisions.md` ("line N" below). Antigravity's texts: `SHIP-NOTES.md` and `REPORT.md` on `ag/westerlund-f` (f98a579e). The table below judges its ships **from its text**. Its 15 ship builders came later (f2305064; in the shipyard as `agf-ships.js`); "What the builders add" holds what their code changes. Its four preview pages, with the pictures of its firing screen, are still not in the repository.

Lengths: `lean()` in `new-*.js` and `fleet-*.js`, and `plan-*.js`. A star marks a length that only Antigravity's table gives.

## What holds for every ship

- The bar (line 448): the ships stand on the level of the photoreal fight. Nothing like a toy or a Lego model. The test: a still beside the skies and explosions must not look like a cheaper game.
- Function first (246 to 257): each visible part has a job that one sentence can name. Wedges and triangles, no stack of boxes, few colors, few stripes, few large numbers.
- No bridge as a cab on a roof, in any faction (434). No separate parts at the sides of a Congress ship (398).
- Each weapon has a mouth, and the shot starts there. Two guns can never touch (314).
- Approved ships change only after a before and after picture and a Yes (256).
- Panels and radiators differ for each faction (263). Paint: `Hull paint` (374), with the Union code two times only (375, 456).
- No ship holds a rock with its nose (443). No physical rock breakers: lasers cut, people or machines collect (66).

## The 14 ships

**Two of the 14 are not missing.** *Monitor 31* is an approved Union wedge (261) that went to the archive with its set (444); the one model with this name is `role2` in `roles-exu.js`. The Guild has two miners that were made again after the order about the rock-catching ships: *Stone Soup*, 165 m, and *Big Appetite*, 160 m (`tug-spc.js`). So 12 real gaps stay.

| # | Ship (Antigravity) | Neighbors in the fleet | What the faction look demands | Refused before, for this faction | Where Antigravity's text goes against a rule |
|---|---|---|---|---|---|
| 1 | Union gunship, *Monitor 31*, 165 m | Jackal 160, Tranquility 196, Common Watch 209 | Chisel wedge, thick plate, a gun in the spine, sloped sunk citadel, Union code | A gun on top that looks comical (235); raised cab (434) | The name and the job exist and are approved. It draws another ship under that name: two prongs in place of the three launch steps |
| 2 | Union jammer, *Signal Mast*, 540 m | Syrtis Major 572, Baikonur 584, Standing Order 602 | As 1. No robots, no AI (346), so people work the emitters | Rows of sensors that spin; many antennas (62) | None found in the text |
| 3 | Guild miner, *Paydirt*, 150 m | Stone Soup 165, Big Appetite 160 | Round old bow, charm, patchwork of the family that owns it, no militant look (384) | "stupid" rock-catching ships (443) | The job is filled twice. Cutter booms 30 m ahead of the cabin are right only when they are lasers; the text says "asteroid-cutting forces" |
| 4 | Navy tender, *Silent Watch*, 42 m | Pebble 18, Isonoe 17, Undertow 117, Aitne 144 | Square black monolith, all closed, inside comes out only at work | Boxes with empty squares (Remora on the toy list); dust on the hull (840) | None found. Risk: a plain slab of 42 m is the shape on the toy list |
| 5 | Navy jammer, *Blind Eye*, 479 m | Eukelade 406, Aitne 508, Kallichore 567 | As 4: slabs fused round the long axis (67). Electric strikes are its way to fight (196) | "You wake up unharmed" (1502). It never boards (473) | None in the form. 30 equal horns are a grid of repeated parts, the first fault on the toy list |
| 6 | No More Beyond courier, *Bonded Courier*, 40 m | Errand 19, Zero Hours 19, Gross Margin 184, Due Diligence 105 | Triangle, ceramic scales, iridescent pearl (440), stark lines, aggressive stern (327) | "too unimposing" stern (327) | None found. It is a robot ship: allowed (352), but the game never confirms that No More Beyond uses AI (1244) |
| 7 | UIC fighter, *Peer Guard*, 19 m | None. Lamplighter 18, Isonoe 17, Zero Hours 19 | White, ultramarine, a person on board, no robot, no AI (441) | White smooth boxes with blank strips (Counterexample on the toy list) | None found. The gap is real: every faction gets fighters and a carrier for them (340) |
| 8 | UIC sample tender, *Sample Return*, 36 m | Guest Lecture 16, Steady Hand 15, Core Sample 171 | As 7 | "Drawers of a cabinet" (Free of Charge on the toy list) | Four equal vaults in cages come near that fault |
| 9 | Federation tender, *Privy Purse*, 44 m | State Launch 19, Drayhorse 19, Assay 196 | Dark blade, wedge with its point at mid-height (332), gold only as an accent (380) | "stupid parrotfish": forehead, beak, chin, hump, guns like teeth (328) | "a brow extending the dorsal spine" over the bridge, and a stem that rises: both lead back to the forehead. Seen from the side first |
| 10 | Reach mothership, *First Mother*, 2,758 m | Communion of Equals 2,822, What We Will Be 2,938, Almost Perfect 3,008; city 7,074 | Bone over living tissue over machine (278), no window, no bridge, no crew. Female (1334). New direction: "more gruesome", teeth and mouths, a squid that latches on (931) | Yard like a ribcage (267); skeleton or animal figures (274) | **Too small**, see below. "Full-beam bone rib masses" with valleys between them is close to the refused ribcage. It follows the calm old look and not the gruesome order |
| 11 | Reach feeder, *Wet Nurse*, 58 m | Polite Knock 22, Open Door 43, Soft Hands 191 | As 10 | As 10. "No design goes too far into the cartoonish" (244) | Four sagging sacs inside open rib cages: tissue lies outside of the armor (278), and it is the ribcage again |
| 12 | Congress relay, *Quorum*, 240 m, star and diamond | Point of Order 320, Filibuster 320*, Casting Vote 600 | Stands upright, seamless, hard faces, exactly symmetrical, slits for guns and engines, darker silver (1494) | Dangling parts (398); groups of thin spikes (334); too many stars (413) | **The name is taken**: *Quorum* is the listening device, their kilo structure (836, `kilo-data.js`), and the Navy city is *The Quorum*. The form agrees with the rules |
| 13 | Congress courier, *Heat Ledger*, 34 m | Proxy 16*, Seconder, Visitors' Pass | As 12 | As 12 | None found |
| 14 | ASI folder trap, *Sunk Trap*, 389 m | Expected Value 405, Minimax Regret 577, Best Response 191 | Sliver of black, opens only to kill, no lamp, no window; "just a bit blacker" and not the blackest (454) | Blackest black (453, 454) | It quotes "DEC L408". Line 408 is a **proposal** of the builder, and nobody approved a folder anchor. Four hinged "jaws": a jaw is the picture of the Reach |

### The size of the mothership

Its 2,758 m is shorter than all three Sovereigns of the Reach. That goes against two sentences of the Administrator:

- "they're grown from a literal mothership" (1318): a ship of 3,008 m cannot grow inside a mother of 2,758 m.
- "the motherships grow to the max size a gate allows for travel and once they arrive in a new system they grow further" (1342): the longest ships that travel today are Plenary with 5,205 m and Objective Function with 5,290 m (`intel-hulls.js`; 6,400 m in Antigravity's table). So a mother that has just arrived is at least that long, and a rooted one is longer.

REC, to ask: two states of one body, about 6.5 km on arrival and about 10 km when rooted. The capital of the Reach stays the largest of all. The limit of a gate is a mass (1300), so these lengths are a reading and not a rule.

## What the builders add (read as code, 2026-12-28, 6:20 AM Central)

- *First Mother* grows six ships in three valleys along its flanks, from 158 to 292 m, each at another age: the bone closes from the drive to the bow. **This is the best idea of the 14 ships, and the own version keeps it.** But no Sovereign of 3,008 m fits there, and it has no mouth and no teeth. Its table says 2,400 m, its hull measures 2,758 m.
- *Blind Eye* has 33 equal horns, not 30: six side doors with five each, and three behind the bow door. The dark plates in the trenches are 24 more equal parts.
- *Monitor 31* lies flat, 165 by 22 by 80 m: two prongs, one railgun between them, a citadel that is sunk in the top. It is near to the Jackal, which has two prongs too. The approved Monitor 31 has another outline.
- *Peer Guard* has a real canopy, two shield projectors in the wings and two stun emitters under the chin. Wings with the section of an airplane and air intakes at the roots have no job in space (rule: each visible part has a job).

**The Reach studies.** The review of Antigravity's branch found a Yes of the Administrator on the shipyard for both studies of 2026-12-25, the hand and the belly (marks of 9:52 to 10:00 AM Central). The decisions file does not hold them yet. If that is right, a jaw of ribs is approved for the Reach. Then the refused "yard like a ribcage" speaks only against ribs without a job, and the own mothership should eat with them.

## Side thrusters on seven factions

- What the Administrator did order for all ships: visible attitude jets, plumes and wingtip trails (1769). That is a look and not a new move. The fight session builds it.
- What Antigravity adds is a move: a jump to the side in 0.85 s with the bow held on the target, at 82 % of the main drive.
- Against it: "I want to have the direction a ship faces play a key role" (1109). Hard thrust points the nose along the path, and the player chooses between speed and aim (1124). The last-second dodge "goes away" (1078). A ship that jumps sideways and keeps its bow on the target pays none of that.
- Human crews pay for hard moves (1067). Two factions may be "excessive" in speed and turning, because no human sits inside: The Congress and the Reach (336). For The Congress the thrusters in the edges are an order (1769).
- Pods on outriggers change approved Union and Guild ships, and hang parts at the side.

REC: attitude jets as a look for all; the side jump as a signature of The Congress and the Reach only. The Congress pays in heat (1250), the Reach is hurt after a short time (360).

## The firing screen: what it does now, and what Antigravity adds

Now (`gate.js`, `pass-hud.js`, `volley.js`, `pass.js` at 6e16be26):

- One thin line for each weapon runs round a ring at its own speed. The gate lies at a random place each time. All lines meet only in one of three passes.
- Facing, distance and the crew's skill set how long the moment is and how much it can do. Heat and a crippled or venting enemy change it too.
- Waiting has a price: the gate shrinks by 14 % each time round, and a red line of the enemy comes to shoot first.
- The enemy reads the player: up to 3 steps, one for each round with the same orders and half a step for each pass that the player waits. Red arcs close round the own ship. New orders break them at once.
- All weapons together break the shield or tear off a part.

| Antigravity's idea | New? | Judgement |
|---|---|---|
| Lines at different speeds, random gate, red shot of the enemy, closing arcs | No | In the game. Its report compares with an older state |
| **A lock of the player's own**: 0 to 1, grown by tracking; it makes the window up to 32 % wider and helps to hit a chosen part | **Yes** | The best idea. Today only the enemy learns; the player gets nothing for flying well over several rounds |
| **A line to the point where target and shot meet**, clearer with a better lock | **Yes** | It puts the reason of the window on the ships and not in a meter |
| The lock depends on crossing speed, size, burns, sensors, crew | Partly | Good for realism, but its rules never look at facing. If it replaced the present window, facing would be gone. It must multiply it |
| Emergency burn that throws off the enemy's lock; the crew lies in cradles, so no window opens | Partly | It agrees with "strapped in costs the window" (1209). A second burn hurts crew and hull |
| Words "SOLUTION FOUND", "EVADE ADVISED" | Yes | Words on a warning light. The Administrator asked for no number and no panel on the enemy's read (1809), and for text like people talk (1797) |
| Fighters that screen a ship; many attackers share a lock | Yes | For fleet battles, later |

"Optical Glass" is called approved in its report. No such approval stands in the decisions file; the coordinator asked the Administrator (question 4 of 2026-12-28).

Direction for the own version, open until the answers: the solution is drawn between the two ships. A faint fan of possible courses lies ahead of the enemy. While the player flies steadily and matched, it folds together to one line. When it is one line, the part of the hull where it ends lights up and can be chosen. A hard burn of the enemy, or new orders, opens the fan again. The ring stays for the moment itself, so that hands decide and not a bar.

## The frame for the review

`previews/westerlund/own-ships.html`: each new ship beside Antigravity's and beside ships of today; one sun, one sky, one camera, true scale in metres. Four views: from the side, from the front quarter, near, and as small as in a fight. Seen in real pictures on 2026-12-28 with the ships of today (run 52292255477: all lengths right). Not seen yet: the rows with Antigravity's four ships.

| Row | Ships, the own one on top when it is built |
|---|---|
| Reach | First Mother (Antigravity), Communion of Equals (2,822 m), Second Wind (432 m) |
| UIC | Peer Guard (Antigravity), Lamplighter of the Union, Zero Hours of No More Beyond |
| Navy | Blind Eye (Antigravity), Eukelade |
| Union | Monitor 31 (Antigravity), the approved Monitor 31, Jackal |
