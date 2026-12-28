# Plan: the perfect shot (a step of the firing solution test)

Date: 2026-12-28 · State: built, in test · His words, 8:58 AM Central: "when getting the perfect shot, the player can target part of the ship where the projectiles go, and i want to see them all flying in and impacting on the spot". The times below are a proposal; he has not answered yet. So all numbers stand in one table (`SHOT`).

**Problem.** A perfect strike today is one volley like the others, and sometimes a drawn beam line follows. The player cannot say where it goes, and does not see it land.

**Designs.** (A) Keep the rules running at 1/1000 and draw the flight in the time of the picture: small, no rule for a flight. Chosen. (B) Fly the shots in the rules in slow time: enemy locks move on, and the length of the scene depends on the distance. (C) Cut to a camera at the gun and to one at the hull: against "smooth camera".

**What happens** (seconds of the player, table `TAKE` in `lock-shot.js`; changed after a fresh review with 12 findings).
1. *Pick.* The click in the bright band stops the fight. The eye goes to the target (.35), then .9 to pick. The names of the parts stand on the hull; the one under the cursor is bright. A click takes that place. No click: the first place on the way from the cursor to the middle of the ship. The mark stands where the guns see the hull, so no shot cuts through a point of the star. The click that fired does not pick (.3).
2. *Ride, 1.0.* The eye runs back along the line, at most 3.2 lengths of the target or .4 of the way, always looking at the place, until the shots come past. Then it goes in behind them. They leave from the true mouths and land in one instant; the last stretch is slower. The beam burns at the same place for the last .4. A click goes on to the hit.
3. *Hit, .45* (1.15 when the ship breaks up). Fire and a scar at the place, then home (.4). Fire and wrecks have their own clock (`late`), which moves no ship.
4. *Short form* (switch): less than 9 s of the fight after a full scene. No pick: the part that was picked last, or the next whole one. Ride .8, hit .3.
5. The fight goes on when its lines are back on the screen. An open red flare then has at least .7 left, and nobody fires for .7. A right button that is still held weaves again.

**Rules (`lock.js`).** `fire()` holds the harm in `painting = { aim, … }` and says `aim`. `land(part)`: the shield goes first, then the harm, then that part breaks (gone already: half as much harm again). `resume()`. While `aim` stands, `tick` does nothing; after 9 s without a word from the page it goes on by itself, but not in the pause. Guns that split to another ship fire as usual. The drawn beam keeps its code (`paint: 'key'`) for the later cutting weapon.
**Balance.** The harm of the old painted shot is gone, so the harm of a perfect strike goes up until the test players win as often and as fast as before (fight 1 poor hands about 65 %, fair about 80 s).

**Files.** `lock-shot.js` (new, pure): times, places of the slugs and of the eye for each instant, and the part for a place. `lock-stage.js` draws it. `lock-page.js`: hands. `lock-hud.js`: cursor, name of the part. Old saved setups with `paint: 'perfect'` become `'aim'`.

**Risks.** Boring after the tenth time: short form, click to skip, switch off. A whip of the camera: the eye only moves along one line and never turns more than TURN allows; tested. The spot lies behind a point of the star: the place comes from a ray of the eye, so the eye and the slugs see it. The own ship or an escort stands in the way of the ride: the eye keeps to the side of the line. The shield hides the hull: thin while picking, torn at the hit. The target dies: the eye stays for the hit, then home.
**Test.** All slugs land in the same instant at any distance; no enemy lock moves from click to resume; the picked part breaks and no other; without a click the nearest place counts; short form only within 20 s and only with the switch; a scene in the pause, at the end of the fight and with the last enemy; the eye makes no jump. Real pictures of pick, ride (3), hit, and home, for the own ship, the capital and the small one.

## After the second set of pictures

- The shots of the capital ship burned out into one white bar near the eye. A shot is now never broader than a few points of the screen, and many shots together shine less each, so that each one stays visible. The beam of a large ship has the width of the Resolution's beam.
- Ships of one kind share one skin. The burnt places of the last one covered those of the others. The ship that you look at, or the one that was hit last, now shows its own.
- Not proved: how these two look in a real browser. The next picture run shows it.
