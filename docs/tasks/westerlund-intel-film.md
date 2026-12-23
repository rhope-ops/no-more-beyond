# Plan: the films of the Intelligence page tell only what happened (2026-12-23)

**Problem.** The lesson film was false two times. Cause: `chain()` (`intel-film.mjs`) picks events that look alike (same enemy, same doctrine) and does not follow the thing that the story is about, the ordered ship. The page then writes sentences that nobody holds against the run. The tests compare the film with itself, not the sentences with the war.

**Designs.** A: softer text ("later we win"), same chain. Small, but the story has no cause and effect, and the next sentence can be false again. B: follow the ordered ship by its id from the order to the fight, and make each sentence in one pure file that a test holds against a new run of the war. C: a general story engine that finds and tells any chain. Too much for three films. **Choice: B.**

**Changes**
1. `intel-run.js`: a job keeps the id of its order. `done` says `order` and `ship` (id of the new or refitted ship). `was` of a fight says the id of each ship. These are log fields only; no dice, so the same seed gives the same war (checked one time: the old log fields of 4 seeds stay equal).
2. `chain()`: defeat (the enemy holds the field, we lost ships) -> report of it, home before the order -> order that names this report -> `done` of this order -> first fight against the same enemy after that day in which this very ship takes part, still with this doctrine and without a second refit. The hunt is the last one of our fleet, for the enemy fleet that we then fight, at the place of the fight; our own look at that fleet names the same goal. `between` counts our fights against this enemy from the DEFEAT to that fight.
3. Only a won fight is taken (seed 54 has one; the search takes all seeds 1 to 96). `silence` also says where the fleet was sent.
4. New `intel-say.js`: all sentences of the three films as pure functions of the film (no DOM). `show-world-intel.js` only places them.

**Sentences that change**
| Now | Fault | New |
|---|---|---|
| l1 "A scout sees their fleet", at the hunt target | the look was at another place | "Day 81, Calder: we see their fleet. We go to meet it at The Narrows." from the look |
| l1 "Now they learn too" | not checked | goes away |
| l1 last card | does not name the ship | "The new ship is there", ships lost |
| l1 description "the next meeting" | other fights can lie between | "a later meeting"; "its next fight against the same enemy" after the yard; the last card says how often we met them in between |
| a1 "It was a trap" also when nobody holds the field | not a defeat | three cases: win, nobody holds the field, trap |
| a1 "5 ships were there" | only the fleet that fought | "5 ships fought them" |
| a1 "it comes again until they go" | at most four times | "each third day, at most four times, until they go" |
| l1 "In an even fight it wins 93%, before 23%" | a belief of the staff, about at most 5 ships; for a new ship "before" is another hull | "The staff expects to win 93% of even fights"; "before" only for a refit |
| c1 "A fleet does not answer. It was last at ..." | the place of its first fight that home does not know | "We sent it to ..."; on its way back "It should be home by now" |
| a1 "They stay at home" | other fleets can be out | "They do not go after it"; without the lie: "Nobody hunts it: there is no false fleet" |
| a1 "All other things are equal" | true only until they react | "The war is the same until day 12. After it, chance differs too" |
| c1 "48 looks at their ships" | one per witness and ship, at most 60 kept | "48 notes on their ships" (60: "the last 60 notes") |

**What can go wrong.** After a rule change no seed has a full chain (then more seeds). A refit in between changes the doctrine of the ship (then no chain). The ship is in the fleet but did not decide the fight: the text claims only that it was there. A rule change makes the films old: the test says so.

**Tests** (`intel-film.test.mjs`)
1. `build()` makes everything again; each top part of the stored film (sites, hulls, lie, chain, three runs) is equal. A changed copy of each part must fail: the test changes one and expects the fault.
2. Lesson: a new run of the war, read directly (`w.fleets`, `w.log`, not the film): on the day before the last fight the ordered ship is in that fleet with that doctrine; the report was home before the order; hunt, look and fight are about one enemy fleet and one place; `between` is right. The same log with another enemy in the hunt must give no such chain.
3. Sentences: for each card and each line of the news, place, day, numbers and names are found again in the event of the war with that id.
4. Trail: as now, and the fight is at the end of the trail.
