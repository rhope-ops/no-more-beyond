# The seven kilo structures: forms (plan, 2026-12-23)

**Order** (the Administrator, 2026-12-23): `docs/specs/westerlund-decisions.md`, "The search for the home world". The rules are the work of another session (`westerlund-kilo.md`). This file: the forms, the pictures and, at the end, the choices.
**Outcome.** Two forms for each of seven factions, each with one near picture and one whole view (1920 x 1080), judged three times by a fresh reviewer, and one recommendation for each faction. **Done** = 28 pictures, three written reviews, the table of choices below. Models with states come after the choice.

**Problem.** The largest things that people have made (the largest city is 80 km; these are 120 to 260 km), smaller than the ring of the Demiurges. Earlier refusals: too busy, too plain, toy, boxy, silly, alien. At this size a plain model looks small, because it has no detail that a known ship can measure.

**Designs.** (1) A picture that a shader works out alone, as for the ring: best detail, but it cannot break and is not a model. (2) The parts kit of the page: it can break, but it looks poor at 200 km. (3) Few large bodies as a mesh, and a shader that cuts plates, floors and openings of true size in each face, with their own shadows (the way of the wall of the ring).
**Choice: 3.** The picture is then the model: the same bodies can be built, broken and lost one by one. Files: `kilo-forms.js` (bodies), `kilo-skin.js` (surface). The wall of the ring is on branch claude/westerlund-demiurge (`home-demis.js`); step 2 must prove that it works on a mesh. Nothing of the page changes.

| Faction | Kind, and how it searches | REC | Other form |
|---|---|---|---|
| Golden Federation | Sensor array: thousands of equal receivers obey one | A. One wall of receivers goes round three quarters of a circle; the keep stands in the center (187 km) | B. Four walls of receivers on one spine (264 km) |
| No More Beyond | Temporal window: gravity from salvage holds a view of the past sky open | A. Two closed blades and the window between them (190 km) | B. Two arms open like a compass (193 km) |
| UIC | Telescope for all, with laboratories | C. A lens as thin as film: rings bend the light of a star to the house at the focus (243 km) | A. A white dish (143 km) |
| Jovian Systems Navy | Listening device: silent, it feels waves of gravity | C. Two black slabs, three free masses in the gap, light between them (280 km) | A. Two black beams at a right angle (228 km each) |
| Extrasolar Union | Telescope: people look, no machine decides | B. One armored hull with nine mirrors behind a sun shade (250 km) | none |
| The Congress | Listening device: each mind hears one part of the sky | A. One tall, even diamond; four slits from tip to tip are the ear (257 km) | B. An inverted pyramid, cut by fourteen slits (150 km) |
| Perdition's Reach | Listening device, grown | C. A body closed in swept bands of bone; hair cells feel each wave in one long cleft (266 km) | B. A cupped net of nerve that has split its rock (218 km) |

Sizes: measured from the models. Dropped after the reviews: Union A, Reach A, UIC B (ice), Navy B (three slabs on a spine). They are in the git history (`86247591`).

The new order goes before the line "the capital colony is the largest structure that humans can build". The ASI enters where the power goes in: black slivers there first. The rock of the Reach is food, not a fort.

