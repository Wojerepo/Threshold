/** Everything the player wears, heard from inside it: mask breath, coughs, suit rustle, boots, and the noise of building. */
import { step, type Brush, type Surface } from './synth.ts';

const R = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const slug = (id: string) => id.slice(id.lastIndexOf('.') + 1);
export interface Kit { mask: string; body: string; feet: string; metal: number; pack: boolean; has: Set<string> }
export function kitOf(wear: readonly string[] | undefined): Kit {
  const has = new Set((wear ?? []).map(slug)), pick = (p: RegExp) => [...has].find(s => p.test(s)) ?? '';
  return {
    has, mask: pick(/^mask_/) || 'mask_half', body: pick(/^(jacket_|coveralls|hazmat_|suit_|parka|drysuit|turnout)/), feet: pick(/^(boots_|sneakers)/),
    metal: (has.has('harness') ? 0.7 : 0) + (has.has('tool_belt') ? 0.6 : 0) + (has.has('lanyard') ? 0.35 : 0) + (has.has('turnout') ? 0.3 : 0) + (pick(/^rig_/) ? 0.15 : 0), pack: !!pick(/^backpack_/),
  };
}

export interface MaskTone {
  /** breath noise colour: centre in / centre out / Q */
  in: number; out: number; q: number;
  /** cavity resonances and how much of them is heard */
  body: number[]; hollow: number;
  click: number;                       // valve
  close: number;                       // how much bounces straight back at the ear
  level: number;
  /** what the mask does to a voice: high-pass, low-pass, a resonant peak, level */
  voice: { hp: number; lp: number; peak: number; db: number; gain: number };
  extra?: 'hose' | 'loop' | 'whisper' | 'crinkle';
}
export const MASKS: Record<string, MaskTone> = {
  mask_dust: { in: 1500, out: 900, q: 0.6, body: [], hollow: 0, click: 0, close: 0.05, level: 0.7, voice: { hp: 60, lp: 5600, peak: 900, db: 1.5, gain: 1 } },
  mask_improvised: { in: 1900, out: 1050, q: 0.8, body: [610, 1330], hollow: 0.3, click: 0, close: 0.12, level: 0.85, extra: 'crinkle', voice: { hp: 90, lp: 4300, peak: 1300, db: 4, gain: 0.98 } },
  mask_half: { in: 1250, out: 720, q: 0.8, body: [430], hollow: 0.22, click: 0.7, close: 0.12, level: 0.85, voice: { hp: 90, lp: 4000, peak: 700, db: 3, gain: 0.98 } },
  mask_fullface: { in: 1050, out: 560, q: 0.9, body: [310, 740], hollow: 0.5, click: 0.55, close: 0.32, level: 0.95, voice: { hp: 110, lp: 3300, peak: 520, db: 4, gain: 0.95 } },
  mask_surplus: { in: 820, out: 480, q: 1, body: [148, 296, 451], hollow: 0.75, click: 0.8, close: 0.24, level: 1, extra: 'hose', voice: { hp: 130, lp: 2800, peak: 420, db: 5, gain: 0.95 } },
  mask_canister: { in: 940, out: 520, q: 1, body: [260, 590], hollow: 0.5, click: 0.9, close: 0.26, level: 0.95, voice: { hp: 120, lp: 3000, peak: 600, db: 4, gain: 0.95 } },
  mask_rebreather: { in: 640, out: 420, q: 1, body: [120, 233], hollow: 0.6, click: 0.35, close: 0.3, level: 0.95, extra: 'loop', voice: { hp: 140, lp: 2400, peak: 380, db: 4, gain: 0.92 } },
  mask_meg: { in: 1350, out: 800, q: 0.7, body: [520], hollow: 0.18, click: 0.25, close: 0.16, level: 0.6, extra: 'whisper', voice: { hp: 140, lp: 5200, peak: 1900, db: 2.5, gain: 1.02 } },
};
export const maskTone = (k: Kit): MaskTone => MASKS[k.mask] ?? MASKS.mask_half!;
export const suitVoice = { hp: 170, lp: 1500, gain: 0.72 };

