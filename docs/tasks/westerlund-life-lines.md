# Signs of life: the line for the page (row 23)

Everything of row 23 works without this. The page asks the question of a sign with the words for a ship on the way ("Your sensors see something", buttons "Look at it", "Watch it", "Call them", "Fly on"). At a dock these words are wrong. The old text is from `origin/ag/westerlund-3` (`25a27ce6`).

## 1. `game-panels.js`, `asked(v)`: words for a sign

`view.life.ask.sign` is the kind of sign. It is not there for a ship on the way.

Old, two places in the same line:

```
follow: 'Follow them' }; return `<h3>${esc(q.foe ? 'Danger' : 'Your sensors see something')}</h3>
```

New:

```
follow: 'Follow them', ...(q.sign && { on: 'Leave it', aside: 'Fly there', wait: 'Listen', call: 'Fly out' }) }; return `<h3>${esc(q.foe ? 'Danger' : q.sign ? 'News at the dock' : 'Your sensors see something')}</h3>
```

**Test** (for `game-panels.test.mjs`; red without the line; `asked` must be in its imports from `game-panels.js`):

```
test('the question of a sign at a dock has the words of a dock, the question on the way keeps its own', () => {
  const ask = (sign) => asked({ life: { ask: { id: 'a', looks: 'smoke over a place', d: null, foe: false, choices: [{ do: 'aside', ok: true, say: 'x', days: 2 }, { do: 'wait', ok: true, say: 'x' }, { do: 'on', ok: true, say: 'x' }], ...(sign && { sign }) } } });
  for (const t of ['News at the dock', 'Fly there', 'Listen', 'Leave it']) assert.ok(ask('raid').includes(t), t);
  for (const t of ['Your sensors see something', 'Look at it', 'Watch it', 'Fly on']) assert.ok(ask().includes(t), t);
});
```

## Later, no line yet

- `game-me.js`: a way that begins with `contact.aside` takes no nevenite from the player's other ships. So a sign offers "Fly there" only when no other own ship is with the player. Without them it takes the nevenite from the hold itself.
