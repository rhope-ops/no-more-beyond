// Screen 1, the title. The number makes the world: the same number gives the same world (the seed of game.js)
import { Kit, esc, num, date } from './screens-kit.js';
import { game, fresh } from './screens-world.js';
export default function (el) {
  const v = game().view(), k = new Kit(el, 'title', draw, () => {}); k.el.addEventListener('input', (e) => { if (e.target.matches('.seed')) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); fresh.seed = e.target.value; } }); return () => k.close();
  function draw(k) {
    k.html(`<div class="titlep"><div class="veil"></div><header><h1>Westerlund</h1><p class="lead">One star system, nine powers at war, one small ship.</p></header>
      <nav aria-label="Start"><button data-do="to|hub" data-over="on"><b>Continue</b><span class="s">${esc(v.me.ship.name)}, ${esc(v.map.places[v.me.at].name)}, day ${date(v.day)}, ${num(v.me.credits)} credits</span></button><button data-do="to|begin" data-over="new"><b>New game</b></button><button data-do="to|saves" data-over="old"><b>Saved games and settings</b></button></nav>
      <p class="world"><label>Number of the world <input class="seed" inputmode="numeric" placeholder="any" value="${esc(fresh.seed)}" data-key="seed"></label></p>
      <span class="lb own" data-pin="ship" data-must data-tie="on"><b>${esc(v.me.ship.name)}</b></span></div>`);
    k.wall('nav'); k.wall('header'); const a = k.p(k.at('nose')), b = k.p(k.at('tail')); for (let i = 0; i <= 6; i++) k.ball(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6, 34 * k.u); const m = k.p(k.at('ship')); k.pins = { ship: [m[0], m[1] + 52 * k.u, 6] };
  }
}
