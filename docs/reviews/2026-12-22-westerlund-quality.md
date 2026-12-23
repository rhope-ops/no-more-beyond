# Westerlund batch: quality report (2026-12-22)

Head of the batch: `c14dde2` (PR #149). Independent review: two fresh read-only reviewers. No code of the batch was changed here.

## Full lane (`scripts/check.sh`)

| Failure | Cause | Owner |
|---|---|---|
| `build.test.mjs` "the numbers by hand" | plate of Way Post is 23,020,804 kg, the test expects 23,300,000 | Construction simulation |
| `build.test.mjs` "nobody can order a capital" | `S.ok` is false | Construction simulation |
| `build.test.mjs` "nevenite" | reads `mods` of undefined | Construction simulation |
| `tags.test.mjs` "content.js was written from the present models" | a model changed; run `node tag-models.mjs <three folder>` | Quests, tags |
| `tags.test.mjs` "2,000 systems" | `plenty-left` fits 16 of 2,000 systems | Quests, tags |

165 of 170 tests pass. In one run, `code_standard_strict` and `build_site` self-tests also failed under machine load; both pass alone. No sixth test failure was seen. The `checks` run on PR #149 fails; `browser` passes.

## Review findings (most severe first)

Paths are in `previews/westerlund/`.

| # | Level | Where | What the user sees | Exact fix | Proof |
|---|---|---|---|---|---|
| 1 | MAJOR | `show-field.js:145` `act()` | Enter on the focused "See it again" starts a new fight; replay and result are lost | before the done-mode test: `if ((key === 'Enter' \|\| key === ' ') && this.mode === 'done' && document.activeElement?.dataset?.act) return false;` | headless Chromium |
| 2 | MAJOR | `show.js` `tick()` | a paused fight does not redraw after keys; Enter looks frozen | in `Show.one`, after `this.view = v`: `v.changed = () => { this.dirty = true; };` and call it at the end of `Fight.act()` | headless Chromium (reduced motion: code trace only) |
| 3 | MINOR | `dock-cng.js:89` `close()` | each visit to a Congress port leaks geometry and keeps models held | after the `!this.g` test: `for (const s of this.seats) s.v?.free(); this.van?.v.free();` | geometries 129, 136, 143, 150 |
| 4 | MINOR | `app.js:268` `suit()` | the new suits `rig1`, `rig2` can be shot | `/^(role12\|rig\d)$/.test(item()?.key \|\| '')` | code trace |
| 5 | MINOR | `app.js:249` `shelves()` | keyboard focus is lost after a size or type choice | note the focused button's parent id and index; focus it again after `replaceChildren` | headless Chromium |
| 6 | MINOR | `app.js:67` `paint()` | "N new" on size and type buttons is stale after a pick | update those counts in `paint()` | code trace |
| 7 | MINOR | `show-sound.js` `Sound.get()` | one failed load mutes that sound until reload | rejection handler: `() => { this.files.delete(f); }` | code trace |
| 8 | MINOR | `show-field.js` `step()` | "Replay" does not restart "The fight" | `if (jump < 0) { this.begin(); this.plan(); }` | code trace |

Checked, nothing found: every model pick key on main still exists with the same name; no `el-*` key changed design; 40 fast tab switches; own-weapon fire keeps geometry and texture counts stable. Not checked: `music-*` and `sfx-*` identity (audio is not in git), audio playback, a real graphics card, a long sweep of every ship view.

## Repaired here

- `CODEMAP.md`: names every file of the preview.
- `docs/status/westerlund.md`: stale lines on tests, battle and tags.
- Links: `python3 tools/check.py --lint` passes.

Not repaired: `python3 scripts/bloat_check.py` reports `duplicates` and `big files` over budget (a report, not a gate of the lane). No file was called unused or deleted.

## Draw calls and triangles

Each catalog entry alone, one pass, no shadows, no culling (headless Chromium, 2026-12-22). Shadows and glow in the page add more. Budget: 150 for a ship, 250 for a structure. 347 entries, 13 ships over, 0 structures over.

| faction | set | model | size | type | name | draws | triangles | budget |
|---|---|---|---|---|---|---|---|---|
| spc | P | fighter1 | Craft | Fighter | Side Hustle | 6 | 4656 | 150 |
| spc | R | role11 | Craft | Drones | The Neighbours' Kids | 19 | 60032 | 150 |
| spc | R | role13 | Craft | Probe | Postcard | 4 | 30992 | 150 |
| spc | A | craft1 | Craft | Shuttle | Short Hop | 8 | 57752 | 150 |
| spc | B | craft1 | Craft | Shuttle | Bus Stop | 7 | 47416 | 150 |
| spc | A | craft2 | Craft | Mining ship | Stone Soup | 32 | 250032 | 150 |
| spc | B | craft2 | Craft | Mining ship | Big Appetite | 33 | 269500 | 150 |
| spc | A | craft3 | Craft | Tug | Terrier | 11 | 37424 | 150 |
| spc | B | craft3 | Craft | Tug | Little Brother | 11 | 20792 | 150 |
| spc | S | rig1 | Craft | Mining suit | Limpet | 3 | 23612 | 150 |
| spc | R | role12 | Craft | Mining suit | Elbow Grease | 7 | 61428 | 150 |
| spc | S | rig2 | Craft | Boarding suit | Light Fingers | 3 | 23988 | 150 |
| spc | R | role1 | Small | Gunboat | Not Today | 17 | 140220 | 150 |
| spc | R | role2 | Small | Gunship | Loud Uncle | 34 | 554352 | 150 |
| spc | R | role3 | Small | Frigate | Walk You Home | 31 | 278148 | 150 |
| spc | A | ship1 | Small | Salvage ship | Odd Job | 23 | 196016 | 150 |
| spc | P | ship1 | Small | Trader | Fair Share | 29 | 178774 | 150 |
| spc | B | ship1 | Small | Trader | Three Brothers | 22 | 139808 | 150 |
| spc | R | role5 | Large | Cruiser | Family Meeting | 48 | 717362 | 150 |
| spc | R | role4 | Large | Missile ship | Bulk Mail | 47 | 780316 | 150 |
| spc | P | ship2 | Large | Freighter | Long Credit | 82 | 613154 | 150 |
| spc | A | ship2 | Large | Freighter | Long Credit | 42 | 377226 | 150 |
| spc | B | ship2 | Large | Freighter | Mutual Aid | 45 | 479768 | 150 |
| spc | R | role6 | Large | Freighter | The Co-op | 86 | 790620 | 150 |
| spc | P | carrier1 | Large | Carrier | Full House | 47 | 533500 | 150 |
| spc | R | role9 | Large | Salvage ship | Finders Keepers | 57 | 568862 | 150 |
| spc | R | role7 | Capital | Carrier | Empty Nest | 43 | 861986 | 150 |
| spc | R | role8 | Capital | Siege ship | Final Notice | 36 | 694028 | 150 |
| spc | P | ship3 | Capital | Clan ship | Hundred Cousins | 58 | 782488 | 150 |
| spc | A | ship3 | Capital | Clan ship | Hundred Cousins | 70 | 1115758 | 150 |
| spc | B | ship3 | Capital | Clan ship | Everybody Owns It | 59 | 1257112 | 150 |
| spc | P | ship4 | Sovereign | Sovereign | Enough | 81 | 559364 | 150 |
| spc | A | ship4 | Sovereign | Sovereign | Enough | 84 | 1673112 | 150 |
| spc | B | ship4 | Sovereign | Sovereign | Grandmother | 116 | 762276 | 150 |
| spc | R | role10 | Sovereign | Sovereign | Not For Sale | 120 | 1774320 | 150 |
| spc | A | station1 | Small | Outpost | Way Post | 19 | 206824 | 250 |
| spc | B | station1 | Small | Outpost | Breakwater | 15 | 267700 | 250 |
| spc | A | station2 | Medium | Base | Tally | 27 | 504704 | 250 |
| spc | B | station2 | Medium | Base | Harbour Wall | 27 | 632336 | 250 |
| spc | A | station3 | Large | City | Commons | 29 | 1204984 | 250 |
| spc | B | station3 | Large | City | Drift | 11 | 997144 | 250 |
| spc | K | colony1 | Huge | Capital colony | The Gathering | 193 | 785602 | 250 |
| spc | K | colony2 | Huge | Colony | Slow Water | 33 | 348642 | 250 |
| spc | K | colony3 | Huge | Colony under construction | Seedling | 22 | 200200 | 250 |
| exu | P | fighter1 | Craft | Fighter | Lamplighter | 5 | 7900 | 150 |
| exu | R | role11 | Craft | Drones | Ratings | 17 | 68768 | 150 |
| exu | P | role13 | Craft | Probe | Surveyor 40 | 4 | 6464 | 150 |
| exu | R | role13 | Craft | Probe | Surveyor 40 | 4 | 15040 | 150 |
| exu | P | craft1 | Craft | Shuttle | Cutter 7 | 9 | 13032 | 150 |
| exu | A | craft1 | Craft | Shuttle | Cutter 7 | 11 | 14960 | 150 |
| exu | B | craft1 | Craft | Shuttle | Swallow | 8 | 32864 | 150 |
| exu | A | craft2 | Craft | Mining ship | Ilmenite | 25 | 198498 | 150 |
| exu | B | craft2 | Craft | Mining ship | Regolith | 34 | 222034 | 150 |
| exu | P | craft3 | Craft | Tug | Bosun | 11 | 9376 | 150 |
| exu | A | craft3 | Craft | Tug | Bosun | 23 | 18936 | 150 |
| exu | B | craft3 | Craft | Tug | Sherpa | 11 | 11096 | 150 |
| exu | P | craft4 | Craft | Cargo tender | Quartermaster | 16 | 17640 | 150 |
| exu | S | rig1 | Craft | Mining suit | Pattern 9 Quarry | 3 | 16760 | 150 |
| exu | R | role12 | Craft | Mining suit | Pattern 8 | 9 | 44420 | 150 |
| exu | S | rig2 | Craft | Boarding suit | Pattern 9 Assault | 3 | 19784 | 150 |
| exu | P | role11 | Craft | Attack boats | Ratings | 31 | 71456 | 150 |
| exu | A | ship1 | Small | Patrol ship | Picket 14 | 25 | 126168 | 150 |
| exu | B | ship1 | Small | Patrol ship | Lunar Mail | 16 | 93218 | 150 |
| exu | P | role1 | Small | Gunboat | Jackal | 28 | 114786 | 150 |
| exu | R | role1 | Small | Gunboat | Jackal | 28 | 113136 | 150 |
| exu | R | role2 | Small | Gunship | Monitor 31 | 36 | 195042 | 150 |
| exu | P | role3 | Small | Frigate | Tranquility | 33 | 114454 | 150 |
| exu | R | role3 | Small | Frigate | Tranquility | 25 | 143008 | 150 |
| exu | P | role5 | Large | Cruiser | Syrtis Major | 48 | 496898 | 150 |
| exu | A | ship2 | Large | Cruiser | Resolution | 45 | 455134 | 150 |
| exu | B | ship2 | Large | Cruiser | Tharsis | 33 | 478660 | 150 |
| exu | R | role5 | Large | Cruiser | Syrtis Major | 59 | 577280 | 150 |
| exu | P | role4 | Large | Missile ship | Baikonur | 43 | 411276 | 150 |
| exu | R | role4 | Large | Missile ship | Baikonur | 39 | 872132 | 150 |
| exu | P | role6 | Large | Freighter | Aldrin Cycler | 59 | 436028 | 150 |
| exu | R | role6 | Large | Freighter | Aldrin Cycler | 61 | 503818 | 150 |
| exu | P | role9 | Large | Salvage ship | Leading Hand | 53 | 535656 | 150 |
| exu | R | role9 | Large | Salvage ship | Leading Hand | 55 | 652716 | 150 |
| exu | B | ship3 | Capital | Flagship | Concord | 65 | 995448 | 150 |
| exu | P | role7 | Capital | Carrier | Home Fleet | 59 | 553450 | 150 |
| exu | A | ship3 | Capital | Carrier | Inner Planets | 71 | 979448 | 150 |
| exu | R | role7 | Capital | Carrier | Home Fleet | 57 | 786054 | 150 |
| exu | P | role8 | Capital | Siege ship | The Long Knife | 67 | 509394 | 150 |
| exu | C | ship3 | Capital | Siege ship | Meridian Line | 34 | 295156 | 150 |
| exu | R | role8 | Capital | Siege ship | The Long Knife | 76 | 684684 | 150 |
| exu | P | role10 | Sovereign | Sovereign | Pax Solaris | 164 | 754762 | OVER 150 |
| exu | A | ship4 | Sovereign | Sovereign | Sol Invictus | 91 | 1046848 | 150 |
| exu | B | ship4 | Sovereign | Sovereign | First Light | 139 | 1238240 | 150 |
| exu | R | role10 | Sovereign | Sovereign | Pax Solaris | 188 | 1223836 | OVER 150 |
| exu | A | station1 | Small | Outpost | Customs Post | 21 | 136304 | 250 |
| exu | B | station1 | Small | Outpost | Relay Nine | 7 | 162080 | 250 |
| exu | A | station2 | Medium | Base | Phobos Yard | 31 | 263900 | 250 |
| exu | B | station2 | Medium | Base | Clavius Wheel | 19 | 304816 | 250 |
| exu | D | def1 | Medium | Defense | Right of Reply | 27 | 77244 | 250 |
| exu | A | station3 | Large | City | Four Flags | 55 | 511048 | 250 |
| exu | B | station3 | Large | City | Tereshkova | 25 | 487168 | 250 |
| exu | Y | yard3 | Large | Shipyard | The Long Quay | 32 | 838057 | 250 |
| exu | K | colony1 | Huge | Capital colony | Two Rivers | 26 | 564512 | 250 |
| exu | K | colony2 | Huge | Colony | Line of Four | 75 | 241040 | 250 |
| exu | K | colony3 | Huge | Colony under construction | Yard Nine | 7 | 194390 | 250 |
| jsn | P | fighter1 | Craft | Fighter | Isonoe | 5 | 5392 | 150 |
| jsn | R | role11 | Craft | Drones | Shoal | 85 | 12960 | 150 |
| jsn | R | role13 | Craft | Probe | Elara | 23 | 5808 | 150 |
| jsn | A | craft1 | Craft | Shuttle | Pebble | 15 | 6512 | 150 |
| jsn | B | craft1 | Craft | Shuttle | Sliver | 14 | 5544 | 150 |
| jsn | A | craft2 | Craft | Mining ship | Undertow | 57 | 136056 | 150 |
| jsn | B | craft2 | Craft | Mining ship | Riptide | 44 | 78592 | 150 |
| jsn | A | craft3 | Craft | Tug | Remora | 27 | 15576 | 150 |
| jsn | B | craft3 | Craft | Tug | Pilot Fish | 11 | 4960 | 150 |
| jsn | S | rig1 | Craft | Mining suit | Quiet Bench | 39 | 9608 | 150 |
| jsn | R | role12 | Craft | Mining suit | Diving Bell | 15 | 27456 | 150 |
| jsn | S | rig2 | Craft | Boarding suit | Soft Landing | 35 | 10272 | 150 |
| jsn | P | ship1 | Small | Patrol ship | Aitne | 89 | 42256 | 150 |
| jsn | A | ship1 | Small | Patrol ship | Io | 51 | 60466 | 150 |
| jsn | B | ship1 | Small | Patrol ship | Amalthea | 33 | 42934 | 150 |
| jsn | R | role1 | Small | Gunboat | Thebe | 77 | 71968 | 150 |
| jsn | R | role2 | Small | Gunship | Ananke | 103 | 80508 | 150 |
| jsn | R | role3 | Small | Frigate | Blank Icon | 56 | 68592 | 150 |
| jsn | P | ship2 | Large | Cruiser | Eukelade | 237 | 243184 | OVER 150 |
| jsn | A | ship2 | Large | Cruiser | Ganymede | 103 | 228708 | 150 |
| jsn | B | ship2 | Large | Cruiser | Callisto | 97 | 188064 | 150 |
| jsn | R | role5 | Large | Cruiser | Veil | 104 | 282440 | 150 |
| jsn | R | role4 | Large | Missile ship | Aitne | 129 | 456676 | 150 |
| jsn | R | role6 | Large | Freighter | Lysithea | 104 | 697136 | 150 |
| jsn | P | carrier1 | Large | Carrier | Kallichore | 451 | 479648 | OVER 150 |
| jsn | R | role9 | Large | Salvage ship | Autonoe | 113 | 398202 | 150 |
| jsn | P | ship3 | Capital | Flagship | Hegemone | 387 | 306368 | OVER 150 |
| jsn | A | ship3 | Capital | Flagship | Jupiter Ascending | 443 | 449474 | OVER 150 |
| jsn | B | ship3 | Capital | Flagship | Great Red | 127 | 213702 | 150 |
| jsn | R | role7 | Capital | Carrier | Callirrhoe | 207 | 481376 | OVER 150 |
| jsn | R | role8 | Capital | Siege ship | Praxidike | 286 | 270072 | OVER 150 |
| jsn | P | ship4 | Sovereign | Sovereign | Pax Iovis | 657 | 537152 | OVER 150 |
| jsn | A | ship4 | Sovereign | Sovereign | Zeus | 713 | 621736 | OVER 150 |
| jsn | B | ship4 | Sovereign | Sovereign | Cronus | 266 | 338000 | OVER 150 |
| jsn | R | role10 | Sovereign | Sovereign | Ouranos | 546 | 550800 | OVER 150 |
| jsn | A | station1 | Small | Outpost | Listening Stone | 49 | 35736 | 250 |
| jsn | B | station1 | Small | Outpost | Buoy Zero | 21 | 33840 | 250 |
| jsn | A | station2 | Medium | Base | Europa Gate | 69 | 142016 | 250 |
| jsn | B | station2 | Medium | Base | Himalia Station | 69 | 59840 | 250 |
| jsn | D | def1 | Medium | Defense | Light Sleeper | 145 | 47744 | 250 |
| jsn | A | station3 | Large | City | The Quorum | 37 | 147664 | 250 |
| jsn | B | station3 | Large | City | Metis Crown | 39 | 182176 | 250 |
| jsn | K | colony1 | Huge | Capital colony | The Long Table | 11 | 64476 | 250 |
| jsn | K | colony2 | Huge | Colony | Still Water | 17 | 47792 | 250 |
| jsn | K | colony3 | Huge | Colony under construction | Not Yet Named | 9 | 44422 | 250 |
| nmb | P | fighter1 | Craft | Fighter | Zero Hours | 4 | 5036 | 150 |
| nmb | P | drone1 | Craft | Drones | Unpaid Intern | 4 | 976 | 150 |
| nmb | R | role11 | Craft | Drones | Temporary Staff | 28 | 26856 | 150 |
| nmb | R | role13 | Craft | Probe | Cold Call | 4 | 8760 | 150 |
| nmb | A | craft1 | Craft | Shuttle | Lobby | 9 | 13592 | 150 |
| nmb | B | craft1 | Craft | Shuttle | Business Class | 7 | 28080 | 150 |
| nmb | A | craft2 | Craft | Mining ship | Gross Margin | 25 | 182030 | 150 |
| nmb | B | craft2 | Craft | Mining ship | Net Extraction | 29 | 234824 | 150 |
| nmb | A | craft3 | Craft | Tug | Errand | 7 | 15144 | 150 |
| nmb | B | craft3 | Craft | Tug | Retainer | 11 | 9112 | 150 |
| nmb | S | rig1 | Craft | Mining suit | Clean Extraction | 3 | 22168 | 150 |
| nmb | R | role12 | Craft | Mining suit | Overtime | 9 | 23696 | 150 |
| nmb | S | rig2 | Craft | Boarding suit | Hostile Takeover | 3 | 23496 | 150 |
| nmb | P | ship1 | Small | Patrol ship | Due Diligence | 12 | 58744 | 150 |
| nmb | A | ship1 | Small | Patrol ship | Due Diligence | 15 | 65794 | 150 |
| nmb | B | ship1 | Small | Patrol ship | Advance Notice | 13 | 86176 | 150 |
| nmb | R | role1 | Small | Gunboat | Small Print | 23 | 84484 | 150 |
| nmb | R | role2 | Small | Gunship | Penalty Clause | 27 | 79436 | 150 |
| nmb | R | role3 | Small | Frigate | Needle | 15 | 71140 | 150 |
| nmb | P | carrier1 | Small | Carrier | Human Resources | 54 | 323484 | 150 |
| nmb | P | ship2 | Large | Cruiser | Limited Liability | 38 | 243668 | 150 |
| nmb | A | ship2 | Large | Cruiser | Limited Liability | 29 | 295236 | 150 |
| nmb | R | role5 | Large | Cruiser | Compound Interest | 35 | 335650 | 150 |
| nmb | R | role4 | Large | Missile ship | Volume Discount | 36 | 489818 | 150 |
| nmb | A | ship3 | Large | Freighter | Economies of Scale | 57 | 687902 | 150 |
| nmb | B | ship2 | Large | Freighter | Forward Contract | 25 | 263136 | 150 |
| nmb | B | ship3 | Large | Freighter | Long Position | 47 | 672424 | 150 |
| nmb | R | role6 | Large | Freighter | Carriage Paid | 39 | 366686 | 150 |
| nmb | R | role9 | Large | Salvage ship | Asset Recovery | 35 | 311588 | 150 |
| nmb | P | ship4 | Capital | Flagship | Economies of Scale | 58 | 523564 | 150 |
| nmb | R | role7 | Capital | Carrier | Outsourcing | 47 | 797432 | 150 |
| nmb | R | role8 | Capital | Siege ship | Final Offer | 50 | 524196 | 150 |
| nmb | P | ship3 | Sovereign | Sovereign | Force Majeure | 60 | 436856 | 150 |
| nmb | A | ship4 | Sovereign | Sovereign | Force Majeure | 71 | 868568 | 150 |
| nmb | B | ship4 | Sovereign | Sovereign | Terms of Surrender | 83 | 685808 | 150 |
| nmb | R | role10 | Sovereign | Sovereign | Hostile Takeover | 79 | 821472 | 150 |
| nmb | A | station1 | Small | Outpost | Branch Office | 13 | 139808 | 250 |
| nmb | B | station1 | Small | Outpost | Field Office | 7 | 135824 | 250 |
| nmb | A | station2 | Medium | Base | Regional Headquarters | 23 | 283696 | 250 |
| nmb | B | station2 | Medium | Base | Clearing House | 19 | 270272 | 250 |
| nmb | A | station3 | Large | City | The Atrium | 53 | 605152 | 250 |
| nmb | B | station3 | Large | City | Head Office | 21 | 289832 | 250 |
| nmb | K | colony1 | Huge | Capital colony | No Fixed Address | 19 | 344656 | 250 |
| nmb | K | colony2 | Huge | Colony | Five Climates | 48 | 669152 | 250 |
| nmb | K | colony3 | Huge | Colony under construction | On Order | 7 | 196984 | 250 |
| gfd | B | fighter1 | Craft | Fighter | First Salute | 4 | 5056 | 150 |
| gfd | B | fighter2 | Craft | Fighter | Rank and File | 4 | 3408 | 150 |
| gfd | R | role11 | Craft | Drones | Pages of Honour | 19 | 91136 | 150 |
| gfd | R | role13 | Craft | Probe | Court Circular | 4 | 12128 | 150 |
| gfd | A | craft1 | Craft | Shuttle | State Launch | 9 | 16056 | 150 |
| gfd | B | craft1 | Craft | Shuttle | Dispatch Box | 6 | 19640 | 150 |
| gfd | A | craft2 | Craft | Mining ship | Assay | 23 | 175356 | 150 |
| gfd | B | craft2 | Craft | Mining ship | Mint Mark | 24 | 216912 | 150 |
| gfd | A | craft3 | Craft | Tug | Drayhorse | 11 | 20512 | 150 |
| gfd | B | craft3 | Craft | Tug | Usher | 11 | 10232 | 150 |
| gfd | R | role12 | Craft | Mining suit | Full Dress | 3 | 48856 | 150 |
| gfd | A | ship1 | Small | Patrol ship | Colour Party | 20 | 137544 | 150 |
| gfd | B | ship1 | Small | Patrol ship | Sealed Order | 24 | 143602 | 150 |
| gfd | R | role1 | Small | Gunboat | Petty Sessions | 28 | 102018 | 150 |
| gfd | R | role2 | Small | Gunship | Writ of Entry | 31 | 134868 | 150 |
| gfd | R | role3 | Small | Frigate | Stylus | 32 | 155396 | 150 |
| gfd | A | ship2 | Large | Cruiser | Long Parade | 39 | 546540 | 150 |
| gfd | B | ship2 | Large | Cruiser | Proclamation | 44 | 421296 | 150 |
| gfd | R | role5 | Large | Cruiser | High Assize | 81 | 499954 | 150 |
| gfd | R | role4 | Large | Missile ship | State Salute | 70 | 637042 | 150 |
| gfd | R | role6 | Large | Freighter | Ways and Means | 55 | 536384 | 150 |
| gfd | R | role9 | Large | Salvage ship | Receiver of Wreck | 65 | 690974 | 150 |
| gfd | A | ship3 | Capital | Flagship | Commonweal | 55 | 539616 | 150 |
| gfd | B | ship3 | Capital | Flagship | Grand Chancery | 56 | 528364 | 150 |
| gfd | B | carrier1 | Capital | Carrier | Thousand Swords | 50 | 536476 | 150 |
| gfd | R | role7 | Capital | Carrier | Grand Levee | 69 | 765544 | 150 |
| gfd | R | role8 | Capital | Siege ship | Ultimatum | 80 | 660240 | 150 |
| gfd | A | ship4 | Sovereign | Sovereign | Perpetual Union | 62 | 980720 | 150 |
| gfd | B | ship4 | Sovereign | Sovereign | The Last Word | 72 | 704132 | 150 |
| gfd | R | role10 | Sovereign | Sovereign | Divine Right | 184 | 949632 | OVER 150 |
| gfd | A | station1 | Small | Outpost | Toll House | 17 | 276608 | 250 |
| gfd | B | station1 | Small | Outpost | Lamplight | 7 | 144496 | 250 |
| gfd | A | station2 | Medium | Base | Old Arsenal | 21 | 283150 | 250 |
| gfd | B | station2 | Medium | Base | Victualling Yard | 19 | 221130 | 250 |
| gfd | A | station3 | Large | City | Capital Roads | 41 | 549148 | 250 |
| gfd | B | station3 | Large | City | Concourse | 21 | 361516 | 250 |
| gfd | K | colony1 | Huge | Capital colony | The Diadem | 9 | 266928 | 250 |
| gfd | K | colony2 | Huge | Colony | Three Sisters | 18 | 356688 | 250 |
| gfd | K | colony3 | Huge | Colony under construction | Regent’s Arc | 9 | 185354 | 250 |
| mma | P | fighter1 | Craft | Fighter | Small Mercy | 14 | 5136 | 150 |
| mma | P | role11 | Craft | Drones | Small Vows | 18 | 10200 | 150 |
| mma | R | role11 | Craft | Drones | Small Vows | 18 | 28140 | 150 |
| mma | P | role13 | Craft | Probe | Quiet Word | 4 | 3200 | 150 |
| mma | R | role13 | Craft | Probe | First Impression | 4 | 26732 | 150 |
| mma | P | craft1 | Craft | Shuttle | Polite Knock | 4 | 8552 | 150 |
| mma | A | craft1 | Craft | Shuttle | Polite Knock | 8 | 17616 | 150 |
| mma | B | craft1 | Craft | Shuttle | Glove | 7 | 25332 | 150 |
| mma | P | craft2 | Craft | Mining ship | Soft Hands | 27 | 80026 | 150 |
| mma | A | craft2 | Craft | Mining ship | Borrowed Teeth | 24 | 188652 | 150 |
| mma | B | craft2 | Craft | Mining ship | Soft Hands | 25 | 245760 | 150 |
| mma | P | craft3 | Craft | Tug | Hangnail | 11 | 8692 | 150 |
| mma | A | craft3 | Craft | Tug | Apprentice | 11 | 8136 | 150 |
| mma | B | craft3 | Craft | Tug | Hangnail | 11 | 6560 | 150 |
| mma | S | rig1 | Craft | Mining suit | Well | 3 | 21368 | 150 |
| mma | R | role12 | Craft | Mining suit | Good Fit | 9 | 49020 | 150 |
| mma | S | rig2 | Craft | Boarding suit | Birth | 3 | 22936 | 150 |
| mma | P | taker1 | Craft | Boarding ship | Open Door | 17 | 17756 | 150 |
| mma | P | ship1 | Small | Patrol ship | First Impression | 27 | 51260 | 150 |
| mma | P | ship5 | Small | Patrol ship | Trial Skin | 27 | 58596 | 150 |
| mma | A | ship1 | Small | Patrol ship | First Impression | 16 | 92728 | 150 |
| mma | B | ship1 | Small | Patrol ship | Trial Skin | 15 | 99944 | 150 |
| mma | P | role1 | Small | Gunboat | Eager to Please | 23 | 45028 | 150 |
| mma | R | role1 | Small | Gunboat | Eager to Please | 14 | 129164 | 150 |
| mma | P | role2 | Small | Gunship | Repeat After Me | 46 | 189698 | 150 |
| mma | R | role2 | Small | Gunship | Repeat After Me | 34 | 133164 | 150 |
| mma | P | role3 | Small | Frigate | Canticle | 45 | 156782 | 150 |
| mma | R | role3 | Small | Frigate | Canticle | 14 | 115094 | 150 |
| mma | P | ship2 | Large | Cruiser | Second Wind | 38 | 193116 | 150 |
| mma | P | ship6 | Large | Cruiser | Loan Word | 38 | 218732 | 150 |
| mma | P | role5 | Large | Cruiser | Good Likeness | 44 | 326740 | 150 |
| mma | A | ship2 | Large | Cruiser | Sincerest Form | 38 | 294594 | 150 |
| mma | B | ship2 | Large | Cruiser | Loan Word | 31 | 310164 | 150 |
| mma | R | role5 | Large | Cruiser | Good Likeness | 30 | 197500 | 150 |
| mma | P | role4 | Large | Missile ship | Call and Response | 33 | 260854 | 150 |
| mma | R | role4 | Large | Missile ship | Call and Response | 111 | 333272 | 150 |
| mma | P | role6 | Large | Freighter | Tithe | 29 | 210656 | 150 |
| mma | R | role6 | Large | Freighter | Tithe | 23 | 277578 | 150 |
| mma | P | role9 | Large | Salvage ship | Hand-Me-Down | 32 | 214426 | 150 |
| mma | R | role9 | Large | Salvage ship | Hand-Me-Down | 28 | 212512 | 150 |
| mma | P | ship3 | Capital | Flagship | Power of Attorney | 58 | 323608 | 150 |
| mma | P | ship7 | Capital | Flagship | Naturalized | 50 | 304752 | 150 |
| mma | A | ship3 | Capital | Flagship | Power of Attorney | 58 | 527982 | 150 |
| mma | B | ship3 | Capital | Flagship | Naturalized | 53 | 529186 | 150 |
| mma | P | carrier1 | Capital | Carrier | Foster Children | 49 | 370624 | 150 |
| mma | R | role7 | Capital | Carrier | Foster Children | 29 | 426984 | 150 |
| mma | P | role8 | Capital | Siege ship | As Instructed | 57 | 299806 | 150 |
| mma | R | role8 | Capital | Siege ship | As Instructed | 42 | 296586 | 150 |
| mma | P | ship4 | Sovereign | Sovereign | Communion of Equals | 114 | 554156 | 150 |
| mma | P | ship8 | Sovereign | Sovereign | What We Will Be | 82 | 579140 | 150 |
| mma | P | role10 | Sovereign | Sovereign | Almost Perfect | 108 | 459954 | 150 |
| mma | A | ship4 | Sovereign | Sovereign | Communion of Equals | 74 | 704892 | 150 |
| mma | B | ship4 | Sovereign | Sovereign | What We Will Be | 111 | 784838 | 150 |
| mma | R | role10 | Sovereign | Sovereign | Almost Perfect | 90 | 550764 | 150 |
| mma | A | station1 | Small | Outpost | Novitiate | 11 | 127056 | 250 |
| mma | B | station1 | Small | Outpost | Vestry | 7 | 103000 | 250 |
| mma | A | station2 | Medium | Base | Scriptorium | 19 | 185880 | 250 |
| mma | B | station2 | Medium | Base | Moulting Yard | 17 | 147532 | 250 |
| mma | A | station3 | Large | City | The Working Copy | 37 | 195496 | 250 |
| mma | B | station3 | Large | City | Second Nature | 21 | 285100 | 250 |
| mma | K | colony1 | Huge | Capital colony | The Answer | 17 | 310616 | 250 |
| mma | K | colony2 | Huge | Colony | The Listening House | 8 | 155424 | 250 |
| mma | K | colony3 | Huge | Colony under construction | Unhatched | 18 | 215672 | 250 |
| cng | C | fighter1 | Craft | Fighter | Proxy | 4 | 4200 | 150 |
| cng | R | role11 | Craft | Drones | Whips | 4 | 18536 | 150 |
| cng | R | role13 | Craft | Probe | Open Letter | 4 | 7464 | 150 |
| cng | R | craft2 | Craft | Mining ship | Line Item | 4 | 15296 | 150 |
| cng | R | craft3 | Craft | Tug | Seconder | 4 | 10408 | 150 |
| cng | S | rig1 | Craft | Mining suit | Working Delegate | 7 | 4248 | 150 |
| cng | S | rig2 | Craft | Boarding suit | Dissenting Vote | 15 | 4376 | 150 |
| cng | R | craft1 | Craft | Guest shuttle | Visitors’ Pass | 4 | 5456 | 150 |
| cng | A | ship1 | Small | Patrol ship | Point of Order | 4 | 12128 | 150 |
| cng | R | role2 | Small | Radiation ship | Filibuster | 4 | 25544 | 150 |
| cng | A | ship2 | Large | Cruiser | Casting Vote | 4 | 36872 | 150 |
| cng | C | ship1 | Large | Cruiser | Second Reading | 4 | 22444 | 150 |
| cng | R | role9 | Large | Boarding ship | Good Offices | 4 | 36848 | 150 |
| cng | R | role6 | Large | Tender | Cooling-Off Period | 4 | 35568 | 150 |
| cng | A | ship3 | Capital | Flagship | Joint Session | 4 | 42136 | 150 |
| cng | C | carrier1 | Capital | Carrier | Delegation | 4 | 30896 | 150 |
| cng | R | role8 | Capital | Siege ship | Last Word | 4 | 18456 | 150 |
| cng | A | ship4 | Sovereign | Sovereign | Plenary | 4 | 33240 | 150 |
| cng | P | station4 | Small | Outpost | Point of Information | 3 | 34984 | 250 |
| cng | P | station1 | Large | Station | Front Bench | 3 | 219852 | 250 |
| cng | P | station2 | Large | Station | Ayes and Noes | 3 | 77192 | 250 |
| cng | P | station3 | Large | Station | Vacant Seat | 3 | 109038 | 250 |
| cng | K | colony1 | Huge | Capital colony | The House | 5 | 216880 | 250 |
| cng | K | colony2 | Huge | Colony | The Public Gallery | 11 | 120262 | 250 |
| cng | K | colony3 | Huge | Colony under construction | First Reading | 5 | 40292 | 250 |
| xft | A | craft1 | Craft | Form | Seed Count | 9 | 26608 | 150 |
| xft | A | craft2 | Craft | Form | The Remainder | 9 | 586744 | 150 |
| xft | A | craft3 | Craft | Form | Carry the One | 3 | 4144 | 150 |
| xft | B | craft1 | Craft | Form | Loose Skin | 5 | 17336 | 150 |
| xft | B | craft2 | Craft | Form | The Patient Cup | 15 | 115524 | 150 |
| xft | B | craft3 | Craft | Form | Held Breath | 3 | 4288 | 150 |
| xft | A | ship1 | Small | Form | Second Knot | 13 | 262108 | 150 |
| xft | B | ship1 | Small | Form | Hollow Kin | 11 | 101916 | 150 |
| xft | R | role1 | Small | Form | The Nearest Zero | 27 | 159792 | 150 |
| xft | R | role2 | Small | Form | Uneven Pair | 7 | 73184 | 150 |
| xft | R | role3 | Small | Form | Folded Twice | 9 | 290140 | 150 |
| xft | A | ship2 | Large | Form | The Removed Third | 21 | 514680 | 150 |
| xft | B | ship2 | Large | Form | Absent Twin | 19 | 74856 | 150 |
| xft | R | role4 | Large | Form | The Idle Proof | 15 | 656168 | 150 |
| xft | R | role5 | Large | Form | Interval | 27 | 286504 | 150 |
| xft | R | role6 | Large | Form | The Slow Equal | 27 | 281860 | 150 |
| xft | R | role9 | Large | Form | Dust That Counts | 3 | 19224 | 150 |
| xft | A | ship3 | Capital | Form | Colonnade | 29 | 616380 | 150 |
| xft | B | ship3 | Capital | Form | The Unworn | 31 | 313968 | 150 |
| xft | R | role7 | Capital | Form | Nine of Eight | 19 | 451632 | 150 |
| xft | R | role8 | Capital | Form | The Open Bracket | 11 | 87392 | 150 |
| xft | A | ship4 | Sovereign | Form | The Long Division | 81 | 370824 | 150 |
| xft | B | ship4 | Sovereign | Form | The Occultation | 41 | 189648 | 150 |
| xft | R | role10 | Sovereign | Form | After You | 3 | 11588 | 150 |
| xft | A | station1 | Small | Form | Tally of Three | 11 | 303412 | 250 |
| xft | B | station1 | Small | Form | Vigil | 7 | 72688 | 250 |
| xft | A | station2 | Medium | Form | The Closed Sum | 21 | 1017592 | 250 |
| xft | B | station2 | Medium | Form | The Attendance | 13 | 107952 | 250 |
| xft | A | station3 | Large | Form | City of No One | 21 | 649464 | 250 |
| xft | B | station3 | Large | Form | What the City Follows | 19 | 251600 | 250 |
