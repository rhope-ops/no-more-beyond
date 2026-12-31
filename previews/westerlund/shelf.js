// The shelves of the shipyard page: which ship stands where. The game reads the catalog in data.js and never this file.
// Ships stand by the seven class names of the Administrator (2026-12-29); the class of each ship is in ship-class.js, by its real length. Structures keep their sizes.
// Nothing is deleted: what the Administrator took out on 2026-12-29 (9:00 PM Central) stands on the shelf Archive, and each mark stays, because no key changes.
import { catalog, SHELVES as OLD } from './data.js';
import { SHIP_CLASS } from './ship-class.js';
import { SHIPS } from './names.js';
const words = (s) => s.trim().split(/\s+/), GUEST = 'agf'; // the shelf of the proposals in data.js
export const CLASSES = ['Craft', 'Fighter', 'Corvette', 'Frigate', 'Cruiser', 'Battlecruiser', 'Dreadnought', 'Sovereign', 'Mothership'];
// the ships that he said Yes to on 2026-12-28 and that no game page has yet: they stand in their factions. Monitor 44 (r4) followed on 2026-12-30. Without Helike (o15), Silent Watch (r10), Blind Eye (r3) and Wet Nurse (r14): they have cards in Pending Approval
export const APPROVED = { jsn: 'o3', exu: 'o4 r4', mma: 'o8 o9 o10', spc: 'o11', uic: 'o2 r2 o14 r12', nmb: 'o16 r11', gfd: 'o18 o19 r13' };
const YES = new Set(Object.values(APPROVED).flatMap(words));
// one Sovereign for each faction, his picks of 2026-12-29. The other great ships are Dreadnoughts now, and ship-class.js says so. null: none yet
export const SOVEREIGNS = { spc: 'Aship4', exu: 'Pship5', jsn: 'Aship4', gfd: 'Aship4', mma: 'Prole10', cng: 'Aship4', asi: 'Aship4', nmb: 'Prole10', uic: 'Rrole10' };
// The Congress had each ship twice, as a star and as a diamond. Until the new line is drawn (diamonds first, then stars: the Administrator, 2026-12-30), one form of each ship is shown and the other is in the archive
const WORK = new Set(words('role6 role13 craft1 craft2 craft3')), otherForm = (q) => ('OACR'.includes(q.set) && !/^rig/.test(q.key) ? (q.set === 'O') !== WORK.has(q.key) : false);
export const ARCHIVE = ['Antigravity’s drawings', 'With side thrusters', 'Congress, second form', 'Xenoforms'];
export const ARCHIVE_ROW = ['f2-old', 'Archive', 'Ships that are not in use. Nothing is deleted, and your marks and notes are still on each one.', 'old', true];
// the shelf of the archive for a ship, or null
export const archived = (f, q) => (q.sec !== 'ship' ? null : f === GUEST && q.key[0] === 'p' ? ARCHIVE[0] : f === GUEST && q.key[0] === 'v' ? ARCHIVE[1] : f === 'cng' && otherForm(q) ? ARCHIVE[2] : f === 'xft' && q.set === 'R' && q.key === 'role8' ? ARCHIVE[3] : null);
const CLASS = new Map(Object.entries(SHIP_CLASS).flatMap(([f, o]) => Object.entries(o).flatMap(([c, l]) => words(l).map((k) => [`${f}-${k}`, c]))));
const MOTHER = new Set(['o1', 'r1', 'p1']); // a mothership of the Reach is 18 to 21 km long: no class for it
export const classIn = (f, set, key) => (f === GUEST && MOTHER.has(key) ? 'Mothership' : CLASS.get(`${f}-${set}${key}`));
export const approved = (f, key) => f === GUEST && YES.has(key);
export const SHELVES = { ship: [...CLASSES, ...ARCHIVE], struct: OLD.struct };
const NAMES = /^(Frigate|Cruiser|Flagship|Sovereign)$/; // an older word for the size of a ship: the class says it now
const TYPES = ['Fighter', 'Drones', 'Attack boats', 'Warship', 'Patrol ship', 'Gunboat', 'Gunship', 'Missile ship', 'Siege ship', 'Carrier'];
// one ship of the page. home: the list and the files that it comes from, and the middle of the key of its mark
const place = (f, q) => { if (q.sec !== 'ship') return { ...q, home: f }; const cls = classIn(f, q.set, q.key), type = f === 'xft' ? q.type : NAMES.test(q.type) ? 'Warship' : q.type; return { ...q, home: f, type, size: cls, yet: approved(f, q.key) }; };
const made = {};
// the list of the page for one row of factions, in the form of catalog(): { home, set, key, sec, size (the shelf), type, fresh, no, yet }
export function shelf(f) {
  if (made[f]) return made[f]; const from = (g, keep = () => true) => catalog(g).filter(keep).map((q) => place(g, q));
  const list = f === 'old' ? [GUEST, 'cng', 'xft'].flatMap((g) => catalog(g).flatMap((q) => (archived(g, q) ? [{ ...place(g, q), size: archived(g, q) }] : []))) : f === GUEST ? from(f, (q) => !archived(f, q) && !YES.has(q.key)) : [...from(f, (q) => !archived(f, q)), ...from(GUEST, (q) => words(APPROVED[f] || 'none').includes(q.key))];
  const rank = (q) => { const i = TYPES.indexOf(q.type); return i < 0 ? 99 : i; }, at = new Map(list.map((q, i) => [q, i])), name = (q) => SHIPS[`${q.home}-${q.set}-${q.key}`]?.[0] ?? '', n = {}; // class, then role, then name
  list.sort((a, b) => (a.sec > b.sec) - (a.sec < b.sec) || SHELVES[a.sec].indexOf(a.size) - SHELVES[b.sec].indexOf(b.size) || rank(a) - rank(b) || (a.type > b.type) - (a.type < b.type) || name(a).localeCompare(name(b), 'en') || at.get(a) - at.get(b));
  for (const q of list) { const k = q.sec + q.size + q.type; q.no = n[k] = (n[k] || 0) + 1; } return made[f] = list;
}
// What the card says about a ship. The models still carry older size words ("Lance frigate" on a ship of 180 m), and the game reads those lines: only the page puts the class there
export function said(role, q) {
  if (!q || q.sec !== 'ship' || !role) return role; const text = q.yet ? role.replace(/^My proposal\. /, '') : role, c = q.size.toLowerCase(); if (!CLASSES.includes(q.size) || q.home === 'xft') return text;
  return text.replace(/^(Patrol |Lance |Line |Heavy )?(frigate|cruiser|sovereign|capital ship|flagship)(?=:)/i, (_, a) => (a && !/heavy/i.test(a) ? `${a}${c}` : q.size));
}
