import { describe, it, expect } from 'vitest';
import { AudioService } from '../../src/services/AudioService';

class FakeParam {
  events: [string, number, number][] = [];
  value = 0;
  setValueAtTime(v: number, t: number) { this.events.push(['set', v, t]); return this; }
  linearRampToValueAtTime(v: number, t: number) { this.events.push(['lin', v, t]); return this; }
  exponentialRampToValueAtTime(v: number, t: number) { this.events.push(['exp', v, t]); return this; }
  cancelScheduledValues() { return this; }
}
class FakeNode { connect(n: unknown) { return n; } disconnect() {} }
class FakeOsc extends FakeNode { type = 'sine'; frequency = new FakeParam(); start() {} stop() {} }
class FakeGain extends FakeNode { gain = new FakeParam(); }
class FakeCtx {
  state = 'suspended'; currentTime = 0; destination = new FakeNode();
  oscs: FakeOsc[] = []; gains: FakeGain[] = [];
  createOscillator() { const o = new FakeOsc(); this.oscs.push(o); return o; }
  createGain() { const g = new FakeGain(); this.gains.push(g); return g; }
  async resume() { this.state = 'running'; }
}

const make = () => { const ctx = new FakeCtx(); return { ctx, audio: new AudioService(() => ctx as unknown as AudioContext) }; };
const peak = (g: FakeGain) => Math.max(0, ...g.gain.events.map(e => e[1]));

describe('AudioService', () => {
  it('does nothing when sound is disabled', async () => {
    const { ctx, audio } = make();
    await audio.unlock(); audio.setEnabled(false, false);
    audio.play('chime');
    expect(ctx.oscs).toHaveLength(0);
  });
  it('is a no-op without an AudioContext', async () => {
    const a = new AudioService(() => null);
    await a.unlock();
    expect(() => a.play('bump')).not.toThrow();
  });
  it('plays gently: peak gain ≤ 0.15, soft attack ≥ 20 ms, only sine/triangle', async () => {
    const { ctx, audio } = make();
    await audio.unlock(); audio.setEnabled(true, false);
    for (const n of ['chime', 'bump', 'arrive', 'unlock', 'tap'] as const) audio.play(n);
    expect(ctx.oscs.length).toBeGreaterThan(0);
    for (const g of ctx.gains.slice(1)) {
      expect(peak(g)).toBeLessThanOrEqual(0.15);
      const firstRamp = g.gain.events.find(e => e[0] === 'lin');
      const start = g.gain.events[0]![2];
      expect(firstRamp![2] - start).toBeGreaterThanOrEqual(0.02);
    }
    expect(ctx.oscs.every(o => o.type === 'sine' || o.type === 'triangle')).toBe(true);
  });
  it('does not play before unlock', () => {
    const { ctx, audio } = make();
    audio.play('chime');
    expect(ctx.oscs).toHaveLength(0);
  });
  it('music stays very quiet and stops', async () => {
    const { ctx, audio } = make();
    await audio.unlock(); audio.setEnabled(true, true);
    audio.startMusic(); audio.tickMusic(2);
    const musicGains = ctx.gains.slice(1);
    expect(musicGains.length).toBeGreaterThan(0);
    for (const g of musicGains) expect(peak(g)).toBeLessThanOrEqual(0.05);
    audio.stopMusic(); const n = ctx.oscs.length; audio.tickMusic(2);
    expect(ctx.oscs.length).toBe(n);
  });
});
