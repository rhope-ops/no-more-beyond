# Takeover: repairs after the second check (plan, 2026-12-23, 10 PM Central)

Problem: `docs/reviews/2026-12-23-antigravity-handoff/SECOND-CHECK.md` lists 16 MAJOR faults that the referee tests do not see. Several are second returns of the same fault (B9, B10, B0, W7, G7, W15).
Way of work considered: (1) revert the bad rows: not possible, the rows share files; (2) switch the bad rows off: loses joins, tows and dens; (3) **repair forward, with a failing test on the real modules first, and switch off only what is not right after two tries.** Choice: 3.

## Block F, fights (play-world, danger, game-arena, game-me, join-crew, show-field, play-choice)
- F1 share: the arms of an enemy group together = the arms of ONE enemy of that profile for each own ship, for EVERY profile: mass for each foe = profile mass × the usual mass of its hull (`HABITS.mass`, doctrine.js) × min(1, own ÷ foes); late enemies count as foes. A Xenoform keeps its full mass.
- F2 profiles: numbers are fitted, not guessed. Goal for the start ship, auto, 1v1, 200 seeds, mean over the factions of the crews: deserter 60/45/30 % (port/border/deep), pirate 45/30/20, each ±7. Patrol and war fleet keep full strength (recorded decision); there the sign must say so and flight must work. 1v2 and 1v3 keep at least half of the 1v1 rate. The sign counts the ships on both sides.
- F3 first sight: ONE function gives the sight of a ship from its hull's own sensors AND its modules, and the same function serves both sides; size, heat, dust and rocks of the real place are passed in. It is worked out in `ready()`, where rocks and parts exist; dust from `content()`; the sensor quality goes to the sign. Goal over 1,000 real meetings (seeds 1–12): each of "me", "both", "foe" at least 20 %.
- F4 `fight.end`: "left behind" news and the penalty only when the state of the person is `left` and the player had the choice. "Exchange" really brings one of the player's people back for one of theirs; if there is nobody to exchange, the choice is not shown.
- F5 `told()` and `result()` read `setup.late` too, and so do `end()` of game-core and its event (owner by team); `ready()` never drops a listed enemy: the cap is applied by the one who makes the group, and a dropped ship is reported as not in the fight.
- F6 many ships: use the merge that exists on `local/westerlund-preview` (Ghost for 2, `drawMany()` for 3+, `renderShipList()`), delete `wrapStage`; with show-field-kit and show-field-sight (only the fight files of that branch); the shot of each ship is drawn; 3v3 for 5 turns has a test.
- Minor: play-choice skill of own second ships = the page's .6; escorts follow every `go` of the player's ship; message when an escort lacks nevenite.

## Block W, world and money (join-salvage, join-pirates, pirates-deals, pirates, join-holdings, game-panels, game-life, join-rivals, clear)
- W1 tow: a tow is one trip that goes on by itself at each stop, for own tow and tug; a meeting on the way pauses it and it goes on after the answer. Nevenite is paid for each leg. Cut: the wreck stays at the last stop PASSED (the start when none).
- W2 salvagers: they unload at home into the stock of the faction (mass balances), then go again; a new one costs the faction plate and credits and comes at most every 60 days.
- W3 escort: `beaten()` only for groups on the side that lost against the player; an escort that dies ends the contract with no gain; escorts must be at the player's place to join.
- W4 station: the amount may be negative; Guard lowers the chance of a raid, Haul moves goods between two own places each trip; Guard adds to the ships that defend already; if an effect cannot be proved, remove the control.
- W5 ransom: "by force" opens a real fight with the group that holds them, no standing for people the player's own group took; "carry" pays when the player arrives; the day on the page is the day in the rules.
- W6 den: guards must be in the hex; the store ship is a real ship of the group and is not made again; it does not count in `classOf()`; store ships of ended groups go with the group.
- W7 hide or fly on: the grid of 342 cases is a script in the repo; best = lowest expected cost in credits (days, supplies, damage and the lost find priced). Each choice is best in 20–60 % of the cases, by a cost that the player sees (days, supplies, the find that is lost, the hunter that waits).
- Minor rows of SECOND-CHECK W5, W6, W10, W1, W12, den "Trade", `|| 1`: one goal and one test for each. The rival check in `clear.test.mjs` gets its secret data back.

## Block G, the great war (game-war, leaders-great, join-leaders, leaders-war)
- G1 join: the ship TRAVELS: join is allowed only where the host is (muster place) or on its way, and for a defender the place under attack; the ship flies with the host, uses days and nevenite, and any other trip ends first. The battle waits for the player's fight: one battle, one result, the player's result shifts it, then the war goes on. Both fleets are marked as fought when the fight opens; a plan that ends on that day first settles the open battle.
- G2 each end of a plan (peace, break, timeout, defeat) goes through ONE function that sends `great.done`, clears `war.joined` and tells the news. "Leave the host" is an act.
- G3 supply: no goods without pay; trust from supply has a cap for each day and falls with repetition like other deeds. G4: the aim is not returned to a player who does not know it. G5: a peace offer has an answer and an effect. G6: guests go only to a station of the victor or to a free one.

Owners of shared files: `game-core`, `game-me`, `play-world` = block F; `game-panels` = block W. Another block writes the wanted change as a short list for the owner.
What can go wrong: a balance number that fits only the test seeds (fit on seeds 1–100, prove on 101–300); old saves (missing fields are read as empty).
Test: each row has a test that was red on 3aaa4119. Then all test files, the 25 referee tests, and the browser: new game, 1v2 and 2v2 with real buttons, second enemy chosen, save and load, tow, join. Old tests that ordered rules made untrue (game-life 3, melee-world 1, pirates-deals 5) stay red until the Administrator decides.
