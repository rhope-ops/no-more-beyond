// Combat: how a ship is hurt, how it dies, and from where the player sees it.
import * as M from './show-damage-modules.js';
import * as B from './show-damage-blasts.js';
import * as C from './show-damage-camera.js';

export const ELEMENTS = [
  { id: 'modules', group: 'combat', name: 'Module damage', brief: 'Damage is slow and physical: frames bend, air leaks, fires die, parts break off and the wreck stays. Each hull here runs the damage simulation, so two plays of the same film do not end the same way.', versions: {
    c1: ['Slow leak', 'One small hole. The air pushes the ship round for minutes.', M.slowLeak], l1: ['Broken back', 'Three slugs go through, and then the keel gives way.', M.brokenBack], a1: ['Taken', 'No flash and no debris. A piece of the ship is no longer there.', M.bite],
    c2: ['Arm’s length', 'You see the wound by lamp light, close enough to touch it.', M.closeUp], l2: ['Called shots', 'Each shot takes one named part, in the order that you chose.', M.calledShots],
    c3: ['The wreck stays', 'Minute 0, hour 9, day 40, year 3.', M.wreckStays], l3: ['Damage board', 'The ship above, and the same hull cells as its engineers see them.', M.damageBoard], a3: ['It closes', 'No human type. A slug cuts it in two. Threads grow out of both ends, and they pull it shut.', M.mends] } },
  { id: 'blasts', group: 'combat', name: 'Explosions', brief: 'Four sizes of event: one hole, a chain of sections, a reactor, and the rare breach of a Folder engine. The first three are fire, metal and light. The breach bends space, goes quiet and leaves something behind.', versions: {
    c1: ['One hole', 'Small hit. A slug goes in clean and takes the far side with it.', B.oneHole], l1: ['Magazines', 'Chain. The fire finds one magazine after the other, from bow to stern.', B.chain], a1: ['The hole', 'Breach. The view bends, sound and motion stop, and a hole stays.', B.hole],
    c2: ['Far light', 'Reactor, far away. First the light on your own hull, later the metal.', B.farLight], l2: ['The heart goes', 'Reactor, close. It glows through the frames, then a wave of gas breaks each part that it touches.', B.reactor], a2: ['Another sky', 'Breach. It opens on a different sky, and something comes through.', B.otherSky],
    c3: ['Lights out', 'Reactor. The power dies from stern to bow. Then one white point, and a chain that leaves nothing of the ship.', B.goesDark], l3: ['In the line', 'Chain. The bow of the dead ship falls into the next one.', B.inTheLine] } },
  { id: 'camera', group: 'combat', name: 'Combat camera', brief: 'The same planned exchange, filmed from eight places: a beam breaks the shield, three missiles take the side guns, the enemy answers, and a railgun goes through the hull. Pilot and module numbers set the order. All numbers are samples.', versions: {
    c1: ['Hull camera', 'Bolted to your own hull. The enemy is a small light.', C.bolted], l1: ['Order of fire', 'Each line of the plan gets its own shot.', C.order], a1: ['Their eyes', 'It sees heat through your hull: each small light is a person. Its own ship has none.', C.theirEyes],
    c2: ['Long lens', 'Somebody watches from 30 km away.', C.longLens], l2: ['One move', 'No cut: along the hull, with the beam, round the enemy.', C.oneMove], a2: ['On the wreck', 'The camera sits on the part that breaks off.', C.wreckEye],
    c3: ['Bridge window', 'You stay in your seat and look through the glass.', C.bridge], l3: ['From the plan', 'The camera goes down along the line that you drew, and the plan shows the result.', C.fromChart] } },
];
