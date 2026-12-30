/** One-shot sound recipes. Everything is synthesised; nothing here loads a file. */
import type { AmbienceDef, SoundKey } from '@threshold/shared';

export type Surface = AmbienceDef['footstep'];
export type VoiceKind = 'growl' | 'chitter' | 'wind' | 'laugh' | 'mimic' | 'flutter' | 'wet' | 'boom' | 'click' | 'whisper' | 'moan' | 'bark';
const R = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const TAU = Math.PI * 2;

/** Shared buffers, one per context. */
export class Bank {
  readonly white: AudioBuffer; readonly brown: AudioBuffer;
  private voices = new Map<string, AudioBuffer>();
  constructor(readonly ctx: BaseAudioContext) {
    const n = ctx.sampleRate * 3;
    this.white = ctx.createBuffer(1, n, ctx.sampleRate); this.brown = ctx.createBuffer(1, n, ctx.sampleRate);
    const w = this.white.getChannelData(0), b = this.brown.getChannelData(0);
    let v = 0;
    for (let i = 0; i < n; i++) { w[i] = Math.random() * 2 - 1; v = v * 0.985 + w[i]! * 0.12; b[i] = v; }
    // cross-fade the ends so loops do not click
    const f = 2048;
    for (const d of [w, b]) for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i]! * (1 - k) + d[i]! * k; }
  }
  /** Creature voices rendered once into a buffer, then pitched, reversed and chopped at play time. */
  voice(kind: VoiceKind, reversed = false): AudioBuffer {
    const key = kind + (reversed ? '-r' : '');
    let b = this.voices.get(key);
    if (!b) {
      if (reversed) {
        const src = this.voice(kind); b = this.ctx.createBuffer(1, src.length, src.sampleRate);
        b.getChannelData(0).set(Float32Array.from(src.getChannelData(0)).reverse());
      } else b = this.render(kind);
      this.voices.set(key, b);
    }
    return b;
  }
  private render(kind: VoiceKind): AudioBuffer {
    const sr = this.ctx.sampleRate;
    const secs = { growl: 1.8, chitter: 1.1, wind: 2.6, laugh: 1.7, mimic: 1.9, flutter: 1.2, wet: 1.3, boom: 2.8, click: 0.9, whisper: 1.6, moan: 2.8, bark: 0.45 }[kind];
    const buf = this.ctx.createBuffer(1, Math.floor(secs * sr), sr), d = buf.getChannelData(0);
    // two-pole resonator bank = cheap formants
    const reso = (freqs: number[], bw: number) => {
      const st = freqs.map(() => [0, 0]);
      return (x: number, shift = 1) => { let o = 0; freqs.forEach((f, i) => { const r = Math.exp(-Math.PI * bw / sr), a = 2 * r * Math.cos(TAU * f * shift / sr), s = st[i]!; const y = x * (1 - r) + a * s[0]! - r * r * s[1]!; s[1] = s[0]!; s[0] = y; o += y / (1 + i * 0.6); }); return o; };
    };
    const F = {
      growl: reso([180, 420, 900], 90), chitter: reso([2600, 4100], 500), wind: reso([500, 820, 1300], 60), laugh: reso([730, 1150, 2500], 110),
      mimic: reso([560, 1500, 2500], 100), flutter: reso([300, 900], 300), wet: reso([260, 700, 1500], 160), boom: reso([45, 90], 20), click: reso([1800, 3200], 260),
      whisper: reso([900, 1900, 3300], 220), moan: reso([330, 640, 2200], 70), bark: reso([480, 1000, 2100], 160),
    }[kind];
    let ph = 0, gate = 0, next = 0, sh = 1, target = 1, peak = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr, u = t / secs, env = Math.min(1, u * 8) * Math.min(1, (1 - u) * 5), n = Math.random() * 2 - 1;
      let x = 0;
      if (t >= next) { next = t + { chitter: R(0.02, 0.09), click: R(0.05, 0.22), mimic: R(0.09, 0.2), whisper: R(0.07, 0.16), wet: R(0.05, 0.2) }[kind as 'click'] || 9; gate = 1; target = R(0.65, 1.5); }
      sh += (target - sh) * 0.0012;
      const saw = (f: number) => { ph += f / sr; ph -= Math.floor(ph); return ph * 2 - 1; };
      switch (kind) {
        case 'growl': x = (saw(46 + 12 * Math.sin(t * 5) + n * 6) * 0.8 + n * 0.35) * (0.55 + 0.45 * Math.sin(TAU * 23 * t)) * env; x = F(x, 1 + 0.25 * Math.sin(t * 2.6)); break;
        case 'chitter': gate *= 0.9988; x = F(n * gate, sh) * env; break;
        case 'click': gate *= 0.996; x = F(n * gate, sh) * env; break;
        case 'wind': x = F(n * env, 1 + 0.5 * Math.sin(t * 2.1)); break;
        case 'laugh': { const h = (t * 4.6) % 1, e = Math.exp(-h * 5) * (h < 0.04 ? h / 0.04 : 1); x = F((saw(210 - 70 * u - 40 * h) + n * 0.5) * e * env, 1 - 0.15 * h); break; }
        case 'mimic': gate = Math.max(0.12, gate * 0.99975); x = F((saw(118 + 26 * Math.sin(t * 6.5) * sh) * 0.9 + n * 0.12) * gate * env, sh); break;
        case 'whisper': gate = Math.max(0.1, gate * 0.9997); x = F(n * gate * env, sh); break;
        case 'moan': x = F((saw(92 + 22 * Math.sin(u * Math.PI) + 2 * Math.sin(t * 33)) + n * 0.2) * env, 1 + 0.2 * Math.sin(t * 1.4)); break;
        case 'flutter': x = F(n * (Math.sin(TAU * 27 * t) > 0 ? Math.sin(TAU * 27 * t) ** 2 : 0) * env, 1); break;
        case 'wet': gate *= 0.9994; x = F((n * 0.6 + Math.sin(TAU * (120 + 300 * gate) * t)) * gate * env, 0.6 + sh * 0.5); break;
        case 'boom': x = F((Math.sin(TAU * (38 - 10 * u) * t) + n * 0.3) * env, 1); break;
        case 'bark': x = F((saw(240 - 260 * t) + n * 0.8) * env, 1 - t * 0.5); break;
      }
      d[i] = x; peak = Math.max(peak, Math.abs(x));
    }
    if (peak > 0) for (let i = 0; i < d.length; i++) d[i] = (d[i]! / peak) * 0.8;
    return buf;
  }
}

