# Westerlund: what the 23 old plans left unbuilt (2026-12-28)

Checked against `docs/specs/westerlund-now.md` and the code at 7afdbc4e. Code was read; no page was opened. A row is an idea, not an order: the Maintainer chooses. The number is a line of `westerlund-decisions.md`. Source = `docs/tasks/westerlund-<source>.md`. (?) = less sure that it is missing or still wanted.
**The main cause:** the guided sandbox and its new fight (`far-*`, `pass*`, `duel*`) use few of the old modules. Much below is built for the older game page only ("older page").

## The new fight and its map
- No terrain: rocks, ring, gas, ice, wrecks, mines and sun must come from the hex. Older page has it (`field-make.js`). Source: fields
- The sky is one fixed picture; body, ring, moons and star must fit the place (651). Older page has it (`sky-of.js`). Source: sky
- Enemy numbers are made by hand; use the strength order of the factions, and 4 ships = one of the next size (1006, `strength.js`). Source: strength
- Measure all factions: a good player wins about 75% of even fights, the crew alone 25 to 30% (455). Only fights against Congress are tested. Source: strength
- (?) Before a fight, show the enemy's strength with errors, and the chance of "Let the crew fight" and "Run" (804). Source: playable
- (?) Inner and far parts of the enemy stay unknown until an active scan, which also shows you (986). Source: playable
- You can't give up. The enemy captain should then decide by how you fought, your name, politics and character (934). Source: terms
- Before and in a fight, one line says what giving up costs now; after it you answer once: accept, name a deed, pay or fight on. Source: terms
- After you give up, that faction leaves you alone for about 20 days; if you attack it first, you break your word. Source: terms
## Fields and sky, all pages
- A fight at a station or yard has no field: no steel as cover, no angry owner when you hit it. Source: fields
- Demiurge works, Xenoform signs and mines in rock have no field of their own. Source: fields
- (?) The map doesn't say if a place is good or bad ground for your ship against this enemy. Source: fields
- (?) The captain doesn't use the heat of a near sun to choose where to go. Source: fields
- No body in the game is the Demiurge home world, although it can be drawn (`work: 'hearth'`). Source: sky
- A fight at a gate shows neither the gate nor the system behind it. Source: sky
- (?) Demiurge ruins on a body don't show in the sky or from the ship. Source: sky
## Crew and people
- 16 of 17 timed orders in `abilities.js` (hot loading, spray cooling and so on) are offered, but do nothing (598). Few orders are wanted now (1215), so choose again. Source: crew-3, crew-2
- Command, Helm, Sensors and Deck don't change a fight; only Gunnery and Engineering do. Source: crew-3
- (?) Ships of the factions carry named special people whose death or wounds stay (1906). Source: crew-3
- (?) People you save stay aboard until a port; there you free them, ask a ransom or hand them over. Today it is settled at once. Source: adrift
- Shooting people outside must count as murder for the leaders; today it is a small theft. Source: adrift
- (?) A call from people left outside must show their true number and kinds, and end with their air. Source: adrift
## Ships and yards
- You paint your own ship at a dock: form, two colors, emblem and wear (813). `orders.js` line 81 says "Built"; it isn't. Source: paint
- Seat of Power (Federation), Shade Tree and Market Street (Guild) have his Yes, but aren't in the game (`works-four.js`). Source: yards
- Fleet Review (Federation) and Sunny Side (Guild) have a Maybe: a better version and a new answer (835). Source: yards
- (?) A stolen ship looks stolen: new paint over the old, added guns (46). Source: pirates
- (?) Whips, seven Congress drones with one mind, hold a dead ship until the mind has moved in. Hull limits there: 8,000 triangles small, 20,000 large, 2,500 fighter. Source: congress-hulls
## War, intelligence and talk
- A faction or you project a false fleet as a lure (1943); only a trial does it (`intel-run.js`). Source: intel
- Weapons you use reach the enemy yards through survivors, and they build against you. Source: intel
- An enemy overhears a last message or catches an escape pod, and learns from it. Source: intel
- (?) The mind of a dead Reach ship comes home and tells, so the Reach learns from a total loss. Source: intel
- The special talk picture of each faction is only in previews; the game uses lists and buttons (644). Source: interface-2
- Talk with a Xenoform (ship name, memory, cook for a night, secret path, "it forgets you") has no effect. Source: interface-2
- (?) You can't free your people from a faction in a talk; it takes the payment and frees nobody. Source: interface-2
## Runs, quests and money
- Who hunts you for a Demiurge piece acts in its own way: offer, demand, theft, blockade, boarding. Today they only turn hostile. Source: run
- New Game+ has stronger enemies and other events (545); the values exist, nothing uses them. Source: run
- (?) New Game+ starts with a Demiurge module on your ship, which you can sell (849). The plan is older than this rule. Source: run
- (?) 27 of 119 kinds of quests give you no choice. Source: quests-sandbox
- (?) Who searches for the home world gets poorer, builders earn too little, fighters get 7 to 13 fights, not 15 (30 simulated lives). Source: sandbox-repair
## Campaign (after the sandbox, 958)
- No page plays the 181 missions: steps, speaker, choices with price, warning before what can't be undone. Source: mission-screen, campaigns
- (?) Your background must change skill and number of orders in a fight; no fight reads it. Source: campaigns
- Two missions per campaign about its Kilo, extra lines in 36 missions, and a start with it almost ready. Keep the Kilos secret (1296). Source: campaigns-kilo
## The plans
- Keep three: `terms`, `paint`, `campaigns-kilo`. Nothing of them is built, and their detail stands nowhere else.
- The other 20 can go when the Maintainer says so. Nothing left over in: `balance`, `fight-rules`, `fidelity`. No file links to any of the 23.
