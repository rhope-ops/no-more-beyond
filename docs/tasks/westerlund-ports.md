# Plan: talks, ports, drydock, trade and your own ships

Date: 2026-12-25 · State: answered by the Administrator on 2026-12-25 with changes (the last section); work starts after step 2 of the Union plan · Rules it follows: `docs/specs/westerlund-decisions.md`, sections "Diplomacy and docking" and "Ports, drydock and trade". All numbers are samples until a test has measured them. Screens are plain and working; their look comes later.

## The plan

**Problem.** Talks, prices, crime, yards and loans exist as rules, but as separate lists. A port has no queue, no fee and no inspection. A second ship can get orders in two places (`join-crew.js`, `join-holdings.js`), but one of them only pays a sum each month and the ship stays where it is. The world counts in days, a port needs hours. So nothing makes one port feel different from another, and money has no use as a fleet.

**Done means.** In the browser, without help: hail a ship, dock at a Union and at a Golden Federation port and be treated differently, repair, take a contract, buy a second ship, give it a route, and learn later that it earned or is missing. A robot player does it for 5 years in 20 worlds with goods and money in balance. The Administrator plays it and says yes.

**Designs**
- A. One new system "port" holds what no system has: the queue, the terms of a port for you, inspection, and what is refused. All else is asked from the systems that own it (prices: trade; standing: leaders; crime: pirates and law; repairs: yard).
- B. Put these rules into the trade system. Fewer files, but trade then knows politics.
- C. A page for each faction with its own rules. Most color, ten times the work and the faults.
- Choice: **A**, with one row of data for each faction. The rows are the approved table in the decisions file, answer 11. Most are numbers; four need a rule of their own: tribute (Golden Federation), the gift first (The Congress), a share of each trade (Spacers Guild), salvage or a favor (Perdition's Reach). Xenoforms and Demiurges have no ports.
- Your ships: one system "orders" takes the place of both present ones; the monthly sum of `join-crew.js`, which can make money from nothing, goes in the same step. An order is a plan of steps. The ship moves by the same roads, fuel, berths and prices as you do. Not a sum of money each day: a robbed ship must be a real ship at a real place.

**Order of the build** (after step 2 of the Union plan, because a hail and a berth need the hex; each step ends with a test, a fresh review and a page to open)
1. Hail: guess or know who it is, six things to say, the deal table, lies without dice, and one book of news (who knows what, since when). Late news of own ships uses it too.
2. The port: berth, queue, terms, inspection, the station that you touch. It uses the clock of hours that the wreck of the Union plan gets first: 24 hours are one day of the world.
3. Drydock: three repair buttons, foreign modules, ships to order.
4. Trade: local prices, live stock, contracts, passengers, secret loads.
5. Your own ships: orders, late news, missing ships.
6. Changing sides, and politics that is hard.

**Stays:** `talk.js`, `leaders*.js`, `join-economy.js`, `ship-yard.js`, `law-data.js`, `join-pirates.js`, loans, crew. **Changes:** their screens, `game-me.js` (docking takes a turn in the queue), `join-yard.js`, `join-crew.js` and `join-holdings.js` (their orders move out), `pirates-player.js` and `game-me.js` (dice in talks go), `leaders-news.js` (the one book of lies and news). **New:** `join-port.js`, `join-orders.js` and their data files.

**What can go wrong**
- Endless money from ten ships on one good route. The stock of a port is real, so each load moves the price against you; the robot player measures it.
- Waiting is dull. A queue shows its hours before you ask, and you can leave, pay, or use rank to go ahead.
- A money pump inside one faction. Today all places of one owner have one price, on purpose. Local prices may differ only by less than the cost of the way between them; free ports and other factions differ more. Measured before the rest of step 4.
- Lies that always work or never work. A test plays each lie against what the other side can know.
- Speed: 20 own ships must add under 1 ms to a day.

**Test.** Balance of goods and money · each faction row has a test that its port treats two captains differently · the odds of far fights agree with 1,000 fights by auto · a robot that tries to cheat: free repairs for resale, selling secret loads, the same lie again and again · the Administrator's own play.

## 1. Hail and talk

- **Who answers:** a named person with a seat, a mood and a memory. Your standing with the faction and with this person both count.
- **Six things to say:** ask who they are, trade, ask for or offer help, warn or threaten, surrender or demand it, lie about yourself.
- **The deal table** is the same for all. At key moments spoken choices appear, and each of your two personality picks adds one of its own.
- **Who is it?** Far: a point. Nearer: the shape, with a guess such as "Union or Navy, large". Near: name, flag and state. A false flag holds until somebody is near enough to see the shape. Who knows your ship by name is never fooled. (This brings back a part of limit 6, which you left out on 2026-12-24; answer 2 asks for it.)
- **A lie** is a claim: who I am, what I carry, where I come from, who is with me. They compare it with what they can see, what news has reached this place, and what they know of you. If nothing speaks against it, they believe it.
- **Found out later:** when news arrives that does not fit, the person and the faction both remember. Three known lies in one faction: your claims count for nothing there, and somebody may use them to threaten you. Allies share this news. A lie fades to half in a year.
- **A threat** works when they think that you can do it and that you would. Your ship, your past fights and the pick Ruthless count.

## 2. The port

- **Docking:** ask for a berth in the hex, a short approach in 3D that you can skip, then your ship in its berth. You touch the market, the yard, the crew hall or the faction office; a small station has one or two of them. Several services run at the same time.
- **Terms** come from four things: the row of the faction, your rank, what your own faction pays for its captains, and politics between the two factions. The port shows the reason: "Free: you are a lieutenant of the Union."
- **Queue.** Real ships use real berths: convoys, fleets and traders of the world. Small port 2 berths, large port 12. If queues are empty in the test, ports get fewer berths, never invented ships. The largest ships never dock; a shuttle goes over. Warships in a war go first. You may wait, pay, use rank, or leave.
- **Inspection** depends on the port, your name and the news. They see what their scanners can see; a hidden hold is a module, and it can be found.
- **You cannot or will not pay:** the port chooses from bargain, debt, work, cargo or a plain no. Which of them it offers depends on faction, rank and politics. An enemy or an unknown captain may only hear no. Who runs is wanted there.
- **Care packages and tribute** are real loads: a Union convoy brings food to a poor port; a Federation port takes a part of your hold or money.

## 3. Drydock

- **Free repair** (Union) is for the ship that you command, for wear and up to 25 % damage, once in 30 days. A bought or towed wreck pays the full price.
- Your ship lies in the dock. Three buttons: **Repair all**, **Repair what the money allows** (drive, reactor and hull first), **Repair this section** (touch it). Each shows price and hours before the click. For this, every ship keeps its damage by section; today only a fight that you saw does that.
- In space the crew patches with spare parts until 25 % damage is left (the present rule of a repair on the spot). A large ship with a workshop module repairs to 100 %, with time and material.
- A foreign module works at 70 %, and grows to 100 % in 60 days with an engineer who learns it. Without an engineer it stays off. Some ports refuse it or report it.
- **A new ship:** buy it, capture it, earn it by rank, or order it. The yard works out the days from the design (the small start ship: 15). You see it grow when you dock there. You pay a third at the start, a third at half, a third at the end; if you do not pay in 60 days, the yard sells it and keeps a third. If the port falls, the ship is lost.

## 4. Trade

- Stock and prices move while you trade, by real ships that load and unload. The price on the table holds for one hour of the port. A port with an empty shelf pays more than its neighbor.
- **Contracts:** goods, a place, a last day, a payment, and a penalty. **Passengers:** want speed and safety. **Secret loads:** pay three times as much, and you do not learn what it is unless you look. You leave a deposit, the seal shows if you opened it, and the sender remembers a load that never arrived.
- **Smuggling:** each faction forbids its own list. Four ways: hide, lie, bribe, or sell to a ship outside the port.

## 5. Your own ships

- **Orders** are a job and three limits. Jobs: carry goods on a route, trade between factions and free ports, mine, salvage, escort, patrol, scout, wait. Limits: how much money it may spend, when it runs or fights, when it comes home for repair.
- Each ship needs a captain. Skill and character decide how well the order is done, and whether they stay loyal.
- **News is late.** You see where the ship was at its last message. A fight far away is decided by odds that are measured against auto. You hear of it when a message or a survivor arrives, or when the ship misses its day: "Overdue: 4 days."
- A missing ship is a real wreck, a prize or a runaway at a real place. You can search for it.

## 6. Changing sides and politics

- Four ways: an invitation after proof (deeds, standing, trust), a payment to quit, a threat with your exposed lies, or your own request. The price of a request: money, a deed, a secret, or a ship.
- Your old faction calls you a traitor, wants its loan and its ship back, and may hunt you. Crew who believe in it may leave.
- Politics is open from the start but hard: each step needs standing, a person who speaks for you, and something to give. Wars start and end without you.

## 7. News and who has it faster

| Who | How fast news travels |
|---|---|
| Most people | With ships: days |
| ASI | One sync a day |
| No More Beyond, UIC | At once between their own large stations (a link learned from the Xenoforms); from there by ship. If a station falls, its link is gone |
| Innumerable Vanguard | At once between all of them, everywhere |

- The Innumerable Vanguard can never be played, also not in the sandbox, and nobody can join them as a captain. As allies they share what they see at once: your far ships report and take orders without delay where a ship of the Vanguard is near. As enemies, what one of them sees, all of them know: a fleet can come for you from everywhere, and no lie works twice.
- Orders to your far ships use the same roads. A captain with a contract of No More Beyond or UIC may send orders by their link, for a fee, and they can read them.
- Sample: both powers start with a link between their two largest stations and add more as they build.

## Decisions of the Administrator (2026-12-25)

1. **Fleet:** no free number. "a faction must trust you to command multiple ships. you have a prestige/renown value with them that must be appropriate to command a larger ship or multiple military warships. freighters/logistics are more flexible." So: renown is kept for each faction. It opens larger warships and more warships. Freighters need little renown, only a captain, pay and fuel. It replaces the limit by level and command skill in the sandbox.
2. **Far orders** travel as slowly as the news. See section 7.
3. **Your ship is lost:** you go on from another ship that you own. With none left: a gift, a loan, a mission or a lower rank.
4. **Your captains** "are treated as an extension of you for the purpose of diplomacy, for better or worse based on faction politics." So they get your terms at a port, your enemies and your bad name, and what they do counts as done by you. Free repair is once in 30 days for the whole fleet, so that it cannot be sold.