/** Draws envelopes and sources into `out`, tracking when the sound ends. */
export class Brush {
  end = 0;
  constructor(readonly bank: Bank, readonly out: AudioNode, readonly t0: number) {}
  private get c() { return this.bank.ctx; }
  private env(at: number, dur: number, peak: number, attack: number) {
    const g = this.c.createGain(), t = this.t0 + at;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(Math.max(1e-4, peak * 0.001), t + Math.max(attack + 0.01, dur));
    this.end = Math.max(this.end, at + dur + 0.05);
    return g;
  }
  private filt(type: BiquadFilterType, f0: number, f1: number, q: number, at: number, dur: number) {
    const f = this.c.createBiquadFilter(), t = this.t0 + at; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(20, f0), t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    return f;
  }
  tone(type: OscillatorType, f0: number, f1: number, at: number, dur: number, peak: number, attack = 0.004, lp = 0) {
    const o = this.c.createOscillator(), g = this.env(at, dur, peak, attack), t = this.t0 + at;
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(8, f1), t + dur);
    let n: AudioNode = o; if (lp) { const f = this.filt('lowpass', lp, lp, 0.7, at, dur); n.connect(f); n = f; }
    n.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.03);
    return this;
  }
  noise(at: number, dur: number, peak: number, type: BiquadFilterType, f0: number, f1 = f0, q = 0.8, attack = 0.003, brown = false) {
    const s = this.c.createBufferSource(), t = this.t0 + at; s.buffer = brown ? this.bank.brown : this.bank.white; s.loop = true;
    const f = this.filt(type, f0, f1, q, at, dur);
    s.connect(f).connect(this.env(at, dur, peak, attack)).connect(this.out);
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.03);
    return this;
  }
  /** A slice of a creature voice. */
  grain(kind: VoiceKind, at: number, rate: number, peak: number, o: { reverse?: boolean; dur?: number; offset?: number; lp?: number } = {}) {
    const s = this.c.createBufferSource(), t = this.t0 + at; s.buffer = this.bank.voice(kind, o.reverse); s.playbackRate.value = rate;
    const off = Math.min(o.offset ?? 0, s.buffer.duration * 0.8), dur = Math.min(o.dur ?? 9, (s.buffer.duration - off) / rate);
    const g = this.c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(0.03, dur / 4)); g.gain.setValueAtTime(peak, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur);
    let n: AudioNode = s; if (o.lp) { const f = this.filt('lowpass', o.lp, o.lp, 0.7, at, dur); s.connect(f); n = f; }
    n.connect(g).connect(this.out); s.start(t, off); s.stop(t + dur + 0.02);
    this.end = Math.max(this.end, at + dur + 0.05);
    return this;
  }
}

