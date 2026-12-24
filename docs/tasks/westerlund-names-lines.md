# Ship names, deeds and news: the lines for other files

For the owner of the files below. Plan: `docs/tasks/westerlund-names-and-news.md`, parts 1 to 4. The rules are ready in `ship-names.js`, `ships-log.js`, `news-age.js` and `join-ships.js` (tests: `names.test.mjs`, `ships-log.test.mjs`). The register runs in the game already. Without the lines below nobody sees it.

Each change has a file, the reason, the old text (it stands exactly one time in the file) and the new text. Apply the changes of part A together: with the orders in `SYSTEMS` and no controls, `game-panels.test.mjs` is red.

Do not write a name into `S.name`: `space.js` reads `Convoy` there.

## A. Names, dock, page of a ship, map

### `previews/westerlund/game-me.js`
Why: the name of a ship needs the world and its id.
Old:
```js
import { left } from './space.js';
```
New:
```js
import { left } from './space.js';
import { named, sort } from './ship-names.js';
```

### `previews/westerlund/game-me.js`
Why: with w and id it gives the name of the ship. Old calls with one argument still work.
Old:
```js
export const nameOf = (s) => s.name ||
```
New:
```js
export const nameOf = (s, w = null, id = null) => (w && id ? named(w, id) : null) || s.name ||
```

### `previews/westerlund/game-me.js`
Why: the diary of fights.
Old:
```js
foe: F ? nameOf(F) : 'A ship'
```
New:
```js
foe: F ? nameOf(F, w, foe) : 'A ship'
```

### `previews/westerlund/game-me.js`
Why: the ship of the player.
Old:
```js
name: nameOf(s), hull: s.hull, size: cls(s), wear
```
New:
```js
name: nameOf(s, w, w.me.ship), hull: s.hull, size: cls(s), wear
```

### `previews/westerlund/game-me.js`
Why: the other ships of the player.
Old:
```js
name: nameOf(q), state: q.state
```
New:
```js
name: nameOf(q, w, id), state: q.state
```

### `previews/westerlund/game-me.js`
Why: the ships that are here. The class is the second line.
Old:
```js
name: nameOf(q), ...marks(q) })) };
```
New:
```js
name: nameOf(q, w, id), sort: sort(q), ...marks(q) })) };
```

### `previews/westerlund/game-me.js`
Why: the ship in front of you.
Old:
```js
name: q ? nameOf(q) : 'A ship', hull
```
New:
```js
name: q ? nameOf(q, w, my.meet.ship) : 'A ship', sort: q ? sort(q) : '', hull
```

### `previews/westerlund/game-me.js`
Why: only the first ship is the Second Shift. Else each ship after a rescue has this name too, and two of them can live.
Old:
```js
export const newShip = (x, at, hull = SHIP) => x.ship({ hull, own: 'me', at, crew: CREW, name: 'Second Shift',
```
New:
```js
export const newShip = (x, at, hull = SHIP, name = 'Second Shift') => x.ship({ hull, own: 'me', at, crew: CREW, name,
```

### `previews/westerlund/join-rescue.js`
Why: the ship after a rescue gets the name of its own number (`w.n + 1` is the id that it gets), in the style of the faction of the player. It is written into the ship, so it stays when the player goes to another faction.
Old:
```js
s = newShip(x, port);
```
New:
```js
s = newShip(x, port, undefined, called(w.seed, `s${w.n + 1}`, w.me.faction));
```

### `previews/westerlund/join-rescue.js`
Why: the import.
Old:
```js
import { newShip, START, TANK, CREW, welcome, FIRST } from './game-me.js';
```
New:
```js
import { newShip, START, TANK, CREW, welcome, FIRST } from './game-me.js';
import { called } from './ship-names.js';
```

### `previews/westerlund/join-salvage.js`
Why: the same names in the news about wrecks.
Old:
```js
`${nameOf(w.ships[q])} comes: ${c.why}.`
```
New:
```js
`${nameOf(w.ships[q], w, q)} comes: ${c.why}.`
```

