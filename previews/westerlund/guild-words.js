// How the pages of the Guild station say numbers, debts and time. Text only
import { FAVOR, plural } from './guild-port.js'; import { GOODS } from './guild-data.js'; import { num } from './ff-kit.js';
export const PER = { t: 1000, kg: 1 }, unit = (g) => PER[GOODS[g].unit];
export const nameOf = (g) => (g === 'money' ? 'Money' : GOODS[g].name);
export const amount = (g, kg) => { if (g === 'money') return cr(Math.abs(kg)); const n = Math.abs(kg) / unit(g); return `${n < 100 && GOODS[g].unit === 't' && n % 1 > .04 ? n.toFixed(1) : num(n)} ${GOODS[g].unit}`; };
export const cr = (n) => `${num(n)} ${Math.round(n) === 1 ? 'credit' : 'credits'}`, the = (f) => `the ${plural(f)}`, The = (f) => `The ${plural(f)}`;
const COUNT = ['no favor', 'one favor', 'two favors', 'three favors'];
// n: credits on the tab. Below one favor it is only the number, so that nobody has to guess
export const owed = (f, n) => { const a = Math.abs(n), k = Math.floor(a / FAVOR); if (a < 1) return `You and ${the(f)} are even`; const what = k ? COUNT[k] || `${k} favors` : cr(a); return n > 0 ? `${The(f)} owe you ${what}` : `You owe ${the(f)} ${what}`; };
// the same beside the name of the family
export const short = (n) => { const a = Math.abs(n), k = Math.floor(a / FAVOR), what = k ? COUNT[k] || `${k} favors` : cr(a); return n > 0 ? `they owe you ${what}` : `you owe them ${what}`; };
export const pct = (x) => `${Math.round(x * 100)}%`;
export const time = (min) => { const m = Math.max(1, Math.round(min)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
export const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
