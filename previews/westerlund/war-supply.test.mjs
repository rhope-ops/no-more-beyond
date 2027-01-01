// Tests for Part 3: food worlds, real food freighters, starvation, defection, refugees, and player relief runs.
// Run: node --test previews/westerlund/war-supply.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { FOOD, foodSpotMult, foodSaleMult, foodReserve } from './war-supply.js';

const days = (g, n) => {
  const to = g.w.day + n;
  while (g.w.day < to) {
    g.days(to - g.w.day);
    if (g.w.fight) g.end({ won: null });
  }
};

test('every faction has a loseable food world in its own reach and food flies on real freighters nearest-first', () => {
  const g = create({ seed: 1, guard: true });
  const w = g.w, tr = w.sys.trade;

  // Every faction in trade.fs has a food world owned by it at start;
  // non-exempt factions (all except spc, mma, uic) have a loseable non-capital food world
  const capExempt = new Set(['spc', 'mma', 'uic']);
  for (const f of tr.fs) {
    const fw = g.ask('trade', 'foodWorld', { f });
    assert.ok(fw && w.places[fw], `${f} has no food world`);
    assert.equal(w.places[fw].own, f, `${f} food world ${fw} is owned by ${w.places[fw].own}`);
    assert.ok(tr.src.some((q) => q.p === fw && q.g === 'food'), `${f} food world ${fw} has a food source`);
    if (!capExempt.has(f)) {
      assert.notEqual(fw, tr.home[f], `${f} food world ${fw} must be a loseable non-capital place`);
    }
  }

  // Test nearest-first delivery when supply is tight: two hungry stations at different distances from exu's food world, 1 freighter
  const exuFw = g.ask('trade', 'foodWorld', { f: 'exu' });
  const nearSite = Object.keys(w.places).find((p) => w.places[p].own === 'exu' && p !== exuFw && p !== tr.home.exu && w.places[p].kind !== 'gate');
  const farSite = Object.keys(w.places).find((p) => !w.places[p].own && w.places[p].system === 'y1' && w.places[p].kind === 'field');
  assert.ok(nearSite && farSite && nearSite !== exuFw);
  const gN = create({ seed: 1 });
  const wN = gN.w, xN = gN.x('test');
  // Keep exu capital well fed and exuFw stocked so nearest-first compares the two outlying stations cleanly
  xN.make(wN.sys.trade.home.exu, 'food', 2e7, 'test');
  xN.make(exuFw, 'food', 5e7, 'test');
  xN.give(farSite, 'exu');
  wN.sys.war.works[farSite] = { miners: 2, fort: 0, hp: 1, last: 0 };
  xN.use(nearSite, 'food', wN.places[nearSite].store.food || 0, 'test');
  if (wN.places[farSite].store.food) xN.use(farSite, 'food', wN.places[farSite].store.food, 'test');
  // Limit exu to 1 food freighter so nearest gets loaded first
  wN.sys.trade.food.ships.exu = wN.sys.trade.food.ships.exu.slice(0, 1);
  wN.sys.trade.food.next.exu = 9999;
  days(gN, 1);
  const firstTrip = gN.ask('trade', 'foodTraffic', {}).find((q) => q.own === 'exu' && !q.back);
  assert.ok(firstTrip, 'single exu food freighter should dispatch');
  const dNear = gN.ask('war', 'hops', { from: exuFw, to: nearSite });
  const dFar = gN.ask('war', 'hops', { from: exuFw, to: farSite });
  const dist = (a, b) => Math.hypot(wN.places[a].pos[0] - wN.places[b].pos[0], wN.places[a].pos[2] - wN.places[b].pos[2]);
  const nearestTarget = (dNear < dFar || (dNear === dFar && dist(exuFw, nearSite) < dist(exuFw, farSite))) ? nearSite : farSite;
  assert.equal(firstTrip.to, nearestTarget, 'nearest hungry port must get loaded first');

  // Run 30 days and observe real food freighters in transit
  let seenFoodTrip = 0;
  for (let d = 0; d < 30; d++) {
    days(g, 1);
    const ft = g.ask('trade', 'foodTraffic', {});
    seenFoodTrip += ft.filter((q) => q.good === 'food' && q.kg > 0).length;
  }
  assert.ok(seenFoodTrip > 5, `expected real food freighter trips, saw ${seenFoodTrip}`);
  assert.ok(g.balance() < 1e-9, `book balance drift ${g.balance()}`);

  // Save/load determinism mid-run
  const h = open(g.save());
  days(g, 10);
  days(h, 10);
  assert.equal(g.save(), h.save());
});

