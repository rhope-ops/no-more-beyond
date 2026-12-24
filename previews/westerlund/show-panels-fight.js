// Manual combat, planned while time stands still. One set of sample rules, nine ways to plan with it (show-panels-combat.js).
import { start, leaves, threats, act as ownAct, OWN, LAST } from './show-panels-own.js';
import { panel, THREE, V, Glow, btn, clamp, ease } from './show-panels-kit.js';

// Sample weapons. ready: seconds before the first possible shot, fly: seconds to the target
export const GUNS = [
  { id: 'laser', name: 'Lasers', job: 'Shield breaker', kind: 'break', shield: 48, hurt: 5, ready: .7, fly: .05 },
  { id: 'arc', name: 'Breaker missiles', job: 'Shield breaker', kind: 'break', shield: 52, hurt: 8, ready: .6, fly: 1.3 },
  { id: 'pulse', name: 'Pulse charge', job: 'Disabler', kind: 'off', shield: 0, hurt: 6, ready: 1.4, fly: .7 },
  { id: 'rail', name: 'Spine railgun', job: 'Piercer', kind: 'pierce', shield: 4, hurt: 68, ready: 2.4, fly: .2 },
  { id: 'battery', name: 'Gun battery', job: 'Damage', kind: 'hurt', shield: 8, hurt: 42, ready: 1.9, fly: .6 },
  { id: 'heavy', name: 'Heavy missiles', job: 'Damage', kind: 'hurt', shield: 12, hurt: 78, ready: 1.6, fly: 2.4 },
];
export const PILOT = { name: 'Your pilot', skill: 7, gain: .2 }; // the pilot takes 0.2 s off every start
export const sec = (x) => `${x.toFixed(1)} s`;

// What the plan does. plan: [{ to: module id or null, hold: seconds }] in the order of GUNS. mods: { id: { name, gun?, bridge?, emitter?, ... } }
export function resolve(plan, mods, reply, own) {
  const E = plan.map((p, g) => p.to && { g, to: p.to, hold: p.hold, leave: leaves(GUNS[g].id, GUNS[g].ready - PILOT.gain + p.hold, own) }).filter(Boolean); for (const e of E) e.land = e.leave + GUNS[e.g].fly; E.sort((a, b) => a.land - b.land || a.g - b.g);
  let sh = 100; const hp = Object.fromEntries(Object.keys(mods).map((k) => [k, 100])), off = {}; let stop = null, openAt = null, answer = null;
  E.forEach((e, i) => {
    const G = GUNS[e.g], m = mods[e.to]; e.n = i + 1; e.before = Math.round(sh); const pass = 1 - sh / 100 * (G.kind === 'pierce' ? .45 : .9); e.pass = pass;
    if (G.kind === 'break') { sh = Math.max(0, sh - G.shield); e.good = true; e.text = sh > 0 ? `Shield falls to ${Math.round(sh)}%` : e.before ? 'Shield is down' : 'Shield is already down'; if (!e.before) { e.good = false; } }
    else if (G.kind === 'off') { if (sh <= 40) { off[e.to] = e.land; e.good = true; e.text = `${m.name} goes dark`; } else { e.good = false; e.text = 'The shield stops it'; } }
    else { sh = Math.max(0, sh - G.shield); const d = Math.round(G.hurt * pass * (off[e.to] ? 1.15 : 1)); hp[e.to] = Math.max(0, hp[e.to] - d); e.good = pass > .6; e.text = hp[e.to] <= 0 ? `${m.name} is destroyed` : pass > .6 ? `${m.name} down to ${hp[e.to]}%` : `The shield takes ${Math.round((1 - pass) * 100)}% of it`; }
    if (sh <= 0 && openAt === null) openAt = e.land; e.after = Math.round(sh); if (off[e.to] === e.land || hp[e.to] <= 0) { if (m.stops && stop === null) stop = e.land; }
  });
  if (reply) answer = { t: reply.t, stopped: stop !== null && stop < reply.t, name: reply.name };
  const r = { E, shield: Math.round(sh), hp, off, openAt, answer, bad: E.filter((e) => !e.good) }; r.threats = threats(r, reply, own); if (answer && own) { const q = r.threats[0]; answer.t = q.t; answer.safe = q.ok; } return r;
}
export const verdict = (r, mods) => { const l = [r.openAt !== null ? `The shield is down at ${sec(r.openAt)}.` : `The shield holds at ${r.shield}%.`]; for (const k in mods) { if (r.hp[k] <= 0) l.push(`${mods[k].name} destroyed.`); else if (r.off[k]) l.push(`${mods[k].name} dark.`); else if (r.hp[k] < 100) l.push(`${mods[k].name} at ${r.hp[k]}%.`); } return l; };

