# Plan: a meeting with pirates (order of the coordinator, 2026-12-23; pure modules, no pictures)

Status: reviewed on 2026-12-23 (7 MAJOR, 9 MINOR, all accepted, worked into this text). Steps 0 and A are built and reviewed (4 MAJOR, all fixed, each with a test). The hooks of the world session are in `game-me.js`. Of step D the free port is built.

**Outcome.** Pirates speak before they shoot. They ask for cargo, fuel or credits; the player pays, bargains, bluffs, runs or fights; later also people, and a deserter who wants to go home. Each answer shows its price before it is given. Done = the tests below pass on the real core.

**Problem.** Today a meeting is one number (`asks.toll`) and three buttons. The leader, the need of the group, its past with the player and the place change only that number. An escape is one roll that does not look at the ships.

**Designs, simplest first.** (1) More acts in `game-me.js`: quick, but the rules of pirates then live in the file of another session. (2) A talk as plain data in the pirates module: a table of demands, a table of answers, a saved state. (3) Quests from templates: good text, but a quest does not know the tank or the wear of their drives. **Choice: 2.**

**Steps**
- **0. Star systems of contract version 3 (done).** They hide in rocks, ice, dust, gas, rings and behind moons, at most 6 hexes from a place or a gate, and one waits at a gate. From each hiding place a road leads to the ports of the same body and of the nearest others.
- **A. The talk:** demands for goods, fuel and credits; pay, bargain, bluff, run, shoot first, refuse. `pirates-talk.js`, `pirates-talk-data.js`.
- **B. People,** with the crew session: a deserter who wants to go home, and a volunteer who goes with them. Needed from crew: an act that takes one person off the ship, one that hides one, and the mood.
- **C.** A call for help (with the rescue session), and dropped cargo as a find in the hex (with the world session: a hex holds no goods today).
- **D. Gates and the free port,** with step 2 of the world session: the free port buys from them and sells them food, repair, guns and paint at a higher price; nobody fights inside it. Groups in far systems get one step in 30 days (step 4 of the world session).

**Needed from the world session for A:** the meeting of a pirate is handed over (its own talk, pay and leave are closed), the event `meet.end` { ship, how } clears it, and `x.ask('pirates', 'rests', { ship })` says that this group does not ask again now (15 days). The start distance needs nothing: the `fight` hook sets `setup.rules.at`. The page can play one ship against one, so the ship of the leader fights; the others leave when it is beaten.

**The demand.** The leader guesses: the size of the hull, how deep it flies (full, half, empty), its wear. No exact credits. What they ask for follows their need: supplies when hungry, parts when worn, nevenite when the tank is low, else credits. They never take the fuel that the player needs to the nearest port, if the player had it. While they talk, the group stays; when it is gone for any reason, `meet.end` comes.

| Answer | Price, shown before | What can go wrong |
|---|---|---|
| Pay | 8 to 25 % of what they think is there | nothing; they trust the player a little more, as today |
| Bargain | two rounds at most | their patience ends, and the demand grows by a quarter |
| Bluff | nothing, if it works | the demand grows by half, this group hardly believes another one, and 15 of 100 seen lies end in shots |
| Run | about a third of the nevenite of a jump, with the chance in words | caught: the demand again, or a fight nearby |
| Shoot first | a fight that starts at the present distance (14.5 km); when they open it, it starts at 10 km, after a chase at 8 km | their trust is gone |
| Refuse | nothing | they attack when they are stronger and the leader dares; a careful one goes |

**Bluffs.** "A fleet is behind me", "I fly for the Navy", "my hold is empty". Each has facts that they can check: is a fleet or station of that faction near, how deep does the ship fly. A careful leader believes sooner, a bold one looks twice. They bluff too: one ship says that it is three. The sensor department gives a sign, never certainty.
**Run.** One roll with the odds in words. It counts size, wear and load of both sides and the cover in the hex. The load counts more than its mass does (a full hold is only 7 % of the thrust / mass of the first ship): a sample, not a law.
**A deserter (B).** A captain who is homesick, kind or hungry asks. Speak for them (standing at risk, easy in an amnesty), hide them (a crime when a port finds them), escort the ship, or hand them over for the reward that `reward()` gives. It extends `take in` and `home()`. **People are never a payment:** nobody can be ordered to go with pirates, only a volunteer goes. DEC wanted, REC: keep it so.

**What can go wrong.** One best answer: the test plays all. · A reload rolls again: each roll has a key, `x.r(key)`. · The view tells a secret (true strength, a bluff of theirs): only signs go to the screen. · Goods from nothing: all moves go through `x.move`, `x.use` and `x.pay`.

**Test of A, numbers fixed before the code** (real core, 200 meetings from 20 seeds). Value of an end = credits + goods + fuel at local prices - repair - chance of a loss x price of the ship; a fight by odds from strength (own² / (own² + theirs²)). The value counts only what the player can know: whether the pirates only look strong follows from the sign of the sensor crew. By this value pay, bluff, run and fight is each the best in at least 10 % of the meetings, none in more than 50 %, with refusing as a fifth way. In at least 70 % they take a payment and no shot falls. A bluff with facts works in 60 % or more, without facts in 30 % or less. An empty whole ship gets away from worn pirates in 70 % or more, a full one in 35 % or less. Each demand happens. Who could reach a port before the meeting can reach it after a payment. Money and goods balance; save and load in the middle of a talk give the same end; each answer shows its price; no talk leaves the player without an answer.

**Measured for A** in the whole game (200 meetings on 2026-12-23, 150 bring a demand; the player flies the first ship in 60 %, a good small one in 20 %, a large one in 20 %; the larger ones win most of the fights that are worth it: with the first ship alone, to fight is the best in 1 of 92): best answer bluff 42, pay 38, fight 36, run 18, refuse 16 (limits: 15 and 75). A payment ends 136 of 150. Bluffs work in 85 % with facts and 23 % without. Run: 84 % empty, 59 % half full, 34 % full. 61 of the 150 only look strong; the sensor crew doubts 29 of these, and 11 of the 89 honest ones. The limits never changed. Tuned to them: bluff, escape, refusal (they attack in 60 %, was 45), how often a weak ship asks (80 %, was 50), and the reward on pirates (from one serious crime on, 9,000 cr a step). The winner of a fight finds their money. The words for the odds leave out what the player cannot know. These numbers move with the world.
