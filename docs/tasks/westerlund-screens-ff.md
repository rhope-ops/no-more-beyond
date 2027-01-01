# Westerlund: every screen in the manner of Falling Frontier

Order of the Administrator, 2026-12-24, about 8:44 PM, to the question if the Falling Frontier pictures are the direction for the game interface: "sort of--i really like some of your current designs. show me the FF version of every single screen in the game."

**So:** a second version of each screen beside the present one. Nothing in the game changes and no present design goes away. The Administrator then chooses for each screen: now, new, or a mix. The learned method: `docs/tasks/westerlund-look.md`, row 6. No copy of a layout, mark, name or text of that game.

**Second version, free** (the Administrator, same evening, verbatim): "have a 2nd one: the FF design with no prior constraints." So each screen has three states: Now, FF (our rules, below) and FF free. For the free one no earlier rule on interface, layout, colour, type, text or screen order holds, and its designer does not look at the present screens. It may join, split or drop screens, if each job of the list can still be done. What stays: true names and facts of the game, no copy of another game, and a person can read and use it.

**The screens** (from `game.js`, `game-panels.js`, `one-look.js`, `hub-page.js`; the builder adds what is missing here)

| Group | Screens |
|---|---|
| Start | 1 title and menu · 2 new game: background, faction, ship · 3 saved games and settings |
| Maps | 4 all star systems with gates · 5 one star system · 6 a world with its hexes, moons and stations · 7 a field of rocks or a deep place |
| Travel | 8 plan of a trip with fuel, days and risk · 9 on the way · 10 a stop on the way: a meeting, a call for help, pirates |
| Port | 11 trade · 12 ship and stores · 13 crew · 14 law · 15 yard and ship builder · 16 laboratory · 17 work · 18 powers and leaders · 19 holdings |
| Found | 20 search · 21 wrecks and salvage · 22 structures · 23 pod, rescue and tow |
| Talk | 24 a talk with goods on both sides · 25 a talk with a Xenoform |
| Ship | 26 ship hub, whole ship · 27 one room with its people |
| Fight | 28 before the fight: what you know of the enemy, fight or flee · 29 plan: aims, weapons, seconds, heat · 30 large battle with a choice of target · 31 the film with its few marks · 32 result, replay, prize |

**Rules for the FF version** (not for the free one). The thing is the screen: marks, rings, paths and labels lie on the world, tied to it by a thin line. Text is small, straight, in one narrow family with even figures, never under 12 px at 1859 x 935 and with contrast 4.5:1 or more. Pale teal = yours or chosen, orange = hostile or warning, red = danger only, grey = the rest. One bar at the top: day, money, nevenite, stores. Real names, values and rules of the game; no invented function. Each main act shows its price and its risk. Works with keys. The laptop with no graphics card holds 60 FPS on still screens.

**Designs.** (a) Pictures only: fast, but a click shows nothing. (b) One page with each screen as real marks and text over a stored picture of the real models, hover and choice work, the present screen beside it. (c) Into the game at once: refused, the choice comes first. Choice: (b).

**Order.** First the shared kit and screens 5, 11 and 29; a hard look at them; then all others. Proof: every screen opens, no text overlaps or is cut at 1859 x 935 and 1280 x 720 (test), a fresh reader says what each screen is for and what the main act is.

## The page

"Westerlund screens: Now, FF, FF free" (private): https://claude.ai/artifact/BsRT1m3sbw6JzB2CGgvSQ7. Build: `node pack-page.mjs <rollup folder> <new folder> <old folder> --page=screens`. The content check reads no font file, so the copy takes its fonts from Google Fonts.
