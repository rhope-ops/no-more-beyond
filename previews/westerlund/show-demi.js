// The works of the Demiurges, in the World tab. Humanity calls them “Demis”: nobody has met one.
//   demi    ruins from the generator (demi-form.js): small, medium and vast, in three states. Another seed gives another work
import { V, orbit, rnd, mix, rocks, rockGeo, rockAt, stone, planet } from './show-sky-kit.js';
import { DARK, film, pulse, world, set } from './show-sky-gate-kit.js';
import { work, describe, workTags, random } from './demi-form.js';
import { shape } from './demi-draw.js';
import { through, RULED, SAME, BARREN } from './demi-world.js';

const HUE = ['vec3(.044,.050,.064)', 'vec3(.064,.046,.040)', 'vec3(.050,.042,.060)', 'vec3(.036,.054,.056)'], FARS = ['vec3(.17,.12,.075)', 'vec3(.075,.12,.16)', 'vec3(.15,.085,.12)'].map((c) => `vec4 at(vec3 d){float x=fbm(d*2.6+1.5*fbm(d*2.+4.)),y=rg(d*6.+x);return vec4(${c}*smoothstep(.34,.68,x)*(1.-.75*smoothstep(.45,.8,y))+vec3(.012,.012,.018),1.);}`);
const GROUND = [['vec3(.30,.27,.24)', 'vec3(.12,.11,.105)'], ['vec3(.40,.42,.45)', 'vec3(.20,.22,.25)'], ['vec3(.33,.20,.13)', 'vec3(.13,.08,.06)']], MAP = ([a, b]) => `vec4 at(vec3 d){vec3 w=d+.09*(fbm(d*4.)-.5);float h=fbm(w*3.)*.65+fbm(w*11.)*.25+fbm(w*37.)*.1;return vec4(mix(${b},${a},smoothstep(.36,.64,h))*(.75+.5*fbm(d*19.)),h);}`;
// the panel: what the work is, its number, and a button for the next one
export function panel(go, word) {
  const make = (t, css, p = {}) => { const e = Object.assign(document.createElement(t), p); e.style.cssText = css; return e; }, font = '"Barlow Semi Condensed",sans-serif', el = make('div', `position:absolute;inset:0;pointer-events:none;font:500 24px/1.35 ${font};color:#dfe6ea`), box = make('div', 'position:absolute;left:44px;bottom:40px;width:700px;padding:20px 24px 22px;background:#06080bc4;border:1px solid #ffffff1f;border-radius:4px;pointer-events:auto'), name = make('p', 'margin:0;font-size:34px;font-weight:600;color:#fff'), what = make('p', 'margin:4px 0 0'), tags = make('p', 'margin:8px 0 0;font-size:18px;color:#93a0a8'), next = make('button', `margin-top:16px;font:600 24px/1 ${font};height:52px;padding:0 22px;border-radius:3px;border:1px solid #e8e6df;background:#e8e6df;color:#101317;cursor:pointer`, { type: 'button', textContent: `Another ${word}` });
  box.append(name, what, tags, next); el.append(box); next.onclick = async () => { next.disabled = true; try { await go(String(1 + Math.floor(Math.random() * 99999))); } finally { next.disabled = false; } };
  return { el, show: (w) => { name.textContent = w.name; what.textContent = w.text; tags.textContent = `${w.tags.filter((t) => t !== 'kind:work').map((t) => t.split(':')[1]).join('  ·  ')}  ·  seed ${w.seed}`; } }; }
