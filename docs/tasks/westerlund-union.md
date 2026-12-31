# Plan: the Union, from new game to first reward

Date: 2026-12-25 · State: approved by the Administrator on 2026-12-25 with the four recommendations at the end ("1-4 rec."); all six steps built (PR #157); the flat page of the fight was refused and is replaced by `docs/tasks/westerlund-fight-3d.md`; section 4 changes with the new words on movement (decisions, "Movement", interview open) · Rules it follows: `docs/specs/westerlund-decisions.md`, section "The sandbox, from new game to wreck". All numbers are samples until a test has measured them. Screens are simple and working in this build; the fight is in the 3D space of order point 5.

## The plan

**Problem.** The systems exist, but the player meets them as lists and panels. Nobody can play a clear way from "who am I" to a first reward. A fight starts at 14.5 km with turns of 10 s, so nothing takes more than one turn to arrive.

**Done means.** A new player starts as the Union and gets to the first reward without help, in the browser: 5 to 10 minutes to make the character and the ship, then about 45. A robot player does the same in 20 worlds without a script error. The Administrator plays it and says yes.

**Designs for the fight at 1,000 km**
- A. One engine: `battle.js` and its two extensions get a turn of 60 s and shots that stay in flight between turns. One new pure file holds the law of flight and hit. Damage, heat, crew and boarding stay as they are.
- B. Two engines: a new one for far away, the present one below 50 km. Less risk for the old tests, but the change from one to the other is a second set of faults.
- C. A new engine. Clean, but all damage rules must be written and measured again.
- Choice: **A**. The damage rules are the costly part, and they stay. But it is more than a longer turn. These parts are rewritten: the orders (`take()` keeps 3 to 11 each turn and drops the rest), flight and landing (`send()`, `land()`, `SHIFT`, `GUN.charge`: a shot gets a real path), the planners that also fly the enemy and auto (`plan()`, `auto()`, `forecast()`: they think in 10 s), drives and propellant (`MOVE`, `propellant`), the jump (`LEAVE_IN`, now 20 s), flak reach, the limit of the closing speed, and the stop at 3 km (`SEP`).

**Order of the build.** Each step ends with a test, a fresh review, and a page that the Administrator can open.
1. The fight: flight, hit, cone, dodge, "arrive together", chase, ambush. As a test page with two ships. First, because everything else depends on it.
2. The hex: zoom in, true models at true places, five steps of sensing, listening and scanning, choices on the thing.
3. The wreck: flying close, four jobs, hourly finds, the countdown for the crew, real visitors.
4. New game: personality, snippets, points with the radar chart, ships, the blank ship with its stipend.
5. Orders to own ships: one strategy for the fleet, one tactic for each ship, a target if wanted. A high Captain skill (4) earns one direct order to another ship, then a wait of 3 turns.
6. The first mission, which joins all of it, with the rating and the reward.

**Stays:** ship models, damage, heat, crew, sky and planets, the world with its real ships, the ledger of a wreck (`salvage.js`), the ship builder, loans. They run unseen.
**Changes:** `battle.js`, `field-battle.js`, `melee.js` (time and range), `show-field.js` (orders, camera), `sight.js`, `game-look.js` (hex), `backgrounds.js`, `perks.js` and `campaign.js` (seven skills become six).
**Leaves the way, not the repo:** the 32 screens, the old openings, the short fights of the preview page. Old saves do not load in the new sandbox; the page says so.

**What can go wrong**
- Balance: every strength measured so far is for 10 s and 15 km. After step 1 the order of the factions is measured again (No More Beyond beats an equal ship; about 75 % for a good hand; 25 to 30 % for auto).
- Speed: a turn has 6 times the work. Above 50 km the engine takes larger time steps. Limit on the laptop: no stop over 50 ms.
- Empty pictures: at 1,000 km the other ship is a point. The camera follows own ship, shots and hits, and cuts to the target.
- A turn of 60 s plays in about 12 s and slows down at each hit, so a fight of 8 turns takes about 10 minutes with planning.
- Tests with the old range turn red. Each one is changed only with the reason in the commit; none is skipped.

**Test.** Law of flight against a separate calculation (done for the times, the cone and the dodge of section 4) · 1,000 fights for each balance number · the robot player · the Administrator's own play.

## 1. Who you are

**Personality: pick two that are not opposite.** No numbers. Each one adds a choice where it fits, and moves how people see you.

| Pick | A choice only you get | Who likes it |
|---|---|---|
| Bold | Go in before the escort is there | Gunners, marines |
| Curious | Stay and look when all want to leave | Scientists, surveyors |
| Ruthless | Leave them, or threaten and mean it | Pirates, hard officers |
| Careful | See the trap in an offer | Engineers, pilots with families |
| Disciplined | Give an order that nobody questions | The Union Navy, old hands |
| Kind | Take a risk for a stranger, and be believed | Medics, rescued people |

**Good snippets: pick two.** Each changes one rule, adds a small percentage and skill points.

| Snippet | Rule | Small bonus | Skill |
|---|---|---|---|
| Academy command | You start with a wingman: a pilot in the small fighter Lamplighter | The pilot obeys 5 % better | Captain +1 |
| Spine gunner | Your main gun can keep a charge and fire two shells as one | Shells correct 5 % more | Gunnery +1 |
| Veteran of Line Nine | Your crew never leaves the ship without your word | Repairs in a fight 5 % faster | Captain +1 |
| Marine | You can board at twice the closing speed that others dare; 6 marines come with you | Boarders 5 % stronger | Gunnery +1 |
| Ship's engineer | You can bring a dead module back to half its work without a yard | 5 % less waste heat | Engineering +2 |
| Freight family | You always know the prices of every Union port | 5 % more room in the hold | Trade +2 |
| Naval intelligence | You see the hexagon of each known Union enemy before a fight | Listening 5 % farther | Science +1 |
| A name in the assembly | Once a month you may change a Union order that you do not want | Standing grows 5 % faster | Diplomacy +2 |
| Surveyor | You can sell the chart of any hex that you scanned | Scans 5 % farther | Science +2 |
| Yard hand | You can fit modules of other factions at full strength | Refits 5 % cheaper | Engineering +1 |
| Rescue service | No faction fires on you while you take survivors home: 10 days at most, once in 60 days, and not when you fire first | Wounded heal 5 % faster | Diplomacy +1 |
| Prize officer | From each ship that you beat for the Union you keep one whole module; others hand in all of them | 5 % more from salvage | Trade +1 |

**Bad snippets: pick one.**

| Snippet | Rule | Small loss | Skill |
|---|---|---|---|
| Court-martialed | No Union yard sells you warship weapons until you clear your name | Standing grows 5 % slower | Diplomacy -1 |
| Wanted by the Golden Federation | Its ships attack you on sight, everywhere | Its goods cost 10 % more | Trade -1 |
| Old wound | You cannot order the sudden dodge | Hard thrust hurts you 10 % more | Captain -1 |
| Pressed crew | Your first crew did not choose you: at the first payday each one decides to stay or go | Work 5 % slower | Captain -1 |
| Enemy in the assembly | You cannot refuse two Union orders one after the other | Rewards 5 % smaller | Diplomacy -1 |
| You left the line | No Union captain serves under you until you have finished three Union orders | Crews obey 5 % worse | Captain -1 |
| Open beacon | The Navy keeps your beacon on: every ship in range knows where you are, also when you only listen | Listening 5 % shorter | Science -1 |
| Bad papers | You start in debt to the Union: stipend 30 % smaller, and you owe what it lent | Loans cost 1 % a month more | Trade -1 |

You left the line cannot go with Academy command.

**Points.** Custom: 8 points in Captain, Gunnery, Engineering, Trade, Science, Diplomacy, at most 4 placed in one. The snippets come on top, 5 is the most, nothing falls under 0. The hexagon chart moves with each point. Premade, placed already: the lieutenant has Captain 2, Gunnery 2, Diplomacy 1; the volunteer has Trade 2, Engineering 2, Captain 1.

**Ships.** The four custom ships are designs of the present ship builder, so equal worth is the price of the parts, and no new model is needed.

| Life | Ship | For |
|---|---|---|
| Custom | Three ready designs of about 2,000 t, 12 people | fight · haul · explore |
| Custom | Blank: an empty hull and the stipend, equal to the price of a ready design | your own idea |
| Lieutenant of the watch | Jackal, gunboat · Common Watch, patrol ship (4,000 t, 20 and 24 people) | guard and attack |
| The volunteer | Ilmenite, miner with flak, a cutter and a crane, and no gun · Tranquility, second-hand frigate | work and defend |

Stipend: Freight family +15 %, A name in the assembly +10 %, Academy command -35 % (the fighter), Bad papers -30 %. For a ready or premade ship the difference is money at the start, or a debt.

## 2. The first mission: "Nobody answered"

The order follows the ship: a fighting ship goes to **fight** (a raider near the picket line), a hauler to **secure** (rare metal from a rock), an explorer to **explore** (a relay that went silent). A blank ship chooses. All three end at the same place.

| Beat | What happens | What it teaches |
|---|---|---|
| 1. Relay Nine, about 5 min | Captain Harrow gives the order, short and exact. You meet your crew and undock | orders, crew, Union manner |
| 2. Four hexes, 5 min | Time passes only when you move. A quiet point shows at the edge of your sensors | map, listening or scanning |
| 3. The hex, 5 min | You zoom in: rocks, the thing you came for, and a raider at work on a wreck. You hover over each to read it, and choose how close to go | five steps of sensing, hovering, choices on things |
| 4. The raider, 10 min | One weak ship. The Union way: bow to the enemy, one great gun, lasers when close. You time a second shell to arrive after its dodge. A ship without a gun learns the chase, the talk or the cutter at close range | the fight, or auto, or the chase |
| 5. The wreck, 8 min | A Union ship with one clean cut that no raider makes. Nine people live behind a sealed door. You split your crew | jobs, hours, finds |
| 6. It comes, 8 min | First a star goes out behind a rock. Then a point without heat, about 10 turns away. Your crew is outside: wait for them, leave them, talk (nobody answers) or fight. It is a Xenoform, about five times your worth | dread, countdown, choice, flight |
| 7. Relay Nine, 4 min | Harrow asks three questions and believes your logs. Then the reward | the rating |

- The wreck is there also when you flee from the raider or lose to it. A raider that wins takes cargo and goes.
- You cannot die. When your ship is broken, the Xenoform stops and goes. A Union tug finds you 19 hours later. Harrow: "Three ships met it before you. We found one of them." It is for this mission only, and no trick to repeat: a ship that goes dark later is not safe.
- Crew outside need 3 to 8 turns to come back, so those deep in the wreck come late. From the moment it arrives, the Xenoform stays for at most 12 turns, or until you are out of its sight. A jump started at the first sign is ready 2 turns after it arrives, so nobody misses it.
- The first fight has no ambush. An ambush can come from the second order on.

**The rating.** Three stars for each: **The order** (done, partly, given up) · **What you learned** (you listened to it; you scanned it, and it then knew you; you hit it, and your logs show what that did) · **Who came home** (the nine, and your own people). Money: 40,000 credits, plus 15,000 for each star. Standing: +1 for each three stars.
**One of three rewards:** a module of a better maker for your kind of ship · a veteran with a name, one of the nine if they live · a right: 90 days of free docking and repair at Union ports. Fewer than four stars: the second-best of each.
**Then:** the Union always has one open order. A refusal costs 1 standing.

## 3. Sensors

Distance at which a usual small ship with its drive on reaches each step, in km, with a basic sensor that only listens. A hex is 20,000 km wide.

| Step | You know | km |
|---|---|---|
| 1 | Something is there | 20,000 |
| 2 | Size and material | 5,000 |
| 3 | What it is, rough shape in 3D | 2,000 |
| 4 | True model, weapons, heat, crew, cargo, and what lies around it | 500 |
| 5 | Hidden threats: mines, ships that lie in wait | only super advanced, 3,000 |

- Better sensors: good ×2, advanced ×4, super advanced ×8. A scan: ×3 again, and every ship in range knows where you are.
- The other ship: drive off ×0.1; drive off and behind a rock ×0.02. So a hidden ship can be 400 km away before a basic sensor shows even a point, inside the 1,000 km of a fight. That is an ambush: you did not have even step 1. A ship that only coasts shows as a point at 2,000 km, so you have a warning.
- A scan does not go through a rock. It finds a hidden ship only with a free line, and it tells that ship that you are there.
- Hovering over a thing in the hex shows what the present step allows: from step 3 a rough shape that you can turn, at step 4 the true model and all that lies near it, as far around as your sensor is good.
- In a fight you can aim at the ship from step 1, and at a single gun, engine or module from step 4.
- Choices on a thing open at 50 km. The Science skill and the crew at the sensors change each distance by up to 20 %.

## 4. The fight

Both ships start 1,000 km apart and almost at rest to each other. A small ship thrusts with 1 g as usual and 1.5 g hard, a large one with half of that. Propellant for a fight: 12 km/s. All three are new numbers: the present ships have 0.9 km/s and a third of the push.

| Distance | Turns to get there from 1,000 km | Shell of a railgun | Missile (6 km/s after 30 s) | Laser |
|---|---|---|---|---|
| 1,000 km | 0 | 125 s, 2 turns | 182 s, 3 turns | at once, but 100 times weaker than at 100 km |
| 300 km | about 5 | 38 s | 65 s | 9 times weaker |
| 100 km | about 6 | 13 s | 32 s | strong; particle beams begin to work |
| Side by side | 7 to 8 when both close and brake, 10 to 11 when only you do | under 1 s | | boarding, wrecks |

- **What beats what.** A shell is beaten by a sudden dodge. A missile is not, but flak and decoys stop it. Light is beaten by distance and by turning the hull.
- **One heavy shell.** A railgun charges for a full turn, so each shell is a decision and not a stream.
- **Distance decides.** The chance to hit falls with the flight time and with how hard the target thrusts. The weapon shows it before you fire:

| Target, basic sensors | from 1,000 km | from 300 km | from 100 km |
|---|---|---|---|
| Coasts | 88 % | 99 % | 100 % |
| Usual thrust, 1 g | 28 % | 81 % | 98 % |
| Hard thrust, 1.5 g | 17 % | 69 % | 95 % |

  Rule: chance = 1 / (1 + e²), e = 1.6 × (flight time / 125 s) × (0.23 + 0.77 × thrust in g). Better sensors and crew make e smaller, down to half.
- **The sudden dodge** is 3 g for 10 s. It beats a shell that would hit, but only when it starts at the right time: 5 to 23 seconds before the shell lands for a ship that coasts, 5 to 33 for one at usual thrust. It is not possible in the 20 s after hard thrust. From 100 km only 5 to 12 seconds are left, and nearer than 40 km a shell comes too fast to dodge. It costs 4 % of the propellant, heat and a chance of injury, and the drive needs two turns of rest.
- **So staggering pays.** Two shells that land 30 seconds apart cannot both be dodged. All at once is right against flak, one after the other is right against a dodge.
- **Large ships cannot dodge.** They live by plate, shield and flak.
- **The cone.** In the 125 s of a shell a small ship at 1 g can be anywhere within 78 km (117 km at hard thrust), from 300 km within 7 km, from 100 km within 1 km. Sensors and crew make the drawn cone smaller. A dodge breaks out of it.
- **Timing.** Each weapon shows its seconds to impact and four orders: now, at second N, hold, arrive together.
- **Moving.** Set moves: close in, open the gap, circle, bow to the enemy, take cover. Captain skill sets how clever they are: at 0 the ship only flies the line, at 2 it keeps its thick plate to the enemy, at 4 it also saves its dodge for the salvo that matters. Or you click a point and see the path; normal or hard thrust.
- **Flee.** The same rules. Away means more than 2,000 km apart (they may still see you as a point), hidden behind something, or a jump. The jump engine charges for 12 turns, which everybody sees; each hit, dodge or hard thrust sets it back by 2. With equal drives nobody is caught, so weapons that hurt a drive decide a chase.
- **After the fight** you match speed with a wreck that drifts. The game shows the hours and the propellant before you choose it.
- **Ambush.** They were hidden from you: their first shells are 40 s away when you choose manual, auto or flee.
- **Auto** is always there; the crew does the timing, as well as its skill allows.

## 5. The wreck

| Job | Work for a small wreck | What comes each hour |
|---|---|---|
| Search | 12 person-hours | papers, people, small goods; the only job with rare finds |
| Salvage | 10 to 40 for each module | the module, whole or damaged, when it is out |
| Disassemble | 200 for the hull | plate, parts, nevenite by weight |
| Prepare a tow | 24 | nothing; at the end you can tow it |

- Everything that comes out leaves the wreck: weight is counted, so nothing appears from nowhere.
- A rare find has a 10 % chance for each hour of search by a team of four, at a random moment: about one wreck in four that you search to the end. What it is depends on whose ship it was.
- Visitors are real ships of the system that heard the call or saw your heat. You see them by the same five steps.
- When somebody comes, you can wait for the crew, talk, fight, or leave them, and people remember that. Crew outside need 3 to 20 minutes to come back, by how deep they are in. Baseline people must come back. Cyborgs can wait outside for up to 6 hours. Machines can hide in the wreck and be fetched later, and nobody holds it against you.
- The wreck belongs to its faction. Taking from it is a crime when somebody sees it or finds the parts later. In the first mission Harrow allows it.

## Numbers added while building (samples)

- A new captain has 5,000 credits. Bad papers: 10 % more debt than what was lent. Ready designs weigh 2,800 to 3,900 t, not 2,000, because their parts do; nine missiles for a ship with cells.
- A hex on the way takes 3 hours. The Bold captain leaves six hours before the plan.
- A scan, a call and listening to the thing take 1 minute each; it stays 12 turns. Its logs show what it does after a hit, after six turns near it, or when a Curious captain stays on it.
- No base pay for an order that was given up.

## Decisions of the Administrator (2026-12-25: all four as recommended)

1. Skill -1 for a bad snippet, or only the rule and the percentage? REC: with -1, so that the chart shows the flaw.
2. The first mission in three versions, or one? REC: three orders that lead to the same wreck.
3. "No faction" as a tenth choice, built last. REC: yes.
4. Old saves of the test game do not load. REC: accept it.
