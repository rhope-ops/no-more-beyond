# The seven kilo structures: forms (plan, 2026-12-23)

**Order** (the Maintainer, 2026-12-23): `docs/specs/westerlund-decisions.md`, "The search for the home world". The rules are the work of another session (`westerlund-kilo.md`). This file: the forms, the pictures and, at the end, the choices.
**Outcome.** Two forms for each of seven factions, each with one near picture and one whole view (1920 x 1080), judged three times by a fresh reviewer, and one recommendation for each faction. **Done** = 28 pictures, three written reviews, the table of choices below. Models with states come after the choice.

**Problem.** The largest things that people have made (the largest city is 80 km; these are 120 to 260 km), smaller than the ring of the Demiurges. Earlier refusals: too busy, too plain, toy, boxy, silly, alien. At this size a plain model looks small, because it has no detail that a known ship can measure.

**Designs.** (1) A picture that a shader works out alone, as for the ring: best detail, but it cannot break and is not a model. (2) The parts kit of the page: it can break, but it looks poor at 200 km. (3) Few large bodies as a mesh, and a shader that cuts plates, floors and openings of true size in each face, with their own shadows (the way of the wall of the ring).
**Choice: 3.** The picture is then the model: the same bodies can be built, broken and lost one by one. Files: `kilo-forms.js` (bodies), `kilo-skin.js` (surface). The wall of the ring is on branch claude/westerlund-demiurge (`home-demis.js`); step 2 must prove that it works on a mesh. Nothing of the page changes.

| Faction | Kind, and how it searches | Form A (length) | Form B (length) |
|---|---|---|---|
| Golden Federation | Sensor array: thousands of equal receivers obey one | One hollow wall of receivers; all of it looks at one keep (170 km) | Four walls of receivers on one spine, with the keep in the middle (264 km) |
| No More Beyond | Temporal window: gravity from salvage holds a view of the past sky open | Two closed blades and a narrow window between them (190 km) | Two arms open like a compass, the past between them (193 km) |
| UIC | Telescope for all, with laboratories | A white dish; the instruments stand over it on three masts (143 km) | A block of clear ice under a thin deck; rows of sensors in it see neutrinos (139 km) |
| Jovian Systems Navy | Listening device: silent, it feels waves of gravity | Two black beams at a right angle, a tall slab at each end (2 x 228 km) | Three tall slabs on one black spine, light between them (260 km) |
| Extrasolar Union | Telescope: people look, no machine decides | One mirror in an armored wedge with two doors (127 km) | One armored hull with nine mirrors behind a sun shade (250 km) |
| The Congress | Listening device: each mind hears one part of the sky | One tall, even diamond with four slits from tip to tip (257 km) | An inverted pyramid, cut by fourteen slits (150 km) |
| Perdition's Reach | Listening device, grown | A living skin, stretched in a closed hull of bone (140 km) | A net of nerve that grows from a rock it eats, bone over the stems (194 km) |

Changed after review 1: both Federation forms, No More Beyond B, UIC B, Union B and both Reach forms are new bodies. Sizes: measured from the models.

The new order goes before the line "the capital colony is the largest structure that humans can build". The ASI enters where the power goes in: black slivers there first. The rock of the Reach is food, not a fort.

**Rules for each.** One clear outline at 200 pixels; one large rest area with few details; detail at three scales (10 km, 1 km, 50 m); each part has a job; no ring for people on the Congress; no figure, eye or skeleton; no text that names machines as minds for the Congress or the Union. The ship beside it is the capital ship of the faction, at true size, near the camera; a second one far away.
**Agreed with the rules session (2026-12-23).** The kinds above. Names: The Crown (Golden Federation), The Due Date (No More Beyond), Open Question (UIC), The Long Watch (Navy), The Meridian (Union), Quorum (The Congress), First Nerve (Reach). `view().kilo.structures[]` gives stage 1 to 5, state (build, run, done) and hull (whole, hurt, broken): site and a third = stage 3, two thirds = 4, complete = 5, runs = run, damaged = hull, dead = the wreck after a fall, taken = holder `asi`.
**States** (built after the choice, one number for each body): site (first bodies, tugs, stores) · a third · two thirds (open frames at the edge of the work) · complete, dark · runs (the light of its kind) · damaged (bodies gone, torn edges) · dead (dark, drifts apart) · taken by the ASI (thin black slivers stand in the faces, the light changes).
**What can go wrong.** Pictures all alike: each faction has its own light, sky and camera. Too busy: the reviewer sees the 200 pixel view first. False size: a test compares the model size with the ship. Slow later: the number of triangles and draw calls is written for each form (goal: below 60,000 and 12). One round takes too long: small pictures first, full size only for the last round.
**Test.** Each form loads without a script error; its size and the ship size are measured; triangles and calls are counted. Then a fresh reviewer gets only the pictures, the refusals and the picture of the ring, and gives a mark for: serious, size, faction, can do its work, camera quality.

**Steps.** 1 plan and review · 2 proof of the surface: own shadows on a mesh, and one broken body · 3 all 14, review 1 · 4 changes, review 2 · 5 changes, review 3 · 6 full pictures, table of choices, message to the coordinator.

## Choices for the Maintainer
Nobody asks now; the coordinator collects this. Pictures: `previews/westerlund/stills/new/kilo-<faction>.jpg` (A left, B right) and one full picture of each REC (`kilo-<form>-near.jpg`). Three fresh reviews, the last before the final corrections. No picture reaches the ring yet: it has more fine detail at each distance.

| Structure | REC | Why | Last review | What stays weak |
|---|---|---|---|---|
| The Crown | A | One wall that serves one keep shows command at once | at risk, B too | The hull looks a little violet; the outline of a shield |
| The Due Date | A | Mass, wealth and a clear window | accepted (B at risk) | The far view shows a thin window |
| Open Question | B | Nobody has it today, and its work is visible | accepted after fixes (A at risk) | One cloud band in the ice is strong |
| The Long Watch | B | Slabs and light explain the machine without words | accepted (A at risk) | Very dark |
| The Meridian | B | Nine mirrors give size and work | accepted (A refused: "open carton") | The plates look alike |
| Quorum | A | The most severe and seamless form | at risk, B too | Little gives its size; the slit can look like a lamp |
| First Nerve | B | It clearly grows | at risk (A refused: "mouth") | It can look like a sea fan |

Options for each: REC · the other form · none, with a word on what to change.
Models with all states come after the choice. A test showed that single bodies can leave a form and the rest stays whole.