// a film that can start again with another seed. make(ctx, seed) gives { film, info }
export const family = (first, word, make) => async (ctx) => { let now = await make(ctx, first), t = 0, gone = false, job = 0; const view = { ...now.film, step: (s, dt) => { t = s; now.film.step(s, dt); }, drag: (x, y) => now.film.drag(x, y), zoom: (k) => now.film.zoom(k), dispose: () => { gone = true; now.film.dispose(); } };
  view.go = async (seed) => { const me = ++job, own = [], c = Object.create(ctx, { undo: { value: (f) => { own.push(f); ctx.undo?.(f); } } }); let n; try { n = await make(c, seed); } catch (e) { for (const f of own) f(); if (gone) return; throw e; } if (gone || me !== job) { n.film.dispose(); return; } const old = now; now = n; view.scene = n.film.scene; view.cam = n.film.cam; view.info = n.info; n.film.step(t, 0); old.film.dispose(); ui?.show(n.info); view.changed?.(); }; const ui = ctx.small ? null : panel(view.go, word); view.el = ui?.el; view.info = now.info; ui?.show(now.info); return view; };

// one ruin and one ship beside it, at its true size. A vast work is seen from the ship, with a world behind it
const ruin = (seed, o, ships, view = {}) => family(seed, 'work', async (ctx, id) => {
  const w = work(id, o), L = w.len, r = random(`film/${id}`), q = [r(), r(), r(), r(), r(), r(), r()], own = id === seed ? view : {}, pick = (l, x) => l[Math.floor(x * l.length)], far = w.size === 'vast', sun = V(...(own.sun || [.5 - q[0], .35 + .45 * q[1], .35 + .6 * q[2]])).normalize();
  const S = set(ctx, DARK(pick(HUE, q[3])), { fov: 34, near: far ? 40 : Math.max(1, L * .002), sun, lum: 4.8, r: Math.min(L * .75, 6e4), sunC: '#fff2e2' }), c = orbit(S); S.sun(V(.7, -.35, -.3), '#5d77a4', .7);
  const z = far ? 9e4 / L : 1, m = shape(S, w); m.x.scale.setScalar(z); if (w.state === 'awake') m.sky(world(S, pick(FARS, q[4]), { dense: 1 })); // a vast work stands on a smaller stage, and the ship shrinks with it
  const s = await S.ship(...pick(ships, q[5])), P = V(...(own.ship || [.42, -.10, .30])).multiplyScalar(L * z), D = V(...(own.way || [-1, .02, -.25])).normalize(), ahead = V(), side = V(), lift = V(); s.g.quaternion.setFromUnitVectors(V(1, 0, 0), D); s.g.scale.setScalar(1);
  if (far || q[6] < .5) planet(S, { at: V(...(own.world || (far ? [-1.2, -1.05, (q[1] - .5) * 1.6] : [-1, q[2] < .5 ? -.55 : .2, (q[1] - .5) * 1.5]))).normalize().multiplyScalar(1.7e5), R: far ? 1.05e5 : 2.4e4 + 6.5e4 * q[1] ** 2, sun, lum: 1.25, map: MAP(pick(GROUND, q[6] * 1.99 % 1)), bump: .12, detail: 18, atm: q[2] < .5 ? 0 : .5, air: '#7fa3c8', turn: [.3, q[1] * 6, .1] });
  if (w.state === 'dead') { const g = rnd(+id + 5); rocks(ctx.small ? 120 : 420, rockGeo(rockAt(4), 1, 2), stone({ color: '#6d7178', color2: '#33363b', scale: .4, rough: .7 }), (_, p) => { const a = g() * 6.28, d = L * z * (.12 + .75 * Math.pow(g(), .7)); p.set((g() - .5) * L * z * 1.1, Math.cos(a) * d * .5, Math.sin(a) * d); return L * z * .0006 * (1 + 7 * Math.pow(g(), 8)); }, 9).own = true; }
  const [ya, pi, zo] = own.cam || [1.02, .16, 1.75], O = V(...(own.look || [0, 0, 0])).multiplyScalar(L * z), f = film(S, c, 40, 17, (t) => { const k = w.state === 'dead' ? 0 : pulse(t, 5, 15, 29, 37); m.open(k).glow(w.state === 'dead' ? 0 : k * (w.state === 'half' ? .5 + .5 * Math.sin(t * 1.7) * Math.sin(t * 5.1) : 1), mix(w.X[0], w.X.at(-1), (t % 6) / 6)); s.burn(.6, t); s.step?.(t); c.set(O, ya + t * .0022, pi, L * z * zo); if (far) { const l = s.len || 200; S.cam.getWorldDirection(ahead); side.crossVectors(ahead, S.cam.up).normalize(); lift.crossVectors(side, ahead); s.g.position.copy(S.cam.position).addScaledVector(ahead, l * 9).addScaledVector(side, l * (2.4 - t * .04)).addScaledVector(lift, -l * 1.35); s.g.quaternion.setFromUnitVectors(V(1, 0, 0), side.multiplyScalar(-.75).addScaledVector(ahead, .66).normalize()); } else s.g.position.copy(P).addScaledVector(D, (t - 17) * L * .004); });
  return { film: f, info: { seed: id, name: w.name, text: describe(w), tags: workTags(w), work: w } }; });