export function step(b: Brush, s: Surface, at = 0, vol = 1) {
  const p = R(0.88, 1.12);
  switch (s) {
    case 'carpet': b.noise(at, 0.09, 0.32 * vol, 'lowpass', 420 * p, 140).tone('sine', 78 * p, 48, at, 0.08, 0.22 * vol).noise(at + 0.05, 0.07, 0.03 * vol, 'bandpass', 2400, 1800, 1); break;
    case 'concrete': b.noise(at, 0.045, 0.3 * vol, 'bandpass', 1500 * p, 700, 1.1).tone('sine', 120 * p, 60, at, 0.06, 0.24 * vol).noise(at + 0.06, 0.05, 0.05 * vol, 'highpass', 3200); break;
    case 'asphalt': b.noise(at, 0.07, 0.26 * vol, 'bandpass', 1000 * p, 500, 0.8).noise(at + 0.03, 0.09, 0.07 * vol, 'highpass', 3600).tone('sine', 95 * p, 55, at, 0.06, 0.2 * vol); break;
    case 'metal': b.noise(at, 0.03, 0.2 * vol, 'highpass', 1800).tone('triangle', 410 * p, 400 * p, at, 0.35, 0.1 * vol).tone('sine', 933 * p, 928 * p, at, 0.22, 0.05 * vol).tone('sine', 105, 60, at, 0.09, 0.26 * vol); break;
    case 'tile': b.noise(at, 0.022, 0.32 * vol, 'bandpass', 2900 * p, 2100, 1.6).tone('sine', 190 * p, 110, at, 0.04, 0.16 * vol).tone('sine', 1250 * p, 1200, at, 0.05, 0.03 * vol); break;
    case 'wood': b.tone('sine', 170 * p, 82, at, 0.1, 0.34 * vol).noise(at, 0.03, 0.16 * vol, 'bandpass', 900 * p, 600, 1.4); if (Math.random() < 0.16) b.tone('sawtooth', 210 * p, 280 * p, at + 0.05, 0.16, 0.018 * vol, 0.05, 1300); break;
    case 'rock': b.noise(at, 0.06, 0.27 * vol, 'bandpass', 1900 * p, 800, 0.9).noise(at + R(0.03, 0.07), 0.05, 0.1 * vol, 'highpass', 2600).tone('sine', 88, 50, at, 0.06, 0.18 * vol); break;
    case 'snow': b.noise(at, 0.12, 0.22 * vol, 'bandpass', 950 * p, 1700, 0.7, 0.03).noise(at + 0.07, 0.11, 0.15 * vol, 'bandpass', 2100 * p, 1300, 0.8, 0.02); break;
    case 'water': b.noise(at, 0.22, 0.24 * vol, 'bandpass', 700 * p, 1900, 1.1, 0.03).tone('sine', 260 * p, 620 * p, at + 0.05, 0.08, 0.06 * vol, 0.02).noise(at + 0.12, 0.2, 0.08 * vol, 'highpass', 2800, 2800, 0.7, 0.05); break;
  }
}

