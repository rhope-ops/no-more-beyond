# The firing solution: only what counts now (version 20)

The Maintainer, 2026-12-29: "combat is so busy with multiple ships and even a 1v1 i think a hotkey to toggle missiles might be too difficult; i'd rather see a hud like NMB twinstick … data on both sides of the flagship i can quickly parse … weapon ranges, munition counts, should be like right side and left side … clean, minimal ui. elegance!" Three pictures were shown. "3-only-now is my pick."

**What it is.** The own ship stands low, near the middle of the picture (`lock-eye.js`). A crescent stands on each side of it (`sides` in `lock-hud.js`, 205 px from her at a height of 810).

| Side | Always | Only when it counts |
|---|---|---|
| Left | hull (white) and shield (blue) are the crescent. The gun that does most from here (`main`) and its volleys. A beam has no number. The next missile | a weapon with a third or less, in red. A weapon that just fired, for 1.6 s. Heat from 55 % on |
| Right | the distance in km, as a number and as a pointer on the crescent. The weapons that hit from here | one line: who changes the distance, else where she is going, else A or D when a side has guns that would hit, else the weapon that comes in next |
| Below | nothing | three marks for the gun along the spine, from the first perfect hit on. The word Space stands at the target |

Escorts have a name and two thin lines: hull and shield. The list of weapons, the list of missiles, the arc of the distance and the small ship at the bottom are gone (`lock-mini.js` too). What is torn is seen on the ship itself.

**The missile picks itself** (`choose` in `lock.js`):
- Pulse, when they are 72 % along and it still gets there before their shot, and no other one is on its way
- Torpedo, when their engines are out or Gravity holds them
- else Salvo. A kind that is used up gives way to the next one: Salvo, Gravity, Torpedo, Pulse
- 1 to 4 ask for another kind, for one row. The wheel does nothing now.

Because it always comes at the right moment, there are 2 Pulses, not 4, and their guns stay dark for 3 s, not 4.

**Measured.** Where ships stand on the screen (Eye alone, 5 fights): the own ship at 582 to 596 px of 1440. The target is out of the picture for 0 to 7 % of the time (before 0 to 5 %), and inside the crescents as often as before (one on one 15 %, others 0 to 4 %). Wins of the average hand, before → after, 40 fights: one on one 100 → 100 %, three 80 → 90, five 50 → 23 to 48, a battle line 73 → 85, three with a small ship 73 → 88.

**Also.** From the 4th hit of a kill chain on, the ship under fire shows its holes the cheaper way: the picture took 2.3 times as long, now 1.4 times (no graphics chip).

**Not proved here:** the real picture. The quick browser run draws the lesson, the states, the distances, the chain and the capital ship.