const LITTLE = [['spc', 'P', 'craft3'], ['uic', 'A', 'craft1'], ['nmb', 'P', 'craft1']], SHIPS = [['nmb', 'P', 'ship1'], ['exu', 'P', 'role5'], ['spc', 'P', 'ship2']];
export const demi = { id: 'demi', group: 'world', name: 'Works of the Demiurges', brief: 'Somebody made these before there were people. We call them the Demiurges, or “Demis”. Each work is one thick mass with one opening through it. Nobody knows what for. Press “Another work”: one generator makes them all.', dirs: { c: 'Dead', l: 'Half awake', a: 'Awake' },
  versions: {
    c1: ['Small, dead', 'A tug looks for a way in. There is only the way through.', ruin('11', { size: 'small', state: 'dead', mass: 'block' }, LITTLE)],
    l1: ['Small, half awake', 'One part of it still moves, and nobody touched it.', ruin('44', { size: 'small', state: 'half', mass: 'wedge' }, LITTLE)],
    a1: ['Small, awake', 'It opens for every ship. The stars in it are not ours.', ruin('13', { size: 'small', state: 'awake', mass: 'disc', len: 900 }, [['nmb', 'P', 'ship1']], { cam: [1.0, .12, 1.9], ship: [.5, -.12, .12] })],
    c2: ['Medium, dead', 'The blocks still lie in their order. Nothing pushed them apart.', ruin('14', { size: 'medium', state: 'dead' }, SHIPS)],
    l2: ['Medium, half awake', 'It tries to open. It has tried for longer than there are people.', ruin('15', { size: 'medium', state: 'half', mass: 'pier' }, SHIPS)],
    a2: ['Medium, awake', 'The survey ship holds its distance. The work turns no lamp on, and it does not answer.', ruin('16', { size: 'medium', state: 'awake', mass: 'wedge' }, SHIPS)],
    c3: ['Vast, dead', 'Older than the world that it goes round.', ruin('56', { size: 'vast', state: 'dead' }, SHIPS)],
    l3: ['Vast, half awake', 'The first map called it a moon.', ruin('18', { size: 'vast', state: 'half' }, SHIPS)],
    a3: ['Vast, awake', 'A fleet could go through it. Two have.', ruin('19', { size: 'vast', state: 'awake' }, SHIPS)],
  } };
