# Handoff to Antigravity: the systems of Westerlund (2026-12-23, Central time)

You are Antigravity (AG). You do **all code and systems work** of the new game in `previews/westerlund/`. You make **no visuals and no audio**. Claude checks your work tonight, commit by commit. This file is complete: read it to the end before the first command.

The goal, in the words of the Administrator: "don't worry too much about the campaign yet; get these sandbox sim components and functions working and wired together". So: every system is real, joined in one playable sandbox (`game.html`), with no stand-in, and each one gives the player a meaningful choice.

## 1. Limits (a commit that breaks one of these is refused)

| # | Limit |
|---|---|
| L1 | **No visuals, no audio.** No new or changed ship, station, world, sky, material, shader, picture, icon, color, font, layout, animation, sound or music. The Administrator, today: "AG is terrible at visuals so I don't want it making any. have it do all the coding and systems work." Claude sessions work on visuals at the same time. |
| L2 | You may add **plain controls** to the desk of the game page: rows, buttons, fields and sentences, only with the helpers that are in `game-panels.js` (`h`, `p`, `row`, `btn`, `pick`, `field`). No new CSS. No change of `game.css`. |
| L3 | **Do not touch these files:** `fleet-*.js`, `yards-*.js`, `colony-*.js`, `roles-*.js`, `draft-*.js`, `arms*.js`, `show-*.js`, `sky-*.js`, `field-make.js`, `field-draw*.js`, `spill*.js`, `hub.html`, `hub.css`, `hub.js`, `hub-view.js`, `hub-rooms.js`, `hub-works.js`, `hub-people.js`, `one*`, `talk*.js`, `*.css`, `stills/`, `audio/`, `content.js`, `game-look.js`, `game-models.js`. If a task needs a line there, write the line in `REPORT.md` under "Needed from Claude" and go on. **One exception:** for block B you may change `show-field.js` (the fight screen), only to place the models that exist for more than two ships, to choose a target, and to add rows of text. A Claude session changes the sky lines of the same file: leave those lines alone. |
| L4 | **Branch.** Work only on `ag/westerlund`. Never push to `main`, to `claude/loving-turing-ahimfn` or to a `claude/westerlund-*` branch. Merge nothing to `main`. |
| L5 | **Git.** No force-push, rebase of pushed commits, `reset --hard`, `clean`, `stash`, or `--no-verify`. Take changes from other branches by `git merge`. |
| L6 | **Tests are the referee.** Do not delete, skip, loosen or rewrite a test to get green. Do not raise a time limit. When you think that a test is wrong, leave it red and say why in `REPORT.md`. New rules get new tests. |
| L7 | **Balance numbers stay.** Do not change: levels in `strength.js`, `intel-odds.js`, `MATCH`, weapon numbers in `parts.js`, prices that have a test. You may measure them and write the result down. New numbers of a new system are samples: put them in one table at the top of its file. |
| L8 | **Guard files stay:** `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.check`, `.check.lock`, `scripts/`, `tools/git-hooks/`, `.github/`, `docs/claude-context.md`. |
| L9 | **The repo is public.** No real name, email, account, machine name, key or path of a home folder in a file, commit, log or picture. No name of an AI model in a commit or file. |
| L10 | **True reports.** "Passed" means that you ran it on that commit and it passed. A test that did not run is "not run". A part that is missing is "not built". A stand-in is not a system. |
| L11 | No new dependency. No build step. The game code uses only `three` 0.187.0, and rules files use nothing. |

`AGENTS.md` holds the rules of the repo; they bind you too. The lessons of the last handoff to you: `docs/reviews/2026-12-12-antigravity-handoff/LESSONS.md` (parts A and B).

**Decisions.** Do not stop to ask the Administrator. When a choice is open, take the option marked REC in `docs/tasks/westerlund-waiting.md` or in the plan; when there is none, take the simplest option that keeps the words of the Administrator in `docs/specs/westerlund-decisions.md`, and write it in `REPORT.md` under "Choices I made". Stop only for: a cost, a secret, a rule of section 1, or lost work.

## 2. Start

```bash
git fetch origin
```
```bash
git switch -c ag/westerlund origin/claude/loving-turing-ahimfn
```
```bash
bash scripts/check.sh --kit-install
```
```bash
npm install --prefix ../nmb-three three@0.187.0 playwright@1.63.0
```
```bash
npx --prefix ../nmb-three playwright install chromium
```

