// The world behind a small list of commands. It runs in a worker (game-worker.js), or in the page where a worker is not possible (game-host.js). Plain data in, plain data out
import { create, open } from './game-systems.js';
import { fighter } from './play-world.js';
import { screenOf } from './join-yard.js';
import { skyAt } from './sky-of.js';
import { hexAt, isHex } from './game-hex.js';
// a fight also gets the sky of its hex, as plain data (sky-of.js). It is not in the saved game, because the seed makes it again
export const withSky = (w, s) => { const k = s.field?.content?.sight?.here.key ?? (s.place && hexAt(w, s.place)); return k && isHex(k) && s.field ? { ...s, field: { ...s.field, content: { ...s.field.content, view: skyAt(w, k, { from: k }) } } } : s; };
let g = null, news = [];
// what everybody in the system hears about: who took what, and what the factions think of the player. Fights far away stay out of it
const LOUD = new Set(['place.taken', 'place.lost', 'thieves', 'visit', 'rescued', 'learned', 'treaty', 'leader.new', 'quest.done', 'crew.mood', 'deed', 'escort.left', 'escort.stays']);
const hear = () => { g.hear = (e) => { if (LOUD.has(e.kind)) news.push(e); }; }, state = () => { const n = news.slice(-40); news = []; return { view: g.view(), news: n }; };
const DO = {
  new: ({ seed, bg = null, family = null, sandbox = true, save = null }) => { g = create({ seed }); news = []; hear(); const a = bg ? g.act('story', 'begin', { bg, ...(family && { family }), ...(save && { save }), sandbox }) : null; return a ? { a, ...state() } : state(); },
  load: ({ text }) => { g = open(text); news = []; hear(); return state(); },
  save: () => g.save(), view: () => state(), ask: ({ id, what, q }) => g.ask(id, what, q),
  act: ({ id, name, o }) => { const a = g.act(id, name, o); return { a, ...state() }; },
  hub: () => { const v = g.view(), id = v.hub?.ship?.id; return { ...state(), hub: v.hub, people: v.crew?.crew?.people || null, screen: id && g.w.ships[id] ? screenOf(g.w.ships[id]) : null }; },
  setup: () => { const s = g.setup((q) => fighter(q)); return s && withSky(g.w, s); }, auto: () => { const a = g.auto(); return { a, ...state() }; }, end: ({ o }) => { const a = g.end(o); return { a, ...state() }; },
};
export const serve = (cmd, args = {}) => { if (!g && cmd !== 'new' && cmd !== 'load') throw new Error('No game is open.'); return DO[cmd](args); };
