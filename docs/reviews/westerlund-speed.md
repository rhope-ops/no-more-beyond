# Westerlund: speed of a fleet battle, measurements

Scene: `previews/westerlund/fleet-battle.js`, seed 1, pictures of 0.01 s. In each wave of 10 seconds a sixth of the ships take torpedoes in one second. Command: `node previews/westerlund/fleet-bench.mjs <three 0.187 folder> --ships=N --frames=F`.
The computer has no graphics card, so the drawing is left out (`fleet-meter.js`): script time, counts, bytes and memory are valid. Frames per second are not measured here.

## Before (the code of the page as it is, commit 8bd9146), 2026-12-22 20:51 to 20:55 America/Chicago

| | 20 ships | 60 ships | 120 ships |
|---|---|---|---|
| Pictures measured | 600 | 600 | 300 |
| Script, ms: median / 95 % / 99 % / worst | 12.5 / 37.1 / 54.7 / 1,640 | 40.1 / 158 / 194 / 10,249 | 99.5 / 172 / 262 / 43,946 |
| of which draw, median ms | 6.7 | 21.0 | 61.8 |
| Pictures over 16 ms | 240 | 586 | 300 |
| Draw calls, median / worst | 940 / 1,520 | 2,757 / 4,473 | 6,295 / 9,254 |
| Triangles, million, median / worst | 5.6 / 8.5 | 15.0 / 23.0 | 28.8 / 43.4 |
| Upload, KB a picture, median / worst | 399 / 5,538 | 1,268 / 4,803 | 2,364 / 5,948 |
| Programs made in the fight | 5 | 5 | 5 |
| New memory, KB a picture | 3,392 | 4,663 | 5,733 |
| Memory in use at the end, MB | 610 | 1,628 | 3,167 |
| Most bodies / loose bits | 1,033 / 965 | 3,273 / 2,802 | 2,077 / 1,584 |
| Load, s | 19 | 30 | 45 |

Where the time goes with 60 ships, mean ms a picture: flying plates against ships 18.8, other ships as balls 16.7 (once 10 s, at the first ship that breaks), draw about 21, damage and collisions 5.3, hits 1.4, the rest of `yard.js` about 9.
