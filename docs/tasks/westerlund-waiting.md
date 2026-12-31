# Westerlund: questions that wait for the Administrator

Since 2026-12-23, about 8:00 AM Central: "I'm unable to review any designs until much later today. please do all work that doesn't require me to examine pictures, visuals, audio until then, and save all questions in a proper handoff for later so nothing is missed."
One row for each question. A row leaves this file when the answer stands in `docs/specs/westerlund-decisions.md`. Nothing here is built before the answer. Since 2026-12-24, 12:45 PM the tab "Pending Approval" (`previews/westerlund/pending.js`) holds the exact words of each open question; the rows here are only the list.

## Pictures

Folder: `previews/westerlund/stills/new/`, on the branch in the row.

| # | Question | Picture, branch | Options (REC first) |
|---|---|---|---|
| 5c | Perdition's Reach: Polite Knock, Quiet Word and Hangnail had three different forms, because the ship built before them changed them. Now each one is always the same, with the full detail | `reach-same.jpg`, claude/westerlund-nmb-yards | Good (REC) · use the simpler form, column 1 or 2 |

## Sounds

| # | Question | Where | Options (REC first) |
|---|---|---|---|
| 6 | Are the new sounds heavy enough? | page, tab Sounds, New beside Old | mark each row Yes, Maybe or No · all good · not enough: use free recordings (about 203 MB, two websites must be allowed) |

## Tests on the Administrator's computers

| # | Question | Where |
|---|---|---|
| 41 | Size of planets in the sky | A as large as on the map, about 5 times true size, so map and sky agree (REC) · B true size, small in the sky |
| 7 | Speed test 5, on the laptop first | the page "Fleet battle speed test"; it takes about 2 to 4 minutes |

## Small, with the present choice

| # | Question | Present choice (REC: keep) |
|---|---|---|
| 8 | Largest fleet of the Reach | 6 ships |
| 9 | Mining page: rating below the text | yes |
| 11 | Price of growth in construction: 10.5 days of industry bring a city from 163 days down to 25 | keep the laws, set the price when the research tree is fixed |

Told, not asked: the first real fight starts at 14.5 km, not at 20 km as the dialog of 6:30 AM said. The win rates in that dialog (a good player about 79 %, auto 26 %) are the measured ones for 14.5 km, so nothing changed.

## The Demiurges (added 2026-12-23)

All first pictures are refused (the Administrator, 2026-12-23: "I don't like any of those Demi previews. be serious."). New pictures follow the direction that the Administrator gave the same day (a giant structure at the home world, ships that recall the Xenoforms, ruins that still work like magic); they come here. The rules, texts and quests stay.

| # | Question | Options, REC first |
|---|---|---|

## Ship builder (added 2026-12-23)

| # | Question | Options, REC first |
|---|---|---|

A yes changes one line of a test: in `yard.test.mjs`, "each limit stops the part that is too much" expects that a second laser on Short Word is stopped by the power. New: without its battery bank the power stops it, with the bank the bridge stops it.

Told, not asked: the stronger particle beam changes the numbers of one test calculated by hand, "the beam goes to the next crew after 200 Gy": the first and second crew each get about 200 Gy, and the third less than 10.

| # | Question | Options, REC first |
|---|---|---|

## Campaigns (added 2026-12-23)

All 9 campaigns and 20 backgrounds are written: 181 missions, 469 choices, about 33,000 words. No screen shows them yet.

| # | Question | Options, REC first |
|---|---|---|
| 20 | Voice of the texts: read one story, `story-uic.js` or `story-mma.js` (they are furthest apart) | A yes, this voice · B what to change |

## Rescue, salvage and leaders (added 2026-12-23)

All of it is built as recommended; an answer changes one value each.

| # | Question | Options, REC first |
|---|---|---|

## Pirates and law (added 2026-12-23)

| # | Question | Options, REC first |
|---|---|---|

## Demiurges (added 2026-12-23)

The Administrator: "keep notes and we can go over all visual questions when prompted". Nobody asks about a picture or a sound before that.

| # | Question | Options, REC first |
|---|---|---|

## Sky (added 2026-12-23)

| # | Question | Options, REC first |
|---|---|---|
| 53 | The Demiurge home world from far (branch claude/westerlund-sky, previews/westerlund/stills/new/sky-hearth.jpg): the ring leans 27 degrees, and its outer side is dark, bare stone with ribs | A as here (REC) · B the outer side is something else (say what) · C the ring lies level |

## Added in the night to 2026-12-24

| # | Question | Options, REC first |
|---|---|---|
| 56 | People of the ship hub: body, walk and hands are good; hair and faces near the camera are the weak part (7 look rounds, 14 reviewers, not passed) | A look at the hub first, then decide about a second hair and face step (REC) · B do that step now |
| 57 | The game page: two buttons, Sound and Music, each with a level, at the bottom left in each view. Also the choice of pieces: map quiet, planning low, fight fast, own pieces for ASI, UIC and Xenoforms (docs/tasks/westerlund-game-sound.md) | A as it is (REC) · B other place or other pieces |
| 58 | The 22 films of mines, neven weapons and anchors: which ones come into the game? Tab Pending Approval, group "Mines and neven weapons"; the films move in the tab Combat. Weak ones say so in their line: living mine l2, wreckage a1, shake them off c2, hanging iron c2, the rack a2 | Yes, Maybe or No for each (REC all Yes, the weak ones get one more look when they are built in the game) |

