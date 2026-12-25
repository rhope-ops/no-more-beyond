# State of the builder of Market Depth, comet, kilo-exu, kilo-mma (paused 2026-12-25 03:05 UTC, another task has priority)
Worktree: snd, branch local/westerlund-ring, all committed, nothing pushed. local/westerlund-own f3e2cd31 is merged in.
## Done
- Comet: only C (key l1). Leaves stand apart in a field, tallest about 3 km. Shadow drawn one time: script 1.3/1.2 -> 0.8 ms a frame; whole frame no clear change (about 560-640 ms on the software renderer).
- Market Depth: film of finished pictures (reel in show-stored.js), key a2. Asteroid, ice rock and moon code removed. Pictures whole and street are in stills/nmb. Outpost a1 and middle l1 drawn after the shader cut: no errors.
## Next step
1. Third picture, stopped at about 20 %: cd mk && nice ./pt2 sc 2400 1350 14 -118 -1150 -40 400 -815 -470 76 0 F3.raw (detached; about 10 min of CPU, 15-40 min at load) then python3 dev.py F3.raw 2400 1350 F3.png 1.2
2. Judge it beside the study film-pics/market-studies.jpg. Save as stills/nmb/market-ship.jpg (quality 86). Add 'nmb/market-ship' to reel([...]) in show-nmb-outpost.js and 'ship' to the list in nmb-ring.test.mjs.
3. Look at the film in the page: pgc.sh (writes rgw/pgs.png). It was looked at with trial pictures only, not with the finals.
4. draft.test.mjs: 140 pass, 2 fail. One is "as before: uic-A-ship4" (hash). The name of the second is not known. I changed no fleet file. Find the name, compare with local/westerlund-own.
5. Hand back with the card texts. pending.js still has the six A and B comet pictures; the coordinator removes them with their lines.
6. Then kilo-exu (The Meridian) and kilo-mma (First Nerve): nothing made. History first, then studies with the view() of kilo-forms.js, then hand back. Must fit kilo-data.js (readers at desks, third line; "it turned its head", "bring people"; stages 1-5) and differ from Open Question.
   Idea only: The Meridian as an observatory telescope: open truss tube, one mirror of six-sided segments from many worlds, second mirror on a cage, a fork on a captured asteroid as counterweight.
   First Nerve on a large moon is about ten times the other six: ask what that does to stages and bill.
## To say in the hand-back
- The cut is 910 m high (study: 385 m), about 1,150 m deep, 2.4 km long: the true 2 km ship is 812 m high and 914 m wide.
- More than two rounds of looks were used. Weak: town small in the whole view, people hard to see, heaps smooth, saws and dust only from far.
- The renderer (mk/scene.py, build.py, pt2.c, dev.py, shipdump.mjs) is only in scratch and is the only source of the pictures: where shall it live?
