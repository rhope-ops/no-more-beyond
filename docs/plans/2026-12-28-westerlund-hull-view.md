# Plan: look at hulls, their fixed places and their variants in the shipyard

**Order.** The Administrator, 2026-12-28, 8:32 AM Central: "fixed places based on hull. let's give a lot of options for hulls." 11:35 AM: "is this shipyard updated with the "standardized" hulls and their variants?" It is not: today the hulls are only a list (`docs/reviews/2026-12-28-own-ships/HULLS.md`).
**Done when** he can pick a faction and a size, see each hull as its real model with its places marked on it, open its variants, read what is missing, and say Yes, Maybe or No to a hull.
**Limits.** No ship, fight number, shelf, sound or mark changes. The 13 missing hulls stay undrawn. No page of the game loads a proposal.

## Designs
1. **A fourth view in the tab Ships** (All, One, True size, Hulls). Least code. But the side panel and the card cover a third of the picture, and FF wants the ship to be the screen.
2. **A tab "Hulls" on the same stage** (chosen). The tab hides the side panel and the card; the 3D renderer, the models, the marks and the notes of the page serve it. One new file `hull-view.js` puts words, corners and lines on the ship; `app.js` gets only the hooks.
3. **A page of its own.** A second 3D start, a second copy of the marks, a second link. No.

## Data: one file for this view and for the later screen "Ship construction" (36)
- `hulls.mjs` stays the only writer. It writes `previews/westerlund/hull-data.js` with today's ships only: `HULLS`, one row for each hull `{ id, faction, size, use, ships: [ { set, key, name, len, unit, places } ] }`, and `GAPS`, the 13 rows `{ faction, size, use, lack }`. A place is `[kind, size, way, spots]`, and `spots` are `[x, y, z, r]` in the units of the model. The first ship gives the hull its id, so a mark (`hull-<faction>-<set>-<key>`) stays with it.
- The 35 proposals go to a second file, `hull-ideas.js`: each one names the hull that it joins, or is a hull of its own. `proposals.test.mjs` gets one more line: only `app.js` and `hull-view.js` may name it. `hull-places.js` goes away; HULLS.md stays.
- The groups are those of the list (75% of the places agree, same main use). The script proves its own work: the sums of the places are the same as in `hull-places.js` today.

## The view, by the FF rules
- Top left: faction, size, both as words to press. Under them the hull: its main use, its length, how many ships share it.
- Middle: the ship. Equal places close together are one label: name and number, then size and way. Corners stand round each place; a thin line ties the words to it. Places for living (reactor, radiators, tanks) are quiet and small. Words never overlap: `spread()` of `one-place.js` places them.
- Press a place: its corners turn teal, all other words go quiet, and bottom right says what fits. The rule is a proposal and says so: a place takes a part of its kind, of its size or smaller; a weapon place takes any weapon.
- Bottom left: the variants as names. A press shows that ship, with one line on how its places differ from the first one ("2 more point defence, no jammer"). So he sees where a "variant" is not yet the same hull.
- Bottom edge: all hulls of this faction and size as names. The missing ones stand there too, as an empty broken frame with one line. A press on one shows only that line on an empty stage, never a drawing.
- Yes, Maybe, No and a note for each hull, in the marks of the page. Arrow keys change the hull, Esc closes a place. Text 15 px or more, contrast 4.5:1 or more, no motion on a slow computer.

## Changed after the fresh review and his message of 11:42 AM
- Review: go with 8 changes. The tab has its own state (`S.hull`), keys and presses, so no mark lands on a ship and no gun fires; a hull id never goes away without a question; a thing that the model only draws has no corners ("counted by hand"); a folder or reactor that is only a mark has no size; guns behind doors are shown with the doors open, and each corner rides on its part. No side outlines in the picture.
- "there should be an uneven distribution based on their relative fighting style": look-alikes join by outline and places, down to a target for each faction, never under 60% alike (Guild and Reach 50%, by outline only). Pairs that look different to the eye are taken apart by name; the rest of the doubts stand side by side on the page. The outline is read in the script only.
- "maybe 2, actually. the prototype and then the production version": `special` in the data, `hull-more.js` puts one more section into the same model, drawn for the Jackal only.

## What can go wrong
- A label at the wrong spot: the spots come from the same model and seed as the picture; a test builds ten ships and compares. Motherships are drawn in tens of metres: tested too.
- Too many labels on a big ship (up to 26 sorts): groups first, quiet places only as corners until he presses "All places".
- The first look is heavy: only the ship in view is built.
- File size: about 260 KB for both files, loaded only when the tab opens.

## Proof
`hull-view.test.mjs` (data against models, each hull once, 13 gaps, differences, no overlap at 1280 and 1920), the guard, the fast project check, pack, a fresh review, then real pictures at 1280 and 1920 from GitHub for nine hulls, three variants, a chosen place and a gap. Then the page, in patch mode, and I read back 679 marks and 133 sounds.
