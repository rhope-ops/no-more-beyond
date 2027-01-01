# The firing solution: a shield all round (version 21b)

The Maintainer, 2026-12-28: "why does the union ships only have a frontal shield? a capital ship would undoubtedly have a total shield."

**Four sides.** Capital ships of both sides have a shield with bow, port, starboard and stern (`lock-walls.js`). Each has its own strength: 60 on the player's ship, 85 on theirs. All smaller ships keep the arc before the bow.
- **Your ship:** a hit wears down the side that it comes from. A side mends 3.5 in a second when nobody hit it for 4 s. So a turn with A, W or D shows them a fresh one. The words say when one is gone.
- **Theirs:** when the side before you is gone, they turn a fresh one to you: 0.5 rad in a second, at most every 6 s, never without engines or while Gravity holds them.

**The picture.** One shield, and each place of it asks the side that it belongs to (`four` in `fx-veil.js`): red when it is worn down, a torn edge and nothing when it is gone, thin seams between them. The program of all other shields is the same text as before. In the HUD the blue line has four pieces, the bow on top.

**The paint of the shipyard.** The ships of the fight had no paint, so a Navy ship was three plain slabs. Now `lock-stage.js` calls `paintShip` (`livery.js`), as the shipyard does. The edge light of the Navy hull is a third of what it was: on a flat face that is seen from the side it made the whole face blue.

**Names in the close-up** move apart when they would lie on one another. A thin line shows where they belong.

**The page as it is served.** `page.cjs` makes the folder: 512 files at most, so the hulls and their paint go into one file. The quick browser run opens exactly that folder, and each of the nine peoples once on each side. It prints the finger print of the folder.

**Measured** (fair hand, 16 fights each): own capital against theirs 100 %, 30 s (before 22 s). Own cruiser against theirs 94 %, 36 s. The battle line with a capital ship 94 %.

**Not in it:** the hardening of the shield. It stays on its branch for a later version.
**Not proved here:** the real picture, and the speed on a laptop.
