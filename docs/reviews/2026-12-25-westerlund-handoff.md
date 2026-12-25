# Handoff: Westerlund sandbox (for the next agent)

Updated: 2026-12-25 5:45 PM Central, by the session that built the Union plan. You cannot see its chat; all that counts is in this repo.

## Goal

A sandbox that the Maintainer can play from new game to first reward, as the Extrasolar Union. It is an experiment in `previews/westerlund/`; the live game does not change.

## Read, in this order

1. `AGENTS.md`, then `.claude/skills/nmb-rules/SKILL.md`.
2. `docs/specs/westerlund-decisions.md`, from the section "The sandbox, from new game to wreck" to the end. It holds the Maintainer's own words and wins over all older plans.
3. `docs/tasks/westerlund-union.md`: approved 2026-12-25. This is the work.
4. `docs/tasks/westerlund-ports.md`: answered with changes 2026-12-25 and treated as approved. It starts after step 2 of the Union plan.
5. `docs/tasks/westerlund-world.md`: the contract of the one world, before you touch a `join-*.js` file.

## State

- Branch: `claude/loving-turing-ahimfn`. Pull request: https://github.com/rhope-ops/no-more-beyond/pull/157 (open; #156 is merged; lane C: merge only with the Maintainer's own yes, with a merge commit).
- The two checks that were red on it are repaired: model tags written again (ac6bdfaf), and the pirate test judges 8 worlds (9f937107, with the Maintainer's yes).
- Interviews are finished: do not ask those questions again.
- Private pages (only the account that owns them can update them): shipyard https://claude.ai/artifact/YQ7gRfi49n4fMDaLiV5sGo, screens https://claude.ai/artifact/BsRT1m3sbw6JzB2CGgvSQ7, game https://claude.ai/artifact/AXnMxaaCugbPHxWQK6x8s7. They show the state before the new direction.

## STOP: the fight page is refused (the Maintainer, 2026-12-25, 5:17 PM Central)

The Maintainer opened the page of the long fight: it is not what they said combat should be. All work on the pages is on hold until their direction. Do not make a page of the sandbox while it leads into this fight. Cause: the builder drew a flat map with a form, because the plan says "Screens are plain and working in this build". Order point 5 and answers 19 and 24 of the decisions ask for the photoreal 3D space of that place. The decisions win over the plan.

**Can the 3D stage carry the rules of the long fight?** By reading, not by a test: yes, the stage can (`Stage` in `show-field-kit.js`, `skyFor` in `show-sky-of.js`). The page around it cannot (`Fight` in `show-field.js`: its orders, estimates and other captain think in turns of 10 s).
- Fits: `FarBattle` and `FarMelee` are children of `FieldBattle` and `Melee`, so the stage gets the same ships, shields, rocks, height and the same kinds of events. The rules already fly to a free point in 3D (`go { to: [x, z, y] }`), and know bow, cover, circle, match and beside.
- Must change: the camera sees 400 km, and a fight starts at 1,000 km, so the picture needs an origin that moves with the camera. The stage draws a shot on a straight way with a known end; the long fight moves its shots by its own law (`m.p`), so the stage must read that place. Minutes with nothing near need cameras that follow a shell, a missile or a ship.
- New: orders on the 3D picture, with a free point, set moves by Captain skill, and a look at every own ship.

**Where the other pages differ from the Maintainer's words**

| Words | Now |
|---|---|
| Point 1: choose a faction | The new game starts as the Union, with no choice shown |
| Point 2: skill points on a second screen with a live chart; personality round a hexagon (answer 11) | One long page. The chart is live. Personality is six cards |
| Point 4: click hexes; answer 3: the map zooms into the hex | No map to click: two buttons fly four fixed hexes, then the hex opens as another page |
| Point 4: choices on the thing itself; hovering shows a 3D preview | Choices stand on a card beside the picture. Hovering shows words; the 3D preview comes after a tap |
| Point 5, answers 19 and 24: 3D fight, free point, a chase in 3D | A flat map, four moves, no free point |
| Answers 20 to 22: orders to own ships | Only in the test fight of three against three |
| Point 6: fly close in 3D, the crew works in time lapse | The wreck stands in 3D and can be turned. There is no flight to it, and an hour is one step |
| Answer 26: visitors are real ships of the system | One fixed visitor, and it is always the same thing |
| Answer 28: taking from a wreck can be a crime | Not in the pages |
| Answers 1 and 4: the built systems run unseen, everybody else moves too | The pages have a small world of their own, not joined to the systems of the world |
| Answer 13: each snippet changes a rule | Most of these rules do nothing yet; the page says so |
| Answer 30: one of three rewards, then an open order | The reward is a name only, and there is no next order |

## What is built (2026-12-25, PR #157, not merged, on hold)

Open `previews/westerlund/far-union.html`: new game, four hexes, the hex with raider and wreck, the thing that comes, three questions, rating, one reward. The shell opens the other pages in frames and gets plain messages back.

| Step | Rules (pure, tested in node) | Page |
|---|---|---|
| 1 Fight | `far-law` `far-battle` `far-plan` `far-desk` `own-ship` | `far-fight.html` |
| 2 Hex | `hex-sense` `hex-scene` `visit` | `far-hex.html` |
| 3 Wreck | `wreck-work` | `far-wreck.html` |
| 4 New game | `start-union` | `far-start.html` |
| 5 Own ships | `fleet-orders` (tried in the fight page: three against three) | `far-fight.html` |
| 6 Mission | `union-mission` | `far-union.html` |

Proof: `union-robot.test.mjs` plays 21 worlds to the reward. `tests/westerlund_{far_fight,hex,wreck,start,union}_visual_e2e.py` play the pages in a headless browser at 390 and 1,366 px (GitHub job `browser`). Three fresh reviews of steps 2 to 6: all MAJOR findings are repaired; the repairs of the third (a reload keeps the wreck and the end of a fight) have tests and random play, and no further fresh review.

Measured: Jackal against Jackal, 200 seeds: a good hand wins 64 %, the crew alone 23 %. Three against three: captains alone win 43 %, all on one ship 27 %.

Known limits:
- The rewards are names only: nothing after the first order uses them yet. The next order is not built.
- Most rules of the past come later (the page marks them), and so does the wingman of Academy command.
- Own ships are in the test fight only: the first order has one ship.
- Two hours of repairs mend all damage after the first fight. The dead stay dead.
- A reload during a fight begins that fight again, with the same seed.
- Large ships often end with no winner. `forecast()` does not know the long fight.

## Next, in this order

1. Wait for the direction of the Maintainer on the fight (3D).
2. The ports plan, `docs/tasks/westerlund-ports.md`, steps 1 to 6.
3. The next order, and rewards that work.

## Needs the Maintainer

- Their own play of the sandbox, and a yes before pull request 157 is merged (lane C, merge commit).
- The form of the Pathos (six directions were refused) and their true name: later, not now.

## Do not

- Do not ask for approval of pictures or sounds. The Maintainer asked for that to stop; write each such question in `docs/tasks/westerlund-waiting.md` (next row 75).
- Do not build new rules or screens before the plan of that step says so: that drift stopped the old work on 2026-12-25.
- Do not write where the Pathos come from. Do not solve the mystery of the Demiurges and the Xenoforms.
- Do not continue the paused work (paint, weapon marks, limits 1 to 5, gun heads, the 32 screens, the tour) without the Maintainer's word.
- Do not change a test to make it green without the Maintainer's yes. Do not change `.check`.
- Do not judge your own work: the tests, a fresh reviewer and the Maintainer's play are the proof.

## How the Maintainer wants to be answered

Short, in plain English, answer first. Questions in numbered batches with lettered options, the recommended one first. Times in Central. Say what is not done.
