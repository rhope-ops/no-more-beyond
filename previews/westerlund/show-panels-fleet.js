// The fleet screen: the ships that you own, at true scale, and what each one does today. Length, mass, crew, guns and power come from battle-ships.js and parts.js. Pay, wages and pilots are samples.
import { PARTS } from './parts.js';
import { SHIPS } from './battle-ships.js';

export const OWN = [ // the first one is the ship that you fly
  { id: 'nmb-A-ship3', set: ['nmb', 'P', 'ship4'], top: .62, pilot: 'You', note: 'Your own ship.', skill: 7, job: 'with' },
  { id: 'exu-A-ship2', set: ['exu', 'P', 'ship2'], name: 'Standing Order', pilot: 'Cmdr. Adeyemi', note: 'Careful. Keeps the shield between you and them.', skill: 8, job: 'with' },
  { id: 'spc-R-role1', set: ['spc', 'R', 'role1'], pilot: 'Ruta Oyelaran', note: 'Knows every buyer in the belt.', skill: 5, job: 'trade' },
  { id: 'gfd-R-role1', set: ['gfd', 'R', 'role1'], pilot: 'Warden 4', note: 'A machine. It never asks why.', skill: 4, job: 'guard' },
];
export const JOBS = { with: { name: 'Fly with me', say: 'It fights at your side.', pay: 0 }, guard: { name: 'Guard the mine', say: 'It stays at the mine. The ore comes in each day.', pay: 5200 }, trade: { name: 'Trade', say: 'It buys and sells on its own. It is alone out there.', pay: 7800 }, dock: { name: 'Stay in dock', say: 'It is repaired, and it costs only half of the wages.', pay: 0 } };
const kindOf = { rail: 'railguns', laser: 'lasers', beam: 'beams', emp: 'pulse antennas', lance: 'lances' };
// what the tables say about one ship
export function facts(id) { const s = SHIPS.find((x) => x.id === id), n = {}; let mw = 0, cells = 0; for (const p of s.parts) { const P = PARTS[p.part]; if (!P) continue; if (p.kind === 'gun') { const k = kindOf[P.arm] || 'guns'; n[k] = (n[k] || 0) + 1; } if (P.out) mw += P.out * p.share; if (p.kind === 'missiles') cells++; } return { name: s.name, len: s.len, tonnes: s.tonnes, crew: s.crew.length, guns: Object.values(n).reduce((a, b) => a + b, 0), list: Object.entries(n).map(([k, v]) => `${v} ${v === 1 ? k.replace(/s$/, '') : k}`), cells, mw: Math.round(mw) }; }
// a day of the whole fleet
export function day(jobs) { let guns = 0, pay = 0, wages = 0, crew = 0, near = 0; OWN.forEach((o, i) => { const f = facts(o.id), j = jobs[i]; crew += f.crew; wages += f.crew * 60 * (j === 'dock' ? .5 : 1); if (j === 'with') { guns += f.guns; near++; } else if (JOBS[j].pay) pay += Math.round(JOBS[j].pay * (.6 + o.skill * .06) / 100) * 100; }); return { guns, near, crew, wages: Math.round(wages / 100) * 100, pay, left: pay - Math.round(wages / 100) * 100 }; }

