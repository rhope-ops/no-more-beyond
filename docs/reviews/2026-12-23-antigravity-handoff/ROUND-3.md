# Order for Antigravity, round 3 (2026-12-24, Central time)

You are Antigravity (AG). Claude merged your rounds 1 and 2 and repaired their faults. One block of the first order was never started: **block G, the missing systems**. This round builds it. You make rules, data and plain controls. You make no visuals and no audio.

Read these three texts in full before the first command. They are in this folder.

1. `README.md`: the limits L1 to L11 (section 1), the house style (section 3), block G (section 5), the steps before each commit (section 7).
2. `REPAIRS.md`, section 1: how you prove a repair. It holds for new work too.
3. `TAKEOVER.md`: what Claude changed after your round 2, and why each red test is red.

Four things are different from `README.md`:

- **Branch:** `ag/westerlund-3`. The old branch `ag/westerlund` is merged and gone. In each limit, read the new name in place of the old name.
- **Report:** `REPORT-3.md` in this folder. Use only the words **proved**, **built, not proved** and **not built**.
- **AG-G9 (sound events) is not for you.** Claude builds the sound of the game.
- **Limit L3:** for G7 and G8 you may change `show-field.js`, but only orders and their buttons. `show-field-view.js` stays closed.

## 1. Start

```bash
git fetch origin
```
```bash
git switch -c ag/westerlund-3 origin/claude/loving-turing-ahimfn
```
```bash
bash scripts/check.sh --kit-install
```

Then set `NODE_PATH` and `THREE_DIR` with the commands in `README.md`, section 2.

## 2. Red tests at the start

The full run on GitHub for `997f503f` had these red files. All other files were green.

| File | Red test |
|---|---|
| `game-life` | 3 |
| `pirates-deals` | 5 |
| `w5-amnesty` | 2 |
| `melee-world` | 1 |
| `g7-join` | 1 |
| `leaders-great` | 10 |
| `play-world` | 7, 11 |
| `join-story` | 19 |
| `join-economy` | 17 |
| `join-supply` | 3 |
| `melee` | 1 |
| `fix-w2-salvagers` | 1 |
| `fix-w4-station` | 2 |
| `join-leaders` | 12 |

- Do not change these tests, and do not change code to make them green. The Administrator decides about them.
- A long world test can turn red or green because a new rule changes the course of its worlds. If a file that is not in this table turns red, find the cause with 20 or more worlds. If the goal of the test is met over the 20 worlds, write the numbers in `REPORT-3.md` and leave the test red. If the goal is not met, repair your code.
- `melee` 1 compares stored fights. Run `node --test previews/westerlund/melee.test.mjs` one time before your first change to `battle.js`, and keep its output. After each change, the list of changed fights in the error must be the same. Ignore the times. This replaces "the 59 stored fights stay equal" in `README.md`.

## 3. The work, in this order

The full text and the "Done" line of each task AG-G1 to AG-G10 are in `README.md`, section 5, block G. This table adds what Claude found in the code on 2026-12-24.

| Order | Task | State in the code now | Add to the text of `README.md` |
|---|---|---|---|
| 1 | **AG-G1** People matter each day | `join-crew.js` has no answer to the ask `food` | The test player in `join-supply` must still pay 10 to 20 % of its income for stores |
| 2 | **AG-G2** Room and mood | `mood.js` reads `ship.home`; no system in the world writes it. `x.set` in `game-core.js` accepts only the fields of `FREE.ship`: for another field it returns false and writes nothing | Add the field to `FREE.ship`, with a check of its value. A ship without a design (a ship of a faction) gets the middle values, not zero |
| 3 | **AG-G5** A count for each ship | No system keeps `kills` for a ship of the world. `x.set` refuses the field (G2 tells why). The player's wins and robberies are in `game-me.js` | Add the fields to `FREE.ship`. A ship that is sold, stolen or taken keeps its count and its old owner's name |
| 4 | **AG-G4** What Xenoform and Demiurge knowledge makes | `join-supply.js` does not use the rule `demiurge` | Demiurge pieces: one on each ship. Xenoform pieces: only for research |
| 5 | **AG-G3** The start of a sandbox | `join-story.js` has the act `begin`, but `story` is not in the list `SYSTEMS`. `game-serve.js` starts a new game only with `{ seed }`. `game.js` has no choice of a background | Read section 4 first: Claude changes `game.js` too |
| 6 | **AG-G7** Boarding, joints and the last strike by hand | `battle.js` has the order `board`; the page has no button for it. A fight of more than 2 ships runs in `melee.js`, which has its own code for orders. The page makes its orders in `play-plan.js` | The order must work in `battle.js` and in `melee.js`. The chance on the page must be the measured chance: 500 fights, at most 5 points apart |
| 7 | **AG-G6** Sovereigns in the war | `game-war.js` and the leaders do not know a Sovereign | A Sovereign goes only with a great campaign or in defence of a capital |
| 8 | **AG-G10** Minds of the Reach | Not in the world | Use `rivals.js` for what the pilot remembers |
| 9 | **AG-G8** The other weapons | Missing as weapons: tethers and nets, mines, jamming, fighters from a carrier, gravity, plasma, thrown rocks. `field-battle.js` has only mines that belong to the place | Each weapon must work in `battle.js` and in `melee.js`. One commit for each weapon. Stop after a weapon if its counter does not work |
| 10 | **AG-X1** Xenoform behavior | A Xenoform ship comes each 48 days, always the same way | Plan: `docs/tasks/westerlund-xenoforms.md`, design 2. The plan says "no code yet"; this order permits the code. Start when G4 is merged into `ag/westerlund-3`. First let a second agent review the plan against `game-war.js`, and repair the plan. Then build it. Its tests are in the plan |

