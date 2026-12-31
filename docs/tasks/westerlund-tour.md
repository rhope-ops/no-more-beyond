# Westerlund: the guided tour with ratings (draft of the plan)

Order: `docs/specs/westerlund-decisions.md`, "The guided tour with ratings". Start: when waves 1 to 3 of `westerlund-everything.md` and AG's round 3 are merged. This draft gets its final list of events and a fresh review before the first line of code.

**Problem.** The game has many systems, and a free play of some hours shows only a part of them. The Administrator wants to see each one, in three rarities, and to judge each one directly after it.

**Reading.** "Event" = one thing that the player does or meets (a fight, a dock, a boarding, a repair, a find, a deal, a raid, a change in the crew, a gate, a mine field ...). Each kind comes three times: once common, once uncommon, once rare. The three differ in what happens, not only in numbers.

**Designs.**
1. One long save on rails: the world of the game with a list of dated events. True to the game, but one event can break all that follow.
2. Chapters of small prepared worlds: each event starts from its own prepared state, and the real rules and the real page run it. Between them the clock of the tour goes on.
3. A gallery of films. Already there (the shipyard), and not a play.

**Choice: 2.** Each event can be tested alone, repeated and skipped, and a fault in one stops no other. Days of the tour: counted from the list (about 3 to 5 events a day), not chosen before.

**The card after each event.** Fun, quality, clear or not, look, sound: 1 to 5 each, with one click or one key; a text box; "Play it again"; "Skip". Nothing is required. Each answer is saved at once, also when the page closes, and the tour goes on at the same event later. All answers can be copied as one text, and the builder can read them.

**Rules.** The real game code only: no copy of a rule, no event that the game cannot make. The rarity comes from the data of the game where it has one, else it is named a sample. A test proves that each kind of event of the game stands in the tour three times, so that nothing is forgotten when the game grows.

**What can go wrong.** Length: 50 kinds x 3 at one to two minutes are 2.5 to 5 hours; so there are chapters of about 20 minutes, a place to continue and a map of what is done. Rated pictures that wait in "Pending Approval": the tour does not ask for approval, only for a rating of what is played.

**Test.** Each event starts, can be finished by the buttons and ends in its card (bot, all of them); ratings survive a reload; one whole chapter in a browser; a fresh reader for the texts.
