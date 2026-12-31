# Ship interior: one bridge in the style of each faction

Order of the Administrator, 2026-12-24, 12:41 PM Central, on the new pictures of the ship hub: "a lot of interiors don't look like they're from a vision of the future, but instead retro 90s spaceships. show me 1 module in every faction's style, as they'd all be different. we'll dial it in from there."

**What was wrong.** Lockers, mugs, paper, rivets, ribbed tubes, screens on arms, swivel chairs, cables with clamps: all of it is a submarine of 1990. A small ship of 2447 has none of it.

**The same module ten times:** the bridge, because each faction must do the same two things there: see the situation and give orders. Same camera height, same window size on the page, so that only the style differs.

**What makes it 2447 in each style**
- A thing does its work with its material, not with parts put on it. The wall is lamp, display and radiator. A seat comes out of the floor and closes round the person.
- The situation stands in the room as a body that one can walk round or touch (a relief, a liquid, light in the air), not on a screen.
- Few large forms, exact edges, one surprise. Then small true signs of use: a worn edge, a hand print, a coat, a plant.
- No screws, vents, labels, buttons, keyboards, screens, cables, lockers, lamps on a hook, chairs with a foot.
- People are the scale: they stand, lean, float or lie as the style asks.

| Faction | Idea | Form | Light | Material | The situation is |
|---|---|---|---|---|---|
| No More Beyond | A board room that is a weapon | One poured shell with no corner; a long low blade of a table; five people, all face the edge | Low and cold; one violet line of nevenite in the floor | Pearl shell, black basalt | a black liquid on the blade that stands up into ships and moons |
| UIC | A clearing for people who study | Open round room, soft steps to sit on, no front seat | A ceiling of soft daylight | White ceramic, water, moss, pale cloth | a cloud of fine white dust that takes each form; people hold parts of it |
| ASI | A place not made for people | A dense lattice of blocks that move a little all the time; one narrow slot for one guest | Thin lines that run where it thinks | Dark grey (not black), brushed | nothing for you: the lattice itself takes the form of the space outside |
| Navy | Silence before a shot | A low dark slit, five standing shells in a row that hold a person at 3 g | Near dark; one flat blade of light at eye height | Graphite, wet glass | a thin sheet of light at eye height; faces are seen through it |
| Golden Federation | A throne room that goes to war | High and narrow, steps up to one seat; the crew sits below the floor line on both sides | From behind the seat, long shadows | Dark lacquer, deep red, gold only on edges | a gold orrery over the heads, as large as the room |
| Extrasolar Union | A good workshop at the end of the day | A ring with no first place; a true window from side to side | Low warm sun through the window, soft light from the ring | Wood that is grown to its form, wool, honest metal | a sand table: the ring holds a bowl of grains that builds the map |
| Spacers Guild | A garden with a ship in it | No floor and no ceiling; nets, tensioned cloth and vines on all sides; people float | Green and gold, spots through leaves | Patchwork cloth, living leaves, cords of the families | knots and beads on cords that pull themselves into the map |
| The Congress | A parliament cut from one stone | Rows of seats rise round a pit; walls of large facets | Blades of light from open slits | Dark stone skin, clear facets | light broken by one large hanging crystal; each seat sees its side |
| Perdition's Reach | The inside of something that lives | Ribs of bone, a skin between them that breathes; the pilot lies in a cradle of tendons | Warm light through skin | Bone, membrane, resin; clean, no gore, people clothed | shapes that push through the skin of the wall |
| Xenoforms | What boarders find; nobody can own it | Scales and gaps with no up or down; the size is wrong for a person; no people | None of its own: only the lamp of the boarders | Dark scales, violet depth | unknown |

**Build.** The rooms use the light tool of `docs/tasks/westerlund-hub-rooms.md` (light calculated before, one light picture for each room), at most 35,000 triangles each. New files `hub-style-<faction>.js`; the rooms of today stay as they are until the Administrator has chosen. Reached with `?style=<faction>` on the hub page and on the tab "Pending Approval" (one picture for each faction, a group of its own).
**Order.** First three that lie far apart: No More Beyond, Spacers Guild, Perdition's Reach. The coordinator looks at them, then the other seven.
**Test.** A fresh person who sees the ten pictures without names puts each one to its faction (names and one line for each are given), and says for each if it looks like 1990 or like the far future, and why. Goal: 8 of 10 right and none "1990".