These two packages are test tools beside the repo, not dependencies of the game. Then set `THREE_DIR` (the rules tests and scripts read it) and `NODE_PATH` (the browser scripts find `playwright` there). In bash:

```bash
export NODE_PATH="$(cd ../nmb-three/node_modules && pwd)"; export THREE_DIR="$NODE_PATH/three"
```

In PowerShell:

```powershell
$env:NODE_PATH = (Resolve-Path ../nmb-three/node_modules).Path; $env:THREE_DIR = "$env:NODE_PATH/three"
```

Node 22 or later. The hook `pre-push` runs the fast checks and the content check at each push. If it says `DENYLIST` or `KIT PACKAGE`, read its text; if it still blocks, stop and report it. Do not go round it.

Commands that you use all the time (from the root of the repo):

| Use | Command | Good result |
|---|---|---|
| All tests of the folder, each file alone | `node previews/westerlund/run-tests.mjs --jobs=4 --out=run-tests.txt` (do not commit the text file) | `N of N files green`, minus the red list in section 4 |
| Some tests | `node previews/westerlund/run-tests.mjs join-leaders game.test` | green |
| Lint | `python3 tools/check.py --lint` | `CHECK PASS` |
| Each control of the desk, in a browser | in `previews/westerlund`: `node game-desk.mjs <THREE_DIR> <folder for a picture>` | `broken 0` |
| One play of the page, in a browser | in `previews/westerlund`: `node game-play.mjs <THREE_DIR> --seed=7 --fights=1` | exit code 0 |
| A meeting that becomes a fight | in `previews/westerlund`: `node game-meet.mjs <THREE_DIR> <folder>` | no page error |
| Simple players over years | `node previews/westerlund/sandbox-play.mjs` (usage: first lines of the file) | table |
| Play it by hand | in `previews/westerlund`: `python3 -m http.server 8000`, then open `http://localhost:8000/game.html` | the game |

Traps: a time limit can fail on a busy computer, so run that file again with `--jobs=1` before you call it red. A new `.js` file needs its name in `CODEMAP.md`, else lint fails. `git merge` conflicts in `CODEMAP.md` are rows of a table: keep both sides, one row for each topic.

## 3. How the code is made (read these, in this order)

1. `docs/tasks/westerlund-world.md`: **the contract.** One world `w` of plain data. A system is one file `join-<id>.js` with `start, step, on, acts, asks, fight, look, view`. It writes only its own part; shared things change only through the tools `x`. Dice only `x.r()`. No `Math.random`, no `Date`.
2. `previews/westerlund/game-core.js` (header), `game-systems.js` (the list `SYSTEMS`), `game-panels.js` (the desk), `game-panels.test.mjs` (each act must have a control on the page).
3. `CODEMAP.md`, section "Westerlund preview": what each file does.
4. `docs/specs/westerlund-decisions.md`, from "New systems and orders (the Administrator, 2026-12-23" to the end: the words of the Administrator. They win over each plan.
5. The plan of the task that you start.

**The house style:** small pure rules files with a table of numbers at the top; one join file; a test file beside it; a comment only where the reason is not plain; sentences for the player in simple English that say what happens, what it costs, and why. Books must close: no kg and no credit comes from nothing. The same seed gives the same game, also after save and load. A step costs less than 2 ms a day on average.

**What has gone wrong before, so look for it in your own work:**
- A control on the page that calls nothing. `game.js` dropped the third value of an order, so no desk button worked, and all tests were green. Press the real button in a real browser.
- A function that is built, tested and never called from the game. "Done" means that a player can reach it from `game.html`.
- A money pump: an act that can be repeated for credits. Try each new act 100 times in a test.
- A secret in `view`: the page may know only what the player can know.
- A test that never ends, because the test player does not answer a new question. When you add a question that stops the clock, teach `game-bot.js` to answer it.
- A name that is used for the wrong thing: `sides[1 - k]` means "the other ship" and is wrong with three ships.

## 4. State at the start

The branch holds all systems in one tree: map with 24 star systems, war of 9 factions, trade with supply, gates, pirates and law, yard, research, leaders and news, run and quests, Demiurges, crew, hub, damage for each part, rescue, salvage. It was joined today and **no fresh reviewer has read the joins**. Not reviewed: the choices at the conflicts in `join-leaders.js`, `join-crew.js`, `join-economy.test.mjs`; the row "Ships that you can sell here"; `damage` in `SYSTEMS`; `fighter` in `game-serve.js`. Work of other sessions that is in the tree and not finished: battle of several ships, first half of step A (more than two ships do not work); terrain choices (the enemies now have nerve, so the odds on the game page changed).