test('self-growing for Guild and large stations, hunger slows mining/repair, and 60-day starvation flips non-capitals only', () => {
  const g = create({ seed: 2 });
  const w = g.w, x = g.x('test'), tr = w.sys.trade, war = w.sys.war;

  // 1. Guild station and large station (miners + fort * 2 >= 5) self-grow 50%; small non-Guild station does not
  const mer = Object.keys(w.places).find((p) => w.places[p].name === 'Meridian');
  assert.ok(mer && w.places[mer].own === 'exu');
  war.works[mer].miners = 2; war.works[mer].fort = 0;
  assert.equal(g.ask('trade', 'placeFood', { at: mer }).selfGrow, false);
  war.works[mer].miners = 5;
  assert.equal(g.ask('trade', 'placeFood', { at: mer }).selfGrow, true);

  // Give spc a small outpost -> still self-grows because Guild
  const freeSite = Object.keys(w.places).find((p) => !w.places[p].own && w.places[p].kind === 'field');
  x.give(freeSite, 'spc');
  war.works[freeSite] = { miners: 2, fort: 0, hp: 1, last: 0 };
  assert.equal(g.ask('trade', 'placeFood', { at: freeSite }).selfGrow, true);

  // 2. Hunger (< 5 days) slows mining and repair
  const vane = Object.keys(w.places).find((p) => w.places[p].name === 'Vane');
  war.works[vane].miners = 3; war.works[vane].fort = 0; war.works[vane].hp = .6; war.works[vane].last = -10;
  x.make(vane, 'plate', 1e8, 'test');
  const pfFed = g.ask('trade', 'placeFood', { at: vane });
  assert.equal(pfFed.hungry, false);
  const gFed = open(g.save());
  const gHungry = open(g.save());
  // Drain Vane's food to 0 in gHungry
  gHungry.x('test').use(vane, 'food', gHungry.w.places[vane].store.food || 0, 'test');
  assert.equal(gHungry.ask('trade', 'placeFood', { at: vane }).hungry, true);
  const hpBefore = gHungry.w.sys.war.works[vane].hp;
  const plateFed0 = gFed.w.places[vane].store.plate;
  const plateHun0 = gHungry.w.places[vane].store.plate;
  days(gFed, 1);
  days(gHungry, 1);
  const dHpFed = gFed.w.sys.war.works[vane].hp - hpBefore;
  const dHpHun = gHungry.w.sys.war.works[vane].hp - hpBefore;
  assert.ok(dHpHun < dHpFed, `hungry repair (${dHpHun}) should be slower than fed (${dHpFed})`);
  assert.ok((gHungry.w.places[vane].store.plate - plateHun0) < (gFed.w.places[vane].store.plate - plateFed0), 'hungry mining should be slower');

  // 3. 60 days near empty flips non-capital to nearest feeder, never flips a capital
  const gFlip = create({ seed: 2 });
  const xF = gFlip.x('test');
  const exuCap = gFlip.w.sys.trade.home.exu;
  const exuFw = gFlip.ask('trade', 'foodWorld', { f: 'exu' });
  const starvStation = Object.keys(gFlip.w.places).find((p) => gFlip.w.places[p].own === 'exu' && p !== exuCap && p !== exuFw && gFlip.w.places[p].kind !== 'gate');
  assert.ok(starvStation, 'exu must have a non-capital, non-food-world station to test starvation flip');
  // Stop exu food freighters and keep Vane & exuCap near empty for 65 days
  gFlip.w.sys.trade.food.ships.exu = [];
  gFlip.w.sys.trade.food.next.exu = 9999;
  let flippedEvent = null;
  gFlip.hear = (e) => { if (e.kind === 'place.starved' && e.place === starvStation) flippedEvent = e; };
  for (let d = 0; d < 65; d++) {
    if (gFlip.w.places[starvStation].own === 'exu' && (gFlip.w.places[starvStation].store.food || 0) > 0) {
      xF.use(starvStation, 'food', gFlip.w.places[starvStation].store.food, 'blockade');
    }
    if ((gFlip.w.places[exuCap].store.food || 0) > 0) {
      xF.use(exuCap, 'food', gFlip.w.places[exuCap].store.food, 'blockade');
    }
    days(gFlip, 1);
  }
  assert.ok(flippedEvent, 'starved non-capital should flip after 60 days');
  assert.notEqual(gFlip.w.places[starvStation].own, 'exu');
  assert.equal(gFlip.w.places[exuCap].own, 'exu', 'capital must never flip from starvation');
});

