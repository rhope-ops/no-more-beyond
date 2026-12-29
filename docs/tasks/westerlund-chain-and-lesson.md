# A chain of windows, and a lesson before each fight

2026-12-28 · Firing solution test · His words, 10:43 AM Central: "i don't like called the window a gate, either. it needs to be a short, unique name identifying it what it means. build a tutorial into the firing solution that plays EVERY time (can be skipped) so each change is integrated with an explanation. I want to see another kind of feature: when the player maintains full lock and when the enemy ship is vulnerable/crippled you can get rapid successive windows. something like only 1 left click has to be perfect and then you get a chance to click on all subsequent ones in a time dilation effect. this can be triggered as a spectacular killing blow to an enemy ship or when their engines are crippled or otherwise disabled." All numbers below are proposals.

His words, 10:46 AM: 'it's about find solving the Firing Solution. "Pattern Recognition" "Pattern Locked" "Target Lock". Maybe "Lock" is the best'. 10:52 AM: slow time on especially damaging hits on both sides, a cinematic death for some ships, no bars under the ships, "shields need to turn angrier red until they are overwhelmed", hull shown "by literal damage", a crescent at the side of a ship only with better sensors, minimalism.

**Words.** `TERMS` in `lock-ships.js` and nowhere else: the circle fills with the *solution* until a ship is *solved*; the window is the *lock*; its bright strip is a *perfect lock*. "Lock" is not final.

This is how it was built, after a review of the first plan (15 findings, all taken). The numbers stand in `lock.js`.

## The chain (`CHAIN`)

Since version 19 the numbers and the look of the chain are in `westerlund-kill-chain.md`. What follows is how it was before.

- Designs: (A) a mode of the rules with its own clock, the eye close to the hull. Chosen. (B) Quick passes in the normal view: nothing spectacular. (C) A film without clicks: he wants to click.
- Four gold arrows at its circle say before the click that a chain is ready (`ready()`, the same answer for the picture and the rule). The same ship can be chained again after 20 s. A shot that alone would have killed kills in any case, at the end of the chain.
- It opens with one perfect lock on a ship that has been solved for .8 s and is crippled: its engines are out, or two of its parts, or its hull is under 40 %.
- Then the fight stands still, and one lock comes after another. There is no last one. It ends when the ship falls, when two in a row slip, or when the guns are too hot (6 heat for each hit).
- Each lock is harder than the one before (the Maintainer, December 28: "each successive attack should be harder to time with a curve so the player can get a few but many requires sublime timing"):

| Lock | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 |
|---|---|---|---|---|---|---|---|---|
| Window (s) | .39 | .36 | .27 | .20 | .18 | .16 | .16 | .15 |
| Time to the next one (s) | .74 | .67 | .44 | .28 | .21 | .18 | .15 | .15 |

- The window never gets under .15 s. Two windows never come closer than .10 s. The time to the next one varies by 14 %, so nobody can click a beat.
- Test players against a ship that never falls: a weak hand 2.3 hits, a fair one 4, a good one 5.6, a nearly perfect one 8 to 9.
- A hit is worth half a volley, and each next one a tenth less. An escort falls after 5 hits at the earliest, a cruiser after 7.
- One chain does not decide a fight against a big ship: it takes at most a fifth of its whole hull. After that, each second hit takes a part of it. Measured in the battle line: 8 to 11 % of its hull for each chain.
- Measured, 24 fights each, a fair and a good hand: 1 to 2.4 chains in a fight, 13 to 42 % of the kills end in one.
- In the lesson a chain ends after 6 hits.
- What it costs is paid at the end: the heat, the guns that load again, and .06 of a lock for every other enemy for each hit.

## Slow time (`DRAG`, `DEATH`): one rule, `drags()`
- Heavy hit: the own ship loses 20 % of its whole hull in one hit, or an enemy 30 % in one volley. Time runs at a tenth for .55 s.
- Death: the last enemy and every ship of 600 m or more; a smaller one with a chance of one half divided by the ships that are left. A click ends it.
- Never two at once; 12 s (heavy hit) or 4 s (death) of the player since time last dragged for any reason; never while a shot is on its way to the player; a heavy hit never within .6 s of the own lock.

## Damage in place of bars (`lock-wear.js`, `lock-stage.js`)
Each ship has its own copy of the hull skin (same program, own numbers): scars, soot that spreads from 85 % hull down, fires with smoke from about 70 %, a point of the star that is shot off when guns or engines break, and a break in two at its death. The shield goes from its own colour to a restless red. Sensors *Sharp*: one crescent for hull and shield beside each ship, the own one too.
Not taken: the real damage simulation of the damage films (a hull of its own for each ship: too heavy for a laptop with six ships).