**Tests on this tree so far** (2026-12-23, 1:33 PM, each file alone, on a busy computer). There are 109 test files; a full run did not end before this handoff, so AG-A1 makes the full table.

| Result | Files |
|---|---|
| Green | `game.test` (49), `join-leaders` (40), `leaders.test` (35), `leaders-news` (28), `join-economy` (38), `join-story` (25), `join-game` (19), `leaders-gates` (12), `game-arena` (4) |
| Red | `join-modules` 3 · `join-salvage` 1, 5, 15, 18 · `join-holdings` 4 · `join-supply` 3 (a careful simple player) · `game-panels` 1 (the act `supply.work` has no control on the page: AG-A1) |
| Red on the old tree, not repeated here | `join-rescue` 5, 8, 16 · `pirates-talk` 2 · `intel`, `intel-film`, `intel-pair` · `eco` "real ships: without gas" · `game-long` |
| In a browser | `game-desk.mjs`: 15 controls work, broken 0. `game-meet.mjs`: a meeting becomes a fight and 10 seconds of it run; no page error. The forecast for auto was 0 to 5 % there (goal: 25 to 30 %, AG-B5) |
| Not run | `scripts/check.sh` in full, Firefox, a graphics card |

`net::ERR_FAILED` in the two browser scripts is an outside file that this computer could not load; it is not a fault of the page.

What must stay true at each commit after AG-A1: the game starts from `game.html`, `game-desk.mjs` says `broken 0`, `game.test.mjs` and `game-panels.test.mjs` are green.

## 5. The work, in order

One task = one or more commits; each title starts with the id: `AG-A2 rescue: …`. Push after each task. Do block A first and in order. After that, blocks B to E and G can run in parallel with one agent for each block, each in its own git worktree on a branch `ag/westerlund-<block>`, merged into `ag/westerlund` when its tests are green. Never let two agents change the same file at one time; the table in section 6 says who owns what.

### Block A. One green tree

**AG-A1 Baseline.** Run all tests one time. Put the table into `REPORT.md`. Compare it with section 4. Then one small repair: modules that make goods on board (`join-supply.js`, act `work { id, on }`, ask `makers`) have no control. Give `view` a list of them (name, what goes in and out in a day, or why it stands still) and the desk a button for start and stop.
Done: the table; `game-panels.test.mjs` is green.

**AG-A2 Bring in the finished systems.** Merge these heads in this order, one merge each. After each merge: lint, `run-tests.mjs` for the files that the merge touched plus `game.test` and `game-panels`, push. Read the plan of the system before you solve a conflict. A conflict is solved when both intents work, not when the markers are gone.

| Order | Head | What it brings | Conflicts, and how to decide |
|---|---|---|---|
| 1 | `40098fd8` (claude/westerlund-construction) | repairs of 3 MAJOR faults in the economy | none. One red test comes with it: AG-A3 |
| 2 | `ba647580` (claude/westerlund-rescue) | nobody is lost in salvage, cutting pace, plan for hauling | `game-war.js`: keep the leaders' orders and the change for wrecks. A newer commit can appear on that branch: do not merge it here |
| 3 | `6a8f8bc6` (claude/westerlund-research) | makers and grades of saved modules; cargo bays as modules; `FOREIGN` is gone | `battle.js`: keep the words `mark`, `foes`, `gap`, `end` of the battle of several ships and put `crafted()` in. `yard-modules.js`: keep `mend`, `sell`, `fills` in `view` and the copy of the market in `worthOf`. `ON` in `makers.js` stays `false` |
| 4 | `494b54af` (claude/westerlund-pirates) | law, free ports, a fight of a mixed group no longer stops a day | `game-bot.js`: both answers. `join-crew.js`: `crew.join`, `asks.beds` and what is there. `join-leaders.js`, `leaders-know.js`: `law.settled` forgives only crimes of the law |
| 5 | `ed91d92f` (claude/westerlund-campaigns) | attack, rob, patrol; news pays for kills; the salvager; long tables | `game-me.js`: **one book of debts**: the leaders hold tolls and debts, `my.owe` is not a second one. `sandbox-play.mjs`: all roles |
| 6 | `845bc4bb` (claude/westerlund-crew) | loyalty to captain, home and served faction (`loyal.js`) | `CODEMAP.md`. A newer commit can appear on that branch: do not merge it |
| 7 | `0556616a` (claude/westerlund-boarding) | people outside an opened ship, boats, who saves, takes or shoots them (`adrift.js`) | none |
| 8 | `d0a7a17a` (claude/westerlund-kilo) | great structures: build, find, steal, ally | `game-systems.js`: keep the whole list and add `kilo` at the end. Each act of `join-kilo.js` needs a control in `game-panels.js` |
| 9 | `bff3ae43` (claude/westerlund-speed) | one fight is 2.2 times as fast, one day of the world about a fifth faster | `battle.js`: the fast loops are the base; then the words of the battle of several ships again. Proof: `melee.test.mjs` (59 stored fights) stays equal. `join-leaders.js`: ours |

