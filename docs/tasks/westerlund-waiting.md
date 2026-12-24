# Westerlund: questions that wait for the Maintainer

Since 2026-12-23, about 8:00 AM Central: "I'm unable to review any designs until much later today. please do all work that doesn't require me to examine pictures, visuals, audio until then, and save all questions in a proper handoff for later so nothing is missed."
One row for each question. A row leaves this file when the answer stands in `docs/specs/westerlund-decisions.md`. Nothing here is built before the answer.

## Pictures

Folder: `previews/westerlund/stills/new/`, on the branch in the row.

| # | Question | Picture, branch | Options (REC first) |
|---|---|---|---|
| 1 | No More Beyond: form of the stations | `nmb-structures-2.jpg`, claude/westerlund-port | B Work line · A Keep · C Lit street · none |
| 2 | No More Beyond: capital and normal colony | same picture | capital B and colony B · A and A · capital C and colony B · none |
| 3 | Navy fort that evokes Jupiter | `navy-fort-forms-2.jpg`, claude/westerlund-union-roles | B The storm (guns on the back too) · A The belts · C The orbits · none |
| 4 | Golden Federation shipyard, imperial might (more than one is possible) | `yards-round-4.jpg`, claude/westerlund-yards | Fleet Review · Seat of Power · Royal Arsenal · none |
| 5 | Spacers Guild shipyard, ships lie flat (more than one is possible) | same picture | Sunny Side and Shade Tree · Market Street · none |
| 5b | No More Beyond: the new outlines of the medium yard (Work in Progress) and the Sovereign yard (Critical Path); the other three are as approved | `nmb-yards-3.jpg`, claude/loving-turing-ahimfn, and the page | Good · change one (say what) |
| 5c | Perdition's Reach: Polite Knock, Quiet Word and Hangnail had three different forms, because the ship built before them changed them. Now each one is always the same, with the full detail | `reach-same.jpg`, claude/westerlund-nmb-yards | Good (REC) · use the simpler form, column 1 or 2 |
| 5d | Drafts for models that look like toys: 92 ships, stations and robots, a tile wall and the dock hall of the campaign. They are only behind `?draft` | `toy-drafts.jpg`, `audit-drafts-1.jpg` to `-8.jpg`, `scene-drafts.jpg`, and one picture for each in `stills/pending/`, claude/westerlund-nmb-yards | Take all (REC) · take some (say which) · none |
| 5e | Smooth bodies that show no size: four ships and two stations of The Congress, and the three stations of the ASI. The drafts keep the form and the dark skin and add only small seats (The Congress) or finer layers (ASI) | `stills/pending/cng-*.jpg` and `asi-*.jpg`, claude/westerlund-nmb-yards | Take the refinement · keep them smooth, as approved (REC for Upper House and Global Optimum: the change is small) |

## Sounds

| # | Question | Where | Options (REC first) |
|---|---|---|---|
| 6 | Are the new sounds heavy enough? | page, tab Sounds, New beside Old | mark each row Yes, Maybe or No · all good · not enough: use free recordings (about 203 MB, two websites must be allowed) |

## Tests on the Maintainer's computers

| # | Question | Where |
|---|---|---|
| 7 | Speed test 5, on the laptop first | the page "Fleet battle speed test"; it takes about 2 to 4 minutes |

## Small, with the present choice

| # | Question | Present choice (REC: keep) |
|---|---|---|
| 8 | Largest fleet of the Reach | 6 ships |
| 9 | Mining page: rating below the text | yes |
| 10 | Main menus keep moving in the background | yes |
| 11 | Price of growth in construction: 10.5 days of industry bring a city from 163 days down to 25 | keep the laws, set the price when the research tree is fixed |
| 12 | The hunt for Demiurge things: does it end when the player gives the thing to one faction? | yes, and that faction becomes a friend |
| 13 | Can the player retire from a sandbox run before the gate? | yes, but only the gate is the real ending |

Told, not asked: the first real fight starts at 14.5 km, not at 20 km as the dialog of 6:30 AM said. The win rates in that dialog (a good player about 79 %, auto 26 %) are the measured ones for 14.5 km, so nothing changed.

## The Demiurges (added 2026-12-23)

