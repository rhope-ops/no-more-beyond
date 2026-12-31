// Combat films for the show room: guns and lasers, missiles, shields, scale shields, weapons that disable, hold or break, the heat lance. Nine versions of each. See show-weapons-kit.js for the tools
import { guns } from './show-weapons-guns9.js';
import { missiles } from './show-weapons-missiles.js';
import { shields } from './show-weapons-shields.js';
import { rocks, scales } from './show-xeno-scales.js';
import { disable } from './show-arms-disable.js';
import { gravity } from './show-xeno-gravity.js';
import { board } from './show-arms-board.js';
import { raid } from './show-arms-raid.js';
import { hold } from './show-arms-hold.js';
import { smash } from './show-arms-break.js';
import { heat } from './show-arms-heat.js';
import { reach } from './show-arms-reach.js';
import { emAttack } from './show-weapons-em.js';
import { field } from './show-field.js';
import { mines } from './show-mines.js';
import { strike } from './show-mines-strike.js';
import { anchors } from './show-anchors.js';
import { neven } from './show-neven.js';
import { surge } from './show-surge.js';
import { minds } from './show-minds.js';
import { vanguard, vanguardOld } from './show-vanguard.js';
export const ELEMENTS = [
  field,
  { id: 'guns', group: 'combat', name: 'Guns and lasers', brief: 'A railgun shot and a thin beam in every film. Human weapons are real: a short flash, a long wait, metal that comes off. Alien weapons are not.', versions: guns },
  { id: 'missiles', group: 'combat', name: 'Missiles', brief: 'Every missile has a burn, a dark flight and a last turn. The other ship shoots back at it.', versions: missiles },
  { id: 'shields', group: 'combat', name: 'Shields', brief: 'You see a shield only where something touches it, and only for a moment. The rest of the time you see the ship.', versions: shields },
  scales,
  gravity,
  disable,
  { id: 'pulse', group: 'combat', name: 'Electric attack', brief: 'One more way to stop a ship and keep it whole. Pulses close a field round the other ship, and its machines sleep.', versions: { c1: emAttack } },
  hold,
  smash,
  heat,
  board,
  raid,
  reach,
  mines,
  strike,
  anchors,
  neven,
  surge,
  minds, vanguard, vanguardOld, rocks,
];