// ---------- the exchange itself, as a function of the seconds since "go"
class Exchange {
  constructor(view, from, mods, foe) {
    this.v = view; this.from = from; this.mods = mods; this.glow = new Glow(900, true); view.add(this.glow.mesh); const put = this.glow.put.bind(this.glow); this.glow.put = (x, y, z, s, r, g, b) => put(x, y, z, s * 2.1, r, g, b); const box = new THREE.Box3().copy(foe.m.box), c = box.getCenter(V()), s = box.getSize(V()); this.size = s.x * (foe.q.scale || 1);
    this.beams = [0, 1, 2, 3].map(() => { const g = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, .5); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.visible = false; view.add(m); return m; });
    this.u = { uH: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uR: { value: this.size * .15 } }; const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec3 vW;uniform vec4 uH[4];uniform float uR;void main(){float a=0.;for(int i=0;i<4;i++){float k=uH[i].w;if(k<=0.)continue;float d=distance(vW,uH[i].xyz)/uR;float r=(1.-k)*1.25;a+=k*(exp(-pow((d-r)*9.,2.))*.9+exp(-d*d*9.)*.8*k);}if(a<.004)discard;gl_FragColor=vec4(vec3(.42,.68,1.)*a*.8,1.);}' }));
    hull.position.copy(c); hull.scale.set(s.x * .56, s.y * .8, s.z * .72); foe.g.add(hull); view.junk.push(hull); this.a = V(); this.b = V(); this.d = V(); this.q = V(); }
  hash(i) { const t = Math.sin(i * 127.1) * 43758.5453; return t - Math.floor(t); }
  draw(t, E, reply) {
    const G = this.glow, S = this.size, P = this.v.P; G.start(); this.beams.forEach((b) => { b.visible = false; }); this.u.uH.value.forEach((h) => h.set(0, 0, 0, 0)); let nb = 0, nh = 0;
    const beam = (a, b, w, r, g, l) => { const m = this.beams[nb++]; if (!m) return; m.visible = true; m.position.copy(a); m.lookAt(b); m.scale.set(w, w, a.distanceTo(b)); m.material.color.setRGB(r, g, l); };
    for (const e of E) { const K = GUNS[e.g], a = P[this.from[e.g]], b = P[e.to], x = t - e.leave, y = t - e.land; if (x < 0) continue; const seed = e.g * 97 + 3;
      if (x < .35) G.put(a.x, a.y, a.z, S * .05 * (1 - x / .35), 1.2, 1.1, .9);
      if (K.id === 'laser') { if (x < .7) { const k = Math.min(1, x * 12) * (1 - ease(.5, .7, x)); beam(a, b, S * .0011, 2.2 * k, 3.2 * k, 4 * k); G.put(b.x, b.y, b.z, S * .07 * k, 1.3, 1.6, 2); } }
      else if (y < 0) { const f = clamp(x / K.fly, 0, 1);
        if (K.id === 'rail') { this.a.lerpVectors(a, b, Math.max(0, f - .3)); this.b.lerpVectors(a, b, f); beam(this.a, this.b, S * .0022, 5, 4.4, 3.4); }
        else if (K.id === 'battery') for (let i = 0; i < 6; i++) { const ff = clamp(f * 1.35 - i * .07, 0, 1); if (ff <= 0 || ff >= 1) continue; this.a.lerpVectors(a, b, ff); G.put(this.a.x + (this.hash(i) - .5) * S * .03, this.a.y + (this.hash(i + 9) - .5) * S * .03, this.a.z, S * .018, 3, 2.3, 1.2); }
        else if (K.id === 'pulse') { this.a.lerpVectors(a, b, f); G.put(this.a.x, this.a.y, this.a.z, S * .05, .8, 1.5, 3); }
        else for (let i = 0; i < 5; i++) for (let j = 0; j < 12; j++) { const ff = f - j * .018; if (ff <= 0) break; const w = Math.sin(ff * Math.PI) * S * .13, an = i / 5 * 6.283 + 1 + e.g; this.a.lerpVectors(a, b, ff * ff * .35 + ff * .65); const z = j ? .013 * (1 - j / 12) : .03; G.put(this.a.x, this.a.y + Math.sin(an) * w, this.a.z + Math.cos(an) * w, S * z, j ? 1 : 3, j ? .75 : 2.6, j ? .5 : 2); } }
      if (y >= 0) { if (e.before > 0 && y < 1.1 && nh < 4) this.u.uH.value[nh++].set(b.x, b.y, b.z, 1 - y / 1.1); const force = K.kind === 'break' ? (e.before ? .35 : .5) : K.kind === 'off' ? .6 : .35 + e.pass * K.hurt / 60;
        if (y < .5) G.put(b.x, b.y, b.z, S * .14 * force * (1 - y / .5), 2.6, K.kind === 'off' ? 2.6 : 2, K.kind === 'off' ? 3.4 : 1.4);
        if (K.kind !== 'break' && e.pass > .3) { const n = Math.round(26 * force); for (let i = 0; i < n; i++) { const life = .7 + this.hash(seed + i) * 2.2; if (y > life) continue; const k = 1 - y / life, sp = S * .11 * (.2 + this.hash(seed + i * 3)) * force; this.d.set(this.hash(seed + i * 5) - .5, this.hash(seed + i * 7) - .3, this.hash(seed + i * 11) - .5).multiplyScalar(2 * sp * y); G.put(b.x + this.d.x, b.y + this.d.y, b.z + this.d.z, S * .009 * (.5 + this.hash(i)), 2.8 * k, 1.5 * k, .6 * k); }
          if (K.kind !== 'off') { const k = .75 + .25 * Math.sin(t * 9 + e.g * 2) * Math.sin(t * 23); G.put(b.x, b.y, b.z, S * .045 * force * Math.exp(-y * .12) * k, 1.6, .55, .16); for (let i = 0; i < 9; i++) { const f = (y * .5 + i / 9) % 1; G.put(b.x + (this.hash(seed + i) - .5) * S * .03 * f, b.y + f * S * .1, b.z + (this.hash(seed + i + 4) - .5) * S * .04 * f, S * .035 * (f + .2), .16 * (1 - f), .15 * (1 - f), .15 * (1 - f)); } } } } }
    if (reply && !reply.stopped && t > reply.t && t < reply.t + .6) { const a = P[reply.from], b = P[this.from[3]]; if (a) { this.a.lerpVectors(a, b, clamp((t - reply.t) * 2.4 - .35, 0, 1)); this.b.lerpVectors(a, b, clamp((t - reply.t) * 2.4, 0, 1)); beam(this.a, this.b, S * .002, 5, 1.4, .8); G.put(a.x, a.y, a.z, S * .08 * Math.max(0, 1 - (t - reply.t) * 3), 3, 1.6, 1); } }
    G.end(); }
}