/** One half of a breath. effort 0..1 is how hard they are working, strain 0..1 how spent the filter is. */
export function breath(b: Brush, m: MaskTone, inhale: boolean, len: number, effort: number, strain: number) {
  // a dying filter passes less air: the wash thins out, rises, and starts to whistle
  const air = m.level * (0.34 + 0.66 * effort) * (1 - 0.45 * strain), up = 1 + 0.5 * strain + 0.25 * effort, rise = len * (inhale ? 0.45 : 0.22);
  if (inhale) b.noise(0.02, len, 0.2 * air, 'bandpass', m.in * 0.75 * up, m.in * 1.15 * up, m.q + strain, rise).noise(0.04, len * 0.8, 0.03 * air * (m.in / 1500) ** 3, 'highpass', 2900, 3600, 0.6, rise);
  else b.noise(0.02, len, 0.24 * air, 'bandpass', m.out * 1.2 * up, m.out * 0.7, m.q, rise).noise(0.02, len * 0.6, 0.09 * air, 'lowpass', 420, 180, 0.6, rise * 0.7, true);
  m.body.forEach((f, i) => b.noise(0.03, len * 0.95, m.hollow * air * 0.55 / (i + 1), 'bandpass', f * (inhale ? 1.05 : 0.97), f, 9, rise));
  if (m.click) { // inhale discs snap flat; the exhale flap is softer and flutters
    const v = m.click * (0.45 + 0.55 * effort);
    if (inhale) b.noise(0, 0.012, 0.15 * v, 'bandpass', 2300, 1500, 2.5).tone('sine', 640, 420, 0, 0.02, 0.04 * v);
    else for (let i = 0; i < 3; i++) b.noise(i * R(0.016, 0.026), 0.014, 0.1 * v / (i + 1), 'bandpass', 950, 620, 2);
  }
  if (strain > 0.05) b.noise(0.05, len * 0.9, 0.07 * strain * (inhale ? 1 : 0.35), 'bandpass', 1900, 2500 + 500 * strain, 22, rise).tone('sine', 1240 + 200 * strain, 1390 + 260 * strain, 0.1, len * 0.7, inhale ? 0.007 * strain : 0, rise);
  if (m.extra === 'hose') for (let i = 0; i < 5; i++) b.noise(R(0.05, len * 0.8), 0.018, 0.035 * air, 'bandpass', R(500, 900), 420, 5); // corrugations shifting
  if (m.extra === 'crinkle' && inhale) for (let i = 0; i < 4; i++) b.noise(R(0.05, len * 0.7), 0.012, 0.05 * air, 'highpass', R(2200, 4200));
  if (m.extra === 'whisper') b.noise(0, len * 0.9, 0.02 * air, 'highpass', 5200, 6000, 0.6, rise);
  if (m.extra === 'loop') { const n = inhale ? 2 : 4 + Math.round(effort * 4); for (let i = 0; i < n; i++) { const f = R(150, 330); b.tone('sine', f, f * R(1.5, 2.1), R(0.05, len * 0.85), R(0.05, 0.1), 0.05 * m.level, 0.012); } }
}
export function cough(b: Brush, m: MaskTone, bad: number) {
  const n = 2 + (Math.random() < bad ? 1 : 0); let at = 0;
  for (let i = 0; i < n; i++) {
    const v = 1 - i * 0.2, lp = Math.min(1700, m.voice.lp * 0.5);
    b.noise(at, 0.03, 0.3 * v, 'lowpass', lp, 700, 0.8, 0.002).noise(at + 0.02, 0.17, 0.26 * v, 'bandpass', 640, 380, 1.1, 0.01).grain('bark', at, R(0.55, 0.68), 0.32 * v, { lp }).tone('sine', 118, 70, at, 0.12, 0.2 * v);
    for (const f of m.body) b.noise(at, 0.2, 0.14 * v * m.hollow, 'bandpass', f, f, 8);
    at += R(0.24, 0.34);
  }
}

