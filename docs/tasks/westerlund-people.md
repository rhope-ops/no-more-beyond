# People, suits, robots and machine bodies (plan, 2026-12-22)

Order: docs/specs/westerlund-decisions.md, "Fidelity bar". Picture of all 30 present figures: `previews/westerlund/stills/new/people-before.jpg` (numbers below).
Done = a person who sees a still and a motion strip beside the skies and blasts does not see a cheaper game; proportions, triangles and draw calls are measured by a test.

**Faults, worst first**
1. Ports, yards, building sites (1, 2, 10): a drum with five-sided sticks, about 5.5 heads high, no knees, elbows or hands; they slide without steps.
2. Crew screen (8, 9): a ball with a cap, a box, sticks. The robot has a screen for a face and a head that touches nothing.
3. Films (3 to 7): sausage limbs, ball joints, mitten hands, flat cloth; the miner (6) is capsules. The marine (5) is wedges stuck on sticks. No fold, seam, strap or hose.
4. Role 12 suits (25 to 30): refused by the owner already ("comical silly spacemen"), up to 30,770 triangles. The rigs 11 to 24 replace them.
5. NMB oversuit (19, 20): right idea, toy finish: flat white, balloon chest, no hands.
6. The Congress and Federation rigs (15, 16, 21, 22): right idea, but large empty plates and no small parts; the walker rigs of the Union, Spacers, Navy and Reach need finish, not a new shape.
7. Motion: legs move by a shader trick or not at all; no weight shift, no neutral posture, no boot that peels from the deck. Each file has its own figure (11 versions of one person).

**Designs**
- A. Better lofts in each file. Cheap, but 11 copies stay, no joints, no folds. No.
- B. One figure engine (chosen). `body.js`: one skeleton with real joints and limits; a body surface from a distance field, meshed once at load, so cloth is one skin with real folds; hard parts fitted on that surface; `body-move.js`: gaits and reach by inverse kinematics; `body-<fleet>.js`: what each faction wears. All parts of a figure are one mesh with one material.
- C. Scanned or generated models from outside: licence, size and look do not fit; "everything original". No.

**How B stays fast.** One draw call for each kind of figure and level, instanced. The bones of each copy are one row of a texture, the graphics card bends the mesh. Far copies read rows of a baked walk or work cycle: no processor work. Levels, chosen by height in pixels: near at most 75,000 triangles, middle at most 12,000, far at most 1,000 (measured by `body-fit.mjs`; the first goal was 40,000, 6,000 and 700), reduced from the near mesh (`meshopt`, part of three). Hands and boots get their own finer mesh. Own material, own shadow material with the same bend. Vertex data holds shade, edge wear and dirt; the shader adds weave, scratches and glass. No new texture files.

**Steps**
1. Engine, Union pressure suit, Federation robot, Congress body; still and strip, before and after; push; report.
2. Spacers, Navy, NMB, Reach, UIC, plain crew without a suit; hands for first person.
3. Replace: ports, yards, building sites, crew screen, bridge, campaign, boarding, disable, mining films. Delete the old figures in the same commit.
4. Finish of the walker rigs (small parts, materials); role 12 of each faction: leave the page or not is the owner's decision.

**After the fresh review (2026-12-22): 7 MAJOR, taken in**
- Cells of 12 mm for the body, 5 mm for hands; seams, weave and small folds in the shader; load time measured on the first suit before the next.
- Port crews fly with the load, building crews jump 20 m between welds: new clips (push off, coast, brake, carry, catch) driven by speed, and new paths, not only new figures. Tests: centre of mass and turning while free.
- Merge the boarding films first; the rigs keep their leg positions. The figure `k.suit` inside ship models changes, the ships do not.
- Bare faces: test of one head first. If it does not hold up, crews wear hoods or the camera stays far.
- 60 FPS at 4K cannot be proved here (software graphics); reported as not verified until a real card runs it.
- No figures for ASI yet. No robots: Union, Navy, UIC, the Reach, The Congress. The Spacers "prefer people", so none for them either.

**What can go wrong**
- Load time: mesh and levels must take less than 0.5 s for each kind; keep them for the session, build on first use.
- Bent elbows lose volume: helper bones at half the angle.
- The parent or another session changes the same film: only the figure calls change there; merge often.

**Test** `body.test.mjs` (joins the full lane): height of the body in the suit 7.5 to 8 heads, joint limits hold in all cycles, a planted foot moves less than 5 mm, one boot is always on the deck in the magnet walk, no loose part, triangle limits for each level, faction table. Pictures by eye, near and far.
