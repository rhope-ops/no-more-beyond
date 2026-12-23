# Plan: a meeting with pirates (order of the coordinator, 2026-12-23; pure modules, no pictures)

**Outcome.** Pirates speak before they shoot. They ask for cargo, fuel, credits or a person; the player pays, bargains, bluffs, runs or fights; now and then a deserter wants to go home. Each answer shows its price before it is given. Done = the tests below pass on the real core.

**Problem.** Today a meeting is one number (`asks.toll`) and three buttons: pay, leave, fight. The leader, the need of the group, its past with the player and the place change only that number. An escape is one roll of the dice.

**Designs, simplest first**
1. More acts in `game-me.js`. Quick, but the rules of pirates then live in the file of another session, and each new demand needs a change there.
2. A talk as plain data in the pirates module: a state with a few steps, a table of demands and one of answers. `game-me.js` hands the meeting over and gets it back with one event.
3. Quests from templates. Good text, but a quest does not know the fuel in the tank or the wear of their drives.
**Choice: 2.** All numbers come from the real ships, the state is saved, and a new demand is one line of data.

**Modules.** `pirates-talk.js` (state, demands, answers, bluffs), `pirates-chase.js`, `pirates-talk-data.js` (numbers and words), new acts and view in `join-pirates.js`.
**Needed from the world session, three lines:** a meeting with `f: 'pir'` is handed over (its own talk, pay and leave are closed), the event `meet.end` { ship, how } clears it, and a fight takes its start distance from `setup.rules.at`. Until then the present meeting stays as it is.

**1. The demand.** The leader sees only what an eye sees: the hull, how heavy the ship flies, its wear. What they ask for follows their need: supplies when they are hungry, parts when they are worn, nevenite when they must jump, credits when they are greedy, a person when they lack one (a medic, an engineer) or when a deserter of theirs is on board. Rule: they never take the fuel that the player needs to the nearest port, so no demand ends the game.
**2. The answers**

| Answer | Price | What can go wrong |
|---|---|---|
| Pay | what they ask for, about 8 to 25 % of what they think is there | they know the player as somebody who pays: the next group asks sooner |
| Bargain | time: two rounds at most | their patience ends, and the demand grows |
| Give a person | only somebody who agrees, or an order: then the mood of the crew falls hard | the crew speaks (`crewSays`), some leave; the law calls an order slavery |
| Bluff | nothing, if it works | see 3 |
| Call for help | days, and everybody hears it | the next friend is too far, or somebody else comes |
| Run | nevenite, perhaps cargo | see 4 |
| Shoot first | the first window is the player's | trust is gone, also with other groups who hear of it |
| Refuse | nothing | they attack when they are stronger and the leader dares |
| Trade, hire, join, inform | as built | as built |

**3. Bluffs.** The player: "a fleet is behind me", "I fly for the Navy", "my hold is empty". Each has facts behind it that they can check: is a fleet or station of that faction really near, how heavy is the ship, did this group hear it before. A careful leader believes sooner, a bold one looks twice; the Command skill helps. If it fails, the demand grows by half and they tell others. Pirates bluff too: one ship says that it is three, a false call for help, a claim to have a weapon that they do not have. Signs show it (sensors, Sensors skill), never for certain.
**4. The chase.** Up to four rounds. Speed is thrust / mass with the present wear and load (law). In each round one choice: burn, drop cargo (the ship gets lighter, and they may stop for it; it stays in the hex as a real find), hide in rocks or dust, jump early (damage), turn and fight. Ends: away, caught (a harder demand, or a fight at this distance), or they give up.
**5. A deserter who wants to go home.** Only when a real captain or crew member of the group wishes it (homesick, kind, hungry). Four answers: speak for them with their faction (standing at risk; an amnesty makes it easy), hide them on board (a crime when a port finds them), escort their ship home (the group hunts both), or hand them over for the reward (the crew and all pirates remember). It can be a trap, with signs.
**6. Star systems with two levels** (after step 1 of the world session). `lairs` and `near` read the field of a body: rocks, rings, moons. New places to wait: gates and the space round the free port. The free port buys from them and sells them food, repair, guns and paint, at a higher price; nobody fights inside it. Groups in far systems get one step in 30 days.

**What can go wrong.** One best answer: the test plays all of them. · A reload rolls again: each roll has a key of day, group and answer, `x.r(key)`. · Too many meetings: one group asks one time in 15 days. · The view tells a secret (true strength, a trap): only signs go to the screen. · Orders about people become a routine: no reward is ever good enough to make it the best answer. · Goods from nothing: dropped cargo moves by `x.move` into a place in the hex.

**Test, numbers fixed before the code** (real core, 200 meetings from 20 seeds). Six ways to play; each of pay, bluff, run and fight is the best in at least 10 % of the meetings, none in more than 50 %. A bluff with facts behind it works in 60 % or more, without facts in 30 % or less. An empty small ship gets away from worn pirates in 70 % or more, a full one in 35 % or less, and dropping half the load adds 15 points or more. Each demand, each end of a chase and each end of a deserter happens. After each meeting without a lost fight the player can reach a port. Goods and money balance; save and load in the middle of a talk give the same end; 0 answers without a shown price.