The world branch (`bfde1b96`) and the group battle branch (`8f9f3d1b`) are half done: they come with AG-C1 and AG-B1. The conflicts above were measured for each head against the start alone; more can appear when the heads follow each other. The pirates head has 13 red tests that nobody compared with its base: after that merge, list them, and repair them in AG-A3.

Do **not** merge: `-intelligence` (Claude measures the balance), `-interface`, `-quality`, `-sky`, `-nmb-yards`, `-demiurge`, `-congress-stations`, `-union-roles`, `-port`, `-yards`, `-sounds`, `-music`, `-hub`.

Done: nine merge commits, `git diff --check` is clean, no conflict marker in the tree, each act of each system has a control, `game-desk.mjs` says `broken 0`.

**AG-A3 Red tests.** Find the cause of each red test and repair the code. One commit for each cause; its message says the cause and the proof. Known candidates (red on the old joined head too): `join-rescue` 5, 8, 16; `join-salvage` 5, 15, 16; `join-story` 1, 4, 17; `pirates-talk` 2; `join-modules` 3 (repair prices after the economy merge); `join-supply` "a careful simple player", seed 19 (empty on 248 of 595 days in space; the cause is not known); `game-long` (a simple player gets stuck, seed 3); `join-pirates` never ended on old heads. **Leave these red and only list them:** `intel`, `intel-film`, `intel-pair`, `eco` "real ships: without gas". Claude owns them.
Done: all other files green, two times in a row, with `--jobs=2`. A test that you cannot repair in two tries stays red, with its cause in `REPORT.md`; then go on.

**AG-A4 Tests in 8 minutes.** The job `checks` on GitHub stops at 20 minutes. Make the test files faster, not weaker: load a stored save in place of playing the same days again; split a long file into files that run at the same time; share one world between read-only tests. The number of seeds, days and asserts stays.
Done: a table before and after for each file over 60 s; `node --test previews/westerlund/*.test.mjs` under 8 minutes on 4 cores; the count of tests is not lower.

**AG-A5 Small faults, each with a test that is red before the repair.**
1. A moon that a structure has claimed can still be mined one time (`game-me.js` must read `hexes[h].done`).
2. Stories (`join-story.js`, `join-leaders.js`; found by a review, some may be repaired already, so test first). The first tank is a gift and sells for cash: book it as a loan. The acts `quest`, `seat` and `did` of the leaders give an office without the story: take them out of `acts`. Acts that get `null` throw: they must refuse with a reason. `begin` in the middle of a trip keeps the old trip: refuse it. Missions must use places that the player can reach. `this.near is not a function` came from `game-war.js` in 3 of 18 long games: find it.
3. `faults()` in `quests.js`: no quest with two carry or tow steps.
4. A trader who plays simply loses about 13,000 credits in 100 days. Find where the money goes, write it down, and repair it only if it is a fault.
5. The seeker has no income after its finds. A find must have a buyer or a use for each kind: sell the place, sell the knowledge, study it, or keep it secret (words of the Administrator: knowledge can be kept, given or sold).
6. The joiner takes the first step to an office in 2 of 6 games. Goal: at least 5 of 6 with a player who tries.

### Block B. Fights of several ships (the most wanted feature)

The Administrator: "what does the multi ship battle look like? … you choose your target from anything you can see, I assume." Plan, with 20 repaired findings: `docs/tasks/westerlund-group.md`. Read `docs/tasks/westerlund-joined-fight.md` too. Files: `battle.js`, `field-battle.js`, `sight.js`, `play-plan.js`, new `melee.js`, `game-arena.js`, `play-world.js`, `game-fight.js`.

