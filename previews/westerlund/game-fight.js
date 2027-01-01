// The fight of the sandbox world on the page: real ships of the world enter the one settled
// ag/combat engine (lock.js / lock-stage.js / lock-hud.js via war-play.js + lock-play.js),
// and return plain data for game-core.js fight.end.
import { result as baseResult } from './game-arena.js';
import { aftermath } from './adrift.js';
import { buildSandboxFight } from './war-play.js';
import { openLockPlay } from './lock-play.js';

export function result(b, setup, was) {
  aftermath(b, b.choice || [], { me: 0 });
  return baseResult(b, setup, was);
}

export function openSandboxFight(container, setup, { onEnd, onAuto = null, skipBrief = false } = {}) {
  const foes = setup.sides?.[1] || [];
  const ownName = setup.sides?.[0]?.[0]?.ship?.name || 'Your ship';
  const foeSummary = foes.length === 1
    ? `${foes[0].ship?.name || foes[0].id}`
    : `${foes.length} opposing ships`;
  const placeName = setup.field?.content?.name || setup.place || 'Sector';

  return openLockPlay(container, {
    title: `Engagement · ${foeSummary}`,
    subtitle: `${ownName} at ${placeName}. Pick four missiles or let your crew fight.`,
    leaveLabel: 'Break off and flee',
    returnLabel: 'Continue',
    autoLabel: 'Let crew fight (auto)',
    skipBrief,
    buildConfig: (kit) => buildSandboxFight(setup, { load: kit }),
    onDone: (res) => onEnd(res),
    ...(onAuto && { onAuto }),
  });
}

export async function fightView(ctx, setup, done) {
  void ctx;
  const host = document.createElement('div');
  const handle = openSandboxFight(host, setup, { onEnd: done });
  return {
    scene: null,
    el: host,
    isLockFight: true,
    step() {},
    dispose() { handle.dispose(); },
  };
}
