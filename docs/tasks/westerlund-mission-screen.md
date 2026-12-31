# Plan: the screen of a mission (ordered by the coordinator, 2026-12-23; no picture yet)

**Outcome.** The player reads who speaks, does the steps, and chooses with the full price in view. One panel, the same for all nine factions. Done: every one of the 181 missions fits at 1920 x 1080 without a scroll bar, by mouse and by keys only.
**Problem.** `view().story` gives all words, prices and reasons, but no screen shows them.
**Designs.** 1. A text window over everything: quick, but it hides the ship and the place. 2. One narrow panel at the left edge, as an instrument: the world stays visible beside it. 3. A film scene for each talk: 181 scenes, each needs pictures. **Choice: 2.**
**Layout, from top to bottom** (width 460 px at 1080p; one typeface, thin lines, no frame; the faction shows only in one thin line of its color)
1. *Head:* title, place, faction, and the claim as text ("shares with a vote: 2 of 4").
2. *What went before:* the `also` lines, dimmer, at most two.
3. *Steps:* one line each. The step of now is bright, the done ones are dim, later ones show only their verb. Beside it one value from `play.until` ("distance 640 m, below 600").
4. *Who speaks:* the name (`steps[].who`) stands above the line, small, with job and faction. No portrait. A voice on the line that does not answer: "no answer".
5. *Choice:* 2 to 5 rows. Each row: the words, and below them the price in fixed order: credits, debt, crew, lives, hull, days, load, standing, bond. Only what is not zero. Lives have the same size as credits, and no red.
6. *A closed option* stays in its row, dim, with its reason (`why`). It is never hidden.
7. *After the choice:* the panel shows only the result text (`after()`), then "Go on". Nothing is graded.
**Not shown before a choice:** what an option gives, that it counts for the claim, and that it changes the faction. The words must carry that. One exception: a change of faction and an end of the campaign ask one time "This cannot be undone".
**Battle.** The panel folds to one line with the moment of now; the results come together at the end.
**Keys.** 1 to 5 choose, Enter confirms, Esc folds the panel, T sets the course to the place of the mission.
**What can go wrong.** Long rows (the longest option with its price is the test) · the price hides the words (words first, price dimmer) · two panels at one time (a fight has the right side, this panel the left).
**Test.** All missions in a browser at 1080p and 4K: no overflow, no `{`, contrast 4.5 to 1; the price on the screen equals what is paid (exists: `join-story.test.mjs`); one campaign played with keys only.
**Files.** `show-mission.js` (drawing) and `mission-words.js` (price as text, pure, tested). **Open for the Administrator:** hide or show that an option counts for the claim (REC: hide, and show the new number after it).