All first pictures are refused (the Maintainer, 2026-12-23: "I don't like any of those Demi previews. be serious."). New pictures follow the direction that the Maintainer gave the same day (a giant structure at the home world, ships that recall the Xenoforms, ruins that still work like magic); they come here. The rules, texts and quests stay.

| # | Question | Options, REC first |
|---|---|---|
| 14 | A broken Demiurge piece on the ship | A gone for good (REC) · B a rare quest repairs it |
| 15 | Name of the gates | A keep Precursor Gates (REC) · B Demiurge Gates |
| 16 | How often a system holds one of their works | A 4 of 10 systems (REC) · B 1 of 10 |

## Ship builder (added 2026-12-23)

| # | Question | Options, REC first |
|---|---|---|
| 17 | May the guns in the builder use the battery when the reactor is too small? | A yes, as the ships of the factions do; the screen shows for how many seconds (REC) · B no, the reactor must carry them, as now |

A yes changes one line of a test: in `yard.test.mjs`, "each limit stops the part that is too much" expects that a second laser on Short Word is stopped by the power. New: without its battery bank the power stops it, with the bank the bridge stops it.

Told, not asked: the stronger particle beam changes the numbers of one test calculated by hand, "the beam goes to the next crew after 200 Gy": the first and second crew each get about 200 Gy, and the third less than 10.

| # | Question | Options, REC first |
|---|---|---|
| 22 | Ten models that look most like a toy: `previews/westerlund/stills/new/toy-list.jpg` on branch claude/westerlund-nmb-yards; before and after: `toy-drafts.jpg` beside it | A change all ten (REC) · B name the ones that stay |

## Campaigns (added 2026-12-23)

All 9 campaigns and 20 backgrounds are written: 181 missions, 469 choices, about 33,000 words. No screen shows them yet.

| # | Question | Options, REC first |
|---|---|---|
| 18 | Tone: some choices kill many civilians, above all in Perdition's Reach (up to 3,000 people) | A as written: the cost is shown, never enjoyed (REC) · B less explicit · C take these choices out of the Reach |
| 19 | Changes of faction in one campaign | A one (REC, tested) · B more than one |
| 20 | Voice of the texts: read one story, `story-uic.js` or `story-mma.js` (they are furthest apart) | A yes, this voice · B what to change |
| 21 | Does the player see before a choice that it counts for leadership? | A no, the new number shows after it, so that people choose the deed (REC) · B yes, before |

## Rescue, salvage and leaders (added 2026-12-23)

All of it is built as recommended; an answer changes one value each.

| # | Question | Options, REC first |
|---|---|---|
| 23 | Rescue by friends: who pays | A friends of No More Beyond pay a small fee, friends of the ASI owe a favor, other friends free (REC) · B all friends free |
| 24 | How heavy a ship can be towed | A up to 3 times the rated mass of the tug (REC) · B 1.5 times · C no limit |
| 25 | Caught by Perdition's Reach after a lost fight | A you fly for them for good, or try a hard break-out (REC) · B always their pilot · C never caught |
| 26 | The small ship after a total loss | A on loan (REC) · B yours |
| 27 | The player as leader of the ASI | A both ends are open: take its place, or stay apart (REC) · B only apart · C only take its place |
| 28 | Treaties with Perdition's Reach | A it signs none, also when you lead it (REC) · B only with The Congress · C free |
| 29 | Fastest way to an office: now 80 to 140 days in the game, 1 to 2 hours of play | A 2 to 3 times longer (REC) · B keep · C decide after playing |
| 30 | Names of the sides inside each faction (Party of Order, The Sword, The Envoys) | A keep for now (REC) · B new names |

## Pirates and law (added 2026-12-23)

| # | Question | Options, REC first |
|---|---|---|
| 31 | The laws: 9 crimes for 9 factions (table in docs/tasks/westerlund-pirates.md, branch claude/westerlund-pirates). Examples: the Golden Federation does not punish holding people, the Spacers Guild does not punish smuggling | A accept as a start (REC) · B go through it row by row |
| 32 | How many pirate ships in one star system | A 0 to 7, as built (REC, "a handful") · B about twice as many · C fewer, a rare event |
| 33 | The player leads pirates | A in the campaign and in the sandbox, and is an outlaw then (REC, as built) · B only in the sandbox, as with faction leaders |
| 35 | Pirates demand "a person": who may go | A only a volunteer, people are never a payment (REC, as built) · B the player can order somebody, with a heavy price in mood, law and standing |

