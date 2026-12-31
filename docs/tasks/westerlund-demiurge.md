# The Demiurges: state and next step (2026-12-23)

Order and decisions: `docs/specs/westerlund-decisions.md`, "The Demiurges". Home world, story only: `westerlund-hearth.md`.

**First look: refused** (the Administrator, 2026-12-23): "I don't like any of those Demi previews. be serious." It was one gray mass with one opening, for all things. The coordinator's reasons: few plain faces, no detail that grows when you come nearer, no size, no age, no reason for the form; a hexagon cut in a moon reads as an icon; cheaper than our skies. Code: git history, `41be222c`. Pictures: `stills/new/demi-*.jpg`. No refused model is on the page, in the catalog or in the tags.

**What stays**

| Part | File |
|---|---|
| Names and tags of ruins | `demi-form.js` |
| 12 technologies, the mind, what is known, beliefs and hunt texts of each faction | `demi-lore.js` |
| 7 quests, 1 gives the mind | `quests-demi.js` |
| Part of the one world: ruins, one piece, one mind | `join-demis.js` (contract: `westerlund-world.md` of the world session) |

In a fight only Lee, Lost Weight and Spring change the ship, and the mind keeps the reactor at work. Still Door and As It Was work outside a fight. The other seven do nothing yet (`NOT_YET` in `join-demis.js`). The texts name no form of the refused look now. `join-demis.js` runs on the true core (contract 3, `bfb39d9e`, 60 seeds with its write guard: search, study, take, the mind, save and load, the door, a sold ship).

**Direction** (the Administrator, 2026-12-23, words in `westerlund-decisions.md`): a home world with a giant structure, ships that recall the Xenoforms, ruins that still work and seem like magic. It replaces the four directions A to D (drafts: `hero-demis.js`, not on the page; their light and material are used again).

| Step | State |
|---|---|
| 1. Home world | **"Ring"** (the Administrator, 2026-12-23). From space: `ring-demis.js`. From near: `near-demis.js` (`coast`, `gate`: the round sea, `fall`: the inner wall, `city`). On the page: World, "The ring" (`show-ring.js`). `stills/new/demi-home-ring.jpg`, `demi-ring-*.jpg`. The leaves and the chain are drafts in `home-demis.js`, not on the page |
| 2. Three ships: calmer, older, more whole than the Xenoforms, on the same body plan | **Real models** in `fleet-dem.js`: "Presumed Carrier" (the bud, 69,000 triangles), "Presumed Gate Ship" (the iris; 24,000 without its five slow rings), "Presumed Power Ship" (the knot; 18,000 without its slow band). On the page: World, "Sleeping ships" (`show-demi-ships.js`), `stills/new/demi-model-*.jpg`. They are not in the Ships tab, the catalog or the tags, and they have no weapon and no part that opens. The first pictures: `ships-demis.js`, beside their Xenoform relatives: `stills/new/demi-ship-pairs.jpg`. Blind test of the pictures (one fresh reviewer): relation 7, 7 and 5 of 10; only 55 to 60 % sure which one is older |
| 3. Three ruins that do something, then more; each tied to the technologies and quests | **On the page**: World, "Ruins that work" (`show-demi-ruins.js`, places in `ruins-demis.js`): the well (the other end of a shaft is an old sky; Late Light), the hanging sea (water falls up; Lost Weight), the bridge (it makes itself under your feet; As It Was). Built as the ring is: `demi-field.js` and a finished picture. `stills/new/demi-ruin-*.jpg`. The tie to the quests is NOT made yet |
| Artifacts and the mind; texts that describe the refused forms | after 1 to 3 are liked |

- Rules: no plain blocks, no glowing seams, no symbols, no toy look; detail at three scales; a known size beside it; light from a real source. A likeness of the ships to the Xenoforms that you feel, never the same mesh, and no text answers it.
- Each picture: three rounds beside our best planet picture with a fresh reviewer who says what looks cheap.
- Each picture is one shader: a ray for each pixel, true depth, so ships can stand in it (`demi-field.js`). On the page such a place is worked out one time for each turn of the eye: first small, then in tiles of 64 pixels. The ships and people in front of it move at full speed; the water and the clouds stand still.

**No pause without a graphics card.** Goal: no stop over 50 ms. Each view has a finished picture that is 1.25 times wider than the view (`stills/ring/<id>.jpg`, `show-stored.js`). Measured on the real page on software drawing, 2026-12-23:

| | Before | After |
|---|---|---|
| Longest stop when a view opens | from space 3.3 s, round sea 14.5 s, coast 10.6 s | none over 50 ms in all five views |
| From the click to the sharp picture | 13 s, 24 s, 23 s | 31 to 43 ms, sharp at once |
| Longest gap between two pictures while you drag | not measured | 17 ms |

- Without a graphics card the view is this picture: drag and zoom move it, no 3D runs, the ship in it stands still.
- With one, the picture shows at once and the live place is worked out behind it (`demi-field.js`), with its program made beside the page. The live place takes over only on the full setting (1920 wide, 4 samples). On a lower setting the stored picture stays, because it is sharper. NOT measured on a graphics card.
- The ships and the ruins open in the same way (22 to 35 ms, no stop over 50 ms).
- When a shader or a model changes, make its picture again (2400 x 1350, second 10, 4 samples; ships at 1.6 times the size) and the sheet.

**What a fresh reviewer said** (our best planet picture = 7): from space 7.5, fall 7, round sea 6.5, city 6, coast 6 (last look, after three rounds). Known weak points: the trees of the coast are too equal, the stone floor at the round sea is plain, the towers near the eye need openings and ledges, the river bank is too smooth.

**Open choices** (collected by the coordinator; the Administrator looks at them later)

1. Ships: do the three real models stay as they are? (Names: decided 2026-12-24, `westerlund-decisions.md`.) What do they do when they wake?
2. Ruins: which of the three stay. They are on the page as a proposal, by order of the coordinator. In the live bridge the walker stands still. The well is the strongest, the bridge the weakest.
3. Ring: may the water, the clouds and (without a graphics card) the ship stand still? To move them needs a new way to draw.
4. Story: Hearth goes round a star that is on no map. Before, it was far from each star.
