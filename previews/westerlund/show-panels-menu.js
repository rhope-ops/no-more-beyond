// The words of the main menus: four choices (continue, new game, background and crew, settings). The nine pictures are in show-panels-menu-sky.js.
import { btn } from './show-panels-kit.js';
import { skyMenus } from './show-panels-menu-sky.js';
const BACK = [
  { name: 'Clan trader', side: 'Spacers Guild', text: 'You were born between two stations and have never walked on a world.', ship: 'Fair Share, 157 m trader', crew: 'Five crew, all family', money: '12,000 credits' },
  { name: 'Company contractor', side: 'No More Beyond Corp.', text: 'You fly their ship, and they own most of what you find.', ship: 'Due Diligence, 105 m picket', crew: 'Two crew', money: '4,000 credits of debt' },
  { name: 'Fleet veteran', side: 'Extrasolar Union', text: 'You commanded a patrol ship. You know what a battle costs.', ship: 'Common Watch, 209 m patrol ship', crew: 'Three old shipmates', money: '6,500 credits' },
  { name: 'Envoy', side: 'Jovian Systems Navy', text: 'You carried messages between enemies. Both sides remember you.', ship: 'Aitne, 144 m scout', crew: 'Four crew and one spy', money: '9,000 credits' },
  { name: 'Exile', side: 'Golden Federation', text: 'You had a great name and a great house. You still have the name.', ship: 'Colour Party, patrol frigate', crew: 'Two servants', money: '20,000 credits' },
  { name: 'Runaway', side: 'Perdition’s Reach', text: 'You lived with people who wanted to become something else. You left in time.', ship: 'First Impression, 161 m corvette', crew: 'Nobody', money: '300 credits' },
];
const SETS = [['sound', 'Sound', ['Off', 'Low', 'Normal', 'Loud']], ['text', 'Text size', ['Normal', 'Large', 'Largest']], ['stop', 'Fights stop for orders', ['Always', 'Only when hit', 'Never']], ['move', 'Camera movement', ['Full', 'Less', 'None']]];
const ITEMS = [['go', 'Continue'], ['new', 'New game'], ['crew', 'Background and crew'], ['set', 'Settings']];
const items = (s, names = {}) => ITEMS.map(([k, t]) => btn(`at:${k}`, names[k] || t, `i-${k}`, s.at === k)).join('');
const people = (s) => `<div class="ppl">${BACK.map((b, i) => btn(`bg:${i}`, b.name, '', s.bg === i)).join('')}</div>`, who = (b) => `<div class="who"><p>${b.text}</p><p>${b.side.replace(/\.$/, '')}. ${b.ship}. ${b.crew}. ${b.money}.</p></div>`;
const more = (s, w = {}) => { const b = BACK[s.bg]; return s.msg ? `<div class="more"><p>${s.msg}</p>${btn('at:' + s.at, 'Back', 'ln')}</div>` : { go: `<div class="more"><p>Day 212. Docked at Europa Gate. Three crew, hull at 71%, fuel for nine days.</p>${btn('begin', w.go || 'Go on', 'go')}</div>`, new: `<div class="more"><p>You are a ${b.name.toLowerCase()}. ${b.ship}, ${b.crew.toLowerCase()}, ${b.money}.</p>${btn('begin', w.new || 'Begin', 'go')}${btn('at:crew', 'Change who you are', 'ln')}</div>`,
  crew: `<div class="more">${people(s)}${who(b)}</div>`, set: `<div class="more">${SETS.map(([k, t, l]) => `<div class="opt"><span>${t}</span><div>${l.map((v) => btn(`${k}:${v}`, v, '', s.set[k] === v)).join('')}</div></div>`).join('')}</div>` }[s.at]; };
// nine menus in photoreal places
export const MENU = skyMenus({ BACK, ITEMS, items, more });
