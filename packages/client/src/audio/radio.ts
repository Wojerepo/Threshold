/** The hub radio: an original slow waltz that never quite repeats, heard through a cracked two-inch speaker. */
import type { Bank } from './synth.ts';

// chords as semitones from A2; a wistful I - vi - ii - V with a borrowed iv that turns up when it feels like it
const CHORDS: Record<string, number[]> = { I: [0, 16, 19, 23], vi: [-3, 12, 16, 21], ii: [2, 14, 17, 21], V: [-5, 14, 17, 23], iv: [5, 12, 17, 20], iii: [4, 16, 19, 23] };
const FORMS = [['I', 'vi', 'ii', 'V'], ['I', 'iii', 'iv', 'V'], ['vi', 'ii', 'V', 'I'], ['ii', 'iv', 'I', 'V']];
const SCALE = [0, 2, 4, 7, 9, 11, 12, 14, 16, 19];
const hz = (semi: number) => 110 * Math.pow(2, semi / 12);
const BEAT = 0.62;

export class RadioTune {
  private input: GainNode; private bar = 0; private at = 0; private form = FORMS[0]!; private note = 4; private motif: number[] = [0, 1, 2];
  constructor(private bank: Bank, readonly rig: { panner: PannerNode; lp: BiquadFilterNode; gain: GainNode }) {
    const c = bank.ctx;
    this.input = c.createGain(); this.input.gain.value = 0.9;
    const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), honk = c.createBiquadFilter(), drive = c.createWaveShaper(), wow = c.createDelay(0.05);
    hp.type = 'highpass'; hp.frequency.value = 430; lp.type = 'lowpass'; lp.frequency.value = 3100; honk.type = 'peaking'; honk.frequency.value = 1150; honk.gain.value = 7; honk.Q.value = 1.4;
    const curve = new Float32Array(257); for (let i = 0; i < 257; i++) curve[i] = Math.tanh((i / 128 - 1) * 1.8) * 0.6; drive.curve = curve;
    wow.delayTime.value = 0.012; const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 0.42; g.gain.value = 0.0011; o.connect(g).connect(wow.delayTime); o.start();
    this.input.connect(wow).connect(hp).connect(honk).connect(drive).connect(lp).connect(rig.lp);
    // surface noise: crackle and a thin hiss
    const cr = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = cr.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.012;
    for (let k = 0; k < 46; k++) { const i = Math.floor(Math.random() * (d.length - 60)), a = 0.05 + Math.random() * 0.3; for (let j = 0; j < 40; j++) d[i + j] = d[i + j]! + (Math.random() * 2 - 1) * a * Math.exp(-j / 7); }
    const s = c.createBufferSource(); s.buffer = cr; s.loop = true; s.connect(lp); s.start();
  }
  private voice(type: OscillatorType, f: number, t: number, dur: number, peak: number, attack: number, vib = 0) {
    const c = this.bank.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 9;
    if (vib) { const l = c.createOscillator(), m = c.createGain(); l.frequency.value = 5.1; m.gain.setValueAtTime(0, t); m.gain.linearRampToValueAtTime(vib, t + dur * 0.6); l.connect(m).connect(o.detune); l.start(t); l.stop(t + dur + 0.1); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(peak * 0.02, t + dur);
    o.connect(g).connect(this.input); o.start(t); o.stop(t + dur + 0.05);
  }
  /** Schedule ahead; call every frame. */
  tick() {
    const now = this.bank.ctx.currentTime;
    if (this.at < now) this.at = now + 0.1;        // first call, or back from a suspended tab
    while (this.at < now + 1.5) {
      const b = this.bar++ % 16;
      if (b % 4 === 0) this.form = FORMS[Math.floor(Math.random() * FORMS.length)]!;
      const ch = CHORDS[b === 15 ? 'V' : this.form[b % 4]!]!, t = this.at;
      this.voice('triangle', hz(ch[0]!), t, BEAT * 1.5, 0.3, 0.02);
      for (const beat of [1, 2]) for (const n of ch.slice(1)) this.voice('triangle', hz(n), t + beat * BEAT + Math.random() * 0.015, BEAT * 0.55, 0.075, 0.012);
      // melody: a three-note figure that gets restated, bent and answered; every fourth bar rests
      if (b % 4 !== 3) {
        if (b % 4 === 0 && Math.random() < 0.6) this.motif = [0, 1, 2].map(() => Math.floor(Math.random() * 5) - 2);
        const rhythm = Math.random() < 0.5 ? [0, 1, 2] : [0, 1.5, 2];
        rhythm.forEach((r, i) => {
          this.note = Math.max(1, Math.min(SCALE.length - 1, this.note + (this.motif[i] ?? 0)));
          if (this.note > 7) this.note -= 2;
          this.voice('sawtooth', hz(12 + SCALE[this.note]!), t + r * BEAT, BEAT * ((rhythm[i + 1] ?? 3) - r) + 0.1, 0.085, 0.05, 14);
        });
      }
      this.at += BEAT * 3 * (1 + (Math.random() - 0.5) * 0.012);
    }
  }
}
