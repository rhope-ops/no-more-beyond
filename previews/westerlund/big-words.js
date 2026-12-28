// What people say in a battle (big-page.js): short, the way people talk, with who says it. One line at a time; a newer one that matters more takes its place.
//   line(e, war) → { who, text, side, weight } or null
const some = (l, n) => l[Math.abs(n) % l.length], short = (g) => g.name.replace(' group', '');
export function line(e, w) {
  const g = e.g != null ? w.group(e.g) : null, n = Math.floor(e.t * 7), own = g === w.mine;
  if (e.kind === 'told') return { who: short(g), text: e.with ? some(["We're with you.", 'Forming up on you.'], n) : some(['On our way.', 'Moving now.', 'Copy, coming round.'], n), side: 0, weight: 2 };
  if (e.kind === 'breaks') { if (own) return null; if (e.why === 'all') return null; return e.side ? { who: 'Watch officer', text: some([`${g.name} is running!`, `They're breaking. ${g.name} is done.`], n), side: 0, weight: 4 } : { who: short(g), text: some(["We can't hold them! We're getting out!", "That's it, we're pulling back!"], n), side: 1, weight: 6 }; }
  if (e.kind === 'gone' && !own) return e.side ? { who: 'Watch officer', text: `Nothing left of ${g.name}.`, side: 0, weight: 4 } : { who: 'Watch officer', text: `We've lost all of ${short(g)}.`, side: 1, weight: 7 };
  if (e.kind === 'surprise') { const a = w.group(e.by), b = w.group(e.at); if (b === w.mine) return { who: 'Watch officer', text: e.hidden ? 'They were in the dust! Contact!' : e.from === 'behind' ? "Contact, right behind us!" : 'Contact on our side!', side: 1, weight: 8 }; if (a === w.mine) return { who: 'Watch officer', text: e.from === 'behind' ? "They haven't seen us. Their engines are wide open." : 'We have their side. Go now!', side: 0, weight: 8 }; if (!b.side) return { who: short(b), text: e.hidden ? "They came out of the dust! We need help here!" : "They're behind us! Somebody get over here!", side: 1, weight: 5 }; return null; }
  if (e.kind === 'lost' && e.side === 0) { const s = w.ships[e.s], q = s.g; if (s === w.me) return null; return q === w.mine ? { who: 'Watch officer', text: `We lost the ${s.name}.`, side: 1, weight: 5 } : null; }
  if (e.kind === 'speaker') return { who: 'Watch officer', text: "The Speaker's ship is gone! They're running, all of them!", side: 0, weight: 9 };
  if (e.kind === 'yard') return e.on ? { who: 'The yard', text: "They're on top of us! Get here, now!", side: 1, weight: 9 } : { who: 'The yard', text: "They're off us. Thank you, Captain.", side: 0, weight: 5 };
  if (e.kind === 'clear' && !e.side && !own && w.t > 5) return { who: short(g), text: some(['This one is ours. Where do you want us?', "They're gone. Give us somewhere to be."], n), side: 0, weight: 4 };
  if (e.kind === 'goes' && g?.flag && !e.side) return null; if (e.kind === 'goes' && g?.flag && !w.saidFlag) { w.saidFlag = true; return { who: 'Watch officer', text: "The Speaker's ship is moving. If she goes, they all go.", side: 1, weight: 6 }; }
  if (e.kind === 'hides') return own ? { who: 'Watch officer', text: "We're dark. They'd have to fly into us to see us.", side: 0, weight: 5 } : null; return null;
}
export const ENDS = {
  speaker: ["They're running.", 'Their flagship is a wreck, and the rest of them want no part of this. The yard stands.'], theirs: ["They're running.", 'Too many of them are gone. The yard stands.'],
  flag: ["She's gone.", 'Your ship broke up, and the line went with her.'], line: ['The line broke.', "There aren't enough of us left to hold anything."], yard: ['The yard is theirs.', 'Nobody was there to stop them.'],
};
