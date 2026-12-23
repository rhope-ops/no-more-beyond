# Westerlund: crew, slices 2 to 4: pay and mood, traits and hiring, captains (plan, 2026-12-23)

**Order**: `docs/specs/westerlund-decisions.md`, tables "Batch 2" (11 to 20) and "Batch 3" (25 to 27). The core is in `westerlund-crew.md`. A sold robot, a Demiurge mind and the fight screen of captains belong to other sessions.

**Problem.** The core has people without wishes: they cost nothing, never leave, are all alike, and the player has no perks and only one ship.

**Designs.** A: one number of mood for the ship. Simple, but then nobody can be loyal and a mutiny has no sides. **B (chosen): a mood for each person as one more column, moved by one function for a number of days; everything that is fixed for a person (traits, hidden or not) comes from the seed and costs no storage.** C: friendships between people. Rich, but 640 x 640, and no answer asks for it.

**Modules** (pure): `traits.js` (traits, `person()`, rarity, stories), `mood.js` (wage, payday, mood, leaving, mutiny), `perks.js` (player and leaders), `hire.js`, `captains.js`. `people.js` gets the columns `mood`, `rare`, `days`; the save becomes version 2.

**Rules** (every number is a sample)
1. Traits, mood and perks count only when the crew is the player's (`crew.own`). All other crews stay average, so the tuned win rates hold.
2. Wage for a year = 2,500 cr x rank (1 to 10) x (1 + 8% for each level) x kind (root of its cost in `KINDS`) x rarity x trait. A robot costs 1,200 cr of parts. Aim: 15 to 30% of what a ship of that size earns in a year (assumption: 15 jobs in 5 hours, one job worth 8,000 / 50,000 / 200,000 / 800,000 cr by size).
3. Payday: one time in a year, for the days served. The player pays all or a part. What is not paid is a debt and pulls mood down until it is paid.
4. Mood 0 to 100 moves to a target, a third of the way in a month. Target = 60 + gravity + space + green + victories, deaths + deeds that fit + pay + traits. Gravity and space only for those who have a body that needs them. Robots have no mood.
5. Steps: under 45 sullen, work falls slowly to .7 at 0 (a factor on the person, 1 from 45 up). Under 30: leaves at the next dock. Under 15 for a leader, and a quarter of the crew under 30: mutiny.
6. Mutiny: who joins depends on mood and loyalty, by dice from the seed. Four answers: talk (chance from Diplomacy, Command and mood), pay (debt and half a year more), fight (`brawl()` of `crew.js`, loyal people against rebels), give up the ship (the player leaves in a pod with the loyal).
7. Traits: 1 to 3, 24 in the list, each with a good and a bad side, on numbers that exist: skill in some departments, learning, wage, loyalty, mood, span, healing. About a third of the people have one hidden until 180 days of service.
8. Rarity: about 84% ordinary, 13% veteran, 2.9% expert, .1% legendary. Veterans and experts come with a level and a rank, an expert has a perk of the department, a legendary person also has a story and one of 12 perks that exist one time in a run. A perk works while that person leads the department.
9. Player: seven lines in place of nine skills, four perks in each line (needs skill 3 to 6). A free point is one step of skill or one perk. A new run: `Player.again()` with a share of the points.
10. Perks change only what the present rules read: skill, span, stock of sand and decoys, propellant, coolant, roll, turn, side push, boarders, plus wage, fee, healing, learning, mood, price of hiring.
11. Hiring: candidates of a station follow faction, day and how much it likes the player. Rescue pods and prisoners give people too; a prisoner comes over after good treatment and time.
12. Captains: a crew member with a ship and an own crew. Order (escort, trade, mine, guard) + traits = what is really done. Each month gives money, loss, damage or death by danger and skill. `inFight(captain, order)` gives the style and target for `plan()` in `battle.js`. Number of ships = by Command skill, at most 12.

**What can go wrong.** Mood falls into a hole that nobody can leave: each term has an end, and a paid crew on a plain ship must stay over 45 · a mutiny out of nothing: a warning a month before · perks that make a fight sure: measure each · farming points by hiring and dismissing: points come from deeds only · reload to get better candidates: they follow the day, not the click.

**Test.** An own crew without traits and with mood over 45 gives today's fights. A paid crew stays 5 years; an unpaid one goes through all steps in order. The four answers to a mutiny each end it. Share of rarities over 100,000 people. Every perk changes a number, each fight perk is measured. Payroll share for all sizes and factions. Candidates are the same after a reload.