/** Clothing moving. `v` 0..1 is how vigorously. */
export function rustle(b: Brush, body: string, v: number, at = 0) {
  switch (body) {
    case 'hazmat_light': // papery: a spray of tiny creases
      for (let i = 0, n = 4 + Math.round(v * 6); i < n; i++) b.noise(at + R(0, 0.24), R(0.008, 0.03), R(0.04, 0.11) * v, 'highpass', R(2300, 5200));
      b.noise(at, 0.26, 0.05 * v, 'bandpass', 3300, 4300, 0.7, 0.09); break;
    case 'hazmat_yellow': case 'hazmat_orange': // laminate: flap plus the odd squeak of rubber on itself
      b.noise(at, 0.2, 0.12 * v, 'bandpass', 820, 1300, 0.8, 0.05).noise(at + 0.09, 0.05, 0.08 * v, 'bandpass', 1900, 1300, 1.3);
      if (Math.random() < 0.3) squeak(b, v, at + R(0, 0.1), body === 'hazmat_orange' ? 0.85 : 1); break;
    case 'hazmat_sealed':
      b.noise(at, 0.36, 0.16 * v, 'bandpass', 480, 900, 0.7, 0.12).noise(at + 0.12, 0.2, 0.07 * v, 'bandpass', 1500, 2300, 0.9, 0.05); if (Math.random() < 0.4) squeak(b, v, at + 0.08, 0.7); break;
    case 'drysuit': b.noise(at, 0.18, 0.09 * v, 'bandpass', 620, 900, 1, 0.05); if (Math.random() < 0.45) squeak(b, v, at + 0.03, 0.8); break;
    case 'parka': b.noise(at, 0.22, 0.09 * v, 'bandpass', 1900, 3000, 0.8, 0.09).noise(at, 0.2, 0.06 * v, 'lowpass', 500, 300, 0.7, 0.07); break;
    case 'turnout': b.noise(at, 0.24, 0.13 * v, 'bandpass', 540, 780, 0.7, 0.08).noise(at + 0.1, 0.1, 0.06 * v, 'bandpass', 1500, 1000, 1); break;
    case 'suit_meg': b.noise(at, 0.16, 0.035 * v, 'bandpass', 1300, 1700, 0.7, 0.06); break;
    case 'coveralls': b.noise(at, 0.19, 0.075 * v, 'bandpass', 950, 1350, 0.7, 0.07); break;
    default: b.noise(at, 0.19, 0.075 * v, 'bandpass', 760, 1150, 0.6, 0.07);
  }
}
const squeak = (b: Brush, v: number, at: number, p: number) => { const f = R(620, 980) * p; b.tone('sawtooth', f, f * R(1.15, 1.5), at, R(0.05, 0.12), 0.016 * v, 0.02, 2400); };
/** Small loose metal: inharmonic partials, never the same twice. */
export function jingle(b: Brush, v: number, at = 0) {
  for (let i = 0, n = 1 + Math.round(Math.random() + v); i < n; i++) { const f = R(2300, 3900), t = at + R(0, 0.09); b.tone('sine', f, f * 0.998, t, R(0.06, 0.16), 0.022 * v).tone('sine', f * 1.51, f * 1.508, t, 0.07, 0.012 * v).tone('sine', f * 2.27, f * 2.26, t, 0.04, 0.007 * v); }
}
export function packCreak(b: Brush, v: number) { const f = R(190, 300); b.tone('sawtooth', f, f * R(1.1, 1.3), 0.03, R(0.07, 0.14), 0.02 * v, 0.03, 1100); }