## The lesson (`lock-lesson.js`)
- **Version 18d.** The Maintainer: "some parts of the tutorial dont seem to proceed properly … i can't tell if i'm playing wrong or playing too properly". Each step asks for one act. Done: a green word says so and it goes on. Not done: an amber word says what was wrong, and he tries again. No step ends by itself. After two misses or 15 s without a try it shows how, makes the moment easier and lights Next. A step that he only reads says "Click anywhere to go on", and no gun fires there. The cause of the worst case: one on one the enemy fell in the chain step, and the next step had no ship left; now each step brings all ships back. The two grey bars under the circle are gone: the weapon list says A or D. Tests: four players for each step (right, too early, nothing, something else).
- **Version 18e.** The Maintainer: "you need to disable the player from attacking so it stops delaying. i was able to infinity pause the enemy firing solution by chaining perfect strikes". Each step says what works in it (`uses`), and all else is held (`Fight.holds`). A click on something held says so ("Guns are held. Dodge this one") and is no mistake. In `theirs`, `dodge` and `steps` guns, missiles, side and distance are held, and the marks of the weapons are dim. Shots of the step before land first. A fresh review found more: a dodge that never came said nothing; the chain never opened while the cursor was on another ship; keys pressed in a pause were lost. All repaired, each with a test.
- **No stall in the real fight** (30 fights each, one on one). A player who only lands perfect strikes and never dodges is hit 3 to 4 times in 12 to 24 s. With perfect dodges too, the fight ends after 12 to 35 s, they fire 2 to 7 times, and the longest silence is 16 s, on a capital ship. No fight went on without an end.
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
- Red is only where the hull is torn or burns. Soot makes a plate dark, never red. The places that burn come from the same list as the fires on the large ship.
- Its plates are the real ones: the hull is taken once more as the fight shows it, with its paint and its light.
- A hit on the lower side shows through, half as strong and without a hole edge.
- A second hit in the same place makes that hole wider. So 15 places are enough for a whole fight, and old holes stay.
- The shield is an arc at the bow, the heat is a thin line below. The name of a part that broke stands beside its place. It is small (235 of 1,920 points wide) and faint while nothing is wrong, and comes one step nearer when something is.
- The arcs of the ring around the own ship that said the same are gone.

## Smoke and blasts

- `lock-smoke.js`: each hole of a hurt ship drags one torn stream behind it: one strip for each hole, all of them in one draw call. Before, seven round puffs for each hole looked like a string of balls.
- The middle of a ship that breaks is a volume of torn fire with dark gas (`fx-blast.js`) with a small flash, and no longer one large round glow. The small blasts use the same.

## The end

- The last enemy always gets its scene. The words at the end wait until it has burnt out (4.2 s after it was beaten, in the time of the picture). A click brings them at once.

## The way of the own ship

- The Maintainer, December 28, after a play test: "why does it seem like my ship is moving backwards with no thrusters from the front and my engines have backwards trails?" It did. The ship kept a course of its own, whatever its nose did: measured over 20 fights, it flew stern first 49 to 54 % of the time.
- Now it flies where its nose points (`sails()`), and slides a little in a turn: 38 degrees at most, back under 8 within a few seconds. Only the picture changed. The rules look at places seen from the own ship, so each test fight ends as before.
- Guns that cannot reach the target do not go round any more. They rest as grey marks under the circle, because on each side two of the five guns cannot reach, and their name never went away.

## Version 16 (2026-12-28): what you see and what the ship can do agree
The plan and its reviews are in `westerlund-inside-and-damage.md`.
- **A blast stays.** It starts at the hit, keeps the ship's own motion of that moment, and the pieces fly out of it.
- **An inside.** `lock-inside.js` draws frames, decks, rooms, pipes, the reactor, the tanks and the mind core in each hole and cut, at the places of the ship's own modules. It is part of the hull's shader and adds no triangles.
- **Torn ships die** (`ENDS` in `lock.js`). A ship with its middle shot through, or with three broken parts, breaks up. Without engines and guns it drifts, dark, and is out of the fight. In 288 test fights the share of ships that lived on for more than a second with such damage fell from 12 to 44 % to none. The fights are about as long as before (mean 21, 13, 11 → 18, 15, 12 s one on one; 60, 43, 37 → 51, 38, 35 s against three).
- **One source for their shots.** `Fight.incoming` gives the angle, the time and the width, and `Hud.shot` draws them round the lock and round the own ship. A test compares both over whole fights.
- **The chain starts on the click.** The gold arrows and the word Chain show only while a click starts it (`Fight.opens`). The first lock is there at once and is open after about a quarter of a second.
- **The strip is always there.** Its place is fixed for each pass. It is dark while it does not count, fills with the solution, and is bright when a click is perfect. What kept it away before: the ship not solved enough, not all guns in this pass, a gun that still loads, fewer than two guns that reach, guns too hot. All of these look the same now: dark, partly full.
- **Heavy ships push, light ships roll** (`HEAVY`, `heave` in `lock-fly.js`). From 400 m on a dodge is a short push to the side with a lean of 4 degrees, and a slow return. The shot goes through the place where the ship was. The broadside comes from A and D and from the standing order.
- Hot guns always come back. A pilot who held the right button after the guns got too hot never got them back: weaving heats (9 a second) more than the ship sheds (7.5). While the guns are locked, weaving now always leaves a quarter of the full cooling (`HEAT.rest`), and the line at the top says to let go. Without any heat, weaving alone would win 15 of 16 fights, so the price stays.
