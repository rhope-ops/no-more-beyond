// Endless space: nine kinds of place from one generator (space-gen.js). Each version is a family, not a picture: a new number gives a new place.
import * as K from './show-sky-kit.js';
import { place, build, makeLab, describe, placeTags } from './space-gen.js';

// the panel: what this place is, its number, and a button for the next one. go(seed) builds it
function panel(go) {
  const make = (t, css, p = {}) => { const e = Object.assign(document.createElement(t), p); e.style.cssText = css; return e; }, font = '"Barlow Semi Condensed",sans-serif', el = make('div', `position:absolute;inset:0;pointer-events:none;font:500 24px/1.35 ${font};color:#dfe6ea`), box = make('div', 'position:absolute;left:44px;bottom:40px;width:760px;padding:20px 24px 22px;background:#06080bc4;border:1px solid #ffffff1f;border-radius:4px;pointer-events:auto');
  const name = make('p', 'margin:0;font-size:34px;font-weight:600;color:#fff'), what = make('p', 'margin:4px 0 0'), tags = make('p', 'margin:8px 0 0;font-size:18px;line-height:1.4;color:#93a0a8'), row = make('div', 'display:flex;gap:12px;align-items:center;margin-top:16px'), btn = `font:600 24px/1 ${font};height:52px;padding:0 22px;border-radius:3px;border:1px solid #ffffff40;cursor:pointer`, next = make('button', `${btn};background:#e8e6df;color:#101317;border-color:#e8e6df`, { type: 'button', textContent: 'Another place' }), label = make('label', 'display:flex;gap:10px;align-items:center;margin-left:auto', { textContent: 'Seed' }), input = make('input', `font:500 24px/1 ${font};width:170px;height:52px;box-sizing:border-box;padding:0 12px;background:#0d1115;color:#fff;border:1px solid #ffffff40;border-radius:3px`, { type: 'text', maxLength: 24, autocomplete: 'off', spellcheck: false }), open = make('button', `${btn};background:#171c21;color:#e8eef2`, { type: 'button', textContent: 'Go' });
  label.append(input); row.append(next, label, open); box.append(name, what, tags, row); el.append(box); next.onclick = () => go(String(1 + Math.floor(Math.random() * 99999))); open.onclick = () => go(input.value); input.onkeydown = (q) => { q.stopPropagation(); if (q.key === 'Enter') { q.preventDefault(); open.click(); } };
  return { el, show: (p) => { name.textContent = p.name; what.textContent = describe(p); tags.textContent = placeTags(p).map((t) => t.slice(t.indexOf(':') + 1)).filter((t, i, l) => t !== 'place' && l.indexOf(t) === i).join('  ·  '); input.value = p.seed; } }; }

