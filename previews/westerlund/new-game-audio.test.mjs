// Tests for Deep Transit start-screen music controller (new-game-audio.js):
// plays song-the-long-way-down.mp3 on name/self, fades smoothly to 0 when the bay opens (job), and fades back in on Back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { StartAudio, TRACK, LEVEL, FADE_IN, FADE_OUT } from './new-game-audio.js';

function fakeCtx() {
  const ramps = [];
  let t = 10;
  return {
    ramps,
    get currentTime() { return t; },
    set currentTime(v) { t = v; },
    state: 'running',
    destination: {},
    resume() { return Promise.resolve(); },
    createGain() {
      const g = {
        value: 0,
        cancelScheduledValues(at) { ramps.push(['cancel', at]); },
        setValueAtTime(v, at) { g.value = v; ramps.push(['set', v, at]); },
        linearRampToValueAtTime(v, at) { ramps.push(['ramp', v, at]); },
      };
      return { gain: g, connect(to) { return to; } };
    },
    createMediaElementSource() { return { connect(to) { return to; } }; },
    createBiquadFilter() { return { type: '', frequency: { value: 0 }, connect(to) { return to; } }; },
    createOscillator() { return { type: '', frequency: { value: 0 }, detune: { value: 0 }, connect() {}, start() {} }; },
  };
}

test('Deep Transit plays on name/self, fades smoothly when the bay opens, and returns on Back', () => {
  const orig = globalThis.AudioContext;
  const ctx = fakeCtx();
  let played = 0, paused = 0, loadedSrc = '';
  globalThis.AudioContext = function () { return ctx; };
  try {
    const a = new StartAudio({
      make(src) {
        loadedSrc = src;
        return { play() { played++; return Promise.resolve(); }, pause() { paused++; }, onerror: null };
      },
    });
    assert.equal(a.wants('name'), true);
    assert.equal(a.wants('self'), true);
    assert.equal(a.wants('job'), false);

    a.unlock();
    assert.equal(loadedSrc, TRACK);
    assert.equal(played, 1);
    assert.equal(a.state().target, LEVEL);
    assert.ok(ctx.ramps.some(([k, v, at]) => k === 'ramp' && v === LEVEL && Math.abs(at - (10 + FADE_IN)) < 1e-6));

    // Advance to self: stays playing without restarting
    ctx.currentTime = 15;
    a.setStep('self');
    assert.equal(played, 1);
    assert.equal(a.state().target, LEVEL);

    // Bay opens (job): fades smoothly to 0 over FADE_OUT seconds
    ctx.currentTime = 20;
    a.setStep('job');
    assert.equal(a.state().target, 0);
    assert.ok(ctx.ramps.some(([k, v, at]) => k === 'ramp' && v === 0 && Math.abs(at - (20 + FADE_OUT)) < 1e-6));
    assert.ok(a.level(21.5) > 0.2 && a.level(21.5) < LEVEL, 'mid-fade is smooth');
    assert.equal(a.level(24), 0);

    // Back to self: fades smoothly back in
    ctx.currentTime = 25;
    a.setStep('self');
    assert.equal(a.state().target, LEVEL);
    assert.equal(played, 2);

    // Mute silences cleanly
    ctx.currentTime = 28;
    a.setMuted(true);
    assert.equal(a.state().target, 0);
    clearTimeout(a.stopTimer);
    void paused;
  } finally {
    globalThis.AudioContext = orig;
  }
});