/** Heel then toe, coloured by what is on the foot. */
export function boot(b: Brush, s: Surface, feet: string, vol: number, run: boolean) {
  const soft = s === 'carpet' || s === 'snow', hard = s === 'tile' || s === 'concrete' || s === 'metal' || s === 'wood', toe = run ? 0.055 : R(0.09, 0.12);
  const k = { sneakers: 0.55, boots_meg: 0.62, boots_winter: 0.8, boots_rubber: 0.85 }[feet] ?? 1;
  step(b, s, 0, vol * k); step(b, s, toe, vol * k * (run ? 0.6 : 0.38));
  if (feet === 'boots_work' && hard) b.tone('triangle', 260, 170, 0, 0.05, 0.12 * vol).noise(0, 0.012, 0.12 * vol, 'bandpass', 1900, 1300, 2);
  else if (feet === 'boots_rubber') { b.noise(0.01, 0.07, 0.12 * vol, 'bandpass', 420, 260, 1.6); if (hard && Math.random() < 0.25) squeak(b, vol * 1.3, toe, 1.1); if (s === 'water') b.tone('sine', 140, 340, toe + 0.05, 0.09, 0.1 * vol, 0.02); }
  else if (feet === 'sneakers' && hard && Math.random() < 0.12) squeak(b, vol, toe, 1.5);
  else if (feet === 'boots_winter' && !soft) b.noise(0, 0.08, 0.14 * vol, 'lowpass', 320, 140);
}

/** One gesture of somebody building. Called a few times a second at most; returns seconds until the next. */
export function buildWork(b: Brush, i: number): number {
  const phase = Math.floor(i / 5) % 3;
  if (phase === 2) { // drill: motor climbs, bites, lets go
    const len = R(0.7, 1.1); b.tone('sawtooth', 95, 310, 0, len, 0.1, 0.12, 2100).tone('sawtooth', 191, 623, 0.02, len, 0.05, 0.14, 2800).noise(0.15, len * 0.8, 0.1, 'bandpass', 2700, 1900, 1.4, 0.1).tone('square', 38, 52, 0, len, 0.03, 0.1, 500);
    return len + R(0.35, 0.7);
  }
  const f = R(0.92, 1.08), wood = phase === 0, v = 0.75 + Math.random() * 0.3; // hammer, on timber or on a steel fixing
  b.noise(0, 0.014, 0.34 * v, 'bandpass', 3000, 1900, 1.2, 0.001).tone('sine', 155 * f, 78, 0, 0.12, 0.4 * v, 0.002);
  if (wood) b.tone('triangle', 410 * f, 380 * f, 0, 0.07, 0.17 * v).tone('sine', 930 * f, 905 * f, 0, 0.04, 0.08 * v).noise(0.01, 0.06, 0.12 * v, 'bandpass', 720, 480, 1.6);
  else b.tone('sine', 1180 * f, 1176 * f, 0, 0.3, 0.09 * v).tone('sine', 2790 * f, 2780 * f, 0, 0.18, 0.055 * v).tone('sine', 4410 * f, 4400 * f, 0, 0.09, 0.03 * v);
  return i % 5 === 4 ? R(0.7, 1.2) : R(0.36, 0.48);
}
/** Ember pop inside an iron box. */
export const ember = (b: Brush) => { b.noise(0, R(0.004, 0.016), R(0.1, 0.4), 'bandpass', R(1200, 3600), R(700, 1400), 1.6, 0.001); if (Math.random() < 0.2) b.tone('triangle', 620, 610, 0, 0.12, 0.05).noise(0.02, 0.12, 0.08, 'lowpass', 600, 200); };
export const tankDrip = (b: Brush) => { const f = R(520, 820); b.tone('sine', f, f * 1.9, 0, 0.06, 0.24, 0.002).tone('sine', f * 0.5, f * 0.72, 0.05, 0.16, 0.12, 0.004).noise(0, 0.01, 0.06, 'highpass', 3000); };
