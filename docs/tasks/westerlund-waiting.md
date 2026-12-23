# Westerlund: questions that wait for the Maintainer

Since 2026-12-23, about 8:00 AM Central: "I'm unable to review any designs until much later today. please do all work that doesn't require me to examine pictures, visuals, audio until then, and save all questions in a proper handoff for later so nothing is missed."
One row for each question. A row leaves this file when the answer stands in `docs/specs/westerlund-decisions.md`. Nothing here is built before the answer.

## Pictures

Folder: `previews/westerlund/stills/new/`, on the branch in the row.

| # | Question | Picture, branch | Options (REC first) |
|---|---|---|---|
| 1 | No More Beyond: form of the stations | `nmb-structures-2.jpg`, claude/westerlund-port | C Lit street · A Keep · B Work line · none |
| 2 | No More Beyond: capital and normal colony | same picture | capital B and colony B · A and A · capital C and colony B · none |
| 3 | Navy fort that evokes Jupiter | `navy-fort-forms-2.jpg`, claude/westerlund-union-roles | B The storm (guns on the back too) · A The belts · C The orbits · none |
| 4 | Golden Federation shipyard, imperial might (more than one is possible) | `yards-round-4.jpg`, claude/westerlund-yards | Fleet Review · Seat of Power · Royal Arsenal · none |
| 5 | Spacers Guild shipyard, ships lie flat (more than one is possible) | same picture | Sunny Side and Shade Tree · Market Street · none |
| 5b | No More Beyond: the new outlines of the medium yard (Work in Progress) and the Sovereign yard (Critical Path); the other three are as approved | `nmb-yards-3.jpg`, claude/loving-turing-ahimfn, and the page | Good · change one (say what) |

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

## Rescue and towing (session of claude/westerlund-rescue)

| # | Question | Options (REC first; it is built so now) |
|---|---|---|
| 14 | Does each friend come free? The proposal of 2026-12-23 says yes, but No More Beyond wants only credits and the ASI always wants something | A friend of No More Beyond pays a small fee, a friend of the ASI owes a favor · all friends come free |
| 15 | How heavy may a tow be? The ship builder stops at 1.5 times the lift of the Folder engines; then a ship cannot tow an equal one | Together up to 3 times what the ship is rated for · 1.5 times · no limit, only slow and expensive |
| 16 | The Reach catches the player | The player chooses: a pilot of the Reach for good, or a break-out with a month in bed · always a pilot · it never catches the player |
| 17 | The small ship after a loss | On loan: it cannot be sold, and each loss means more days of work · it belongs to the player |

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

## Campaigns (added 2026-12-23)

All 9 campaigns and 20 backgrounds are written: 181 missions, 469 choices, about 33,000 words. No screen shows them yet.

| # | Question | Options, REC first |
|---|---|---|
| 18 | Tone: some choices kill many civilians, above all in Perdition's Reach (up to 3,000 people) | A as written: the cost is shown, never enjoyed (REC) · B less explicit · C take these choices out of the Reach |
| 19 | Changes of faction in one campaign | A one (REC, tested) · B more than one |
| 20 | Voice of the texts: read one story, `story-uic.js` or `story-mma.js` (they are furthest apart) | A yes, this voice · B what to change |
| 21 | Does the player see before a choice that it counts for leadership? | A no, the new number shows after it, so that people choose the deed (REC) · B yes, before |

Answered here first if it comes sooner: are gates the only way between star systems (A, REC), or is there also a very slow and costly way around (B)?
