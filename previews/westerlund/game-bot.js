// A simple player for the tests: it trades, flies, meets, fights, waits in the pod, repairs. It uses only acts and view(), as the screen does. No drawing
//   play(g, days, { r, fight })   until that day. Gives { trips, trades, meets, fights, pods, stuck }
const s0 = (v) => v.me.ship && v.me.at;
export function play(g, until, { r, fight = null } = {}) {
  const n = { trips: 0, trades: 0, meets: 0, fights: 0, won: 0, pods: 0, stuck: 0, work: 0, tows: 0, idle: 0, finds: 0, gates: 0, revolts: 0, talks: 0, contacts: 0 }; let same = 0, last = '';
  while (g.w.day < until) {
    const v = g.view(), key = `${g.w.day}|${v.me.credits}|${v.me.at}`; if (key === last) { if (++same > 12) { n.stuck++; return n; } } else { same = 0; last = key; }
    if (v.fight) { n.fights++; const won = fight ? fight(g) : r() < .4 ? 0 : r() < .5 ? null : 1; if (won !== undefined && typeof won !== 'object') { const [a, b] = v.fight.sides.map((l) => l[0]); g.end({ won, lost: won === 0 ? [b] : won === 1 ? [a] : [], hurt: won === 1 ? {} : { [a]: .1 + .3 * r() }, fled: [] }); if (won === 0) n.won++; } else if (won) g.end(won); continue; }
    if (v.rescue.call) { n.pods++; g.act('rescue', 'wait'); continue; }
    if (v.crew?.revolt) { n.revolts++; const l = ['talk', 'pay', 'fight'].filter((how) => how !== 'talk' || v.crew.revolt.chance > 0); if (!g.act('crew', 'answer', { how: l[Math.floor(r() * l.length)] }).ok) g.act('crew', 'answer', { how: r() < .5 ? 'fight' : 'give' }); continue; }
    if (v.crew?.secrets) { const Q = v.crew.secrets; if (g.act('crew', 'hush', { f: Q.f, items: Q.items.map((q) => q.id), how: r() < .5 ? 'keep' : 'tell' }).ok) continue; }
    if (v.life?.ask) { n.contacts++; const l = v.life.ask.choices.filter((q) => q.ok), xeno = /unreadable|distortion/i.test(v.life.ask.looks || ''), pick = (xeno && l.find((q) => q.do === 'hide' || q.do === 'round')) || l[Math.floor(r() * l.length)]; if (pick && g.act('life', 'choose', { do: pick.do }).ok) continue; }
    if (v.pirates?.talk) { n.talks++; const l = v.pirates.talk.answers.filter((q) => q.ok), q = l[Math.floor(r() * l.length)]; if (q && g.act('pirates', 'answer', { do: q.do, ...(q.claim && { claim: q.claim }) }).ok) continue; }
    if (v.me.meet) { n.meets++; const m = v.me.meet; if (m.f === 'xft') { if (!g.act('me', 'leave').ok) g.act('me', 'fight'); } else if (!m.foe) g.act('me', 'talk'); else if (m.size > 0 || r() < .4) { if (!g.act('me', 'leave').ok) g.act('me', 'fight'); } else g.act('me', 'fight'); continue; }
    if (v.me.find && !v.me.meet && s0(v) && r() < .8) { const a = g.act('me', v.me.find.act); if (a.ok) { n.finds++; continue; } }
    if (v.me.gate && v.me.at) { n.gates++; const how = ['pay', 'slip', 'ask', 'join'][Math.floor(r() * 4)]; g.act('me', 'gate', { how }); continue; }
    if (v.me.trip) { g.act('me', 'on'); continue; }
    const s = v.me.ship, G = v.trade.goods; if (G) {
      for (const g0 of Object.keys(s.hold)) if (g0 !== 'nevenite') { const q = G.find((k) => k.id === g0); if (!q) continue; if (q.price > q.usual * .75 || r() < .3) { if (g.act('trade', 'sell', { good: g0, kg: 1e9 }).ok) n.trades++; } } if (s.wear > .15) g.act('me', 'repair'); if (v.supply?.stores?.some((q) => q.share < .75)) g.act('supply', 'fill'); if (v.rescue.debt && v.me.credits > 60000) g.act('rescue', 'repay', { credits: v.me.credits - 40000 });
      if ((s.hold.nevenite || 0) < s.tank * .7) g.act('trade', 'buy', { good: 'nevenite', kg: s.tank * .75 - (s.hold.nevenite || 0) }); const b = G.filter((k) => k.id !== 'nevenite' && k.stock > 1e6).sort((a, c) => a.price / a.usual - c.price / c.usual)[0]; if (b && g.view().me.credits > 8000 && g.act('trade', 'buy', { good: b.id, kg: Math.min(1e5 + 2e5 * r(), (g.view().me.credits - 6000) / b.price * 1000) }).ok) n.trades++; }
    if (v.me.credits < 4000 && r() < .8 && g.act('me', 'work').ok) { n.work++; continue; }
    const w = Object.entries(g.view().me.ways || {}).filter(([p, q]) => q.can && v.map.places[p]?.kind !== 'gate' && (v.map.places[p] ? v.map.places[p].own && (v.map.places[p].own === 'free' ? r() < .3 : v.me.standing[v.map.places[p].own].rel !== 'war') || r() < .05 : r() < .1)); if (w.length) { const [to] = w[Math.floor(r() * w.length)]; if (g.act('me', 'go', { to, toll: r() < .5 }).ok) { n.trips++; continue; } } if (r() < .3 && v.me.at) { const fs = Object.keys(v.map.bodies), F = g.ask('map', 'field', { f: r() < .5 && v.me.hex && !v.me.hex.includes('.o:') ? v.me.hex.split(':')[0] : fs[Math.floor(r() * fs.length)] }).hexes, q = F[Math.floor(r() * F.length)]; if (q && g.act('me', 'go', { to: q[0] }).ok) { n.trips++; continue; } } if (g.act('me', 'work').ok) { n.work++; continue; } if (g.act('rescue', 'tow').ok) { n.tows++; continue; } g.act('me', 'wait', { days: 5 }); n.idle++;
  } return n;
}
