// The system map: one sample system, seen in nine ways. On all of them you travel (show-charts-map-trips.js, show-charts-map-ways.js).
import { TRIPS } from './show-charts-map-trips.js';
import { WAYS } from './show-charts-map-ways.js';
export const MAP = { id: 'map', group: 'world', name: 'System map', brief: 'Nine maps of one star system. All of them work in the same way: you are at the white arrow. Choose a place, look at the way and the number of jumps, then press Go. All numbers are samples.', versions: Object.fromEntries(['c1', 'l1', 'a1', 'c2', 'l2', 'a2', 'c3', 'l3', 'a3'].map((k) => [k, { ...WAYS, ...TRIPS }[k]])) };