**AG-B1 N ships in one battle.** First merge `8f9f3d1b` (claude/westerlund-playable): the words for target, enemy, distance and end in `battle.js`, half of step A, not reviewed. Steps A of the plan: each ship has its own place, shield, heat, damage, crew, targets and end; `team` says who is hostile; a shot hits the ship that it was fired at.
Done: tests 1 to 5 of the plan ("Test." in the plan). Test 1 is hard: 59 stored fights of one against one are equal to the last digit. Report the time of one turn with 2, 8 and 60 ships.

**AG-B2 On the page.** 1 against 2 from a real meeting. A plain list of all ships that the sensors see: name, distance, shield, damage, who aims at me. Click or Tab chooses a ship, then its parts. A ship that is not seen has no parts in the data. Use the screen that is there; add only the list (limit L2).
Done: a browser script plays 1 against 2 to its end, by hand orders and by auto, and the world gets the right loss, damage, ammunition and dead for each ship id.

**AG-B3 Captains.** Step C: the player gives each captain a target and a style each turn. `loyal.js` `answer()` says what happens; the screen shows the chance before the order and what the captain will do instead. Late ships (`come`), a third side, few missiles.
Done: test 6 of the plan (shown chance = measured chance over 1,000 orders).

**AG-B4 The world in and out.** Step D: all ships of a meeting come into the fight; the own second ship and hired escorts **travel with the player** and fight beside them (today they stay in port); a friend nearby can arrive late. The results of each ship go to crew, damage, supply, salvage and rescue. Wire `adrift.js`: first line of `result()` in `game-fight.js` is `aftermath(b, b.choice || [], { me: 0 })`; the choices of `offers()` get plain buttons (save, take, exchange, leave, and so on).
Done: test 5 of the plan in the whole game; 3 against 3 from the map and back in a browser.

**AG-B5 Fair danger.** Replace the switch `SOFT_ENEMIES` by a rule in one new file `danger.js`: how strong an enemy is follows from **who** and **where**. Deserters and small pirates near busy ports fly old, worn, weakly armed ships; far from ports they are better; patrols and war fleets are at full strength. The player sees a clear sign of strength before each choice, true within what the sensors can know. The start distance follows from who saw whom first (sensors, size, heat, dust, terrain), so flight has a real chance. A ship with an empty reactor gas store starts with half shield, only after its two warnings, and the screen says why.
Goal, measured with the tools that exist: a careful player by hand wins about 75 % against an equal enemy, auto wins 25 to 30 %; the start ship can find fights that it wins and can leave the ones that it cannot win. Report the table; keep the switch as a test option only.
Done: `danger.test.mjs`; table of 200 fights for each class of enemy and place; share of escapes by start distance.

### Block C. A living, enormous world

The Administrator: "I want each major body and each system to feel enormous. like there's room anywhere to discover and find fight and explore." Measured before: a simple player had 0 or 1 fight in 1,000 days. The size is there; the life around the player is not.

**AG-C1 Life while you travel.** First merge `bfde1b96` (claude/westerlund-world); at `game-systems.js` keep the whole list. Four tests of `game.test.mjs` go red with it, so repair them before you push. Then finish `game-life.js` (its header and `docs/tasks/westerlund-world.md`): true ships that are really there meet the player on the way: at most 3 choices, each with price and chance. First repair the 4 red tests: their loops must answer a contact. Goal for 100 days: danger with a warning 2 for a trader, 1 for a miner, 1.5 for a searcher; at least 1 of 4 trips is quiet; no choice is always the best.
Then **finds in layers**: a place shows more when you look longer or with a better laboratory: a sign, then what it is, then what is inside, then who else knows. Small places in far hexes: wrecks with a story, hidden stores, a silent outpost, a rich vein, a den of pirates, a ruin. All from the seed, none beside the player by magic.
Done: tests for secrets, equal result after a load, and the numbers above on 6 seeds and 300 days (`game-feel.mjs`).

**AG-C2 Hauling.** Plan `docs/tasks/westerlund-haul.md`, steps 1 to 5 (step 6 needs a picture: leave it). Step 1 is begun: look for `space.js` in the newest commit of `claude/westerlund-rescue`. If the file is not there, write step 1 from the plan. The Administrator: "a depending on role a ship should have limited internal space for salvage"; "a cargo bay is a module, yes. ships would have different sized ones or multiples of them based on their role." Space comes from bays, containers and role; ways home: load and leave the rest, cut small, tow, tug, second ship, come back.
Done: the list "Test." in the plan; a table for a small warship, the start ship and a hauler at 20 equal wrecks, before and after.

