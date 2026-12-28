# Plan: a whole station of the Spacers Guild in the FF look (2026-12-28, after one fresh review)

**Problem.** The FF port screens are a row of nine buttons over nine pictures. He wants a real berth and queue, live prices, a yard where you touch your ship, and "it's different from just a generic screen with trade buttons" (644). He refuses menus in another color, dense panels and small text. His laptop is weak.

**Outcome.** On a private page a person asks for a berth, waits or goes ahead, makes a deal, repairs, hires and takes a mission, without help. Done = rules tested in node, 0 page errors, 0 overlaps or cut texts at 1280x720, 1920x1080 and 2560x1440, and a fresh reader names the job of each place.

**Designs**
- A. Live 3D station with the camera flying in it. Best motion, but over 100,000 triangles beside live text on a weak laptop.
- B (chosen). Stored pictures of our own models, all from cameras at one real station, with live marks on them. Touch a part: the picture moves toward it and the next one opens there. Each ship at a berth is its own cut-out, so it comes and goes with the queue. No 3D runs, so a still screen costs almost nothing. Price: no 3D approach to the berth (1018) and no visible damage on your ship; both are named to him as left out.
- C. The nine old screens in new colors. Cheapest, and it is what he refuses.

**The station.** Market Street (`works-four.js`): it has his Yes (835) and was in no page yet. One street of 11.7 km with piers, homes, and a part and a sail for each family, so all five places are on it. The deal is at the family table, the picture of a room with his Yes (1076).

**The kit (`guild-kit.js`, `guild.css`).** Takes camera, labels and marks from `screens-kit.js`; drops its bar, its row of buttons and its sheets. Every place has the same frame: where you are and the way back top left, day and money top right, your ship and cargo bottom left, one main act with price and risk bottom right. Text 15 px or more at 1280x720. Esc goes back, Tab reaches each mark, Enter does it.

**The rules (`guild-port.js`, no drawing, tested).** Written small on purpose: the joined world is 180 files and moves by whole days. It takes its numbers from the real files: base prices (`eco-data.js`), who cares for which good and 15 % off to 40 % more by liking (`FAVOUR`, 854), the curve of `eco.js` (a test compares both). When the station joins the game, `join-economy.js` and `talk.js` take over and only the favors are new.

**Clock.** The port lives while you are docked: one second is one minute, ships unload, stock and prices move (1018). Work and waiting are your orders and jump the clock (1021).

**The Guild's way (favors are an idea, for his verdict).** Each good runs on a line across the table between you and the family that cares for it: pull it toward them or toward you. The screen always says what you give, what you get and who then owes whom. A small difference needs no money: it goes on the family's tab in credits. At 2,500 the tab becomes one favor. A favor you hold works in the whole station: ahead in the queue (Halloran), a hand without a fee (Adeyemi), a repair by night (Castellane), a warning about a mission (Varga). Owe a family three and it deals for money only; the mission or a payment clears it.

**What can go wrong**
- No browser here: pictures and checks run at GitHub through another thread. The first run draws two or three cameras for each place and checks the page too.
- A money pump. Tests: 2,000 random visits, one deal split in 50, and buy then sell back.
- The table picture is 1920 wide, so it is softer at 2560. Said in the report.
- The yard shows the fixed places of the Jackal, but the hull list waits for his view: only parts of one hull are used.

**Test.** `guild-port.test.mjs`; `tests/westerlund_guild_visual_e2e.py` plays one visit; fresh code review; fresh reader.
**After the first pictures (same day):** the crew hall is the same table as the market, because names on blocks of houses show nobody and the Maintainer refused the old crew pictures; each family speaks for one person. The yard looks from near and above, words stand over and under the hull, and each broken part is a real hole made with the damage model of the fight (guild-hurt.js); a repair takes it away.
**Added the same day (his words of 11:31, 11:33 and 11:35 AM Central):** (1) the inventory: the open hold of the ship, one bay for each good (`ff-hold.js`, part of the kit), from the ship's name or with I. The beads of the table work there too. (2) The deck in open space (`guild-deck.js` rules, `guild-deck-view.js` screen, `deck-scene.js` picture): by radio, only goods and money, and all four families must agree. Both use stored pictures: the empty scene and six layers of containers, so a container can come and go with no 3D.