### `previews/westerlund/join-salvage.js`
Why: a ship on the tow line.
Old:
```js
return { ship: s, name: nameOf(w.ships[s]),
```
New:
```js
return { ship: s, name: nameOf(w.ships[s], w, s),
```

### `previews/westerlund/join-salvage.js`
Why: a prize.
Old:
```js
.map((s) => ({ id: s, name: nameOf(w.ships[s]),
```
New:
```js
.map((s) => ({ id: s, name: nameOf(w.ships[s], w, s),
```

### `previews/westerlund/game-systems.js`
Why: the orders get, buy and swap.
Old:
```js
import log from './join-ships.js'; // its orders (ORDERS there) wait for their controls in game-panels.js: docs/tasks/westerlund-names-lines.md
```
New:
```js
import ships, { ORDERS } from './join-ships.js';
```

### `previews/westerlund/game-systems.js`
Why: the same.
Old:
```js
export const SYSTEMS = [
```
New:
```js
const log = { ...ships, acts: ORDERS };
export const SYSTEMS = [
```

### `previews/westerlund/game-panels.js`
Why: a tab with the news of this dock and the ships that you know. The offer says the source and the age before the payment. `esc`, `h`, `p`, `row`, `btn`, `many`, `num`, `WHO` are there already.
Old:
```js
  { id: 'crew', name: 'Crew', html(v, ui) {
```
New:
```js
  { id: 'ships', name: 'News', html(v) { const L = v.log; if (!L) return ''; const old = (n) => (n == null ? 'only what its crew did' : n < 1 ? 'from today' : `${many(n, 'day')} old`), src = (q) => (q.from === 'dock' ? 'this port' : `a ship of ${WHO[q.who] || q.who}`), about = (f) => WHO[f] || f;
    let o = L.offers.length ? h('News that you can get here') + L.offers.map((q) => `<div class="line"><span>${esc(about(q.about))}: ${esc(old(q.age))}, from ${esc(src(q))}${q.gives ? `. They want your news of ${esc(about(q.gives))}` : ''}</span>${btn('log', q.how, { about: q.about, from: q.from }, q.how === 'get' ? 'Hear it' : q.how === 'swap' ? 'Swap' : `Buy: ${num(q.price)} credits`, 'small')}</div>`).join('') : p('Nobody here has newer news for you.', 'dim');
    o += h('What you know') + Object.entries(L.files).map(([f, q]) => `<div class="line"><span>${esc(about(f))}</span><span>${esc(old(q.age))}</span></div>`).join('');
    if (L.ships.length) o += h('Ships that you know') + L.ships.map((q) => `<details><summary>${esc(q.name)}${q.by ? `, ${esc(q.by)}` : ''} (${esc(q.f === 'me' ? 'yours' : about(q.f))})${q.dead ? ', lost' : ''}</summary>${p(q.sort, 'dim')}${q.last && !q.dead ? p(`Last seen at ${q.last.place}, ${q.last.age < 1 ? 'today' : `${many(q.last.age, 'day')} ago`}.`) : ''}${q.deeds.map((d) => p(d.text)).join('')}</details>`).join('');
    return o; } },
  { id: 'crew', name: 'Crew', html(v, ui) {
```

### `previews/westerlund/game-panels.js`
Why: the class as the second line in the list of the ships here.
Old:
```js
<span>${esc(q.name)} (${esc(WHO[q.own] || q.own)}${q.size === 3 ? ', Sovereign' : ''}${q.kills
```
New:
```js
<span>${esc(q.name)} (${esc(WHO[q.own] || q.own)}${q.sort ? `, ${esc(q.sort)}` : ''}${q.size === 3 ? ', Sovereign' : ''}${q.kills
```