// ================================================================ l1
export async function line(ctx) {
  const [{ over, onSheet, glide, THREE, V, clamp, mix }, { btn }, { place }] = await Promise.all([import('./show-panels-sky.js'), import('./show-panels-kit.js'), import('./show-place.js')]), num = (n) => Math.round(n).toLocaleString('en-US');
  const b = await place('l2')(ctx), cam = b.cam; for (const x of b.scene.children) if (x.isGroup || (x.isPoints && x.geometry.attributes.born)) x.visible = false; const F = OWN.map((o) => ({ ...facts(o.id), ...(o.name && { name: o.name }) })), S = []; for (const o of OWN) { const m = await ctx.ship(...o.set); b.scene.add(m.g); F[S.length].len = m.len; S.push(m); } const k1 = new THREE.DirectionalLight('#ffe8cc', 2.4); k1.position.set(-.6, .5, .8); b.scene.add(k1);
  // where a ship stands for each task. Beside you: at your side and at true scale. The others are far away, so they are small
  const FAR = { guard: V(-1420, 720, -2600), trade: V(1400, 700, -2600), dock: V(560, 760, -2600) }, LANE = [[-60, 200, 0], [-110, -5, 60], [610, 225, -60], [610, 40, -60]], pos = S.map(() => V()), q = V(), way = V(1, .0, .05).normalize(), wq = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), way), A = V(), B = V();
  const goal = (i, j, o) => { if (j === 'with') return o.set(...LANE[i]); o.copy(FAR[j]); o.x += (i - 2) * 260; o.y -= (i % 2) * 90; return o; };
  const GO = { sel: 1, jobs: OWN.map((o) => o.job) }, v = over({ hold: 10, cls: 'fx1 sp-l', scene: b.scene, cam, still: 2, state: GO, drag: () => {}, zoom: () => {}, free: () => { for (const m of S) m.free(); b.dispose(); }, restart: (x) => { Object.assign(x.S, structuredClone(GO)); x.paint(); },
    pin: (n) => { if (n[0] === 's') { const m = S[+n[1]]; m.g.updateMatrixWorld(); q.set(0, m.box.max.y * (OWN[+n[1]].top || 1), 0).applyMatrix4(m.g.matrixWorld); const p = onSheet(cam, q); return [p[0], p[1] - 12]; } return onSheet(cam, q.copy(FAR[n]).add(A.set(0, -150, 0))); },
    act(s, k, x) { if (k === 'ship') s.sel = +x; else if (k === 'job' && s.sel) s.jobs[s.sel] = x; },
    step(t, dt, s, w) { b.step(20, dt); S.forEach((m, i) => { goal(i, s.jobs[i], q); if (!dt || t < .06) pos[i].copy(q); else pos[i].lerp(q, 1 - Math.exp(-dt * 1.1)); const d = pos[i].distanceTo(q); m.g.position.copy(pos[i]); m.g.position.y += Math.sin(t * .3 + i * 2) * 2; m.g.quaternion.copy(wq); m.burn(s.jobs[i] === 'dock' && d < 200 ? 0 : clamp(.35 + d / 900, 0, 1), t); });
      cam.position.set(120, 90, 2150); cam.fov = 30; cam.lookAt(120, 0, 0); cam.setViewOffset(1920, 1080, 0, -76, 1920, 1080); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const m = S[s.sel], e = w.el.querySelector('.dim'); if (e) { A.set(m.box.min.x, m.box.min.y, 0).applyMatrix4(m.g.matrixWorld.compose(m.g.position, m.g.quaternion, m.g.scale)); B.set(m.box.max.x, m.box.min.y, 0).applyMatrix4(m.g.matrixWorld); const p = onSheet(cam, A), z = onSheet(cam, B); e.style.width = `${(z[0] - p[0]).toFixed(1)}px`; e.style.transform = `translate(${p[0].toFixed(1)}px,${(p[1] + 12).toFixed(1)}px)`; } },
    html(s) { const D = day(s.jobs), f = F[s.sel], o = OWN[s.sel], j = s.jobs[s.sel]; return `<div class="shade"></div><header><h2>Your fleet</h2><p>${OWN.length} ships, ${D.crew} people</p></header>
      <div class="sum"><p><b>${D.guns}</b><span>guns at your side</span></p><p><b>${D.near}</b><span>${D.near === 1 ? 'ship flies' : 'ships fly'} with you</span></p><p${D.left < 0 ? ' class="less"' : ''}><b>${D.left < 0 ? '−' : '+'}${num(Math.abs(D.left))}</b><span>credits each day</span></p></div>
      ${['guard', 'trade', 'dock'].filter((k) => s.jobs.includes(k)).map((k) => `<div class="at" data-at="${k}"><p class="where">${{ guard: 'At the mine', trade: 'On the trade road', dock: 'In dock' }[k]}</p></div>`).join('')}
      ${F.map((x, i) => `<div class="at" data-at="s${i}">${btn(`ship:${i}`, x.name, 'tag', i === s.sel)}</div>`).join('')}<div class="dim"><p>${num(f.len)} m</p></div>
      <div class="desk"><section class="who"><h2>${f.name}</h2><p>${o.pilot === 'You' ? 'You fly it' : `Pilot: ${o.pilot}, skill ${o.skill}`}</p><p class="q">${o.note}</p></section>
      <section class="num">${[['Mass', `${num(f.tonnes)} t`], ['Crew', f.crew], ['Power', `${num(f.mw)} MW`], ['Guns', [...f.list, f.cells ? `${f.cells} missile ${f.cells === 1 ? 'group' : 'groups'}` : ''].filter(Boolean).join(', ') || 'none']].map(([a, z]) => `<p><span>${a}</span><b>${z}</b></p>`).join('')}</section>
      <section class="job">${s.sel ? `<h3>What it does today</h3><div>${Object.entries(JOBS).map(([k, x]) => btn(`job:${k}`, x.name, '', k === j)).join('')}</div><p class="q">${JOBS[j].say}${JOBS[j].pay ? ` It earns ${num(Math.round(JOBS[j].pay * (.6 + o.skill * .06) / 100) * 100)} each day.` : ''}</p>` : '<h3>This is your own ship</h3><p class="q">The others go where you send them. Choose one of them.</p>'}</section></div>`; } });
  v.rules = { day, facts }; return v;
}
export const fleet = { id: 'fleet', group: 'interface', name: 'Fleet', brief: 'The ships that you own and the pilots that you hired. All ships at your side stand at true scale. Give one of them a task and it flies there. Length, mass, crew and guns are the real data of the simulation, pay and pilots are samples.', versions: { l1: ['At your side', 'Your ships fly in one line, at true scale. A ship with another task leaves the line, and you see how small it gets.', line] } };
