# Westerlund: lines for the heavy energy weapons

The picture of the heavy light (`fx-live.js`, `show-field-kit.js`) needs no change in the rules. It reads `p.lit`, `p.litOn`, `p.lock` and the log. It also draws the battles of many ships, two heavy shots at a time.
These lines give the sound what it needs. They change no damage, no time and no dice.

- Source of each Old text: `origin/ag/westerlund-3` at `8e652a9d`. Each Old text is there exactly one time.
- `melee.js` and `field-battle.js`: no change. Both call `shine()` and `take()` of `battle.js`, so they get the new fields from there.
- Do the lines of `battle.js` first, then those of `sound-fight.js`. The sounds `surge-*` must be in the sound pack before the lines of `sound-fight.js` go on the page. Without them the fight makes no fault, but these sounds are silent.
- Tests after the change: `node --test previews/westerlund/`.

## 1. `previews/westerlund/battle.js`

The log says that a crew begins to aim a particle beam. The sound of the strain starts here.

Old:
```js
p.lock = t + WORK.lock / this.speed(S, p); p.aim = o.at;
```
New:
```js
{ p.lock = t + WORK.lock / this.speed(S, p); if (p.arm === 'beam' && this.record) this.tell('aim', S.k, { gun: p.i, arm: p.arm, until: p.lock }); } p.aim = o.at;
```

## 2. `previews/westerlund/battle.js`

The log says which ship a beam goes to. In a battle of many ships it is not always the same one.

Old:
```js
this.tell('beam', S.k, { gun: p.i, arm: p.arm, at, on: true });
```
New:
```js
this.tell('beam', S.k, { gun: p.i, arm: p.arm, at, to: F.k, on: true });
```

## 3. `previews/westerlund/battle.js`

The log says which kind of gun goes dark. The sound of the metal that cools starts here.

Old:
```js
this.tell('beam', S.k, { gun: p.i, on: false });
```
New:
```js
this.tell('beam', S.k, { gun: p.i, arm: p.arm, on: false });
```

## 4. `previews/westerlund/sound-fight.js`

The shortest pause of the new sounds.

Old:
```js
const REST = { rail: .5,
```
New:
```js
const REST = { 'surge-fire': 3, 'surge-fire2': 3, 'surge-bite': 2, 'surge-strain2': 2, 'surge-cool': 5, rail: .5,
```

## 5. `previews/westerlund/sound-fight.js`

The new sounds are loaded before the fight.

Old:
```js
static names = ['rail', 'launch',
```
New:
```js
static names = ['surge-strain2', 'surge-fire', 'surge-fire2', 'surge-bite', 'surge-cool', 'rail', 'launch',
```

## 6. `previews/westerlund/sound-fight.js`

A lance or a particle beam gets the heavy sound under the sound of its faction. A part that a lance cuts off gets the bite.

Old:
```js
    else if (e.kind === 'beam' && e.on) gun(
```
New:
```js
    else if (e.kind === 'aim') say('surge-strain2', .6 * near, pan);
    else if (e.kind === 'beam' && !e.on) { if (e.arm === 'lance' || e.arm === 'beam') say('surge-cool', .4 * near, pan); }
    else if (e.kind === 'beam' && e.on && (e.arm === 'lance' || e.arm === 'beam')) { say(e.arm === 'lance' ? 'surge-fire' : 'surge-fire2', .8 * near, pan); gun('beam', BEAM[e.arm]); }
    else if (e.kind === 'beam' && e.on) gun(
```
