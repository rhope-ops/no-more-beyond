# Westerlund: energy weapons that are hardly under control

Order: the last section of `docs/specs/westerlund-decisions.md` (2026-12-24). Today a heavy beam is a thin clean line (`fx-beam.js`). Goal: the viewer fears the gun before it fires, and also fears for the ship that fires it.

## The four beats of a heavy shot

1. **Strain** (1.5 to 4 s). The gun takes more power than it can hold. The lamps of the ship go dim one section after the other. Light leaks through the seams of the hull round the gun. Arcs crawl on the plates and jump to the next metal part. Dust and loose bits move toward the mouth. The glow does not grow evenly: it slips, catches, and slips again.
2. **Held breath** (0.15 to 0.3 s). Everything goes dark and still. One hard point of light stays at the mouth.
3. **Release** (0.6 to 3.4 s). A white core in a bright coat of the color of the weapon: one perfectly straight, tight line. It never bends, whips, knots or throws off loops (the Administrator, 2026-12-24, 3:37 PM). The violence is inside the line (hard fronts of light that race down it), at the mouth, and in what the target does. The light throws hard shadows on both ships and the dust. The gun ship is pushed back and burns at its own mouth.
4. **After.** The path stays as a straight, even tube of glowing gas that gets thin. The barrel is white hot and drips. Arcs run over the ship until the last one dies.

At the target: no ball of light and no black hole. The line goes in small and white, comes out large on the far side with hull, decks and gas, and goes on for kilometres until the gun stops. The target drifts, so the line cuts a glowing slot, and the ship comes apart along it. Only a shield stops the line.

## Who, and how each differs

| Film | Faction and weapon | Its own mark |
|---|---|---|
| c1 | Golden Federation, great lance in the spine | Order that breaks: rings of gold light in step along the hull, then one ring runs out of step |
| c2 | No More Beyond, heavy particle beam | Cold and exact, blue-white. The power shows only in what it does to everything near it |
| c3 | Union, heat lance | An old gun over its limit: vents open, plates bend, a wide melted slot |
| l1 | Perdition's Reach, plasma throat | The ship hurts itself: the muscle round the throat burns and holds on |
| l2 | Aggregated Synthetic Intelligence, joined beam | Many small bodies give their light to one line, and those that give too much go out |
| a1 | A neven lance (No More Beyond) | Violet. A straight dark line first; the light arrives late, and goes through two ships |

## Limits

- Own forms only: no picture, color plan or shape from a known film. The reference is the feeling: swelling power, a calm edge round chaos, silence before the hit.
- One strong idea in each beat. The ship stays readable: at most 0.4 s of a picture that is more than half white, and no fast full-screen flicker (never more than 3 flashes in a second).
- Red stays for danger on the panels. No people hurt in close view.
- All light, arcs and gas from fixed pools. The same code must run in the fight of the game: a cheap level for the laptop with no graphics card (no new full-screen pass), a full level for a real card. Each shot starts at the mouth of its weapon.
- What a shot does to the target comes from the numbers of the fight. The picture never shows more damage than the rules give.

## Steps

1. `fx-surge.js`: the four beats as one part that films and fights share, with a color, a size and a level.
2. Six films in the show room (`show-surge.js`), group "Energy weapons".
3. In the game: heavy lance, heavy particle beam and plasma use it in the one-ship fight (`game-arena.js`). In a fleet battle only the largest guns, at most two at a time.
4. Sound to match in `sound-heavy.js`: strain, the cut to silence, the hit, the ring after it.
5. Proof: frame times before and after on the slow level, tests of the pools, pictures of each beat.