// d: { cls, foe: { id, name, mods: { id: { name, p, stops? } } }, own: { id, at, yaw, guns: [[x, y, z] x 6] } or none, muzzles, plan, sel, reply, cam, html(s, r, h), extra(verb) , pinned }
export function fight(d) {
  return async (ctx) => {
    const mods = d.foe.mods, ships = [{ id: d.foe.id, at: d.foe.at, yaw: d.foe.yaw, roll: d.foe.roll, burn: d.foe.burn ?? .5 }], points = {}; if (d.own) ships.push({ id: d.own.id, at: V(...d.own.at), yaw: d.own.yaw || 0, roll: d.own.roll || 0, burn: d.own.burn ?? .6 }); for (const k in mods) points[k] = [0, mods[k].p]; GUNS.forEach((g, i) => { points[g.id] = d.own ? [1, d.own.guns[i]] : V(...d.muzzle).add(V(0, i * 6, i * 9 - 20)); }); for (const k in d.points || {}) points[k] = d.points[k];
    const calc = (s) => { s.r = resolve(s.plan, mods, d.reply, s); return s.r; }; let go = null, x = null, end = 0;
    const v = await panel(ctx, { cls: `cb ${d.cls}`, sky: d.sky, place: d.place, key: d.key, ships, light: 0, cam: d.cam, dim: d.dim, back: d.back, sun: d.sun, points, held: d.held, still: 1, loop: 0, rests: (s, t) => (s.run === null || (s.done && t - go > end + 3)), /* the time stands still while you plan, so the picture does too */
      state: { plan: d.plan.map(([to, hold = 0]) => ({ to, hold })), sel: d.sel ?? 3, run: null, done: false, ...structuredClone(start), ...(d.state || {}) },
      html: (s) => { const r = calc(s), run = s.run !== null; return d.html(s, r, { mods, run, on: (e) => run && s.run >= e.land }) + (run ? `<div class="run"><p class="now">${s.now || 'Go'}</p>${s.done ? btn('again', 'Plan the next exchange', 'plain') : ''}</div>` : ''); },
      act: (s, verb, val, view) => { const p = s.plan[s.sel]; if (s.run !== null && verb !== 'again') return; const was = s.plan.map((q) => q.hold), kept = { def: { ...s.def }, place: s.place, dsel: s.dsel };
        if (verb === 'sec' && s.dsel) { s.def[s.dsel] = +val; } else if (verb === 'sec') p.hold = clamp(Math.round((+val - GUNS[s.sel].ready + PILOT.gain) * 10) / 10, 0, 9); else if (ownAct(s, verb, val, s.r)) { /* your own ship */ } else
        if (verb === 'gun') { s.sel = +val; s.dsel = ''; } else if (verb === 'to') p.to = p.to === val && d.toggle ? null : val; else if (verb === 'none') p.to = null; else if (verb === 'hold') p.hold = clamp(Math.round((p.hold + +val) * 10) / 10, 0, 9);
        else if (verb === 'early' || verb === 'late') { const E = calc(s).E, i = E.findIndex((e) => e.g === s.sel), o = E[i + (verb === 'early' ? -1 : 1)], me = E[i]; if (o && me) { const [first, second] = verb === 'early' ? [me, o] : [o, me], p1 = s.plan[first.g], p2 = s.plan[second.g], gap = .3; p1.hold = clamp(p1.hold + Math.min(0, second.land - first.land - gap), 0, 9); const q = resolve(s.plan, mods, d.reply, s).E, a = q.find((e) => e.g === first.g).land, b = q.find((e) => e.g === second.g).land; if (b < a + gap) p2.hold = Math.round((p2.hold + a + gap - b) * 10) / 10; p1.hold = Math.round(p1.hold * 10) / 10; } }
        else if (verb === 'go') { s.run = 0; go = null; s.done = false; s.now = 'Time runs'; end = Math.max(...s.r.E.map((e) => e.land), 1) + 2; for (const q of s.r.threats) if (q.t <= 10) end = Math.max(end, q.t + 1); view.root.classList.add('runs'); if (ctx.calm) finish(s, view); }
        else if (verb === 'again') { s.run = null; s.done = false; go = null; view.root.classList.remove('runs', 'over'); x.draw(-1, []); view.c.zoom = 1; view.touch(); } else d.act?.(s, verb, val, view);
        if (verb !== 'go' && verb !== 'again' && calc(s).E.some((e) => e.land > LAST)) { s.plan.forEach((q, i) => { q.hold = was[i]; }); Object.assign(s, kept); } }, // each shot must land in this turn
      make: (scene, view) => { x = new Exchange(view, GUNS.map((g) => g.id), mods, view.ships[0]); d.make?.(scene, view); },
      frame: (s, t, dt, view) => { if (s.run === null) return false; if (go === null) { go = s.done ? t - end : t; if (!dt && !s.done) { finish(s, view); go = t - end; return true; } } const y = t - go, was = s.run; if (s.done) { x.draw(end + (t - go - end), s.r.E, s.r.answer && { ...s.r.answer, from: d.reply.from }); return false; } s.run = y; x.draw(y, s.r.E, s.r.answer && { ...s.r.answer, from: d.reply.from }); const hit = s.r.E.filter((e) => was < e.land && y >= e.land).at(-1), ans = s.r.answer && was < s.r.answer.t && y >= s.r.answer.t; if (hit) s.now = `${sec(hit.land)}  ${GUNS[hit.g].name}. ${hit.text}.`; if (ans) s.now = s.r.answer.stopped ? `${sec(s.r.answer.t)}  ${s.r.answer.name} does not fire.` : `${sec(s.r.answer.t)}  ${s.r.answer.name} fires: ${s.r.threats[0].text}.`; const M = s.r.threats[1], mis = M && was < M.t && y >= M.t; if (mis) s.now = `${sec(M.t)}  ${M.name}: ${M.text}.`; if (y > end) finish(s, view); if (hit || ans || mis || s.done) view.paint(); d.live?.(s, y, view); view.c.zoom = 1 - (d.push ?? .1) * ease(0, end, y); return true; } });
    const finish = (s, view) => { s.done = true; s.run = end; s.now = verdict(s.r, mods).join(' '); view.root.classList.add('over'); x.draw(end, s.r.E, null); view.paint(); };
    v.restart = () => { v.S.run = null; v.S.done = false; go = null; v.root.classList.remove('runs', 'over'); v.c.zoom = 1; x.draw(-1, []); v.paint(); }; v.pinned = () => d.pinned?.(v.S, v); v.touch(); v.step(0, 0); return v;
  };
}
