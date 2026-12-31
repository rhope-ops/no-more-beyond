# Rooms and people made again: real light, darkness first (order 2026-12-24, about 6:03 PM Central)

The order, word for word: "all of the crew pictures and interiors simply don't look serious. they're reminding me of late 90s pre rendered cutscenes. too bright,too clean,no contrast and shadows. toy like, clunky, stilted. impress me."

## Problem
It is the third refusal of people and rooms. Known causes, from the code and the pictures:
1. People are not in the light calculation of the room: they throw no shadow on it, and nothing touches (`hub-bake.mjs`; two spot lamps and a soft spot under the feet).
2. Light comes from large strips on all sides, then a strong blur; the exposure lifts the blacks. Darkness alone is not the answer: a third of the refused Federation room is dark too.
3. Each surface is one smooth, clean material. No small forms, no wear, nothing that gives scale.
4. A wide lens, everything sharp, all people in a row, from the front, in one pose. Faces and hair do not hold a near view.
People also stand stiff, and their skin takes only 14 % of a shadow (`human.js:65`). Causes 2 to 4 are design. A new renderer alone gives the same picture with better noise.

## Designs
- A. Keep the live 3D room; new lamps, live shadows, darker. Smallest change. The people and the surfaces stay at 35,000 triangles, and shadows cost speed on the laptop without a graphics card. That B looks better is a judgement, not measured.
- B (chosen). Path-traced pictures (Blender Cycles, the package `bpy` 5.3.1 that `tools/people` uses already). Each room has one or two fixed cameras, chosen like in a film. The page shows the picture with small live things on top: dust, screens, a lamp that moves, a slow shift of depth. The laptop shows a picture, which costs almost nothing. No limit of triangles, real shadows, haze, focus.
- C. B for the rooms, live 3D people on top. People and room have different light again: cause 1 comes back.

## How B keeps the hub alive
- The room is rendered empty, then once for each work place with a person there; a layer keeps only what the person changes (body, shadow, reflection). All layers of a room are in one file. Count: places x kinds of crew that the faction has. In the room a person shows kind and work, not identity; the list and the portrait name them.
- Damage, no power, drive off: a second light for the room and live marks on top. Heat, stock and load: live, as now.
- Lost: people do not walk through the room. The page says so when the user sees it. The flight into the ship stays and ends in the picture. A short loop (breath, hands) is part of the proof, because "stilted" is the user's word.
- The numbers of files and MB for all 34 rooms and 10 bridges stand here before step 4 (limit: 512 files for a page).

## The look (rules for each room)
1. One key light with a cause in the room (a screen, a lamp over the work, a star through a slit, a hot part). All else falls off from it. A white room (Ultramarine) can stay white: then its shadows and its one light make it, not its lamps. No light strips along walls.
2. A longer lens (40 to 85 mm), one thing sharp. The camera stands where a person could stand, often behind somebody.
3. People overlap, look at their work, have weight on one leg, tools, straps, cloth with folds. Backs and profiles first in a room; faces stand alone in portraits.
4. Surfaces have an age: edges worn to metal, grease at the hands, dust, cables with clamps, labels, repaired parts. Small forms at three sizes.
5. Each room says one thing about the faction by what people do there, not by a theme that covers all.

## Steps
1. Proof: ONE room, the bridge of No More Beyond (its idea was approved: the long table that becomes the fleet). One camera, 1920 x 1080. First 3 small studies in grey that decide staging, form and light together; the best one gets surfaces and people. In the same light: one face at portrait distance, and one person from the knees up with hands at work. If the face or the hands fail, say so and name another source of people; do not hide them.
2. Blind test: 3 fresh readers see the new picture among 5 refused ones and 2 frames of the live films, without a word on which is new, and say for each what it could be from and when it was made. It passes only when all three put it first and none uses one of these for it: bright, clean, flat, toy, clunky, stiff, old game.
3. Pass: old and new side by side on the page, tab Pending Approval, and all other rooms wait for the user's word. No pass: 2 rounds at most, then report.
4. After the Yes: one layer test (empty, one person, two persons), size and speed; then the other rooms one by one; then talks and crew panels.

## What can go wrong
- Time: the computer has 4 cores at a load of 36. Measure one frame at 32 samples first; the final frame may run alone at low priority.
- Disk: 4 GB free; `bpy` needs about 1.5 GB. Install it one time, in one folder.
- Layers add up wrong where two people share a shadow: the test in step 4 shows it; places that touch are rendered as pairs.
- Size: about 200 kB for a picture, 40 kB for a layer; 25 rooms with 5 places stay under 11 MB, loaded one room at a time.

## State
Steps 1 and 2 are made (2026-12-25): pictures, blind tests and open faults in `docs/reviews/2026-12-25-dark-rooms/README.md`. Step 3 follows the order of the Administrator of 2026-12-24, 12:41 PM (one room in the style of each faction): all eight rooms are made, and wait for the Administrator (cards `room-*` in Pending Approval).

## One room for each other faction (order of 2026-12-24, 12:41 PM; the coordinator started it on 2026-12-25)
Same method. Each room is a different kind of place, with its own light, camera height and shape. People far, from behind, in profile or in shadow. For each: what happens; what stays after one second; where the light comes from. At most two repair rounds; a blind test after each third room. Files: `tools/rooms/fac_*.py`; pictures: `docs/reviews/2026-12-25-dark-rooms/<name>.jpg`.

| Room | What happens | After one second | Light |
|---|---|---|---|
| Golden Federation, hall of oaths | One officer swears the oath, the court stands in two lines in the dark | A black disc as high as a house with a thin rim of gold | One round shaft from the roof on one person |
| Perdition's Reach, the root of the nerves | The pilot is the ship: nerves run together and carry its will; nobody is there | A wet throat of ribs with skin that glows from behind | From outside, through the living skin |
| The Congress, the chamber | The Speaker speaks alone; each bench holds a digital person | Seen from high above: rings of stone and one small figure | One tall blade of light through a cut in the wall |
| Spacers Guild, the family table | A family repairs a part where it also eats | Patched cloth and panels in many old colours round one lamp | One low lamp over the table |
| Extrasolar Union, freight lock | A shift draws a module in by hand: it has no weight | It floats, tilted, in a huge open door over a planet | The low sun through the door |
| Jovian Systems Navy, magazine | One sailor counts the rounds | Rows of black missiles that go into nothing | The hand lamp of the sailor |
| UIC, reading basin | Researchers study water that takes the form of a planet | An old white vault over dark water | Daylight from one opening above, the rest in shade |
| ASI, the inside of a thought | Blocks move to a new order; one visitor is allowed | A canyon of dark blocks, one line of light runs through it | The line itself |