/** A string struck by a felt hammer, `n` semitones above middle C. */
export function strike(b: Brush, n: number, vol = 1) {
  const f = 261.63 * 2 ** (n / 12), len = Math.max(0.7, 2.4 - n * 0.04);
  b.tone('triangle', f, f * 0.9995, 0, len, 0.3 * vol, 0.004, Math.min(9000, f * 5)).tone('sine', f * 2.003, f * 2, 0, len * 0.6, 0.11 * vol).tone('sine', f * 3.01, f * 3, 0, len * 0.35, 0.05 * vol).noise(0, 0.03, 0.05 * vol, 'bandpass', 1800, 900, 1);
}
/** A trampoline giving back what it was given. */
export function spring(b: Brush) { b.tone('sine', 92, 168, 0, 0.2, 0.4).tone('triangle', 640, 520, 0.02, 0.24, 0.05).noise(0, 0.07, 0.12, 'lowpass', 500, 200); }

type Recipe = (b: Brush, surface: Surface) => void;
export const RECIPES: Record<SoundKey, Recipe> = {
  step: (b, s) => step(b, s),
  door: b => { b.tone('sawtooth', 96, 142, 0, 0.55, 0.05, 0.12, 900).noise(0, 0.03, 0.2, 'bandpass', 1700, 900, 2).tone('sine', 74, 44, 0.5, 0.2, 0.42).noise(0.5, 0.09, 0.22, 'lowpass', 900, 200); },
  transit: b => { b.noise(0, 0.5, 0.3, 'bandpass', 220, 5200, 0.9, 0.18).tone('sine', 52, 30, 0.05, 0.55, 0.38, 0.05).noise(0.32, 0.05, 0.2, 'highpass', 5200).tone('square', 15730, 15730, 0.05, 0.28, 0.006, 0.02); },
  pickup: b => { b.noise(0, 0.07, 0.2, 'bandpass', 1300, 2300, 1, 0.012).noise(0.075, 0.05, 0.13, 'bandpass', 2600, 1600, 1.5); },
  drop: b => { b.tone('sine', 120, 52, 0, 0.14, 0.42).noise(0, 0.08, 0.22, 'lowpass', 1300, 300).noise(0.11, 0.05, 0.09, 'bandpass', 900); },
  open_container: b => { b.noise(0, 0.05, 0.2, 'bandpass', 2300, 1600, 3).noise(0.08, 0.32, 0.14, 'bandpass', 500, 1150, 1.4, 0.08).tone('triangle', 230, 180, 0.38, 0.1, 0.13); },
  eat: b => { for (let i = 0; i < 4; i++) b.noise(i * 0.17 + R(0, 0.03), 0.08, 0.2, 'bandpass', R(900, 2300), R(500, 900), 1.2).tone('sine', 150, 90, i * 0.17, 0.05, 0.06); },
  drink: b => { for (let i = 0; i < 3; i++) b.tone('sine', 190 + i * 14, 420, i * 0.26, 0.11, 0.2, 0.03).noise(i * 0.26 + 0.08, 0.08, 0.07, 'bandpass', 800, 1400, 2); },
  heal: b => { b.noise(0, 0.22, 0.15, 'highpass', 2600, 4200, 0.7, 0.05).noise(0.26, 0.06, 0.16, 'bandpass', 1100, 700, 1).tone('sine', 392, 392, 0.32, 0.3, 0.07, 0.03).tone('sine', 523, 523, 0.42, 0.4, 0.07, 0.03); },
  craft: b => { for (let i = 0; i < 3; i++) b.noise(i * 0.19, 0.05, 0.22, 'bandpass', R(1500, 2600), 900, 2).tone('triangle', R(500, 800), 420, i * 0.19, 0.12, 0.1); b.noise(0.6, 0.18, 0.1, 'bandpass', 3000, 1500, 1.5, 0.03); },
  plug: b => { b.noise(0, 0.03, 0.26, 'bandpass', 1900, 1100, 2).tone('sine', 180, 90, 0.01, 0.07, 0.3).tone('sawtooth', 120, 120, 0.08, 0.24, 0.06, 0.02, 1200); },
  power_down: b => { b.tone('sawtooth', 240, 26, 0, 1.4, 0.17, 0.01, 1100).tone('sine', 120, 20, 0, 1.6, 0.3).noise(0, 0.05, 0.25, 'bandpass', 1200, 400, 1); },
  power_up: b => { b.noise(0, 0.04, 0.28, 'bandpass', 1400, 700, 1.5).tone('sawtooth', 32, 120, 0.04, 0.9, 0.13, 0.4, 900).tone('sine', 60, 120, 0.04, 1, 0.22, 0.3).noise(0.6, 0.06, 0.07, 'highpass', 5000); },
  generator: b => { for (let i = 0; i < 9; i++) b.tone('triangle', 62, 38, i * (0.14 - i * 0.006), 0.1, 0.32).noise(i * (0.14 - i * 0.006), 0.06, 0.14, 'lowpass', 700, 200); },
  swing: b => { b.noise(0, 0.24, 0.27, 'bandpass', 480, 1900, 1.6, 0.09); },
  hit: b => { b.tone('sine', 190, 44, 0, 0.2, 0.62).noise(0, 0.045, 0.5, 'lowpass', 3400, 500).noise(0.015, 0.12, 0.2, 'bandpass', 620, 260, 1.6).noise(0.03, 0.16, 0.1, 'bandpass', 1500, 500, 1, 0.02); },
  clank: b => { b.noise(0, 0.02, 0.4, 'highpass', 2600).tone('triangle', R(820, 960), 700, 0, 0.12, 0.13).tone('sine', 210, 120, 0, 0.09, 0.34).noise(0.01, 0.07, 0.14, 'bandpass', 2100, 1200, 3); },
  break: b => { b.noise(0, 0.07, 0.38, 'bandpass', 1300, 600, 0.9).tone('sawtooth', 330, 70, 0, 0.12, 0.16, 0.002, 2000); for (let i = 0; i < 6; i++) b.noise(0.06 + R(0, 0.35), 0.04, R(0.05, 0.16), 'bandpass', R(900, 3600), 800, 2.5); },
  gun: b => { b.noise(0, 0.05, 0.6, 'lowpass', 9000, 1800, 0.7, 0.001).tone('sine', 150, 34, 0, 0.24, 0.48, 0.001).noise(0.03, 0.9, 0.24, 'lowpass', 1700, 160, 0.7, 0.01, true).noise(0.05, 0.3, 0.12, 'bandpass', 900, 300); },
  dry: b => { b.noise(0, 0.018, 0.3, 'bandpass', 3100, 2200, 4).tone('square', 1900, 1500, 0, 0.018, 0.05); },
  reload: b => { b.noise(0, 0.04, 0.24, 'bandpass', 1700, 1200, 3).noise(0.24, 0.12, 0.13, 'bandpass', 2300, 3200, 2, 0.03).noise(0.42, 0.04, 0.3, 'bandpass', 2700, 1500, 3).tone('triangle', 640, 420, 0.42, 0.07, 0.12); },
  spray: b => { b.noise(0, 0.75, 0.27, 'highpass', 3300, 2300, 0.8, 0.02).noise(0, 0.7, 0.08, 'bandpass', 850, 600, 1, 0.03); },
  fire: b => { b.noise(0, 0.45, 0.3, 'lowpass', 320, 1500, 0.8, 0.16, true).noise(0, 1.3, 0.14, 'bandpass', 640, 420, 0.7, 0.2); for (let i = 0; i < 9; i++) b.noise(R(0.1, 1.2), 0.015, R(0.08, 0.25), 'highpass', R(1500, 4200)); },
  glass: b => { b.noise(0, 0.05, 0.36, 'highpass', 3200, 5200); for (let i = 0; i < 10; i++) b.tone('sine', R(2100, 6200), R(2000, 6000), R(0, 0.35), R(0.06, 0.28), R(0.02, 0.07)); },
  shutter: b => { b.noise(0, 0.02, 0.3, 'bandpass', 3700, 2500, 2).noise(0.055, 0.025, 0.24, 'bandpass', 2100, 1500, 2).tone('sawtooth', 700, 1500, 0.09, 0.24, 0.03, 0.03, 3000); },
  record: b => { b.tone('sine', 1040, 1040, 0, 0.09, 0.12).noise(0.02, 0.05, 0.13, 'bandpass', 1500, 900, 2).tone('sawtooth', 210, 310, 0.08, 0.35, 0.025, 0.1, 1600); },
  scan: b => { b.tone('sine', 620, 2300, 0, 0.42, 0.11, 0.03).tone('square', 2300, 2300, 0.44, 0.05, 0.035).tone('square', 2300, 2300, 0.53, 0.05, 0.035); },
  beacon: b => { b.tone('sine', 880, 880, 0, 0.5, 0.17, 0.01).tone('sine', 1320, 1318, 0.02, 0.9, 0.08, 0.02).tone('sine', 110, 110, 0, 0.7, 0.2, 0.05); },
  hurt: b => { b.tone('sine', 98, 40, 0, 0.26, 0.5).noise(0, 0.08, 0.3, 'lowpass', 1300, 300).grain('moan', 0.03, 1.9, 0.18, { dur: 0.28, offset: 0.5, lp: 1800 }); },
  down: b => { b.tone('sine', 90, 34, 0, 0.5, 0.5).noise(0, 0.2, 0.3, 'lowpass', 800, 150).grain('moan', 0.1, 1.3, 0.25, { dur: 0.9, offset: 0.3, lp: 1500 }).tone('sine', 5200, 5150, 0.1, 1.8, 0.025, 0.4); },
  die: b => { b.tone('sine', 72, 22, 0, 2.3, 0.45, 0.02).noise(0, 1.9, 0.2, 'lowpass', 2300, 70, 0.8, 0.05).grain('wind', 0.2, 0.5, 0.2, { reverse: true }).tone('sawtooth', 220, 34, 0, 1.7, 0.06, 0.05, 700); },
  revive: b => { b.noise(0, 0.5, 0.2, 'bandpass', 600, 2100, 1.2, 0.3).tone('sine', 262, 262, 0.35, 0.6, 0.1, 0.04).tone('sine', 392, 392, 0.48, 0.7, 0.1, 0.04); },
  threshold_open: b => { b.tone('sine', 36, 55, 0, 2.6, 0.42, 0.9).tone('sawtooth', 55, 110, 0.1, 2.3, 0.09, 1, 620).noise(0, 2.2, 0.17, 'bandpass', 180, 2600, 1.6, 1.1).tone('sine', 220, 330, 0.9, 1.6, 0.06, 0.6).tone('sine', 62, 34, 2.05, 0.5, 0.4, 0.01); },
  threshold_pulse: b => { b.tone('sine', 58, 41, 0, 0.75, 0.4, 0.06).tone('sine', 117, 82, 0, 0.6, 0.12, 0.05).noise(0, 0.5, 0.06, 'bandpass', 320, 160, 2, 0.1); },
  threshold_seal: b => { b.noise(0, 1.1, 0.26, 'bandpass', 3000, 130, 1.1, 0.5).tone('sawtooth', 170, 28, 0, 1.2, 0.14, 0.3, 900).tone('sine', 55, 20, 1.05, 1.7, 0.6, 0.004).noise(1.05, 0.7, 0.36, 'lowpass', 1500, 80, 0.7, 0.002, true); },
  shift: b => { b.noise(0, 1.8, 0.4, 'lowpass', 130, 330, 1.2, 0.5, true).tone('sine', 41, 33, 0, 1.9, 0.36, 0.4).tone('sawtooth', 66, 91, 0.3, 1.1, 0.05, 0.4, 420); for (let i = 0; i < 5; i++) b.noise(R(0.2, 1.6), 0.05, R(0.05, 0.17), 'bandpass', R(400, 1300), 300, 2); },
  terminal: b => { b.tone('square', 1210, 1210, 0, 0.05, 0.045, 0.002, 4000).tone('square', 1610, 1610, 0.07, 0.07, 0.045, 0.002, 4000).noise(0, 0.02, 0.11, 'highpass', 4000); },
  reject: b => { b.tone('square', 190, 190, 0, 0.13, 0.08, 0.004, 1500).tone('square', 142, 142, 0.16, 0.24, 0.09, 0.004, 1300); },
  coin: b => { b.tone('sine', 1980, 1975, 0, 0.12, 0.11).tone('sine', 2640, 2635, 0.07, 0.42, 0.11).tone('sine', 5290, 5280, 0.07, 0.16, 0.025); },
  page: b => { b.noise(0, 0.19, 0.17, 'bandpass', 2100, 4600, 0.8, 0.07).noise(0.2, 0.06, 0.13, 'bandpass', 1500, 900, 1); },
  unlock: b => { b.noise(0, 0.03, 0.28, 'bandpass', 2500, 1700, 4).noise(0.12, 0.05, 0.3, 'bandpass', 1300, 800, 3).tone('triangle', 330, 330, 0.2, 0.5, 0.1).tone('triangle', 495, 495, 0.3, 0.7, 0.1); },
  shotgun: b => { b.noise(0, 0.07, 0.75, 'lowpass', 7000, 900, 0.7, 0.001).tone('sine', 120, 28, 0, 0.34, 0.6, 0.001).noise(0.04, 1.2, 0.3, 'lowpass', 1200, 120, 0.7, 0.01, true); },
  rifle: b => { b.noise(0, 0.035, 0.75, 'highpass', 1600, 900, 0.7, 0.001).tone('sine', 190, 40, 0, 0.2, 0.55, 0.001).noise(0.03, 1.5, 0.27, 'lowpass', 2400, 180, 0.7, 0.01, true); },
  siren: b => { for (let i = 0; i < 3; i++) b.tone('sawtooth', 210, 440, i * 2.2, 1.2, 0.1, 0.5, 900).tone('sawtooth', 440, 210, i * 2.2 + 1.1, 1.2, 0.1, 0.3, 900); },
  rumble: b => { b.noise(0, 3.2, 0.5, 'lowpass', 90, 160, 1, 0.8, true).tone('sine', 31, 26, 0, 3, 0.45, 0.7).noise(0.6, 1.6, 0.12, 'bandpass', 700, 300, 1, 0.4); },
  light_break: b => { b.noise(0, 0.035, 0.42, 'highpass', 2600).tone('sawtooth', 120, 120, 0.02, 0.2, 0.12, 0.002, 2600); for (let i = 0; i < 6; i++) b.tone('sine', R(3000, 7000), R(3000, 6500), 0.03 + R(0, 0.3), 0.12, R(0.02, 0.05)); },
  blackout: b => { for (let i = 0; i < 4; i++) b.noise(i * 0.24, 0.06, 0.34 - i * 0.05, 'bandpass', 900 - i * 140, 300, 1).tone('sine', 88 - i * 10, 38, i * 0.24, 0.24, 0.36 - i * 0.04); b.tone('sawtooth', 120, 18, 0.7, 1.9, 0.13, 0.01, 700); },
  e_growl: b => { b.grain('growl', 0, R(0.75, 1.05), 0.6).tone('sine', 44, 36, 0, 1.4, 0.2, 0.2); },
  e_chitter: b => { b.grain('chitter', 0, R(0.8, 1.3), 0.42).grain('chitter', R(0.1, 0.3), R(1.3, 1.7), 0.2); },
  e_wind: b => { b.grain('wind', 0, R(0.6, 0.9), 0.42).grain('wind', 0.3, 0.42, 0.24, { reverse: true }); },
  e_laugh: b => { b.grain('laugh', 0, R(0.82, 1.1), 0.42).grain('laugh', 0.09, 0.61, 0.2, { lp: 1300 }); },
  e_mimic: b => { b.grain('mimic', 0, R(0.9, 1.08), 0.42).grain('mimic', 0.05, 0.86, 0.13, { reverse: true }); },
  e_flutter: b => { b.grain('flutter', 0, R(0.9, 1.4), 0.5); },
  e_wet: b => { b.grain('wet', 0, R(0.6, 1), 0.52).noise(0.15, 0.5, 0.09, 'lowpass', 700, 300, 1, 0.2); },
  e_boom: b => { b.grain('boom', 0, R(0.8, 1), 0.75).noise(0, 1.8, 0.22, 'lowpass', 190, 60, 1, 0.12, true); },
  e_click: b => { b.grain('click', 0, R(0.8, 1.2), 0.5); },
  e_screech: b => { b.tone('sawtooth', 900, 2500, 0, 0.75, 0.11, 0.07, 5200).tone('sawtooth', 937, 2280, 0, 0.7, 0.1, 0.05, 4600).noise(0, 0.8, 0.2, 'bandpass', 1900, 3400, 1.2, 0.06).grain('growl', 0, 2.4, 0.26); },
  e_steps: b => { for (let i = 0; i < 4; i++) { const at = i * 0.33 + R(-0.05, 0.05) + 0.05; b.tone('sine', 72, 40, at, 0.13, 0.4).noise(at, 0.09, 0.18, 'lowpass', 520, 160); } },
  ping: b => { b.tone('sine', 1480, 1480, 0, 0.12, 0.09).tone('sine', 1975, 1975, 0.09, 0.3, 0.09); },
  noise: b => { for (let i = 0; i < 6; i++) b.tone('square', i % 2 ? 1870 : 1490, i % 2 ? 1870 : 1490, i * 0.13, 0.12, 0.09, 0.004, 5000); b.noise(0, 0.8, 0.09, 'highpass', 3000); },
  splash: b => { b.noise(0, 0.5, 0.34, 'bandpass', 480, 1700, 0.8, 0.02).tone('sine', 150, 60, 0, 0.16, 0.25).noise(0.12, 0.6, 0.12, 'highpass', 2400, 3400, 0.7, 0.1); },
  click: b => { b.noise(0, 0.012, 0.22, 'bandpass', 2700, 2100, 2.5); },
};

