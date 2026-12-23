// How strong a ship is: the one table for the technology of each faction and for the step between two sizes. Data and one function, no drawing. Test: strength.test.mjs. Measure again: node strength.mjs
// worth: so many Union ships match ONE ship of this faction and the same size when both sides play well (the Maintainer, 2026-12-22, docs/specs/westerlund-decisions.md). Change this number, then run strength.mjs
// level: technology. It multiplies what each tonne of a part gives (better() in parts.js) and steadies the guns. Measured by strength.mjs, so that worth comes true. It comes out near worth itself
export const STRENGTH = {
  xft: { worth: 5, level: [5.17, 5.17, 5.17, 5.17] }, nmb: { worth: 3, level: [2.43, 2.43, 2.43, 2.43] }, cng: { worth: 2.5, level: [2.72, 2.72, 2.72, 2.72] }, uic: { worth: 2.5, level: [2.5, 2.5, 2.5, 2.5] }, asi: { worth: 2, level: [1.65, 1.65, 1.65, 1.65] },
  jsn: { worth: 1.5, level: [1.63, 1.63, 1.63, 1.63] }, gfd: { worth: 1.25, level: [1.52, 1.52, 1.52, 1.52] }, exu: { worth: 1, level: [1, 1, 1, 1] }, mma: { worth: .8, level: [.72, .72, .72, .72] }, spc: { worth: .6, level: [.68, .68, .68, .68] },
};
// MATCH ships of one size match one ship of the next size. The parts of a size are in FIT (parts.js). SIZE: what a tonne of them gives, against a large ship: small, large, capital, Sovereign. Measured by strength.mjs, so that MATCH comes true
export const MATCH = 4, SIZE = [1.42, 1, 1.35, 1.69];
export const levelOf = (f, cls) => (STRENGTH[f]?.level[cls] ?? 1) * SIZE[cls];
// A ship with the technology of its faction. Without this call every ship has level 1: then a fight is even, and only the style counts (armed() in shipdata.js, balance.test.mjs)
export const ranked = (ship, f = ship.fleet) => ({ ...ship, level: levelOf(f, ship.cls) });
