# Dark rooms: state at the pause (2026-12-25, UTC). S = /tmp/claude-0/s/709436638306/scratchpad

Done
- studies.jpg: three grey studies. Pick: A, over the blade, the light behind.
- Tool: S/gbase/tools/rooms (branch local/westerlund-styles). People: cast/*.blend (lead, hand, slate, wait, face fine; walk coarse).
- First look (narrow slit, warm star): over5.jpg, crop1.jpg, crop2.jpg, face2.jpg (too bright), figure1.jpg (hands hidden).
- Second look after the order with the references (high plain hall, planet in the opening, cold fill, warm beam): r1.jpg, 640 x 360, 24 samples.
- The code of rooms-before/ is the first look.

Not done: nmb-room.jpg, face.jpg, figure.jpg, loop/. No final picture exists.

Not tested: every change after r1.jpg. That is: thinner haze, stronger planet fill, new places of wait and walk, coarser cloth for far
people, face light and hair, the figure shot with the slate, probe and slate in the hands at full size, breath.py and --loop, the cloth cache reused.

Next step
1. `. S/dark/env.sh; cd $D; bash q1.sh` : room r2.jpg, figure3.jpg, face3.jpg, one after the other. Look at them.
2. Repair, then the finals: `sure nmb-room.log shot room --work $D --size 1920x1080 --samples 72 --minutes 190 --out $D/nmb-room.jpg`,
   face and figure at 1080x1350, then `--loop 5` on the figure.
3. python3 tools/check.py --lint, commit, hand back.

Known
- Memory: one render needs about 3 GB. The system killed two of mine (the room final and the first r2); I stopped a face run myself at 0.6 GB free.
  Run ONE at a time; `sure` waits for 5.5 GB and tries again. `bash stop.sh` stops only the programs of S/dark/venv.
- Time: about one third of a core. 640x360, 24 samples: 320 to 480 s. 960x540, 32 samples: 1088 s (334 s of processor).
  1080p at 72 samples: an estimate of 2.5 hours, never finished. A fine person: 8 to 22 minutes.
- Sources: MakeHuman commit a8bc2d54 (CC0) only; bpy 5.3.1. makehuman-assets (skin pictures) was refused by the network.
- Git: only the first state is committed (e7e36a32, plus the merge of local/westerlund-own). All later changes lie uncommitted in S/gbase (tools/rooms, tools/README.md), because they are not tested. Do not clean that worktree.
