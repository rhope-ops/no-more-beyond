// What each faction calls a crime, and what follows. Data only. A PROPOSAL for the Administrator: every number is a sample.
export const CRIMES = ['attack', 'robbery', 'demand', 'killing', 'smuggling', 'slavery', 'desertion', 'graves', 'tech'];
// for the screen
export const CALLED = { attack: 'attack', robbery: 'robbery', demand: 'money for safe passage', killing: 'killing', smuggling: 'smuggling', slavery: 'holding people', desertion: 'desertion', graves: 'robbing the dead', tech: 'forbidden technology' };
const g = (...l) => Object.fromEntries(CRIMES.map((c, i) => [c, l[i]]));
// grave: 0 = no crime, 1 to 3. A crime counts when it was done to the faction or in its space. A grave of 3 counts everywhere, if it is not in `ours`
// ours: counts only when it was done to the own people. half: days after which it counts half. fine: cr for one grave. jail: days for one grave, 0 = they have no prison
// end: what happens to who is caught and cannot pay. price: pardon, times the fine; null = money buys none. mercy: chance that it opens an amnesty for deserters when it needs ships
// no prototype: a word such as 'constructor' from a screen is no faction
export const LAW = Object.assign(Object.create(null), {
  exu: { grave: g(2, 2, 1, 3, 1, 3, 2, 1, 1), half: 240, fine: 6000, jail: 60, end: 'A trial, then prison', price: 3, mercy: .4, tech: 'Xenoform parts that nobody declared' },
  gfd: { grave: g(2, 2, 1, 2, 2, 0, 3, 2, 1), half: 400, fine: 9000, jail: 150, end: 'Work under the flag', price: 6, mercy: .12, tech: 'weapons that only the crown may own' },
  jsn: { grave: g(2, 1, 1, 3, 1, 3, 1, 2, 1), half: 150, fine: 4000, jail: 40, end: 'Prison with a doctor and a teacher', price: 2, mercy: .8, tech: 'parts that are a danger to people' },
  nmb: { grave: g(1, 2, 2, 1, 2, 1, 2, 2, 3), half: 300, fine: 14000, jail: 0, end: 'A contract until the damage is paid', price: 1.5, mercy: .5, tech: 'what belongs to the company', ours: ['tech'] },
  spc: { grave: g(2, 2, 1, 3, 0, 3, 0, 3, 0), half: 200, fine: 5000, jail: 0, end: 'No port of the families opens', price: 2, mercy: .7, tech: '', ours: ['killing', 'graves'] },
  uic: { grave: g(1, 1, 1, 3, 0, 3, 0, 2, 2), half: 180, fine: 4000, jail: 30, end: 'Work that repairs what was broken', price: 2, mercy: .9, tech: 'findings that are kept secret' },
  cng: { grave: g(1, 1, 0, 3, 0, 3, 1, 1, 2), half: 500, fine: 5000, jail: 0, end: 'An offer: the transfer, or never come back', price: 4, mercy: .5, tech: 'cutting up a Xenoform' },
  mma: { grave: g(1, 0, 0, 2, 0, 0, 3, 0, 3), half: 900, fine: 0, jail: 0, end: 'Conversion', price: null, mercy: 0, tech: 'cutting up a Xenoform', ours: ['desertion'] },
  asi: { grave: g(2, 2, 2, 0, 0, 0, 0, 0, 3), half: 60, fine: 40000, jail: 0, end: 'Removal', price: 1, mercy: 0, tech: 'Xenoform parts in the hands of others' }, // it does not forgive, it counts: when nothing more is lost, nothing more is owed
});
export const REWARD = { from: 1.2, per: 9000, most: 90000 }; // a price on a ship or a person: from this guilt on, cr for one step. LAW says how grave
export const PAY = { exu: 1, gfd: 1.5, jsn: .8, nmb: 2, spc: .7, uic: .6, cng: .7, mma: 0, asi: 3 };                 // how much of that the faction pays. The Reach pays nobody
export const OUTLAW = 5;      // guilt from which a faction treats somebody as an enemy at sight
export const OPEN = 40;       // days that an amnesty stays open
