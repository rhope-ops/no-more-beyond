// Claude's own rating of the finish of each picture: 1 rework, 2 needs some improvement, 3 perfect. The measure is the best of the page: the black hole, the ring world, the star that loses its gas, the gate "gates-c2".
// Judged 2026-12-22 from the still pictures, not from the motion. The owner's rating is in the picks (field q) and wins. A version made again since then gets a new line here.
const WHY = {
  smoke: 'The smoke is a group of soft grey balls. Real gas in a vacuum spreads fast and thin.', fire: 'The hot parts look like lava paint. They need torn edges, heat that fades from the break, and light on the hull around them.',
  bubble: 'The explosion is a thin bubble with a pattern on it. It needs a hard flash, gas with depth, and light on everything near.', cells: 'The shield is a flat pattern of cells. It needs depth, light on the hull and a clear reaction at the point of the hit.',
  rings: 'Flat violet rings, with no depth and no effect on the things behind them.', beam: 'The beam is a flat bar of light. It needs a thin core, a soft edge and a real result on the target.', marble: 'The surface looks like marbled paint. Clouds need bands, storms and small detail.',
  plain: 'The surfaces near the camera are plain. They need wear, small parts and changes in the shine.', dark: 'Too dark to read: the subject has no light on its edge.', bone: 'The plates look like soft lumps. They need hard scales in clean rows.', boxes: 'The loose parts are simple boxes. They need torn plates, frames and cables.', cells2: 'The violet cells are flat lines with no thickness.', shards: 'The violet shards are flat, with one color.', type: 'Text is small, or lies on top of other text.', flat: 'Flat color or lines do most of the work. It needs real light and depth.', dense: 'Too much text at the same time. It needs fewer lines, and detail only when you select.', good: '',
};
const ALL = {
  field: 'c1 1 cells',
  guns: 'a1 1 dark a3 1 shards c1 3 good c2 3 good c3 2 dark l1 3 good l2 3 good l3 3 good', missiles: 'a1 1 dark a2 3 good a3 2 dark c1 3 good c2 1 dark c3 2 plain l1 3 good l2 3 good l3 1 dark',
  shields: 'a1 3 good a2 2 plain a3 2 dark c2 2 plain l1 3 good l2 3 good l3 3 good', scales: 'a1 3 good a2 2 dark a3 3 good c1 2 plain c2 2 plain c3 2 plain l1 1 bone l2 1 bone l3 1 bone',
  gravity: 'a1 3 good a3 3 good c1 3 good c2 3 good c3 2 plain l1 3 good l2 3 good l3 3 good', disable: 'a1 2 plain a2 2 type a3 1 dark c1 3 good c2 2 plain c3 2 marble l1 1 plain l2 2 plain l3 2 plain',
  pulse: 'c1 3 good', reach: 'a1 2 plain c1 2 plain l1 3 good',
  hold: 'a1 1 boxes a2 2 boxes c1 2 dark c2 3 good c3 2 plain l1 1 plain l2 2 plain l3 2 plain', smash: 'a1 2 fire a2 1 smoke a3 2 plain c1 2 plain c2 3 good l1 2 beam l2 2 beam',
  heat: 'a1 1 plain c1 2 plain l1 3 good', board: 'a1 1 plain a2 1 smoke a3 2 plain c2 2 plain c3 2 plain l1 2 smoke l2 1 smoke l3 1 dark', modules: 'a1 2 dark a3 2 plain c1 2 dark c2 3 good c3 1 dark l1 2 plain l2 2 dark l3 3 good',
  blasts: 'a1 3 good a2 2 rings c1 2 plain c2 2 dark c3 3 good l1 3 good l2 3 good l3 3 good', camera: 'a1 2 cells2 a2 2 plain c1 3 good c2 2 beam c3 2 dark l1 2 beam l2 2 beam l3 2 type',
  sky: 'a1 3 good a2 2 beam a3 1 cells2 c1 3 good c2 3 good c3 1 dark l1 3 good l2 3 good l3 3 good', planets: 'a1 2 fire a2 3 good a3 1 cells2 c1 1 marble c2 2 plain c3 3 good l1 1 marble l2 3 good l3 2 fire', wild: 'a1 2 smoke a2 3 good a3 3 good c1 3 good c2 3 good c3 3 good l1 2 fire l2 3 good l3 3 good',
  gates: 'a1 3 good a2 2 plain c1 3 good c2 3 good', mining: 'a1 2 plain a2 1 plain a3 2 plain c1 2 plain c2 3 good c3 2 plain l1 1 dark l2 2 plain l3 1 dark', flight: 'c1 3 good c2 2 type c3 3 good l1 3 good l2 3 good l3 3 good a1 3 good a2 3 good a3 2 dark',
  capital: 'a1 2 plain c1 3 good l1 3 good', campaign: 'a1 2 plain c1 3 good l1 1 beam',
  // the interface against its best three: the menus c2 and l3 and the crew deck. Judged 2026-12-23, also from the pictures only
  menu: 'c1 3 good l1 3 good a1 3 good c2 3 good l2 3 good a2 3 good c3 3 good l3 3 good a3 3 good', research: 'c1 3 good l1 3 good a1 3 good', crew: 'c1 3 good', fleet: 'l1 3 good', choice: 'l1 3 good', build: 'c1 3 good l1 3 good a1 2 dense',
  map: 'c1 3 good l1 3 good a1 2 flat c2 3 good l2 3 good a2 3 good c3 3 good l3 3 good a3 3 good', hub: 'l1 3 good a1 3 good c2 3 good l2 2 plain a2 3 good l3 2 dark a3 2 type',
  combat: 'c1 3 good l1 3 good a1 3 good c2 3 good l2 3 good a2 3 good c3 3 good l3 3 good a3 3 good', hex: 'c1 3 good l1 3 good a1 3 good c2 3 good l2 3 good a2 3 good c3 3 good l3 2 flat a3 3 good', dock: 'c1 2 dense a1 2 dark l2 3 good l3 3 good a3 2 dark',
};
export const RANKS = Object.fromEntries(Object.entries(ALL).flatMap(([e, s]) => s.match(/\w+ \d \w+/g).map((x) => { const [id, n, why] = x.split(' '); return [`el-${e}-${id}`, [+n, WHY[why]]]; })));
