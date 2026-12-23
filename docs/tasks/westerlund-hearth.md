# Plan: Hearth, the home world of the Demiurges, and the Last Door (2026-12-23)

**Order** (the Maintainer, 2026-12-23, through the coordinator; decisions 21 to 23 and 28 on `claude/loving-turing-ahimfn`): "Sandbox ends if you find the Demi home world in westerlund and travel out of the galaxy using its gate". The campaign has the same last choice: leave or stay. The mystery is never solved. What is behind the gate is never told.

**Outcome.** The World tab has the element `home` with three versions of the world and its gate. Each one is a film of about 70 seconds: far, near, the last approach, and the moment of the choice. Done = pictures in `stills/new/demi-hearth.jpg`, measured triangles, draw calls and script time, tests green, and a question to the Maintainer.

**What it must do.** It is the grandest place of the game, because a run ends there. Hearth and its gate are one thing: the Last Door is Hearth. The nine gates are machines that open for each ship. This is a world, it is shut, and it opens one time. Each version answers four questions: how does it look from far, why did nobody find it, what is the last approach, where is the point of no return.

**The same for all versions.** Hearth is far from each star, where no map has a reason to look. The way through each ruin points to it. One line is useless, two lines cross, and each faction hides the lines that it has. So the search is a search for ruins (the rules are in `run.js` of the run session). The question "Leave" or "Stay" comes before the door. A ship that goes in cannot turn, because the door shuts behind it. The film ends there, in the dark. No picture and no text shows what is behind.

**Three versions, simplest first**
1. *The Night Side.* A living world with no sun, and it has day. Nothing that anybody can measure makes the light. The world does not turn. Where its day ends, the land goes on into a dark with no stars. That edge is the door. Last approach: low over the land, from noon to the edge. No return: the last lit hill.
2. *The world that opens* (**REC**). Hearth is alive: seas, clouds, green land, and light from no sun. One straight line goes round all of it, through seas and mountains. Two dead worlds stand before it on one line. The first has a way with three sides: it lets through only a ship that carries a work. The second has a way with six sides: it takes the speed from the ship, down to nothing. Then Hearth parts along its line, into two halves, for this ship only. Last approach: through two worlds to the third. No return: the rim, where the sea stops at the cut and does not fall.
3. *The House.* One mass of gray gate metal, wider than the orbit of a moon, with a small sun inside. One opening lets a blade of light out, and the dust shows it. Hearth goes round the sun inside. Last approach: up the blade. No return: the opening.

**Choice: 2.** The player flies the ending. It is the only door in the game that is a living world, and it opens with the same cut as the artifact in the hand. Version 1 is the quietest. Version 3 has the greatest size.

**What cannot be explained is said, by the crew, in one line each:** three worlds on one line should have drifted apart long ago; the sea at the cut stands still; a sun in a shut house must make the walls hot, and they are cold. A player who knows physics then sees that the game knows it too.

**How.** `demi-world.js`: `through` gets a moving width, and it takes the air away over the opening. The eye never goes into a world: a cut comes before each entry. Worlds share baked maps. Each world draws only in its own rectangle, the farthest first. No jumps of speed: cuts between far, near and door. Version 3 uses a work of `demi-form.js` on a small stage.

**Evidence for all three ideas together, in one picture before the door:** a Xenoform that stands still, old marks of a landing on the first dead world, and a third thing that fits neither.

**What can go wrong**
- It looks like planets with holes from a film that we have already. So: Hearth is shut, alive and lit, and the line round it is thin until it opens.
- It looks small. So: a ship as a point, clouds at true size, and slow movement.
- A text explains it. The same test and the same fresh reader as for the other lines.
- Three planets cost too much at 4K: count the covered pixels.

**Also in this step.** `demi-lore.js`: names (Hearth, the Last Door), `WANTS` (why each faction wants a work, how it tries to take it, what it says) are built, and the crew member as decided: a mind that the Demiurges made, asleep in a ruin, one in a run. Technology: one piece per ship (decided). Quests move to `quests-demi.js`.

**Test.** `demi.test.mjs`: each faction has a WANTS; the mind is only in `reward`; no text names what is behind the gate. By eye: far, near, approach and last frame of each version beside the best skies. `show-bench.mjs` for the numbers.

**After the fresh review (2026-12-23): 11 MAJOR, all taken in.** The row of seven worlds is gone (it was gate a1 again), Hearth is the end and the door, the choice comes before the door, the search has a way, no text tells what is behind, and the faults of physics are gone or are named by the crew.

**State (2026-12-23).** All three films are built. Not built: the old marks of a landing and the third trace before the door; the Xenoform stands there. The rules of the search and of the choice are in `run.js` (run session). The words "Leave" and "Stay" do nothing yet. "At most one mind in a run" is only data in `KEEPER.most`: the state of the run must hold it.