### `previews/westerlund/game.js`
Why: the class as the second line under the name of the ship in front of you.
Old:
```js
if (m.meet) { const q = m.meet; return `<div class="pan"><h3>${esc(q.name)}</h3>${this.who(q.f)}
```
New:
```js
if (m.meet) { const q = m.meet; return `<div class="pan"><h3>${esc(q.name)}</h3>${q.sort ? `<p class="o">${esc(q.sort)}</p>` : ''}${this.who(q.f)}
```

### `previews/westerlund/game.js`
Why: a place on the map says which ships were seen there last, and how old that is.
Old:
```js
${st ? `<p>${REL[st.rel]}</p>` : ''}${p?.front
```
New:
```js
${st ? `<p>${REL[st.rel]}</p>` : ''}${((l) => (l.length ? `<p>Seen here:</p>${l.slice(0, 5).map((s) => `<p style="opacity:${.4 + .6 * s.fade}">${esc(s.name)} (${esc(WHO[s.f] || s.f)}), ${s.age < 1 ? 'today' : `${many(s.age, 'day')} ago`}</p>`).join('')}${l.length > 5 ? `<p>And ${many(l.length - 5, 'more ship')}.</p>` : ''}` : ''))((v.log?.marks || []).filter((s) => s.at === id).sort((a, b) => a.age - b.age))}${p?.front
```

### `previews/westerlund/game-look.js`
Why: a mark for each ship at the last place where somebody saw it. It fades with its age. The ship can be somewhere else now.
Old:
```js
  const paint = () => {
    wipe(g); lab.begin();
```
New:
```js
  // ships that somebody saw: small open arrows in a row, at most 6 for a place, weaker when the news is older
  const seenAt = (ids, pos, up) => { const l = (o.view.log?.marks || []).filter((q) => ids.includes(q.at)).sort((a, b) => a.age - b.age).slice(0, 6); if (!l.length || !on(pos)) return; const x0 = X - (l.length - 1) * 9, y0 = Y - up; g.save(); g.lineWidth = 2; l.forEach((q, i) => { const x = x0 + i * 18; g.globalAlpha = .25 + .75 * q.fade; g.strokeStyle = tint(q.f); g.beginPath(); g.moveTo(x, y0 - 9); g.lineTo(x + 6, y0 + 6); g.lineTo(x, y0 + 2); g.lineTo(x - 6, y0 + 6); g.closePath(); g.stroke(); }); g.restore(); };
  const paint = () => {
    wipe(g); lab.begin();
```

### `previews/westerlund/game-look.js`
Why: the marks on the map of a field.
Old:
```js
id === me.at ? '#c5cdd2' : c?.[1] || ''); } }
```
New:
```js
id === me.at ? '#c5cdd2' : c?.[1] || ''); seenAt([id], hexPos(p.hex), Math.max(20, U * .5)); } }
```

### `previews/westerlund/game-look.js`
Why: the marks on the map of the star system, at the body.
Old:
```js
L.map(([, p]) => p.name).slice(0, 3).join(', '), 'sm ctr dim', '#97a2a9'); }
```
New:
```js
L.map(([, p]) => p.name).slice(0, 3).join(', '), 'sm ctr dim', '#97a2a9'); seenAt(L.map(([id]) => id), [x, z], 30 + wide(B) * .55); }
```

## B. True marks on the hull

A Reach ship shows its real kills, a ship of the Spacers Guild the ships it robbed. `join-ships.js` gives `kills`, `robbed` and `name` to each ship of a fight.

In a fight each ship has a model of its own (`hull()` in `show-damage-kit.js`), so two ships of one hull show different marks. The view before a fight shows a copy that shares its material with the kept model, but only one ship stands there, `marked()` paints or cleans it, and the model is cleaned when the view closes.

### `previews/westerlund/livery.js`
Why: one place that decides who shows marks. A model is used again for another ship, so a ship without marks is cleaned.
Old:
```js
// draft: the sheet of the proposal (draft.js).
```
New:
```js
// the marks of one ship of the world: real kills on a Reach ship, robbed ships on a ship of the Spacers Guild. No marks: the hull is clean. s: { name, kills, robbed }
export async function marked(G, [fleet, set, key], s) { const kills = fleet === 'mma' ? s?.kills || 0 : 0, raids = fleet === 'spc' ? s?.robbed || 0 : 0; if (!kills && !raids) { bare(G); return null; } return paintShip(G, { fleet, set, key, name: s.name, seed: hash(s.name || '') % 9973 + 1, kills, raids }); }
// draft: the sheet of the proposal (draft.js).
```

### `previews/westerlund/show-field.js`
Why: the paint in the fight. `place.ready[k]` is the ship, `place.ships[k]` only its hull.
Old:
```js
await this.film.ship(f, l, k); names[
```
New:
```js
const now = this.place.ready?.[this.film.ships.length], a = await this.film.ship(f, l, k); if (now) await marked(a.G, [f, l, k], now); names[
```

### `previews/westerlund/show-field.js`
Why: the import.
Old:
```js
import { Ghost } from './show-field-sight.js';
```
New:
```js
import { Ghost } from './show-field-sight.js';
import { marked } from './livery.js';
```

### `previews/westerlund/game-models.js`
Why: the view before a fight needs the model that it paints.
Old:
```js
info: u.info, name: u.name, u }; };
```
New:
```js
info: u.info, name: u.name, u, model: g }; };
```

### `previews/westerlund/game-look.js`
Why: the import.
Old:
```js
import { station } from './game-models.js';
```
New:
```js
import { station } from './game-models.js';
import { marked, bare } from './livery.js';
```

### `previews/westerlund/game-look.js`
Why: the kept model must not take the marks into another scene. A wreck in a fight can be a copy of the same model.
Old:
```js
dispose() { sky.free(); S.free(); } }; return api;
```
New:
```js
dispose() { if (o.ship && main[0]?.model) bare(main[0].model); sky.free(); S.free(); } }; return api;
```

### `previews/westerlund/game-look.js`
Why: the paint of the ship in front of you.
Old:
```js
if (o.ship) far = await put(o.ship, [.16, .02, -1.5], .75, .62);
```
New:
```js
if (o.ship) { far = await put(o.ship, [.16, .02, -1.5], .75, .62); if (main[0]?.model) await marked(main[0].model, o.ship, o.coat); }
```

### `previews/westerlund/game.js`
Why: the same: which ship it is.
Old:
```js
ship: m?.hull ? m.hull.split('-') : null };
```
New:
```js
ship: m?.hull ? m.hull.split('-') : null, coat: m ? { name: m.name, kills: m.kills, robbed: m.robbed } : null };
```

## Tests to add with the lines

- `game-panels.test.mjs`: a scene at a port of another faction, so that `buy` and `swap` stand on the page: `{ const g = port(1), w = g.w, at = Object.keys(w.places).find((k) => w.places[k].own === 'gfd' && w.places[k].kind === 'capital'); w.ships[w.me.ship].at = w.me.at = at; w.sys.log.know.jsn = { h: w.day + 1, d: w.day, from: 'a test' }; add('news at a port', g); }`
- `game.test.mjs` or a new file: `g.view().me.here.ships` has no two ships of one owner with one name, and no `Convoy`.
- `join-rescue.test.mjs` or a new file: after a rescue `w.ships[w.me.ship].name` is `called(w.seed, w.me.ship, w.me.faction)` and not `Second Shift`; the first ship still has that name.
- In the browser: dock, open News, hear the news, open a ship, open the map, choose its place, read its age.

## One small point from the second review (for wave 3)

- `join-yard.js`, the line that builds a ship (`name: d.name || 'New ship'`): a ship takes the name of its design, and the first design is named "Second Shift". Two builds of one design then give two living ships one name. When a living ship of the player has that name, take a name from `called()`.
