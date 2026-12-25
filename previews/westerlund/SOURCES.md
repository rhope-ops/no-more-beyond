# Outside sources of the Westerlund previews

One row for each source: address, version, licence, what is used and where it is. The originals are not in the repo. No program code of these projects is used.

| Source | Version | Licence, read on 2026-12-24 | Used for |
|---|---|---|---|
| MakeHuman, github.com/makehumancommunity/makehuman: `makehuman/data/3dobjs/base.obj`, `data/targets/`, `data/rigs/default.mhskel` and `default_weights.mhw` | commit a8bc2d54ff0ac92e78ff71431b1023eda42bf482 | `LICENSE.md`, part C, and `LICENSE.ASSETS.md`: base mesh, targets, textures, clothes, poses are CC0 1.0. The two rig files say it themselves in their heads, word for word: `default.mhskel`: "copyright": "(c) 2020 Data Collection AB, [two personal names, left out here]", "license": "CC0"; `default_weights.mhw`: "copyright": "(c) 2021 Data Collection AB, [two personal names, left out here]", "license": "CC0" (read on 2026-12-24). The program code is AGPL and is not used | The shape, face and point weights of the people: `human-body-*.js` |
| CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, in the BVH form of the cgspeed release of 2010: github.com/una-dinosauria/cmu-mocap | commit 09a07f54f3bbb58797325f009282d0b2048a2871 (read on 2026-12-24) | `READMEFIRST.txt`: "CMU places no restrictions on the use of the original dataset", and the maker of the BVH form adds none. They ask for this line: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." | The motion of the people: `human-moves.js` |

Only tools, not in the page: Blender 5.3.1 as the Python package `bpy` from PyPI (GPL; its output is ours), for the draping of cloth and the painting of the pictures, and in `tools/rooms` for the path-traced rooms and people (there only the MakeHuman row above is an outside source; all surfaces are made from numbers).