**Rules for each.** One clear outline at 200 pixels; one large rest area with few details; detail at three scales (10 km, 1 km, 50 m); each part has a job; no ring for people on the Congress; no figure, eye or skeleton; no text that names machines as minds for the Congress or the Union. The ship beside it is the capital ship of the faction, at true size, near the camera; a second one far away.
**Agreed with the rules session (2026-12-23).** The kinds above. Names: The Crown (Golden Federation), The Due Date (No More Beyond), Open Question (UIC), The Long Watch (Navy), The Meridian (Union), Quorum (The Congress), First Nerve (Reach). `view().kilo.structures[]` gives stage 1 to 5, state (build, run, done) and hull (whole, hurt, broken): site and a third = stage 3, two thirds = 4, complete = 5, runs = run, damaged = hull, dead = the wreck after a fall, taken = holder `asi`.
**States** (built after the choice, one number for each body): site (first bodies, tugs, stores) · a third · two thirds (open frames at the edge of the work) · complete, dark · runs (the light of its kind) · damaged (bodies gone, torn edges) · dead (dark, drifts apart) · taken by the ASI (thin black slivers stand in the faces, the light changes).
**What can go wrong.** Pictures all alike: each faction has its own light, sky and camera. Too busy: the reviewer sees the 200 pixel view first. False size: a test compares the model size with the ship. Slow later: the number of triangles and draw calls is written for each form (goal: below 60,000 and 12). One round takes too long: small pictures first, full size only for the last round.
**Test.** Each form loads without a script error; its size and the ship size are measured; triangles and calls are counted. Then a fresh reviewer gets only the pictures, the refusals and the picture of the ring, and gives a mark for: serious, size, faction, can do its work, camera quality.

**Steps.** 1 plan and review · 2 proof of the surface: own shadows on a mesh, and one broken body · 3 all 14, review 1 · 4 changes, review 2 · 5 changes, review 3 · 6 full pictures, table of choices, message to the coordinator.

## Choices for the Administrator
Nobody asks now; the coordinator collects this. Pictures in `previews/westerlund/stills/new/`: `kilo-<faction>.jpg` (REC on the left), `kilo-<form>-near.jpg` (each REC at full size), `kilo-cng-states.jpg` (Quorum: a third is built, and it runs).

| Structure | REC | Why | Last fresh review | What stays weak |
|---|---|---|---|---|
| The Crown | A | One wall serves one keep; the best outline | pass | Can look a little like a stadium |
| The Due Date | A | Mass, wealth, a clear old sky | pass | The window can look like a picture |
| Open Question | C | Nobody has it today; its work is visible | pass, narrow | The film can look like tiles |
| The Long Watch | C | Pure slabs; masses and light explain it | pass | A square stack, but with a clear job |
| The Meridian | B | Nine mirrors give size and work | pass | The end of the hull leaves the far picture |
| Quorum | A | The most serious form; the strongest near picture | pass | From far, little gives its size |
| First Nerve | C | The closed body of their ships; it clearly grew | pass, narrow | From far it can look like a seed pod |

Options for each: REC · the other form · none, with a word on what to change. The other forms did not pass a review; they are there for the choice. No picture reaches the ring in light and depth; the near pictures of Quorum, The Long Watch and The Due Date come closest.
**For the models:** three forms are over the goal of 60,000 triangles: UIC C 79,000, Reach B 212,000, and Reach C 51,000 plus about 3,100 hair cells in one draw. They need simpler shapes from far. All states come with the models.

## Second forms after the notes of 2026-12-24
- **The Meridian, C** ("needs to look a bit more like a real telescope"): history first. A caught iron asteroid is the foot and the counterweight; the fork is cast from its iron; many worlds sent the 324 pieces of the mirror; the light leaves through the bearings to the halls of the readers, in three lines of windows; the plates of the tube stand only on the side of the star. 203 x 246 x 171 km, 206,000 triangles (goal 60,000: the lattice beams need lace from far). Form `exuC`, cameras `whole`, `near`, `hall`.
- **First Nerve, D** ("grow over an entire large moon"): a moon of 3,100 km. The ear is the head: two lips of bone, 50 km high, with hair cells between them. The nerve grows from it to the ice, as roots do. A picture only, no model yet. It is about ten times the size of the other six, so the bill and the five stages of `kilo-data.js` need new numbers after a Yes: for example, a share of the moon for each stage.
- Both wait on the tab Pending Approval with new keys (`kilo-exu-2`, `kilo-mma-2`). No fresh review yet; test: none (pictures), the cards: `pending.test.mjs`.
