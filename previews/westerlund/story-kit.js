// Small helpers to write a story (story-<faction>.js). Data only. The meaning of each field: the top of campaign.js
export const S = (do_, role, text, ...until) => ({ do: do_, role, text, ...(until.length && { until }) });
export const O = (text, cost, then, more) => ({ text, cost, then, ...more });
export const C = (role, text, ...options) => ({ do: 'choose', role, text, options });
export const slip = (m, op, v, say, back = 0) => ({ when: [m, op, v], say, back });
export const T = (skill, moment, test, well, badly, only) => ({ skill, moment, test, well, badly, ...(only && { only }) });
export const F = (text, cost, more) => ({ text, cost, ...more });
const lost = (q) => ({ text: q.startsWith('model:@') ? '{x} does not answer. You go on without an answer.' : '{x} is gone. The task is not.', then: 'skip' });
// f: the faction. people: { id: [name, job, faction?] }. needs: '@id' is one of them, '@nmb.id' one of another story. M: [act, id, title, place, needs, steps, more]
export function story(f, { voice, claim, open, people, missions }) {
  const id = (x) => (x.includes('.') ? x : `${f}.${x}`), P = Object.fromEntries(Object.entries(people).map(([k, [name, job, faction = f]]) => [k, { name, job, faction }])), next = (n) => (Array.isArray(n) ? n.map((x) => (Array.isArray(x) ? [x[0], id(x[1])] : id(x))) : id(n));
  const M = Object.fromEntries(missions.map(([act, key, title, place, needs, steps, o = {}]) => {
    const q = Object.fromEntries(Object.entries(needs).map(([k, v]) => [k, v[0] === '@' ? `model:@${id(v.slice(1))}` : v]));
    return [id(key), { ...o, id: id(key), faction: f, by: 'campaign', act, title, place, needs: q, steps: steps.map((s) => (s.options ? { ...s, options: s.options.map((x) => (x.go ? { ...x, go: id(x.go) } : x)) } : s)), ...(o.next && { next: next(o.next) }), ...(o.fail && { fail: { ...o.fail, ...(o.fail.next && { next: id(o.fail.next) }) } }),
      lost: { ...Object.fromEntries(Object.entries(q).filter(([, v]) => !/kind:place/.test(v)).map(([k, v]) => { const l = lost(v); return [k, { ...l, text: l.text.replace('{x}', `{${k}}`) }]; })), ...o.lost } }];
  }));
  return { faction: f, voice, claim, open: Object.fromEntries(Object.entries(open).map(([k, v]) => [k, id(v)])), people: P, missions: M };
}
