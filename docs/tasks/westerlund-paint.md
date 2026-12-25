# Westerlund: paint of your own ship (plan, 2026-12-25)

Order, word for word: `docs/specs/westerlund-decisions.md`, "Kill marks follow the real kills", and decision 21 there: "the player adds colors, emblem and wear". That factions judge the colors is on the list for later (`westerlund-later.md`) and is not in this plan.

**Problem.** The player cannot paint a ship. `marked()` of `livery.js` draws only kills and robbed ships, and an own ship without marks is a clean hull. The Congress and the Xenoforms have no paint file, but the player can own a ship of The Congress.

**Designs.** A: one free color for the hull. Too little: no emblem, no wear. B (chosen): five choices from fixed lists. C: the player draws on the hull. Large, slow on a laptop, and bad pictures can go in a save.

1. **Data.** `ship.coat = { form, base, line, mark, wear }`, short ids, on ships of the player only. No coat: as today. An old save has none. An id that is not in the lists counts as the first of its list, so a save never breaks. `coatOk()` in one pure file `coats.js` (lists, names, price, check) for the rules and the page.
   form: whole hull, band, bow, spine, two halves, thin lines. base and line: 12 quiet colors, no red (red is for danger). mark: none and 9 shapes. wear: new, used, old.
2. **Rule.** Act `me.coat { ship, coat }`: the ship is yours and lies at a place that lets you in, no meeting, not in the slip. It costs credits by size (400, 900, 2,000, 5,000: sample), no days. `coat: null` takes the paint off for the same price. `FREE.ship` gets `coat`, `set` checks it with `coatOk`. When the owner changes, the core drops the coat.
3. **Drawing.** `livery-own.js` with the same interface as the other seven files. `marked()` takes `coat`. With a coat it draws the coat first and then the real kill marks of the Reach or the robbed ships of the Spacers Guild over it, so no mark is lost. The Congress hull can take a coat; the ships of The Congress itself stay clean.
4. **Page.** Tab Ship, part "Paint", at such a place only: lists with color samples; each change shows on the ship in the view at once, before you pay; "Paint the ship: N credits" and "Leave it". The paint shows in the view at a place, in a fight, in a replay and for your other ships.
5. **Speed.** One small picture (512 x 256) for one ship, made when the coat changes; the trial paint is redrawn at most each 120 ms.

**What can go wrong.** Paint hides the glow or the lamps: the shader already leaves them out. Two ships of one hull share the picture: the id of the picture holds the coat. The trial paint stays after "Leave it" or after a turn of the page: draw again from the state. The view sends the coat of a foreign ship: only own ships have one. A sold ship keeps it: rule 2.

**Tests.** Coat check with wrong ids, wrong types and extra keys. Pay once, balance right. Refused in a meeting, in the slip, for a foreign ship, with too few credits, at a place that shuts you out. Old save opens; save and load keep the coat. Owner change drops it. In the browser: paint, look, fight, replay, load, with pictures on 4 hulls, one of The Congress and one of the Reach with kills.