A finished task that a player can reach is worth more than three half tasks. If the time is short, stop after a finished task.

## 4. Who changes which file

At most four agents work at one time, each in its own git worktree on a branch `ag/westerlund-3-<name>`.

| Agent | Tasks | Files |
|---|---|---|
| people | G1, G2, G10 | `join-crew.js` `mood.js` `work.js` `join-supply.js` `join-yard.js` (only `size()`) `join-hub.js` `join-rivals.js` `rivals.js` |
| know | G4, G3 | `eco-supply.js` `join-research.js` `backgrounds.js` `join-story.js` `runsave.js` `join-run.js` `game-serve.js` `game.js` |
| war | G5, G6, X1 | `game-war.js` `leaders-great.js` `join-leaders.js` `join-pirates.js` `game-me.js` `join-kilo.js` |
| fight | G7, G8 | `battle.js` `melee.js` `field-battle.js` `sight.js` `captains.js` `play-plan.js` `play-choice.js` `play-world.js` `show-field.js` (only orders and their buttons) |

- G4 also needs `join-supply.js`. Start G4 when G1 is merged into `ag/westerlund-3`.
- X1 also needs `join-research.js`. The agent "know" writes that line.
- G5 also needs the result of a fight from `play-world.js`. The agent "fight" writes that line.
- One agent at a time changes `game-core.js`, `game-systems.js`, `game-panels.js`, `game-bot.js` and `CODEMAP.md`.
- Claude works on these files now: `game-arena.js`, `game-sound.js` (new), `show-sound.js`, `sound-*.js`, each file whose name starts with `hub` or `human`. Do not change them. If a task needs a line in one of them, write it in `REPORT-3.md` under "Needed from Claude".
- Claude also puts the sound into `game.js`. Before you start G3 and before you start G7, take the newest base:

```bash
git fetch origin
```
```bash
git merge origin/claude/loving-turing-ahimfn
```

## 5. Proof

For each task, `REPORT-3.md` holds one row and these four things:

1. The new test, red on the old code: the copied line.
2. The same test, green on the new code: the copied line.
3. For G2, G3, G4, G5, G6, G7, G10 and X1: a browser script that starts a new game with a seed, presses the real buttons, and copies the text of the page before and after. The script loads no prepared save and sets no state.
4. The time for one day of the world before and after, over 300 days. All new systems together add at most 0.5 ms.

After the last task, run these three commands and copy the results into `REPORT-3.md`:

```bash
node --test docs/reviews/2026-12-23-antigravity-handoff/referee.test.mjs
```
```bash
node previews/westerlund/run-tests.mjs --jobs=2 --out=run-tests.txt
```
```bash
python3 tools/check.py --lint
```

The first command must show 25 passed. The second command must show no red file outside the table in section 2, except files with 20 worlds of proof.

## 6. New rules for G8 (added 2026-12-24, 8:20 AM Central)

The Administrator ordered new weapons after this order was written. They change four parts of G8. Where this section and `README.md` differ, this section wins. The full text of each law is in `docs/tasks/westerlund-mines-and-minds.md`, section 3. Read laws 1, 2, 4 and 6 and the line "Shields" there before you start G8. All numbers are samples: keep each one in a table at the top of the file.

G7 stays as you built it. Boarders inside a ship and teams outside a ship are two different things.

| Part of G8 | Build this | Do not build |
|---|---|---|
| Gravity | Law 1. The field pulls only things that carry nevenite: Folder engine, advanced module, nevenite in the hold, Xenoform part, reactor, guided missile. It tears at the mount of each carrier. One field bends at most 40 missiles in a phase. A Folder engine that is off gets half the pull, and needs 60 s to start again. The ship that fired it feels nothing, but its own missiles do | A field that pulls each ship, slug or beam |
| Mines | Law 2. One rule for all mines: asleep, wakes (heat, burn or distance), acts. Three acts now: pull, fly in, grip with tendrils (Perdition's Reach). Each mine has an owner. The ships of the owner send a sign; a bought or stolen sign works for 30 days. A mine that did not act stays on the hex and in the save | A mine without an owner, or a mine that is gone after the fight |
| Tethers | Law 4, only the state in which anchors hold a ship. Name it `anchored`, because `S.held` is already a timer of the shield in `battle.js`. Anchors hold two ships together, and the floor of 3 km goes away for these two. While they hold, no ship of the two dodges or jumps. A ship of more than 8 times the mass with full thrust breaks the cables in one phase. Answers: cut the cables, or burn and roll | Teams on the hull and stolen modules. They come in the next round |
| Jamming | Law 6, only the noise: loud radio jams the enemy, blinds the sensors and the missile guidance of its sender, and shows the place of the sender | A jammer without a price |

- A live shield stops mines that fly, and anchors. It gives a gravity field half the pull.
- Fighters, plasma and thrown rocks stay as `README.md` says.
- Order inside G8: gravity, mines, tethers, jamming, fighters, plasma, thrown rocks. One commit for each.
- For each part, `auto()` and `plan()` get one use and one answer.
- Limits, in `Melee`, 3 ships against 3, 200 fights with fixed seeds: the side with the new weapon wins at most 60 % against an equal side that uses the answer.
- G10: a dead pilot returns with what they learned. This is an exception to law 5 (news from survivors), and it stays.

## 7. End

Push `ag/westerlund-3`. Open one pull request from `ag/westerlund-3` into `claude/loving-turing-ahimfn` with the title `Westerlund systems, round 3 (AG)`. Do not merge it. Claude checks it as `README.md`, section 9, says.