**AG-C3 Your own stations.** `join-holdings.js` is in the tree and not in the list. Add its line to `SYSTEMS`, a control for each act, then step 2 of `docs/tasks/westerlund-holdings.md` (farm, refinery, dock, post, own ships with orders, a holding that is taken and not razed; `Staff.held` counts only places with `site` and gates).
Done: `sandbox-play.mjs founder` on 20 seeds and 5 years; nobody earns more than 3 times the middle of the other trades; at most 1 question in 30 days for each holding.

**AG-C4 Piracy as three trades.** Plan `docs/tasks/westerlund-piracy.md`: step 0 first (deeds with ship ids; `confront` with `foe: false` and an owner of the talk), then a, b, c, d. "Piracy will be a real thing and they don't have a firm faction yet. generally they're made of Deserters and are a handful of ships at most at a time."
Done: the numbers under "Test" in the plan.

**AG-C5 Rivals who remember.** Plan `docs/tasks/westerlund-rivals.md`, after AG-C4 step 0. Each scene has a true sentence with place and day that says why it happens.
Done: the numbers under "Test" in the plan.

### Block D. The great war

**AG-D1 Risk and `home`.** Step A of `docs/tasks/westerlund-great-war.md`. The review of this plan did not end, so first read it against `game-war.js` and write down what does not fit. The Administrator: "how often are there massive fleet battles? does the AI controlling each faction take risks? can they lose their capital?"
**AG-D2 Campaigns.** Step B: one great plan at a time, a muster that others can see, all fleets of a side in one battle, 30 ships or more.
**AG-D3 A capital can fall.** Step C: siege, fall, a government that flees, kneels or lives as a guest. The end of a faction is seldom: at most one in six games, never the one of the player's story.
**AG-D4 The player.** Step D: hear of it, sell it, warn, join with the own ship, supply, or command it from an office.
Done for each step: the table of the plan again on seeds 1 to 6 and 10 years, books in balance, less than 1 ms more for a day, and without leaders the war is the same to the byte.

### Block E. Modules, clarity, the hub

**AG-E1 Makers and grades.** Plan `docs/tasks/westerlund-makers.md`. Words of the Administrator: "some factions specialize in making better / more efficient modules based on their playstyle. And there are levels to modules unlocked by research where they gain new effects, perks, efficiency, etc. … It's not like a literal 1.5x multiplier." Build the rest of head 1a (tables (a) and (b)), 1b (reactors, drives, grade 4) and head 2 (research opens grades; own building of grades). Then measure the force of each faction and size with `ON = true` in a copy, write the table, and leave `ON = false` in the commit. Claude switches it on after the balance pass.
Done: `makers.test.mjs`; tables (a) to (d) of the plan; on the desk each module says maker, grade, what it does better, what it costs.

**AG-E2 One number and its cause.** The Administrator approved: "Keep the depth, but show one number and its cause". New pure file `clear.js`: `clear(view)` gives at most 5 lines, the most urgent first, each `{ id, says, number, unit, cause, until, act }`. Examples: "42 days of supplies, because of 6 new people." "The gunner will probably not obey: you attacked her home on day 210." "Exun closed the gate, because you sold their fleet's place." Sources: supply, crew and loyalty, debts, law, war at your place, orders that run out, rivals. The desk shows these lines at its top with the helpers that exist. Each event of the last 30 days that changed something for the player has a cause that the player can read.
Done: `clear.test.mjs`: each kind appears in a made scene; the number is the true number of the system; no secret; no line without a cause.

**AG-E3 The hub in the game.** `join-hub.js` is in the list. Put one button "Go through the ship" into the game page that opens the screen of `hub.js` over the page with the data of the world, sends moves back as orders, and closes again. Change only `game.js`, `game-serve.js`, `join-hub.js`; the screen itself belongs to Claude. If `hub.js` has no function for this yet, write what you need in `REPORT.md` and leave the button out.
Done: a browser script opens it, moves one person, closes it, and the world and a save have the move.

**AG-E4 Xenoforms: a plan, no code.** The Administrator: "Worth making deeper: … Xenoform behavior". At most 40 lines in `docs/tasks/westerlund-xenoforms.md`: problem; 2 or 3 designs, simplest first; choice and why; what the player can learn, use and fear; what can go wrong; tests with numbers. Limits: they are not playable; nothing of theirs is installed on a ship, only studied; their mystery is never solved; they win 5 to 1 ship against ship; dread comes from what one does not know. Claude reviews the plan before any code.

