// Screen 3, saved games and settings. The game keeps two: the one of now, and the one before the last new game (game.js, SAVE). Behind them is the place where the chosen game stands. Sound and music: the levels of game-sound.js
import { Kit, bar, esc, num, many, date, clip } from './screens-kit.js';
import { far } from './screens-world.js';
import { SHOTS } from './screens-shots.js';
const S = { sound: true, music: true, soundLevel: 1, musicLevel: 1 }; let ears = null, on = false; // as a new game starts. The sound engine opens at the first change, and there is one for the page. It is silent when this screen closes
const hear = async (w) => { ears ??= import('./game-sound.js').then(({ GameSound }) => new GameSound(S, () => {})); const E = await ears; if (!on) return; E.run = true; E.set(w, S[w], S[`${w}Level`]); if (w === 'sound') E.ui('select'); };
// the published page has no sound files, so it offers no sound
const files = () => import('./show-sound.js').then(({ rows }) => rows()).then(() => true, () => false);
export default async function (el) {
  const [a, b] = [await far([], []), await far([['later']], [])], sounds = await files(), L = [['now', 'This game', a.v, 'hub', 'to|hub'], ['old', 'The game before', b.v, 'works', 'to|works']]; let pick = 'now', drag = null; const place = (v) => v.map.places[v.me.at]?.name || v.kilo.structures.find((q) => q.at === v.me.at)?.name || 'Open space', set = (w, n) => { S[`${w}Level`] = Math.round(clip(n) * 20) / 20; S[w] = true; k.draw(); hear(w); };
  const act = (n, x) => { if (n === 'pick') pick = x; else if (n === 'mute') { S[x] = !S[x]; hear(x); } k.draw(); };
  const k = new Kit(el, 'hub', draw, act), pull = (e) => { const r = k.on.querySelector(`[data-pull="${drag}"]`)?.getBoundingClientRect(); if (r) set(drag, (e.clientX - r.left) / r.width); };
  k.el.addEventListener('pointerdown', (e) => { const i = e.target.closest('[data-pull]'); if (!i) return; e.preventDefault(); drag = i.dataset.pull; k.el.setPointerCapture(e.pointerId); i.focus({ preventScroll: true }); pull(e); }); k.el.addEventListener('pointermove', (e) => { if (drag) pull(e); }); for (const n of ['pointerup', 'pointercancel']) k.el.addEventListener(n, () => { drag = null; });
  k.el.addEventListener('keydown', (e) => { const i = e.target.closest?.('[data-pull]'), d = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05 }[e.key]; if (!i || !d) return; e.preventDefault(); set(i.dataset.pull, S[`${i.dataset.pull}Level`] + d); });
  on = true; return () => { on = false; ears?.then((E) => { if (on) return; E.stop(); E.run = false; E.power(); /* silent on the other screens */ }); k.close(); };
  function draw(k) {
    const [, , v, shot, go] = L.find((q) => q[0] === pick), P = v.crew?.crew?.people; if (k.now !== shot) { k.now = shot; k.shot = SHOTS[shot]; k.pic.src = `stills/screens/${shot}.jpg`; }
    k.html(`<div class="savep"><div class="veil"></div>${bar(k, v, place(v), 'saves')}<aside class="leaf"><h1>Saved games</h1><div class="rows saves">${L.map(([id, n, w]) => `<button data-do="pick|${id}" aria-pressed="${id === pick}"><span><b>${n}</b><br><span class="s">${esc(place(w))}</span></span><span class="r">Year ${2499 + Math.floor(w.day / 365)}, day ${date(w.day)}<br><span class="s">${num(w.me.credits)} credits</span></span></button>`).join('')}</div>
      <p class="goes">${esc(v.me.ship.name)}, ${many(P ? P.id.length : v.me.ship.crew, 'person', 'people')} on board.</p><p class="cost"><button class="act" data-do="${go}">Play this game</button></p>
      <h2>Settings</h2>${!sounds ? '<p>This page has no sound files.</p>' : `<div class="rows ears2">${[['sound', 'Sound'], ['music', 'Music']].map(([w, n]) => `<div><button class="mute" data-do="mute|${w}" aria-pressed="${S[w]}">${n} ${S[w] ? 'on' : 'off'}</button><i class="gau pull" tabindex="0" role="slider" aria-label="${n} level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(S[`${w}Level`] * 100)}" data-pull="${w}" data-key="${w}"><u style="width:${S[w] ? S[`${w}Level`] * 100 : 0}%"></u><em style="left:${S[`${w}Level`] * 100}%"></em></i><span class="r">${S[w] ? `${Math.round(S[`${w}Level`] * 100)} %` : ''}</span></div>`).join('')}</div>`}
      <p class="cost"><button class="link" data-do="to|title">Back to the title</button></p></aside><button class="lb own" data-pin="here" data-must data-do="${go}"><b>${esc(v.me.ship.name)}</b><small>${esc(place(v))}</small></button></div>`);
    k.wall('.leaf'); const [x, y] = pick === 'now' ? [1113, 334] : [1085, 146]; k.pins = { here: [k.dx + x * k.z, k.dy + y * k.z, 5] }; k.dot(...k.pins.here.slice(0, 2), 3.4, 'own');
  }
}
