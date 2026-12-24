// The system map: one sample system, seen in nine ways. On all of them you travel (show-charts-map-trips.js, show-charts-map-ways.js).
import { TRIPS } from './show-charts-map-trips.js';
import { WAYS } from './show-charts-map-ways.js';
export const MAP = { id: 'map', group: 'world', name: 'System map', brief: 'Nine maps of one star system. All of them work in the same way: you are at the white arrow. The number under a name is what it costs to go there, red words are danger, and a dim place is too far. Choose a place, then press Go. All numbers are samples.', versions: Object.fromEntries(['c1', 'l1', 'a1', 'c2', 'l2', 'a2', 'c3', 'l3', 'a3'].map((k) => [k, { ...WAYS, ...TRIPS }[k]])) };