### Block G. Missing systems (added 2026-12-23, 4:30 PM)

A check of all orders of the Administrator found these. Each one is wanted, has rules or a plan, and does not reach the player. The limits of section 1 hold. The numbers of a new rule are samples in one table at the top of its file.

**AG-G1 People matter each day.** `join-supply.js` asks `x.ask('crew', 'food', { ship })`, and `join-crew.js` gives no answer, so all people eat the same. Only for this function, read `bcabe070` (claude/westerlund-crew, `join-crew.js`, about line 174) with `git show`; do not merge that commit. In a day: person 1.8 kg, cyborg 2.1, xenohuman 2.6; a recruit times 1.1, a veteran of 3 years times 0.85; a machine eats nothing. Then `work.js`: who works at a module sets how much it makes (`work()`), so `join-supply.js` must use its answer for the modules that make goods.
Done: a test with two equal ships and different crews: the food and the goods differ by the numbers of the table; the hub plan and the day use the same answer.

**AG-G2 Room and mood.** The values of living space, recreation and gravity come out of `toShip()` in `ship-yard.js`, but `size()` in `join-yard.js` drops them. Give them to the ship in the world and let the mood rules (`mood.js`) use them.
Done: a test: the same crew on a ship with a habitat ring and on one without has a different mood after 60 days; an old save opens.

**AG-G3 The start of a sandbox.** On the start screen the player chooses one of the 20 backgrounds of `backgrounds.js`; it sets the ship, people, credits, standing and, where it has one, the faction. Join `join-story.js` and `runsave.js`: the player can leave a sandbox and continue it. Only an ended campaign raises New Game+. A loan is a loan (AG-A5, item 2).
Done: each of the 20 starts lives 60 days with a simple player; a browser script starts two of them, saves, closes and continues.

**AG-G4 What Xenoform and Demiurge knowledge makes.** `make()` in `eco-supply.js` has the rule `demiurge`; `join-supply.js` never uses it. The Administrator: Demiurge technology gives more than one puts in, and Xenoform technology is almost magical. Demiurge pieces are rare: one on each ship. Nothing of the Xenoforms is installed; a studied piece opens better makers of human design.
Done: the books name the extra goods as a source of its own; 100 turns of any circle of trades make no endless profit.

**AG-G5 A count for each ship.** Each ship of the player and each named ship of a faction keeps `kills` and `robbed` (ships that it destroyed, and ships that it robbed). A sold, stolen or lost ship keeps its count. Claude paints them on the hull; you make only the numbers and put them into `view` where the player can know them.
Done: a test from fight and robbery to count, save and load.

**AG-G6 Sovereigns in the war.** Each faction has at most one Sovereign, only for war. It moves, needs its supply, can be seen, hurt and lost. A lost one is built again at full cost and time. Do this after AG-D2.
Done: 10 years on seeds 1 to 6: never two for one faction; at least one is lost in some game; the books close.

**AG-G7 More orders in a fight (after AG-B2).** Three parts, one commit each:
1. **Boarding.** The rules are in `battle.js` (order `board`, table `BOARD`); the player has no order for it on the page. Add it: boarders go to a ship that is seen, near and slow enough. The screen says the chance and who can die. A taken ship goes to salvage and yard, its crew to prisoners. Reach takes people who are worth much; machine ships are almost never taken.
2. **Junctions.** On haulers and small ships the player can aim at a joint between two parts; when it breaks, the part comes off with all that is in it. Use the joints that the ship data has. A ship without visible joints offers none.
3. **Last strike.** An ASI ship can choose to ram or to blow up its reactor when it cannot win and the damage is worth the ship. A sign comes one turn before.
Done: a test for each; auto uses each one; a browser script gives the order for 1 and 2.

**AG-G8 The other weapons (after AG-B3).** `docs/tasks/westerlund-battle.md` names nine weapons. In the fight of the game these are missing: tethers and nets, mines, jamming, fighters from a carrier, gravity, plasma, thrown rocks. Build the rules in `battle.js` and its helpers, one commit for each weapon, each with a cost, a counter and a use for the style of its faction. Show them only with the effects that exist, or with a row of text.
Done: a test for each weapon and its counter; no weapon wins more than 60 % against an equal ship that knows the counter; the 59 stored fights stay equal.

**AG-G9 Sound events, no sound.** The game is silent. Make a pure file `cues.js`: `cues(before, after)` gives a list `{ id, place, force, ship }` for what happened: shot, hit, part lost, alarm, gate, dock, order, message, place, start and end of a fight. Make no sound and choose none; Claude joins them to the sounds that exist.
Done: `cues.test.mjs`: each kind comes one time from a made scene; a fight of 60 ships gives at most 40 cues in a second, the strongest first.

