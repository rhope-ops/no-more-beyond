// Six directions for the new alien faction, which hears its own thoughts from mind to mind. Work order: docs/tasks/westerlund-mines-and-minds.md
import { A } from './show-minds-a.js';
import { B } from './show-minds-b.js';
export const minds = { id: 'minds', group: 'world', name: 'New alien faction', brief: 'Six directions. They think together, without words. Their ships are built round the place where the minds are, and people can beat them.', dirs: { c: 'One hall', l: 'More than one body', a: 'Streets and stone' }, versions: { ...A, ...B } };
