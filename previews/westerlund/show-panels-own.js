// The turn of 10 seconds as one line: your weapons, their fire and what you do against it. All combat screens share it (show-panels-combat.js), each in the look of its faction.
// The seconds come from the rules in battle.js. What stops what is a simple sample of the same rules.
import * as B from './battle.js';
import { btn, clamp } from './show-panels-kit.js';
const LONG = B.SHIFT.long ?? 4, LEAVE = B.BARE ? B.LEAVE_IN : 20, BARE = B.BARE ?? 5; // the newest rules have these numbers, an older battle.js does not
export const TURN = B.TURN, LAST = 9.6; // LAST: a shot must land in this turn
export const OWN = {
  dodge: { name: 'Dodge', long: LONG, silent: 1, say: `Slugs miss for ${LONG} s. Your guns wait.` },
  over: { name: 'Overcharge', long: B.SHIELD.boost, say: `Half as much shield again for ${B.SHIELD.boost} s. The next guns load 1 s longer.` },
  flak: { name: 'Flak', long: B.FLAK.long, say: `Stops missiles for ${B.FLAK.long} s. Then it loads for ${B.FLAK.reload} s.` },
  decoy: { name: 'Decoys', long: 6, silent: 1, say: 'Missiles follow them for 6 s. Your guns wait.' },
  leave: { name: 'Escape', long: 99, say: `You jump after ${LEAVE} s. The shield is off for the last ${BARE} s.` },
};
export const PLACE = { open: ['Open', 'Nothing stops a shot, theirs or yours.'], rocks: ['Rocks', 'You are in the open from second 2 to 7. Before and after, the rock takes all shots.'], ambush: ['Ambush', 'They do not know where you are. Their clock starts with your first shot.'] };
const OUT = [2, 7], GUNS_WAIT = new Set(['laser', 'pulse', 'rail', 'battery']);
export const start = { def: { flak: 6.5 }, place: 'open', dsel: '' };
// when a weapon really leaves. id: weapon, t: the second in the plan
export function leaves(id, t, own) { if (!own) return t; if (own.place === 'rocks') t = Math.max(t, OUT[0]); const D = own.def; if (GUNS_WAIT.has(id)) for (let i = 0; i < 3; i++) for (const k of ['dodge', 'decoy']) { const a = D[k]; if (a != null && t >= a && t < a + OWN[k].long) t = a + OWN[k].long; } if (D.over != null && (id === 'rail' || id === 'battery') && t >= D.over && t < D.over + OWN.over.long) t += 1; return t; }
// their fire in this turn. r: result of resolve() without it
export function threats(r, reply, own) {
  if (!own || !reply) return []; const D = own.def, first = r.E.reduce((a, e) => Math.min(a, e.leave), 9), late = own.place === 'ambush' ? first + 1 : 0, L = [{ t: reply.t + late, name: reply.name, kind: /beam/i.test(reply.name) ? 'light' : 'slug', cut: r.answer?.stopped }, { t: 8 + late, name: 'Their missiles', kind: 'missile', cut: r.hp.cells <= 0 }];
  const on = (k, t) => D[k] != null && t >= D[k] && t <= D[k] + OWN[k].long;
  for (const q of L) { const t = q.t, no = (ok, text) => { q.ok = ok; q.text = text; }; if (t > TURN) no(true, 'not in this turn'); else if (q.cut) no(true, 'you stop it before it fires'); else if (own.place === 'rocks' && (t < OUT[0] || t > OUT[1])) no(true, 'the rock takes it'); else if (q.kind === 'slug' && D.dodge != null && t >= D.dodge + 1 && t <= D.dodge + LONG + 2) no(true, 'you dodge it'); else if (q.kind === 'missile' && on('flak', t)) no(true, 'flak stops them'); else if (q.kind === 'missile' && on('decoy', t)) no(true, 'they follow the decoys'); else if (on('over', t)) no(true, 'your shield holds'); else no(false, q.kind === 'missile' ? 'they hit you' : 'it hits you'); }
  return L;
}
// a verb of the panel. true: it was one of these
export function act(s, verb, val, r) {
  if (verb === 'place') s.place = val; else if (verb === 'def') { if (s.def[val] == null) { const T = r.threats, a = T[0]?.t ?? 4, m = T[1]?.t ?? 8; s.def[val] = { dodge: a - 2, over: (T[0]?.ok ? m : a) - 1, flak: m - 1.5, decoy: m - 1.5, leave: 0 }[val]; s.def[val] = clamp(Math.round(s.def[val] * 2) / 2, 0, 9); s.dsel = val; } else if (s.dsel === val) { delete s.def[val]; s.dsel = ''; } else s.dsel = val; }
  else return false; return true;
}
const sec = (t) => (Math.round(t * 10) / 10).toFixed(1), low = (x) => x[0].toLowerCase() + x.slice(1);
// ---- the parts
export const places = (s) => `<div class="tl-p" role="group" aria-label="Where you fight">${Object.entries(PLACE).map(([k, p]) => btn(`place:${k}`, p[0], '', s.place === k)).join('')}</div>`;
export const defs = (s) => `<div class="tl-d" role="group" aria-label="Your own ship">${Object.entries(OWN).map(([k, d]) => btn(`def:${k}`, `${d.name}${s.def[k] != null ? `<i>${sec(s.def[k])} s</i>` : ''}`, s.def[k] != null ? 'on' : '', s.dsel === k)).join('')}</div>`;
export const said = (s, r) => `<p class="tl-r">${r.threats.map((q) => `<span class="${q.ok ? '' : 'bad'}">${q.t > TURN ? 'Later' : `${sec(q.t)} s`} ${low(q.name)}: ${q.text}.</span>`).join(' ')}</p><p class="tl-h">${s.dsel ? `<b>${OWN[s.dsel].name}.</b> ${OWN[s.dsel].say} Choose its second on the line.` : s.place !== 'open' ? PLACE[s.place][1] : 'Choose a second on the line, and the weapon that you hold leaves then.'}</p>`;
// the line itself. w: width on the sheet. names: names of the weapons beside the marks
export function line(s, r, w, { names = true } = {}) {
  const X = (t) => (t / TURN * w).toFixed(1), ends = [-99, -99, -99]; let top = 0; const L = r.E.map((e) => { const x = +X(e.land), a = Math.min(+X(e.leave), x - 14); let k = 0; while (k < 2 && a - 4 < ends[k]) k++; ends[k] = Math.max(ends[k], x + 14); top = Math.max(top, k); return [e, k]; }), mid = 18 + top * 28, foe = mid + 38, own = foe + 22, E = L.map(([e, k]) => [e, mid - k * 28]); /* marks that would cover each other stand in up to three rows */
  const block = (a, b, k) => { const x = +X(a), W = Math.max(8, +X(Math.min(TURN, b)) - x), t = OWN[k].name; return `<g class="df${s.dsel === k ? ' sel' : ''}"><rect x="${x}" y="${own}" width="${W}" height="26" rx="2"/>${W > t.length * 11 + 14 ? `<text x="${x + 9}" y="${own + 20}">${t}</text>` : ''}</g>`; };
  // two defenses at the same time: the second one stands lower
  const D = Object.entries(s.def).filter(([k]) => OWN[k]).sort((a, b) => a[1] - b[1]); let end = -1, two = false; const blocks = D.map(([k, a]) => { const b = a + OWN[k].long, lower = a < end; if (lower) two = true; end = Math.max(end, b); return `<g transform="translate(0 ${lower ? 28 : 0})">${block(a, b, k)}</g>`; }).join(''), h = own + (two ? 58 : 30);
  return `<div class="tl-x" style="width:${w}px;height:${h + 34}px"><svg viewBox="0 0 ${w} ${h + 34}" width="${w}" height="${h + 34}" aria-hidden="true">${s.place === 'rocks' ? `<rect class="rk" x="0" y="0" width="${X(OUT[0])}" height="${h}"/><rect class="rk" x="${X(OUT[1])}" y="0" width="${w - X(OUT[1])}" height="${h}"/><text class="q" x="8" y="${foe + 6}">Rock</text>` : ''}${Array.from({ length: 11 }, (_, i) => `<path class="tk" d="M${X(i)} 0V${h}"/>`).join('')}
    ${E.map(([e, y]) => `<g class="wp${s.dsel === '' && e.g === s.sel ? ' sel' : ''}${e.good ? '' : ' no'}"><path d="M${X(e.leave)} ${y}H${X(e.land)}"/><path d="M${X(e.leave)} ${y - 7}v14"/><circle cx="${X(e.land)}" cy="${y}" r="13"/><text x="${X(e.land)}" y="${y + 7}" text-anchor="middle">${e.n}</text></g>`).join('')}
    ${r.threats.filter((q) => q.t <= TURN).map((q) => { const x = +X(q.t), n = q.name.replace(/^The(ir)? /, '').split(' ').slice(w < 500 ? -1 : 0).join(' '), N = n[0].toUpperCase() + n.slice(1), e = x > w - 24 - n.length * 11; return `<g class="th${q.ok ? '' : ' bad'}"><path d="M${x} ${foe - 11}l11 11l-11 11l-11 -11z"/>${names ? `<text x="${x + (e ? -18 : 18)}" y="${foe + 7}" text-anchor="${e ? 'end' : 'start'}">${N}</text>` : ''}</g>`; }).join('')}${blocks}</svg><div class="tl-s">${Array.from({ length: 10 }, (_, i) => btn(`sec:${i}`, `<span>${i}</span>`, '', null).replace('<button', `<button aria-label="At second ${i}"`)).join('')}</div></div>`;
}
export const strip = (s, r, w, o) => `<section class="tl ${o?.cls || ''}" style="--w:${w}px"><div class="tl-t"><p><b>This turn</b>, ${TURN} seconds</p>${places(s)}</div>${line(s, r, w, o)}${defs(s)}${said(s, r)}</section>`;
