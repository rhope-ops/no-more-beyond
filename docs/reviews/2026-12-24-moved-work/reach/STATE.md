# Reach studies: state on 2026-12-25, 03:05 UTC. Paused, because the user gave other work priority

Step 1 (clay) is nearly done. The full render has not started: it waits for a go after the clay sheet.

## Done
- Both directions stand as geometry, with the real stern of a present Reach ship and the real Union ship Common Watch (209 m) as victim.
- Six clay pictures at 640x360: c-a1 (hand, rest), c-a2 (open), c-a3 (hunt), c-b1 (belly, rest), c-b2 (open), c-b3 (hunt).
- c-a1 and c-a3 are older than the script: in c-a1 the scale ship now lies lower; in c-a3 the arm in front of the mouth is now a shot-off stump. Nobody has seen these two changes in a picture yet.

## Next step
1. `for k in a1 a2 a3 b1 b2 b3; do bash run.sh $k 960 540 28; done` in the background, one at a time (640x360 took 16 to 60 s each, with other jobs on the computer).
2. Look at c-a1 and c-a3.
3. `python3 clay-sheet.py` writes clay.jpg (not run yet). Look at it, hand it back, wait for the go.

## Files
geo.py mesh tools; forms.py both bodies; hunt.py the victim, bite, rooms, people; clay.py panels, cameras, poses; look.py Cycles setup (2 threads); run.sh one panel; export.mjs game model to src/.

## Weak now
- c-b3: the broken rooms are hard to read, and the front half of the ship cuts through the ribs with no hole round them.
- c-a3: the rooms are small, and the arms on the deck need more weight.
- c-b2: nothing in the picture gives the scale (the mouth is about 225 m long).
- The meshes have 200,000 to 780,000 triangles. They are studies, not game models.
- Cues to keep for the full render: large quiet scale, one hard key light, black shadow, silhouette first, few small lights, worn matter.
