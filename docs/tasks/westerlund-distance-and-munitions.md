# Plan: distance, munitions and one thin line that shows them (version 17)

**Asked (the Maintainer, 2026-12-28):** "show at any time what weapons are in range, what distance the ship is at, remaining munitions, and then tell me if the ship moves between distances to cycle weapons or take advantage of range. this needs to be something really minimal, clear, and easily understood. examine the original NMB twinstick HUD". "the closer you get the easier it is to hit your enemy … as weapons need less time to reach the target. beams would be weaker at farther range for instance. but not slugs, just less accurate." "yes the enemy has it easier up close too. it's high risk high reward."
**Today:** Q and E pick one of three distances, and two things move the ship by themselves: the standing order "Open the distance", and escorts that come in. Batteries lose two thirds of their harm far away, a solved slug never misses, and only missiles are counted.

## The rule: the time a shot needs decides
All of it hangs on the true distance D of that one ship (smoothed, in the measure of the fight, `R / big`), never on the Q and E setting, so that the mark and the rule cannot differ.
| Weapon | shot | reach (half is left) | what distance costs |
|---|---|---|---|
| Batteries, broadsides | 3.4 km/s | 3.2 km | aim |
| Light guns | 5.2 km/s | 4.0 km | aim |
| Beam | at once | 4.5 km | harm |
| Missiles | steer | 6.0 km | more time for their chaff (default of the session) |
| Great railgun, siege gun | 9 km/s | 8.0 km | aim |
1. **Slugs** do full harm at each distance. The spread grows with the flight time: at its reach, half of the slugs hit a solved ship. A perfect lock puts every slug on its place.
2. **Beams** never go wide and lose harm evenly.
3. **Your lock** is wider close by and narrower far away: ×1.35 at 2 km, ×1 at 3.5, ×.72 at 6. No sway: it would change nothing but the reading.
4. **They have the same,** ship by ship: your moment to dodge is ×.74, ×1, ×1.35, and their beams do ×1.3, ×1, ×.7. They solve you faster close by already today; that is not added again.
5. **Munitions:** each slug gun counts volleys. The stock is the mean need of a fair hand at middle distance in the longest fight, plus a fifth, so that far away and wild clicks run dry. A chain costs one volley of each gun that opens it. An empty gun leaves the lock and the count of guns that must meet. The beam has no stock. With one gun left a perfect lock is still possible.

## The mark
The old HUD puts the skills as ticks on one arc, each at the amount it needs, and lights them when you have it. Here the arc is the distance, close to far, and each weapon stands at its reach. The pointer is the ship in your lock, with "3.6 km".
**Bright:** in reach and it bears. **Dim:** it fires, but half or more goes wide or is lost. **Gone to a tick without a name:** it cannot turn that far. Behind the name: what is left, amber under a third, red at 0.
**Moves:** Q or E shows a hollow pointer at the new place at once, and the pointer glides there. When the ship moves by itself (standing order, or they come in), the same hollow pointer shows it, with two or three words beside it for a moment: "Opening the distance", "They come closer".
After a volley where some went wide: "2 of 6 hit" at the target.
Taken away: missiles in the keys line. Three stills (A left of the small ship, B over it, C a line under it). A fresh critic who gets only the quotes picks one.

## Risks and targets
- Close is always best or far is always safe → plans for the robot: near, middle, far, and one that reads the arc. In each of the four fights the one that reads the arc is at least as good as the best fixed one, and no fixed distance is best in all of them with slugs only, beams only and all guns.
- Close by is not dangerous → a good hand loses 15 % of its hull or more close by in fights with three and more enemies, a fair hand still wins 80 % or more.
- The words "reach" (lesson step, "No gun can reach them") mean the angle today → they become "can't turn that far".
## Tests
Full harm of a slug at each distance. Half hits at the reach. Half harm of a beam at its reach. Lock, dodge moment and their harm follow the table for each ship alone. A volley takes one from the count, never below 0, an empty gun has no line. The arc reads `Fight.arms`, the numbers of the rules. At middle distance the four fights keep length and result within 15 %.
The pilot does not change the distance on his own for guns or munitions until the Maintainer has answered.