export type OneShot = AmbienceDef['oneshots'][number];
export const ONESHOTS: Record<OneShot, { caption: string; play: (b: Brush, s: Surface) => void }> = {
  knock: { caption: '[knocking, somewhere]', play: b => { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) b.tone('sine', 185, 92, i * 0.27, 0.12, 0.42).noise(i * 0.27, 0.03, 0.16, 'bandpass', 900); } },
  creak: { caption: '[something creaks]', play: b => { b.tone('sawtooth', R(130, 210), R(190, 330), 0, R(0.5, 1), 0.09, 0.2, 1300).tone('sawtooth', 305, 260, 0.2, 0.5, 0.04, 0.2, 1700); } },
  distant_steps: { caption: '[distant footsteps]', play: (b, s) => { const n = 5 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) step(b, s, i * 0.52 + R(0, 0.05), 1.1 * (1 - i / (n * 1.6))); } },
  pipe: { caption: '[a pipe knocks]', play: b => { for (let i = 0; i < 3; i++) b.tone('triangle', 290, 288, i * R(0.2, 0.4), 0.7, 0.17).tone('sine', 797, 794, i * 0.3, 0.4, 0.06); } },
  splash: { caption: '[a splash, far off]', play: b => RECIPES.splash(b, 'water') },
  moan: { caption: '[a long, low moan]', play: b => { b.grain('moan', 0, R(0.55, 0.8), 0.5, { lp: 1200 }); } },
  phone: { caption: '[a telephone ringing]', play: b => { for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) b.tone('sine', i % 2 ? 1320 : 1060, i % 2 ? 1320 : 1060, r * 1.9 + i * 0.05, 0.055, 0.12); } },
  tv: { caption: '[a television, no words]', play: b => { b.grain('mimic', 0, 0.95, 0.24, { lp: 2300 }).noise(0, 2.4, 0.09, 'bandpass', 2600, 2600, 0.6, 0.3).grain('mimic', 1.5, 1.2, 0.18, { reverse: true, lp: 2300 }); } },
  whisper: { caption: '[whispering]', play: b => { b.grain('whisper', 0, R(0.85, 1.1), 0.34).grain('whisper', 0.6, 0.9, 0.24, { reverse: true }); } },
  dog: { caption: '[a dog barking. there are no dogs]', play: b => { for (let i = 0; i < 3; i++) b.grain('bark', i * R(0.4, 0.6), R(0.8, 1), 0.48); } },
  siren: { caption: '[a siren winding down]', play: b => { b.tone('triangle', 310, 660, 0, 2.4, 0.13, 1.4).tone('triangle', 660, 290, 2, 3, 0.13, 0.4); } },
  flutter: { caption: '[wings]', play: b => { b.grain('flutter', 0, 1.1, 0.42).grain('flutter', 0.6, 1.4, 0.22); } },
  elevator: { caption: '[an elevator arrives]', play: b => { b.tone('sine', 784, 784, 0, 0.9, 0.16).tone('sine', 622, 622, 0.42, 1.2, 0.16).noise(1.1, 1.1, 0.16, 'lowpass', 300, 700, 0.8, 0.4, true); } },
};
