// All sentences of the three screens of show-world-intel.js. Pure: a film (intel-film.mjs) goes in, text comes out. intel-film.test.mjs holds each sentence against a new run of the war, so a sentence says only what a log event says
import { PACKS } from './intel-data.js';
export const short = { gfd: 'the Federation', exu: 'the Union', jsn: 'the Navy', nmb: 'No More Beyond', spc: 'the Spacers', mma: 'the Reach', cng: 'The Congress', uic: 'the UIC', asi: 'the ASI', xft: 'the Xenoforms' };
export const Up = (t) => t[0].toUpperCase() + t.slice(1), pct = (x) => `${Math.round(x * 100)}%`, ships = (n) => (n === 1 ? '1 ship' : `${n} ships`), days = (n) => (n < 1 ? 'today' : n === 1 ? '1 day ago' : `${n} days ago`), pack = (p) => PACKS[p].name.toLowerCase();
const SRC = { ship: 'A ship came home and reports', pod: 'An escape pod was found. Its crew reports', message: 'A last message from a lost ship', mind: 'A mind came home in its core', bought: 'Bought from the Spacers' }, FROM = { ship: 'a ship that came home', pod: 'an escape pod', message: 'a last message', mind: 'a mind in its core', bought: 'the Spacers' }, fits = (l) => [...new Set(l.flat(2))].map(pack).join(', '), lost = (q) => (q.lost ? `Lost: ${q.lost} of ${q.own} ships.` : 'No ship lost.');
// one line of the news. q: an event of film.log. S: the sites, H: the names of the hulls. Null: nothing to say
// home: the site of our home
export function words(q, S, H, home) {
  const at = q.site != null ? S[q.site][0] : ''; switch (q.kind) {
    case 'fight': return `${at}${q.at < q.d ? `, day ${q.at}` : ''}: ${q.hold == null ? `nobody holds the field against ${short[q.foe]}` : q.hold ? `we hold the field against ${short[q.foe]}` : `we lose the field to ${short[q.foe]}`}. ${lost(q)}`;
    case 'report': return `${SRC[q.src]} on ${short[q.about]}${q.packs.flat().length ? `: ${fits(q.packs)}` : ''}.`;
    case 'silence': return `A fleet does not answer. ${q.goal == null || q.goal === home ? 'It should be home by now.' : `We sent it to ${S[q.goal][0]}.`}`;
    case 'order': return `${q.fresh ? 'New ship' : 'Refit'}: ${H[q.hull][0]}${q.pack ? ` with ${pack(q.pack)}` : ''}, against ${short[q.foe]}.`;
    case 'hunt': return `We go to meet a fleet of ${short[q.about]} at ${at}. Believed chance ${pct(q.p)}.`;
    case 'think': return q.go ? null : `A fleet of ${short[q.about]} was seen on its way to ${at}. We let it go. ${q.why}.`;
    case 'empty': return `We met no enemy at ${at}${q.on < q.d ? ` on day ${q.on}` : ''}.`;
    case 'raid': return `We raid ${at}${q.on < q.d ? ` on day ${q.on}` : ''}.`; case 'sold': return `We buy a report on ${short[q.about]}.`; default: return null; }
}
// the five cards of the lesson: { d: the day on which it opens, at: its day on the line of time, when, head, text }
export function cards(F, S, H) {
  const C = F.chain, by = (id) => F.log.find((q) => q.id === id), A = by(C.a), O = by(C.order), E = by(C.done), K = by(C.look), G = by(C.hunt), B = by(C.b), R = C.news.map(by), last = Math.max(...R.map((q) => q.d)), from = [...new Set(R.map((q) => FROM[q.src]))].join(' and '), read = fits(R.map((q) => q.packs));
  // the meetings between the two fights, with their results: a win before the refit must show too
  const more = F.log.filter((q) => q.kind === 'fight' && q.foe === C.g && q.id > A.id && q.id < B.id).map((q) => ` On day ${q.at}${q.at < E.d ? `, before this ${O.fresh ? 'ship' : 'refit'},` : ''} ${q.hold ? 'we held the field too' : q.hold == null ? 'nobody held it' : 'we lost it'}.`).join('');
  return [
    { d: A.d, at: A.at, when: `Day ${A.at}, ${S[A.site][0]}`, head: `We lose to ${short[C.g]}`, text: lost(A) },
    { d: Math.max(A.d, last), at: last, when: R[0].d < last ? `Day ${R[0].d} to ${last}` : `Day ${last}`, head: R.length > 1 ? `${R.length} reports come home` : 'One report comes home', text: `From ${from}. ${read ? `The staff reads: ${read}.` : 'The staff finds no special fit.'}` },
    { d: O.d, at: O.d, when: `Day ${O.d}`, head: `${O.fresh ? 'A new ship' : 'A refit'}: ${pack(O.pack)}`, text: `${H[O.hull][0]}. The staff expects it to win ${pct(O.win)} of even fights${O.fresh ? '' : `, before ${pct(O.was)}`}. Ready on day ${E.d}.` },
    { d: G.d, at: G.d, when: `Day ${K.d}, ${S[K.site][0]}`, head: 'We see their fleet', text: `We go to meet it at ${S[G.site][0]}. Believed chance ${pct(G.p)}.` },
    { d: B.d, at: B.at, when: `Day ${B.at}, ${S[B.site][0]}`, head: 'We hold the field', text: `The ${O.fresh ? 'new' : 'refitted'} ship is there. ${lost(B)}${more}` },
  ];
}
// the notes about one enemy on the desk. p: one entry of film.D[day].foes. day: the day that is shown. KEPT: a staff keeps so many notes about one enemy (bring() in intel.js)
const KEPT = 60; export const notes = (p, day) => (!p || !p[2] ? ['No report yet', 'We plan against an unknown ship.'] : ['How we think their ships are fitted', `${p[2] >= KEPT ? `The last ${KEPT} notes` : p[2] === 1 ? 'One note' : `${p[2]} notes`}, the newest from ${days(day - p[3])}`]);
// the false trail. lie: { day, by, site, to, foe }. on: with the lie. day: the day that is shown. truth: the viewer asked for it after the end
export function trail(F, lie, S, on, day, truth) {
  const h = F.log.find((q) => q.kind === 'hunt' && q.d <= day && F.lies.includes(q.prey)), b = h && F.log.find((q) => q.kind === 'fight' && q.fleet === h.fleet && q.at > h.d && q.d <= day), from = S[lie.site][0];
  return {
    plan: on ? [`One weak ship of ${short[lie.by]}`, `From day ${lie.day} a projector at ${from} shows one ship on its way to ${S[lie.to][0]}. It is only light. It comes each third day, at most four times, until they go.`] : ['The same war without the lie', `Nothing is shown at ${from}. The war is the same until day ${lie.day}. After it, chance differs too.`],
    sees: `You see what ${short[lie.foe]} sees.`,
    go: h ? ['They go', `They believe in a chance of ${pct(h.p)}.`] : day <= lie.day + 12 ? null : on ? ['They do not go after it', ''] : ['Nobody hunts it', 'There is no false fleet.'],
    end: b ? [b.hold ? 'They win' : b.hold == null ? 'Nobody holds the field' : 'It was a trap', `${truth ? `${Up(ships(b.truth.n))} of ${short[b.foe]} fought them. ` : ''}${Up(short[lie.foe])} ${b.lost ? `lost ${b.lost} of ${b.own} ships` : 'got away with all ships'}.`, b.hold === false] : null,
  };
}
// the days on which the projector shows the false ship: each third day, at most four times, until the hunters go
export const shown = (F, lie) => { const h = F.log.find((q) => q.kind === 'hunt' && F.lies.includes(q.prey)); return [0, 3, 6, 9].map((n) => lie.day + n).filter((d) => !h || d <= h.d); };
// the yard list on the desk: the heading and three orders. jobs: film.D[day].jobs
export const yard = (jobs, H, day) => ({ head: jobs.length > 3 ? `Our yards: 3 of ${jobs.length} orders` : 'Our yards', rows: jobs.slice(0, 3).map(([h, p, fresh, end, foe]) => [H[h][0], end - day > 1 ? `${end - day} days` : end - day === 1 ? '1 day' : 'ready', `${fresh ? 'New ship' : 'Refit'}, ${p ? pack(p) : 'usual fit'}, against ${short[foe]}`]) });
