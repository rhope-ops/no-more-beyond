// How strong a ship is: the one table for the technology of each faction and for the step between two sizes. Data and one function, no drawing. Test: strength.test.mjs. Measure again: node strength.mjs
// worth: so many Union ships match ONE ship of this faction and the same size when both sides play well (the Administrator, 2026-12-22, docs/specs/westerlund-decisions.md). Change this number, then run strength.mjs
// level: technology. It multiplies what each tonne of a part gives (better() in parts.js) and steadies the guns. For the four sizes: small, large, capital, Sovereign. Measured by strength.mjs, so that worth comes true. No hull to measure: Xenoform small and Sovereign, UIC Sovereign, Congress small. They have the number of the next size
export const STRENGTH = {
  xft: { worth: 5, level: [5.19, 5.19, 7.79, 7.79] }, nmb: { worth: 3, level: [5.07, 3.81, 3.11, 3.66] }, cng: { worth: 2.5, level: [3.31, 3.31, 2.71, 4.03] }, uic: { worth: 2.5, level: [1.8, 2.63, 1.94, 1.94] }, asi: { worth: 2, level: [3.24, 2.44, 2.01, 2.54] },
  jsn: { worth: 1.5, level: [2.65, 1.7, 1.91, 1.76] }, gfd: { worth: 1.25, level: [1.25, 1.78, .97, 1.3] }, exu: { worth: 1, level: [1, 1, 1, 1] }, mma: { worth: .8, level: [.53, .58, .55, .71] }, spc: { worth: .6, level: [.45, .68, .43, .47] },
};
// MATCH ships of one size match one ship of the next size. The parts of a size are in FIT (parts.js). SIZE: what a tonne of them gives, against a large ship: small, large, capital, Sovereign. Measured by strength.mjs, so that MATCH comes true
export const MATCH = 4, SIZE = [1.42, 1, 1.57, 1.97];
export const levelOf = (f, cls) => (STRENGTH[f]?.level[cls] ?? 1) * SIZE[cls];
// A ship with the technology of its faction. Without this call every ship has level 1: then a fight is even, and only the style counts (armed() in shipdata.js, balance.test.mjs)
export const ranked = (ship, f = ship.fleet) => ({ ...ship, level: levelOf(f, ship.cls) });