## Demiurges (added 2026-12-23)

The Maintainer: "keep notes and we can go over all visual questions when prompted". Nobody asks about a picture or a sound before that.

| # | Question | Options, REC first |
|---|---|---|
| 34 | The direction of the three ships (branch claude/westerlund-demiurge, previews/westerlund/stills/new/demi-ship-iris.jpg, -bud.jpg, -knot.jpg; soon also a picture of each beside its Xenoform relative) | A all three, the knot repaired first (REC) · B only some · C none |
| 36 | The three ruins (same folder: demi-ruin-well.jpg, a shaft into the sky of a million years ago; demi-ruin-sea.jpg, water falls up into a hanging sea; demi-ruin-bridge.jpg, stone leaves lie down before a walking person) | A all three (REC) · B only some · C none |
| 37 | A faction finds the Demiurge home world before the player | A it waits at the closed gate and wants the keys of the player (REC) · B the game ends for the player · C it goes through and leaves the war |
| 38 | Can a kilo structure also find the keys to the last gate? | A no, only knowledge (REC) · B yes, everything |
| 39 | How often does a faction finish its structure in 20 years without the player? | A a third to a half of the games (REC) · B almost always, a race against time · C almost never |
| 40 | Names: The Crown (Golden Federation), The Due Date (No More Beyond), Open Question (UIC), The Long Watch (Navy), The Meridian (Union), Quorum (The Congress), First Nerve (Reach) | A as here (REC) · B other names |
| 41 | Size of planets in the sky | A as large as on the map, about 5 times true size, so map and sky agree (REC) · B true size, small in the sky |
| 42 | A campaign takes about 400 days, a kilo structure over 1,400. What does the player see of it in a campaign? | A only the building; the sandbox shows the rest · B the structures are years old when a campaign starts, so the player sees first light and leads (REC, in work) · C longer campaigns |
| 43 | May the holder of a gate ask for a toll? (You called gates free on 2026-12-22; later you said factions fight to control them.) | A yes, 1,000 to 6,000 credits (REC, built, one switch) · B no toll, the holder can only close the gate | ANSWERED 2026-12-23: A, and a gate costs no fuel |

## Sky (added 2026-12-23)

| # | Question | Options, REC first |
|---|---|---|
| 53 | The Demiurge home world from far (branch claude/westerlund-sky, previews/westerlund/stills/new/sky-hearth.jpg): the ring leans 27 degrees, and its outer side is dark, bare stone with ribs | A as here (REC) · B the outer side is something else (say what) · C the ring lies level |
| 54 | A fight over a ring (sky-ring-fight.jpg, and all 12 places in sky-pairs-fights.jpg, same branch) | A this look (REC) · B change it (say what) |

## Added in the night to 2026-12-24

| # | Question | Options, REC first |
|---|---|---|
| 55 | New sheet of the No More Beyond stations (commit 1f115f4d, branch claude/westerlund-port). It would replace stations that you approved, so it is not merged | A look at old and new side by side, then decide (REC) · B keep the old ones |
| 56 | People of the ship hub: body, walk and hands are good; hair and faces near the camera are the weak part (7 look rounds, 14 reviewers, not passed) | A look at the hub first, then decide about a second hair and face step (REC) · B do that step now |
| 57 | The game page: two buttons, Sound and Music, each with a level, at the bottom left in each view. Also the choice of pieces: map quiet, planning low, fight fast, own pieces for ASI, UIC and Xenoforms (docs/tasks/westerlund-game-sound.md) | A as it is (REC) · B other place or other pieces |
| 58 | The 22 films of mines, neven weapons and anchors: which ones come into the game? Tab Pending Approval, group "Mines and neven weapons"; the films move in the tab Combat. Weak ones say so in their line: living mine l2, wreckage a1, shake them off c2, hanging iron c2, the rack a2 | Yes, Maybe or No for each (REC all Yes, the weak ones get one more look when they are built in the game) |
| 59 | New alien faction: which of the six directions? Choir, Two bodies, Loom, Lantern, Herd, Deaf stone. The rules of round 4 use one neutral name until the choice | D Lantern (REC: strongest form, and light can be blinded, so people have a way to beat it) · the other five · none |

## Later today or after it: comes from the orders of 2026-12-23, 11:00 (not ready yet)