// the ring as thousands of thin rings and gaps, not as broad bands of paint
const BANDS = 'R.a*=1.+.35*(T(vec3(rr*31.,.2,.6)).r-.5)*smoothstep(.02,.004,rw);', RINGS = 'float gr=1.+(T(vec3(rr*31.+uS.x,.2,.6)).r-.5)*2.4*smoothstep(.02,.004,rw)+(T(vec3(rr*170.+uS.x,.33,.6)).r-.5)*2.4*smoothstep(.0036,.0007,rw);R.rgb=mix(R.rgb,textureLod(uRing,vec2(.5),9.).rgb,.6);R.a*=clamp(gr,.05,2.4);R.rgb*=clamp(.35+.55*gr,.2,1.3)*mix(vec3(dot(R.rgb,vec3(.33))),R.rgb,.35)*.9/max(R.rgb,vec3(.01));';
const fine = (scene) => scene.traverse((x) => { if (x.material?.uniforms?.uRing) x.material.fragmentShader = x.material.fragmentShader.replace(BANDS, RINGS); });
// one version. ships: the models that can stand in the picture; they are loaded once and move from place to place
const family = (kind, seed, still, ships) => async (ctx) => {
  const lab = makeLab(K, ctx), hangar = []; let now = null, t = 0, gone = false; const free = () => { if (gone) return; gone = true; now?.free(); for (const s of hangar) s.free(); lab.free(); }; ctx.undo?.(free);
  for (const q of ctx.small ? [ships[Math.floor(place(seed, kind).ship.pick * ships.length)]] : ships) hangar.push(await ctx.ship(...q));
  const view = { heard: [], loop: 0, still, step: (s) => { t = s; now.step(s); }, drag: (x, y) => now.drag(x, y), zoom: (k) => now.zoom(k), dispose: free };
  const go = (s) => { const p = place(s, kind), old = now; now = build(p, { K, lab, R: ctx.R, small: ctx.small, ships: hangar }); if (['ring', 'belt', 'tide'].includes(kind)) fine(now.scene); view.scene = now.scene; view.cam = now.cam; view.place = p; now.step(t); if (old) view.heard.push(['jump1', .4]); old?.free(); ui?.show(p); return p; }, ui = ctx.small ? null : panel(go);
  view.go = go; view.el = ui?.el; go(seed); return view; };

export const wild = {
  id: 'wild', group: 'world', name: 'Endless space', brief: 'One generator makes all of these. Each number is a whole place, and the same number always gives the same place. Press “Another place” to travel.', dirs: { c: 'Stone and ice', l: 'Fire and weather', a: 'Deep sky' },
  versions: {
    c1: ['Inside the rings', 'Stone and ice on all sides, and the ring below you. The moons keep the gaps clear.', family('ring', '25', 12, [['spc', 'A', 'craft2'], ['nmb', 'P', 'ship1'], ['spc', 'B', 'ship1']])],
    l1: ['Torn worlds', 'Too close to something heavy. The near side falls faster than the far side, so the world comes apart.', family('tide', '4', 12, [['exu', 'P', 'role1'], ['gfd', 'A', 'ship1'], ['spc', 'B', 'ship2']])],
    a1: ['Dead lighthouses', 'A dead star turns and its beam sweeps the shell that it threw off. The light needs time to get there, so the bright spot on the gas runs behind the beam.', family('pulsar', '22', 12, [['jsn', 'B', 'ship1'], ['nmb', 'P', 'role3'], ['spc', 'A', 'craft1']])],
    c2: ['Belts of ice', 'Far from the sun, ice is as hard as rock. Light goes through it.', family('belt', '22', 12, [['spc', 'B', 'ship1'], ['exu', 'P', 'role1'], ['spc', 'A', 'craft2']])],
    l2: ['Two suns', 'One sun eats the other. The gas falls on the path that gravity gives it.', family('pair', '42', 12, [['gfd', 'A', 'ship2'], ['nmb', 'P', 'role2'], ['jsn', 'B', 'ship1']])],
    a2: ['Where light bends', 'A black hole. You see the back of its disc above it, because the light goes round.', family('hole', '53', 12, [['nmb', 'P', 'ship1'], ['jsn', 'B', 'ship1'], ['spc', 'B', 'ship2']])],
    c3: ['Comets', 'The gas tail points straight away from the sun. The dust tail bends, because dust is slow.', family('comet', '24', 12, [['spc', 'A', 'craft2'], ['nmb', 'P', 'ship1'], ['spc', 'B', 'ship1']])],
    l3: ['Night storms', 'The dark side is not dark. Lightning as long as a country, seen through the rings.', family('storm', '26', 12, [['gfd', 'A', 'ship1'], ['spc', 'B', 'ship2'], ['exu', 'P', 'role1']])],
    a3: ['No sun', 'These worlds left their suns long ago. The only light is their own.', family('rogue', '52', 12, [['spc', 'A', 'craft1'], ['nmb', 'P', 'ship1'], ['jsn', 'B', 'ship1']])],
  },
};