## Later today or after it: comes from the orders of 2026-12-23, 11:00 (not ready yet)

- Full audit of all models: toys, pointless shapes, doubts, as one list with sheets (docs/reviews/2026-12-23-westerlund-audit.md when it is ready).
- Ten reviewed drafts from the audit (branch claude/westerlund-nmb-yards, ad9e071; the live models are not changed). To say with the sheet: Walk You Home loses the large number and the emblem on one wall; Field Season shows 16 probes and 32 rooms with other work (today 48 probes); number 10 is the weakest draft; The Co-op can be about 3 % slower from far.

**Added 2026-12-23, 1:35 PM (no answer needed now; Antigravity builds the REC)**

| Nr. | Question | Options |
|---|---|---|
| 45 | Nevenite lance: a large ship with one of them wins against each other ship of its size, also against No More Beyond | A keep its force, make it rare and dear, and show it in the forecast (REC) · B make it weaker |
| 46 | Price on the head of the player | A it starts at a middle guilt and grows by 9,000 credits a step (REC, as built) · B sooner and higher |
| 48 | The three real Demiurge ships, bud, iris and knot: do the forms stay? (The names are decided, 2026-12-24.) Pictures on branch claude/westerlund-demiurge, folder previews/westerlund/stills/new: demi-model-bud.jpg, demi-model-iris.jpg, demi-model-knot.jpg | A all stay (REC) · B other forms, the knot first |
| 50 | Without a graphics card, the ships, people, water and clouds of the Demiurge places stand still, so that nothing stops the page | A yes (REC) · B they move, with pauses of seconds |

**Added 2026-12-24 (hexagon charts; no answer needed now)**

| Nr. | Question | Options |
|---|---|---|
| 60 | The ship hexagon in the hub covers the front half of the ship, which goes into the dark there | A make the ship smaller, so that all of it is visible at the left (REC) · B keep it so · C make the hexagon smaller |
| 62 | The six films of violent energy weapons (element `surge`, tab Combat; tab Pending Approval, group "Violent energy weapons"): which ones stay? All six are made again on 2026-12-25: beams on the barrel axis, no streaks. Nobody heard the sound | Yes, Maybe or No for each (REC all Yes) |

**Added 2026-12-24, afternoon**

| Nr. | Question | Options |
|---|---|---|
| 63 | The ship hub, made again after the refusal of the first one (tab, `hub-2`). The Yes of 12:17 PM was given to the old pictures | Yes · Maybe · No |
| 64 | The talks and the main screens in style 3 (tab, `talks-3`, `screens-3`) | Yes · Maybe · No |
| 65 | Told, not asked: fights over a ring are off the tab. In the new pictures the stones lie in one straight line and the ring has hard dashes; that is repaired first, then the question comes back | none |
| 66 | Told, not asked: the films of strikes, anchors and the other neven weapons are off the tab until they are made again (`westerlund-weapon-films.md`). The six films of mines and `neven-a1` are made again and are on the tab | none |
| 67 | Answered 2026-12-24: the station of No More Beyond is A, the tower. Three proposals for the outpost follow (`nmb-outpost`) | Yes · Maybe · No for each |
| 68 | The bridge in the style of each faction (`westerlund-hub-styles.md`): the first three are on the tab (`bridge-nmb`, `bridge-spc`, `bridge-mma`), seven follow | Yes · Maybe · No for each |
| 69 | Films made again, on the tab: `gravity-c1`, `gravity-c2`, `gravity-l1`, `gravity-l2`, `scales-c3`, `guns-c3`, `neven-a1`, `mines-c1`, `mines-c2`, `mines-c3`, `mines-l1`, `mines-l2`, `mines-l3` | Yes · Maybe · No for each |
| 70 | New ships of the Reach, two studies (`reach-hand`, `reach-belly`; docs/reviews/2026-12-25-reach-studies/README.md). REC: the belly first, the hand as the small boarding ship | Yes · Maybe · No for each |
| 71 | The choice for each of the 32 screens (page Westerlund screens): now, FF, FF free or a mix. With it, for the free version: slanted Caslon letters for places and the title; sea words (Cast off, Haul, Make fast) on every screen; on the Xenoform screen only its distance says how near a deal is | Now · FF · Free for each |
| 72 | The new dark look of rooms and people (card `hub-dark`): is this the look for every faction's rooms? | Yes · Maybe · No (REC Yes) |
| 73 | One room in the style of each of the eight other factions (cards `room-gfd`, `room-mma`, `room-cng`, `room-spc`, `room-exu`, `room-jsn`, `room-uic`, `room-asi`) | Yes · Maybe · No for each |
| 74 | Heads or slits for the light guns of 13 ships, so that each beam lies on the line of its barrel in a live fight (cards `guns-cng`, `guns-asi`, `guns-spc`; `guns-nmb` is closed: No on 2026-12-28, and the new hull has no heads; plan `docs/tasks/westerlund-bow.md`) | Yes · Maybe · No for each builder (REC Yes) |