// ---------- worlds
const body = (S, o) => planet(S, { lum: 2.4, detail: 26, bump: .06, size: 1024, ...o });
export const made = { id: 'made', group: 'world', name: 'Shaped worlds', brief: 'Worlds that somebody changed. No known force cuts a planet, and no known law keeps it from falling together again.', dirs: { c: 'Cut', l: 'Ruled', a: 'Repeated' },
  versions: {
    c1: ['Thoroughfare', 'A straight way with six flat walls, through a whole world. At noon the sun shines out of the other side.', async (ctx) => {
      const sun = V(-.52, .34, .70).normalize(), S = set(ctx, DARK(HUE[0]), { fov: 34, near: 2, sun, lum: 4.8 }), c = orbit(S), R = 4.6e4, C = V(-2.2e4, 3e3, -1.75e5), T = through({ sides: 6, r: .21 }), g = body(S, { at: C, R, sun, map: BARREN('vec3(.40,.34,.29)', 'vec3(.17,.135,.115)'), ...T });
      const s = await S.ship('exu', 'P', 'role5', V(), V(-.9, .05, -.5)); return film(S, c, 60, 18, (t) => { g.turn(1.47 + t * .0005, 0, -.02); g.u.uLit.value = .10; s.burn(.7, t); s.step?.(t); c.set(V(-420, 190, 0), -.02 + t * .0016, .04, 2300); }); }],
    c2: ['Ajar', 'Two halves of one world, six hundred kilometres apart. The core still turns between them.', async (ctx) => {
      const sun = V(.80, .22, .42).normalize(), S = set(ctx, DARK(HUE[1]), { fov: 34, near: 2, sun, lum: 4.8, sunC: '#ffeedd' }), c = orbit(S), R = 4.4e4, C = V(2.4e4, 2e3, -1.72e5), T = through({ sides: 2, r: .075, core: .34 }), g = body(S, { at: C, R, sun, map: BARREN('vec3(.46,.47,.49)', 'vec3(.22,.235,.26)'), ...T });
      const s = await S.ship('jsn', 'P', 'ship2', V(), V(.95, .02, -.3)); return film(S, c, 60, 18, (t) => { g.turn(.04, -.20 + t * .0012, .5); g.u.uLit.value = .16; s.burn(.6, t); s.step?.(t); c.set(V(380, 120, 0), .02 - t * .0016, .05, 2100); }); }],
    l1: ['The garden with corners', 'Fourteen round seas of two sizes, in an exact order. There is grass on it. Nobody lives there, and nobody knows why not.', async (ctx) => {
      const sun = V(-.60, .42, .60).normalize(), S = set(ctx, DARK(HUE[3]), { fov: 34, near: 2, sun, lum: 4.6 }), c = orbit(S), R = 4.8e4, C = V(1.7e4, -1e3, -1.62e5), g = body(S, { at: C, R, sun, map: RULED, atm: 1, air: '#5d97e6', bump: .05, detail: 0, lum: 2.7, size: 1536 });
      const s = await S.ship('uic', 'A', 'ship1', V(), V(.9, .06, -.45)); return film(S, c, 60, 18, (t) => { g.turn(.42, .60 + t * .0011, .18, .3 + t * .0016); s.burn(.5, t); s.step?.(t); c.set(V(150, 48, 0), -.06 + t * .0016, .05, 760); }); }],
    a1: ['Twice', 'Two moons with the same craters, each one in the same place. The second one is not a picture: ships landed on both.', async (ctx) => {
      const sun = V(-.72, .36, .52).normalize(), S = set(ctx, DARK(HUE[2]), { fov: 34, near: 2, sun, lum: 4.6 }), c = orbit(S), o = { sun, map: SAME, bump: .08, lum: 2.6 }, a = body(S, { ...o, at: V(-4.6e4, -4e3, -1.72e5), R: 3.3e4 }), b = body(S, { ...o, at: V(5.0e4, 1.7e4, -1.86e5), R: 3.3e4, order: -.95 });
      const s = await S.ship('spc', 'P', 'ship1', V(), V(.9, .02, -.5)); return film(S, c, 60, 18, (t) => { const y = .5 + t * .0012; a.turn(.2, y + .29, .1); b.turn(.2, y - .29, .1); s.burn(.6, t); s.step?.(t); c.set(V(20, 34, 0), .02 + t * .001, .05, 900); }); }],
  } };
export const ELEMENTS = [demi, made];