test('destroyed station launches real refugee ships over days that eat, slow docks, still allow freighters to depart, and settle after ~90 days', () => {
  const g = create({ seed: 1 });
  const w = g.w, x = g.x('test');
  const vane = Object.keys(w.places).find((p) => w.places[p].name === 'Vane');
  assert.ok(vane && w.places[vane].own === 'exu');

  x.raze(vane, 'test raid');
  g.drain();

  let sawRefShip = false, sawArrived = false, departedWhileCrowded = false;
  g.hear = (e) => { if (e.kind === 'refugees.arrived' && e.from === vane) sawArrived = true; };
  let crowdedPort = null, maxDockSlow = 1;
  for (let d = 0; d < 30; d++) {
    days(g, 1);
    if (Object.values(w.ships).some((s) => s.tags?.includes('role:refugee'))) sawRefShip = true;
    for (const p in w.places) {
      const pf = g.ask('trade', 'placeFood', { at: p });
      if (pf && pf.refugees > 0 && w.sys.trade.food.places[p]?.refugees?.some((r) => r.from === vane)) {
        crowdedPort = p;
        maxDockSlow = Math.max(maxDockSlow, pf.dockSlow);
      }
    }
    if (crowdedPort) {
      const ft = g.ask('trade', 'foodTraffic', {});
      if (ft.some((q) => q.own === 'exu' && !q.back && q.kg > 0)) departedWhileCrowded = true;
    }
  }
  assert.ok(sawRefShip, 'destroyed station must launch real refugee ships');
  assert.ok(sawArrived && crowdedPort, 'refugees must arrive at nearest friendly place');
  assert.ok(maxDockSlow > 1.05, `refugees must crowd docks (dockSlow=${maxDockSlow})`);
  assert.ok(departedWhileCrowded, 'food freighters must still depart after loading delay at a refugee-crowded source');

  // After ~95 more days, Vane's refugee cohorts have all settled
  days(g, 95);
  const vaneLeft = (w.sys.trade.food.places[crowdedPort]?.refugees || []).filter((r) => r.from === vane);
  assert.equal(vaneLeft.length, 0, 'refugees from Vane should settle after ~90 days');
  assert.ok(g.balance() < 1e-9);
});

