# A chain of windows, and a lesson before each fight

2026-12-28 · Firing solution test · His words, 10:43 AM Central: "i don't like called the window a gate, either. it needs to be a short, unique name identifying it what it means. build a tutorial into the firing solution that plays EVERY time (can be skipped) so each change is integrated with an explanation. I want to see another kind of feature: when the player maintains full lock and when the enemy ship is vulnerable/crippled you can get rapid successive windows. something like only 1 left click has to be perfect and then you get a chance to click on all subsequent ones in a time dilation effect. this can be triggered as a spectacular killing blow to an enemy ship or when their engines are crippled or otherwise disabled." All numbers below are proposals.

His words, 10:46 AM: 'it's about find solving the Firing Solution. "Pattern Recognition" "Pattern Locked" "Target Lock". Maybe "Lock" is the best'. 10:52 AM: slow time on especially damaging hits on both sides, a cinematic death for some ships, no bars under the ships, "shields need to turn angrier red until they are overwhelmed", hull shown "by literal damage", a crescent at the side of a ship only with better sensors, minimalism.

**Words.** `TERMS` in `lock-ships.js` and nowhere else: the circle fills with the *solution* until a ship is *solved*; the window is the *lock*; its bright strip is a *perfect lock*. "Lock" is not final.

This is how it was built, after a review of the first plan (15 findings, all taken). The numbers stand in `lock.js`.

## The chain (`CHAIN`)
**Designs.** (A) A mode of the rules with its own clock after the scene of the perfect shot, eye close to the hull. Chosen. (B) Quick passes in the normal view: nothing spectacular. (C) A film without clicks: he wants to click.
1. *When.* A perfect lock on a ship that was solved for .8 s and is crippled: engines out, two parts out, or hull under 40 %. Four gold arrows at its circle say so before the click (`ready()`, the same answer for the picture and the rule). A perfect lock that breaks the engines of such a ship opens one too.
2. *How.* He picks the part first. Then the fight stands still; 4 to 6 locks follow, .62 s apart and each 6 % sooner, half as wide as the normal one. A click inside sends a volley that lands .13 s later.
3. *End.* A miss loses only that lock; two in a row, heat at its limit or the last lock end it. Each hit costs 8 heat and gives every other enemy .06 of a solution; the guns load afterwards. The same ship: 20 s later.
4. *Kill.* A shot that alone would have killed kills in any case, at the end of the chain.
**Measured**, 24 fights each, robots with a fair hand, against the version before: one on one 25 to 23 s, three ships 75 to 67 s, five ships 84 to 74 s, capital ship 62 to 56 s. Chains .7 to 1.7 a fight, 28 to 58 % of the kills (58 % only one on one, where the one kill is the end of the fight).

## Slow time (`DRAG`, `DEATH`): one rule, `drags()`
- Heavy hit: the own ship loses 20 % of its whole hull in one hit, or an enemy 30 % in one volley. Time runs at a tenth for .55 s.
- Death: the last enemy and every ship of 600 m or more; a smaller one with a chance of one half divided by the ships that are left. A click ends it.
- Never two at once; 12 s (heavy hit) or 4 s (death) of the player since time last dragged for any reason; never while a shot is on its way to the player; a heavy hit never within .6 s of the own lock.

## Damage in place of bars (`lock-wear.js`, `lock-stage.js`)
Each ship has its own copy of the hull skin (same program, own numbers): scars, soot that spreads from 85 % hull down, fires with smoke from about 70 %, a point of the star that is shot off when guns or engines break, and a break in two at its death. The shield goes from its own colour to a restless red. Sensors *Sharp*: one crescent for hull and shield beside each ship, the own one too.
Not taken: the real damage simulation of the damage films (a hull of its own for each ship: too heavy for a laptop with six ships).

## The lesson (`lock-lesson.js`)
**Designs.** (A) A practice fight on the real stage with the ships that were picked, one mark after another, learned by doing. Chosen. (B) A page of pictures. (C) More hints in the fight: they came too late last time.
- Before every fight, also "Again". `T` or *Skip the tutorial* goes to the fight at any moment; `Enter` or *Next* one step on; `Esc` stays the pause. About 30 s; a step goes on by itself after a while.
- All drawing in `lock-hud.js` runs inside `mark(name, …)`; in the lesson only marks that were explained are drawn. `lock-lesson.test.mjs` fails when something is drawn without a name or a step, when a step explains what is never drawn, and when a mark looks different (`lock-marks.json`) and its step has no new `since`.
- A new version for the player: raise `VERSION`, and `since` of each step that changed.

**Not proved here:** speed on a laptop, sound, and how it feels.

## The core display (`lock-mini.js`, picked by the Maintainer on December 28: "the ship preview needs to be a 1:1 exact representation and damage is accurately shown")

- The own ship stands small at the bottom of the screen. It is drawn from the real hull of the ship that he flies, so an escort, a cruiser and a capital ship each have their own shape.
- When a fight starts, the hull is taken once from above and once from below: for each point its place on the hull and the direction of its skin. After that each picture costs one small rectangle. The other way, the whole model a second time, is 17,000 to 37,000 triangles for each picture. The picture run measures both.
- The rectangle asks the same data as the large hull: the holes with their size and age, the cuts, the soot. There is no second estimate. A test holds the text of the torn edge in both files together.
- A module that breaks is the real module of that kind which is nearest to the shot that broke it. Its hole does not close.
- A hit on the lower side shows through, half as strong and without a hole edge.
- A second hit in the same place makes that hole wider. So 15 places are enough for a whole fight, and old holes stay.
- The shield is an arc at the bow, the heat is a thin line below. The name of a part that broke stands beside its place. While nothing is wrong, all of it fades to a third.
- The arcs of the ring around the own ship that said the same are gone.

## Smoke and blasts

- `lock-smoke.js`: each hole of a hurt ship drags one torn stream behind it: one strip for each hole, all of them in one draw call. Before, seven round puffs for each hole looked like a string of balls.
- The middle of a ship that breaks is a volume of torn fire with dark gas (`fx-blast.js`) with a small flash, and no longer one large round glow. The small blasts use the same.
