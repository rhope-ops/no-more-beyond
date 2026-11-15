# Visual Tuner modules (weapon effects from the proposal book)

The Administrator, Nov 8: tune the proposal-book weapon picks in the Visual Tuner like the other items; keep the proposal book's look (dark ground, iso grid, book palette); leave the system modular for enemies and terrain later.

## How a module works
- One file per item: `previews/tuner/w-<weapon>.js`. `tools/build_tuner.py` adds every `w-*.js` after `c2-modules.js` and before `d-items.js`.
- The file calls `registerModule({...})` once:
```js
registerModule({
  key: 'wfx-bmr',                       // stable db key; never rename after the first save
  group: 'Weapon effects · picks',
  name: 'BMR · Needle Rail',
  role: 'One or two plain sentences: what the effect is and what the sliders change.',
  loop: 4,                              // seconds; o.state is cleared each loop
  params: () => [                       // a FUNCTION (R/C/SEL/H exist only after load)
    H('Round'), R('len', 'Needle length', 4, 30, .5, 14), R('width', 'Width', .5, 3, .05, 1.2),
    H('Escalation'), R('afterimage', 'Afterimage at Mythic', 0, 1, .01, .28)
  ],
  draw(t, dt, ctx, o) { /* proposal-book stage code; read sliders from o.p.<key> */ }
});
```
- `R(k,label,min,max,step,default)`, `C(k,label,'#hex')`, `SEL(k,label,[[value,label],...],default)`, `H(label)` (heading). A "Repeat tier" select (Cycle all / Rank 1 / Rank 10 / Legendary / Mythic) is appended automatically; your draw reads `o.tierIndex` (−1 = cycle) via `PB.tierOf(o, natural)`, as in the book.
- `PB` in the tuner is the proposal-book kit (iso camera, probes, `PB.Swarm`, `PB.Bullets`, `PB.stamp`, `PB.cached`, `PB.label`, `PB.TOK`, `PB.TIERS`, `PB.tierOf`); the book's dark ground is drawn before your draw. No stage registry, no move engine.
- `o = {w, h, dpr:1, state, p, tier, tierIndex}`. The canvas is already scaled for DPR. Keep persistent objects in `o.state`; rebuild cached stamps when a slider that changes them moves (key the cache on those values).

## Rules
- Defaults reproduce the proposal-book pick exactly (the approved look is the baseline).
- Expose the 8–16 sliders a designer would actually tune: sizes, widths, lengths, speeds, counts, alphas, glow strength, timing. Colours: only roles from the style contract (friendly cyan, NVN purple, OVR ice blue, omni white); no colour pickers for locked colours, no red.
- FPS first: ≤3 ms draw at default; sliders at max must stay bounded (cap counts).
- Item keys: `wfx-bmr`, `wfx-slc`, `wfx-swp`, `wfx-nam`, `wfx-drn`, `wfx-clr`, `wfx-ovr`, `wfx-dab`.
- Enemies or terrain later: same `registerModule`, another group name.

## Check
`python3 tools/build_tuner.py`, then load `previews/omniversal-tuner.html` (local HTTP server; Playwright with `tools/browser.py` flags; block fonts.googleapis.com or screenshots wait on fonts; capture with CDP `Page.captureScreenshot`), call `select('wfx-…')` in the page, confirm 0 page errors and the `#perf` text (`draw N ms`).