test('player food relief run pays ~4x falling per tonne, survival reserve blocks buying, and 600-day trader has no infinite loop', () => {
  const g = create({ seed: 1 });
  const w = g.w, x = g.x('test'), tr = w.sys.trade;
  const H = tr.home.exu;
  const mer = Object.keys(w.places).find((p) => w.places[p].name === 'Meridian');
  x.pay(null, 'me', 1e7, 'test');

  // 1. Starving port refuses to sell its survival food
  x.use(mer, 'food', w.places[mer].store.food || 0, 'test');
  w.ships[w.me.ship].at = mer; w.me.at = mer;
  const buyStarv = g.act('trade', 'buy', { good: 'food', kg: 1000 });
  assert.equal(buyStarv.ok, false);
  assert.match(buyStarv.why, /live on/);
  assert.ok(foodReserve(w, tr, mer) > 0);

  // 2. Selling food to starving port pays ~4x normal, falling per tonne, and split sales never beat lump sale
  const normalQuote = g.ask('trade', 'quote', { at: H, good: 'food', kg: -10000 });
  const starveQuote = g.ask('trade', 'quote', { at: mer, good: 'food', kg: -10000 });
  const ratio = starveQuote / normalQuote;
  assert.ok(ratio > 3.2 && ratio < 4.8, `expected ~4x normal payout, got ${ratio.toFixed(2)}x (${starveQuote} vs ${normalQuote})`);
  assert.ok(foodSpotMult(w, tr, mer) > 4.0);
  // First 20t pays more per kg than the next 20t
  const m1 = foodSaleMult(w, tr, mer, 2e4);
  const m2 = foodSaleMult(w, tr, mer, 8e4);
  assert.ok(m1 > m2, `price must fall with each tonne (${m1} > ${m2})`);

  // Split sale vs lump sale on starving port: splitting must never earn more
  const gA = open(g.save()), gB = open(g.save());
  gA.x('test').make(gA.w.me.ship, 'food', 6e4, 'test');
  gB.x('test').make(gB.w.me.ship, 'food', 6e4, 'test');
  const lump = gA.act('trade', 'sell', { good: 'food', kg: 6e4 });
  assert.ok(lump.ok);
  const h1 = gB.act('trade', 'sell', { good: 'food', kg: 3e4 });
  const h2 = gB.act('trade', 'sell', { good: 'food', kg: 3e4 });
  assert.ok(h1.ok && h2.ok);
  assert.ok(h1.credits + h2.credits <= lump.credits, `split (${h1.credits + h2.credits}) must not beat lump (${lump.credits})`);

  // 3. Careful trader over 600 days exploiting every food arbitrage & buy/sell loop cannot make endless money
  const gT = create({ seed: 3 });
  const wT = gT.w, xT = gT.x('test'), trT = wT.sys.trade;
  const startMoney = 5e5;
  xT.pay(null, 'me', startMoney - (wT.money.me || 0), 'test');
  // Test buy-sell loop at same port and cross-port across 600 days
  let deals = 0;
  for (let d = 0; d < 600; d++) {
    days(gT, 1);
    if (d % 5 !== 0) continue;
    if (wT.sys.me?.meet) wT.sys.me.meet = null;
    const ports = Object.keys(wT.places).filter((p) => {
      const own = wT.places[p].own;
      return own && trT.need[own] && wT.places[p].kind !== 'gate' && (wT.standing[['me', own].sort().join('|')] || 0) >= -10;
    });
    // Try buying at cheapest port with surplus and selling at best port
    let bestBuy = null, bestSell = null;
    for (const p of ports) {
      const qBuy = gT.ask('trade', 'quote', { at: p, good: 'food', kg: 20000 });
      const pf = gT.ask('trade', 'placeFood', { at: p });
      const res = foodReserve(wT, trT, p);
      if (qBuy != null && pf && pf.food > res + 40000 && (!bestBuy || qBuy < bestBuy.q)) bestBuy = { p, q: qBuy };
      const qSell = gT.ask('trade', 'quote', { at: p, good: 'food', kg: -20000 });
      if (qSell != null && (!bestSell || qSell > bestSell.q)) bestSell = { p, q: qSell };
    }
    if (bestBuy && bestSell && bestSell.q > bestBuy.q * 1.05) {
      wT.ships[wT.me.ship].at = bestBuy.p; wT.me.at = bestBuy.p;
      const b = gT.act('trade', 'buy', { good: 'food', kg: 20000 });
      if (b.ok && b.kg > 0) {
        wT.ships[wT.me.ship].at = bestSell.p; wT.me.at = bestSell.p;
        const s = gT.act('trade', 'sell', { good: 'food', kg: b.kg });
        if (s.ok) deals++;
      }
    }
  }
  const endMoney = wT.money.me;
  // Reasonable trading profit is fine; exponential/endless money (> 50x start) indicates a money pump
  assert.ok(endMoney < startMoney * 20, `careful 600d trader money grew suspiciously: ${startMoney} -> ${endMoney} (${deals} deals)`);
  assert.ok(gT.balance() < 1e-9);
});