- Full audit of all models: toys, pointless shapes, doubts, as one list with sheets (docs/reviews/2026-12-23-westerlund-audit.md when it is ready).
- Kilo structures: forms for seven factions, table and pictures: docs/tasks/westerlund-kilo-forms.md and stills/new/kilo-*.jpg on branch claude/westerlund-congress-stations. A last round of work on the seven recommended ones runs; two forms were refused by the reviewer and are off the sheet.
- One interface: three proposals on the same five screens; a living negotiation for each faction.
- Ten reviewed drafts from the audit (branch claude/westerlund-nmb-yards, ad9e071; the live models are not changed). To say with the sheet: Walk You Home loses the large number and the emblem on one wall; Field Season shows 16 probes and 32 rooms with other work (today 48 probes); number 10 is the weakest draft; The Co-op can be about 3 % slower from far.
- The hub of the ship, first head: previews/westerlund/hub.html on branch claude/westerlund-hub, pictures stills/hub2-*.jpg (three rooms cut open, people at work, a person moves by drag).
- The interface: previews/westerlund/one.html on branch claude/westerlund-interface (One line, The sill, In the place; ten peoples to talk with).
- The battlefields in rings and rocks: stills/new/field-ring-ice.jpg, field-ring-rust.jpg, field-ring-game.jpg.

**Added 2026-12-23, 1:35 PM (no answer needed now; Antigravity builds the REC)**

| Nr. | Question | Options |
|---|---|---|
| 44 | May a faction end for good in the great war? | A yes, but seldom, and never the one of the player's story (REC) · B no, it always comes back · C yes, as the war goes |
| 45 | Nevenite lance: a large ship with one of them wins against each other ship of its size, also against No More Beyond | A keep its force, make it rare and dear, and show it in the forecast (REC) · B make it weaker |
| 46 | Price on the head of the player | A it starts at a middle guilt and grows by 9,000 credits a step (REC, as built) · B sooner and higher |
| 47 | Home world of the Demiurges: with or without leaves beside the ring | A the ring alone, as you said (REC) · B with leaves |
| 48 | The three real Demiurge ships, "Unopened" (bud), "Slow Noon" (iris), "Without End" (knot): do the names and the forms stay? Pictures on branch claude/westerlund-demiurge, folder previews/westerlund/stills/new: demi-model-bud.jpg, demi-model-iris.jpg, demi-model-knot.jpg | A all stay (REC) · B other names · C other forms, the knot first |
| 49 | The three real ruins: well, hanging sea, bridge. Same folder: demi-ruin-well.jpg, demi-ruin-sea.jpg, demi-ruin-bridge.jpg | A all stay (REC) · B only the well · C new ones |
| 50 | Without a graphics card, the ships, people, water and clouds of the Demiurge places stand still, so that nothing stops the page | A yes (REC) · B they move, with pauses of seconds |
| 51 | Fight of two ships: a beam that a shield stops now ends inside the shield, short of the part. With 3 or more ships it ends on the shield and lights it. Picture, off and on: branch claude/westerlund-quality, previews/westerlund/stills/new/beam-two-ships.jpg | A the same for two ships (REC) · B leave it |
| 52 | Two approved scenes changed because all stones now come from one maker: wild-l2 (far fewer stones) and wild-a3 (other stones). Branch claude/westerlund-sky, 3cfb4529, files previews/westerlund/stills/wild-l2.jpg and wild-a3.jpg | A keep the new stones (REC) · B the old stones for these two |

**Added 2026-12-24 (hexagon charts; no answer needed now)**

| Nr. | Question | Options |
|---|---|---|
| 60 | The ship hexagon in the hub covers the front half of the ship, which goes into the dark there | A make the ship smaller, so that all of it is visible at the left (REC) · B keep it so · C make the hexagon smaller |
| 61 | The hexagon of the enemy says "not known" for food, fuel, mood and loyalty, because the world has no such numbers for other ships | A keep it so until the ships of others have stores (REC) · B leave these axes out |
| 62 | The six films of violent energy weapons (element `surge`, tab Combat; tab Pending Approval, group "Violent energy weapons"): which ones stay? Weak points: c3 is the least special shot; the light on the c1 mouth and the a1 gun is a little blotchy; nobody heard the sound | Yes, Maybe or No for each (REC all Yes) |
