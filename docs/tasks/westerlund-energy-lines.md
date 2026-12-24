# Westerlund: lines for the heavy energy weapons

`battle.js`, `melee.js` and `field-battle.js` need no change:

- The picture (`fx-live.js`, `show-field-kit.js`) reads `p.lit`, `p.litOn`, `p.lock` and the log. It draws the battles of many ships too, two heavy shots at a time.
- Do not add an event or a field to the log for this. The fights stored for `melee.test.mjs` hold the log word for word, so the test fails. This was tried.

Only the sound of the fight needs lines, all in `sound-fight.js`. They read the log as it is.

- Source of each Old text: `origin/ag/westerlund-3` at `8e652a9d`. Each Old text is there exactly one time.
- Put the sounds `surge-*` into the sound pack first. Without them the fight makes no fault, but these sounds are silent.
- Test after the change: `node --test previews/westerlund/game-sound.test.mjs`.

## 1. `previews/westerlund/sound-fight.js`

The shortest pause of the new sounds.

Old:
```js
const REST = { rail: .5,
```
New:
```js
const REST = { 'surge-fire': 3, 'surge-fire2': 3, 'surge-bite': 2, 'surge-strain2': 2, 'surge-cool': 5, rail: .5,
```

## 2. `previews/westerlund/sound-fight.js`

The new sounds are loaded before the fight.

Old:
```js
static names = ['rail', 'launch',
```
New:
```js
static names = ['surge-strain2', 'surge-fire', 'surge-fire2', 'surge-bite', 'surge-cool', 'rail', 'launch',
```

## 3. `previews/westerlund/sound-fight.js`

The ear remembers which heavy guns are lit, because the log does not name the kind of a gun that goes dark.

Old:
```js
this.last = new Map(); this.clock = clock; }
```
New:
```js
this.last = new Map(); this.arms = new Map(); this.clock = clock; }
```

## 4. `previews/westerlund/sound-fight.js`

A part that a lance cuts off gets the bite.

Old:
```js
    else if (e.kind === 'lost') say(
```
New:
```js
    else if (e.kind === 'lost' && this.arms.get(e.cause) === 'lance') say('surge-bite', .9 * near, pan);
    else if (e.kind === 'lost') say(
```

## 5. `previews/westerlund/sound-fight.js`

A lance or a particle beam gets the heavy sound under the sound of its faction, and its metal cools when it goes dark. The order to fire a particle beam starts the strain, if no such beam is lit: the crew needs about one second to aim.

Old:
```js
    else if (e.kind === 'beam' && e.on) gun(
```
New:
```js
    else if (e.kind === 'order' && e.do === 'fire' && e.arm === 'beam') { if (mine && !e.failed && ![...this.arms].some(([k, a]) => a === 'beam' && k.startsWith('0:'))) say('surge-strain2', .6, pan); }
    else if (e.kind === 'beam' && !e.on) { if (this.arms.delete(`${e.side}:${e.gun}`)) say('surge-cool', .4 * near, pan); }
    else if (e.kind === 'beam' && (e.arm === 'lance' || e.arm === 'beam')) { this.arms.set(`${e.side}:${e.gun}`, e.arm); say(e.arm === 'lance' ? 'surge-fire' : 'surge-fire2', .8 * near, pan); gun('beam', BEAM[e.arm]); }
    else if (e.kind === 'beam' && e.on) gun(
```