**AG-G10 Minds of the Reach.** A pilot of Perdition's Reach who dies can return in another body, with what they learned about the player. It costs a body and time, and it does not always work.
Done: a test: one named pilot returns after a death, knows the last trick of the player, and says so; the count of people closes.

Work that is **not** for you, so that you do not look for it: balance of the factions and the red intelligence tests, all pictures and models, the talk and hub screens, music and sounds. Claude has them.

### Block F. Measure on a real computer (only if you run on one with a graphics card)

Numbers only, no change. For each: computer class (not its name), browser, window size, screen rate.
1. Open the game page by hand in Firefox and in Chrome: frames a second on the map, in the ship view and in a fight; longest pause.
2. `node previews/westerlund/fleet-bench.mjs <THREE_DIR> --ships=60` and its page `fleet-bench.html` in Firefox.
Goal of the Administrator: laptop without a graphics card 60 for one ship, steady 30 in the battle of 60, no pause over 50 ms; 100 with a real card.

## 6. Who owns which file

| Block | Files |
|---|---|
| A | everything, before the others start |
| B | `battle.js` `field-battle.js` `sight.js` `melee.js` `play-*.js` `game-arena.js` `game-fight.js` `danger.js` `adrift.js` `captains.js` |
| C | `game-life.js` `game-me.js` `game-regions.js` `space.js` `join-salvage.js` `join-rescue.js` `join-holdings.js` `holdings.js` `hold-data.js` `join-pirates.js` `pirates*.js` `law.js` rivals |
| D | `game-war.js` `leaders*.js` `join-leaders.js` |
| G | `join-supply.js` `eco-supply.js` `join-crew.js` `mood.js` `work.js` `backgrounds.js` `join-story.js` `runsave.js` `cues.js`; G6 with block D, G7 and G8 with block B, `size()` of `join-yard.js` with block E |
| E | `makers.js` `join-yard.js` `yard-modules.js` `join-research.js` `clear.js` `join-hub.js` `game.js` `game-serve.js` |
| Shared, one agent at a time, small commits | `game-systems.js` `game-panels.js` `game-bot.js` `sandbox-play.mjs` `CODEMAP.md` |

If the time is short, this order brings the most: A1, A2, A3, G1, G2, G3, B1, B2, C1, B4, B5, C2, D1 to D3, C4, E2, G7, G4, G5, C5, C3, E1, G8, G6, G9, G10, A4. A finished small part is worth more than five half parts.

A line in a file of another block (for example `game-war.js` for hauling, `game-me.js` for the battle): the agent of that block writes it, or you wait until its branch is merged. Name it in the commit.

## 7. Before each commit

1. Read your own diff one time as a stranger who wants to break it. Remove what is not needed.
2. Lint and the tests of the files that import what you changed.
3. For a change that the player can reach: press it in the browser.
4. For a new system: a second agent, who sees only the diff and the task, looks for faults. A finding that can lose a save, break the books, stop the clock or show a secret is MAJOR. Repair it before the commit.
5. Commit message: id, what is new, why, and the proof (command and result).

## 8. Report

Keep `docs/reviews/2026-12-23-antigravity-handoff/REPORT.md` (commit it with each task). Claude reads it first and runs each command again.

```markdown
# Report of AG
Base: <commit>. Last commit: <commit>. Time: <date and time, America/Chicago>

| Task | State (done, part, not started) | Commits | Command | Result, copied from the output | Not done, not proved |
|---|---|---|---|---|---|

## Tests: baseline and now
## Tables that were asked for
## Choices I made
## Needed from Claude
## Faults that I found and did not repair
```

At the end: push `ag/westerlund`, open **one** pull request from `ag/westerlund` into `claude/loving-turing-ahimfn` with the title `Westerlund systems (AG)` and the table of the report as its text. Do not merge it.

## 9. How Claude checks it tonight

1. The limits: files outside your list, tests that changed or went away, limits that moved, numbers of L7. One hit sends the commit back.
2. Each command of the report again on your last commit. A result that does not repeat counts as not done.
3. Each new act pressed on the page in a browser, then a save, a load and the same act again.
4. Fresh reviewers read each block with only the diff and the task.
5. What passes goes into the joined branch and onto the game page. What fails comes back as a list with file and line.
