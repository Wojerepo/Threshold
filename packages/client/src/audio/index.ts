/**
 * Audio engine: WebAudio synthesis only.
 *
 *  beds + effects + radio tune + reverb -> tape (wow, flutter) -> dropouts -> tone filter -> master -> limiter -> soft clip
 *  body sounds, voices (direct + radio path) ------------------------------------------------^
 *
 * Sanity has no meter, so the body sounds here (heart, breath, whispers, steps that are not yours) are deliberately
 * independent of the visual glitch slider, and each has a caption.
 */
import * as content from '@threshold/content';
import {
  clamp, defaultSettings, forward, lerp, rotY, waterDepthAt, wrapAngle, yawTo,
  type AmbienceDef, type EntityDef, type EntityView, type FloorDef, type GameEvent, type PlayerView, type RoomInst, type Settings, type SoundKey,
} from '@threshold/shared';
import type { GameView, IAudio } from '../contracts.ts';
import { RadioTune } from './radio.ts';
import { Space, roomVolume, type Heard } from './space.ts';
import { Bank, Brush, ONESHOTS, RECIPES, step, type Surface, type VoiceKind } from './synth.ts';

const lib = content as unknown as { FLOORS?: Map<string, FloorDef>; ENTITIES?: Map<string, EntityDef> };
const rnd = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const HUB: AmbienceDef = { hum: 0.22, hvac: 0.2, drip: 0.05, wind: 0.04, machinery: 0.05, water: 0, tone: 55, reverb: 0.18, footstep: 'concrete', oneshots: ['creak', 'pipe'] };
const UNKNOWN: AmbienceDef = { ...HUB, hum: 0.3, hvac: 0.3, tone: 50, reverb: 0.4, footstep: 'carpet' };
const RADIO_ITEM = 'item.tech.radio';
const NOWHERE = { features: {} } as RoomInst;

const CAPTIONS: Partial<Record<SoundKey, string>> = {
  door: '[a door]', break: '[something breaks]', gun: '[gunshot]', glass: '[glass shatters]', generator: '[generator]', beacon: '[beacon pulse]', fire: '[flames]', splash: '[splash]',
  threshold_open: '[the threshold opens]', threshold_pulse: '[the threshold throbs]', threshold_seal: '[the threshold is sealing]', shift: '[walls grinding. a room has moved]',
  light_break: '[a light bursts]', blackout: '[the lights go out]', power_down: '[power fails]', power_up: '[power returns]', noise: '[an alarm shrills]', ping: '[ping]', down: '[a body falls]', die: '[silence]',
  e_growl: '[growling]', e_chitter: '[chittering]', e_wind: '[cold wind with nothing behind it]', e_laugh: '[laughter]', e_mimic: '[a voice, not quite words]', e_flutter: '[wings]', e_wet: '[something wet, dragging]',
  e_boom: '[a deep boom]', e_click: '[clicking]', e_screech: '[screech]', e_steps: '[heavy footsteps]',
};
const VOCAL: Record<Exclude<EntityDef['voice'], 'silence'>, { kind: VoiceKind; key: SoundKey; every: [number, number] }> = {
  growl: { kind: 'growl', key: 'e_growl', every: [4, 9] }, chitter: { kind: 'chitter', key: 'e_chitter', every: [2, 6] }, wind: { kind: 'wind', key: 'e_wind', every: [4, 8] },
  laugh: { kind: 'laugh', key: 'e_laugh', every: [5, 11] }, mimic: { kind: 'mimic', key: 'e_mimic', every: [6, 13] }, flutter: { kind: 'flutter', key: 'e_flutter', every: [0.9, 2.4] },
  wet: { kind: 'wet', key: 'e_wet', every: [2, 5] }, boom: { kind: 'boom', key: 'e_boom', every: [6, 12] }, click: { kind: 'click', key: 'e_click', every: [1.5, 5] },
};
/** shapes that make no footfalls */
const FLOATS = new Set(['moth', 'swarm', 'grin', 'eye', 'window', 'puddle', 'leviathan', 'wraith']);

interface Spot { room: string; x: number; z: number }
interface Rig { panner: PannerNode; lp: BiquadFilterNode; gain: GainNode }
interface Loop { rig: Rig; stop(): void; pitch?: AudioParam; seen: boolean }
interface Beast { def?: EntityDef; rig: Rig; room: string; x: number; z: number; stride: number; steps: (Spot & { at: number; v: number })[]; nextVocal: number; hushUntil: number; nextHush: number; seen: boolean }
interface Voice { el: HTMLAudioElement | null; rig: Rig; radio: GainNode; hiss: GainNode; nodes: AudioNode[]; hissSrc: AudioBufferSourceNode; wasTalking: boolean }

export class AudioEngine implements IAudio {
  onCaption: IAudio['onCaption'] = null;
  readonly bank: Bank;
  private s: Settings = defaultSettings();
  private space = new Space();
  private master: GainNode; private dry: GainNode; private tape: DelayNode; private drop: GainNode; private tone: BiquadFilterNode; private wow: GainNode; private flutter: GainNode;
  private bus: Record<'amb' | 'fx' | 'music' | 'voice' | 'self', GainNode>;
  private send: GainNode; private verbs: { conv: ConvolverNode; gain: GainNode }[] = []; private verbOn = 0; private verbKey = ''; private irs = new Map<string, AudioBuffer>();
  private beds!: Record<'hum' | 'buzz' | 'drone' | 'hvac' | 'wind' | 'machinery' | 'water', GainNode>;
  private drones: OscillatorNode[] = []; private droneTone = 0;
  private thresh!: { gain: GainNode; pulse: GainNode; panner: PannerNode; osc: OscillatorNode[] };
  private loops = new Map<string, Loop>(); private beasts = new Map<string, Beast>(); private walkers = new Map<string, { stride: number }>(); private voices = new Map<string, Voice>();
  private tune: RadioTune | null = null;
  private live = 0; private lastKey = new Map<SoundKey, number>(); private said = new Map<string, number>(); private lastCaption = -9;
  private stride = 0; private next = { drip: 1, thump: 1, shot: 8, beat: 0, breath: 0, whisper: 6, phantom: 10, dropout: 5 }; private pulse = 0;
  private inhale = false; private wasBlackout = false; private lit = 1; private power: string | null = null;
  private view: GameView | null = null;

  constructor(readonly ctx: BaseAudioContext, out: AudioNode = ctx.destination) {
    const c = ctx;
    this.bank = new Bank(c);
    const gain = (v: number, to?: AudioNode) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // soft clip: identity up to 0.7, never beyond 0.97
    const clip = c.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }
    clip.curve = curve; clip.connect(out);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.22; lim.connect(clip);
    this.master = gain(this.s.master, lim);
    this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 20000; this.tone.connect(this.master);
    this.drop = gain(1, this.tone);
    this.tape = c.createDelay(0.1); this.tape.delayTime.value = 0.02; this.tape.connect(this.drop);
    this.dry = gain(1, this.tape);
    const lfo = (f: number) => { const o = c.createOscillator(), g = gain(0); o.frequency.value = f; o.connect(g).connect(this.tape.delayTime); o.start(); return g; };
    this.wow = lfo(0.55); this.flutter = lfo(7.3);
    this.bus = { amb: gain(this.s.ambience, this.dry), fx: gain(this.s.effects, this.dry), music: gain(this.s.music, this.dry), voice: gain(this.s.voice, this.master), self: gain(this.s.effects, this.master) };
    this.send = gain(0.2);
    for (let i = 0; i < 2; i++) { const g = gain(0, this.dry), conv = c.createConvolver(); this.send.connect(conv); conv.connect(g); this.verbs.push({ conv, gain: g }); }
    this.buildBeds();
  }

  // ---- plumbing -------------------------------------------------------------------------------------------------
  private set(p: AudioParam, v: number, tc = 0.15) { p.setTargetAtTime(v, this.ctx.currentTime, tc); }
  private rig(to: AudioNode, hrtf = false, sendAmt = 0.5): Rig {
    const c = this.ctx, panner = c.createPanner(), lp = c.createBiquadFilter(), gain = c.createGain();
    panner.panningModel = hrtf ? 'HRTF' : 'equalpower'; panner.distanceModel = 'inverse'; panner.refDistance = 1.6; panner.rolloffFactor = 1.15; panner.maxDistance = 60;
    lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.4; gain.gain.value = 0;
    lp.connect(gain).connect(panner).connect(to);
    if (sendAmt) { const s = c.createGain(); s.gain.value = sendAmt; panner.connect(s).connect(this.send); }
    return { panner, lp, gain };
  }
  private place(r: Rig, h: Heard | null, level: number, snap = false) {
    if (!h) { this.set(r.gain.gain, 0, 0.2); return; }
    r.panner.positionX.value = h.x; r.panner.positionZ.value = h.z;
    if (snap) { r.lp.frequency.value = h.cut; r.gain.gain.value = level * h.gain; }
    else { this.set(r.lp.frequency, h.cut, 0.12); this.set(r.gain.gain, level * h.gain, 0.12); }
  }
  private kill(r: Rig, then?: () => void) { this.set(r.gain.gain, 0, 0.05); setTimeout(() => { then?.(); r.gain.disconnect(); r.panner.disconnect(); }, 450); }

  /** Play a one-shot. No position = on the listener. Returns false if it was inaudible or over budget. */
  private shot(draw: (b: Brush) => void, at: Spot | null, vol = 1, o: { hrtf?: boolean; delay?: number; to?: AudioNode; force?: boolean; cut?: number } = {}): Heard | null | false {
    const v = this.view, c = this.ctx;
    let h: Heard | null = null;
    if (at) {
      h = v ? this.space.locate(v, at.room, at.x, at.z) : null;
      if (!h || vol * h.gain / Math.max(1, Math.hypot(h.x - v!.pose.x, h.z - v!.pose.z) / 1.6) < 0.004) return false;
      if (o.cut) h = { ...h, cut: Math.min(h.cut, o.cut) };
    }
    if (this.live >= (o.force ? 48 : 30)) return false;
    let entry: AudioNode, last: AudioNode;
    if (h) { const r = this.rig(o.to ?? this.bus.fx, o.hrtf, 0.5); this.place(r, h, vol, true); entry = r.lp; last = r.panner; }
    else { const g = c.createGain(), s = c.createGain(); g.gain.value = vol; s.gain.value = 0.25; g.connect(o.to ?? this.bus.fx); g.connect(s).connect(this.send); entry = last = g; }
    const b = new Brush(this.bank, entry, c.currentTime + 0.01 + (o.delay ?? 0));
    this.live++;
    try { draw(b); } finally { setTimeout(() => { this.live--; entry.disconnect(); last.disconnect(); }, (b.end + (o.delay ?? 0) + 0.3) * 1000); }
    return h;
  }
  play(key: SoundKey, at: Spot | null = null, vol = 1) {
    const now = this.ctx.currentTime, v = this.view;
    // several systems may report the same moment
    const gap = key === 'shift' || key === 'transit' || key === 'die' ? 0.35 : key.startsWith('e_') || key === 'step' ? 0 : 0.04;
    if (now - (this.lastKey.get(key) ?? -9) < gap) return;
    const h = this.shot(b => RECIPES[key](b, at && v ? this.surfaceAt(v, at) : 'concrete'), at, vol, { hrtf: key.startsWith('e_'), force: true });
    if (h === false) return;
    this.lastKey.set(key, now);
    const text = CAPTIONS[key];
    if (text) this.caption(text, h, key.startsWith('e_') ? 2.5 : 4);
  }

  /** Direction is relative to the camera: 0 = ahead, positive = to the left (same sense as yaw), null = no direction. */
  private caption(text: string, h: Heard | null, gap = 6) {
    const now = this.ctx.currentTime, v = this.view;
    if (!this.onCaption || !this.s.subtitles || now - (this.said.get(text) ?? -999) < gap || now - this.lastCaption < 0.25) return;
    this.said.set(text, now); this.lastCaption = now;
    const near = !v || !h || Math.hypot(h.x - v.pose.x, h.z - v.pose.z) < 0.7;
    this.onCaption(h && h.hops > 1 ? text.replace(/\]$/, ', muffled]') : text, near ? null : wrapAngle(yawTo(v.pose.x, v.pose.z, h.x, h.z) - v.pose.yaw));
  }

  // ---- continuous beds ------------------------------------------------------------------------------------------
  private buildBeds() {
    const c = this.ctx, amb = this.bus.amb;
    const g = (v = 0, to: AudioNode = amb) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const noise = (buf: AudioBuffer, rate = 1) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s; };
    const filt = (type: BiquadFilterType, f: number, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
    const mod = (p: AudioParam, hz: number, depth: number) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = hz; a.gain.value = depth; o.connect(a).connect(p); o.start(); };
    const B = this.beds = { hum: g(), buzz: g(), drone: g(), hvac: g(), wind: g(), machinery: g(), water: g() };
    // fluorescent ballast: 120 Hz with its harmonics, two tubes slightly out of tune
    const harm = c.createPeriodicWave(new Float32Array(12), new Float32Array([0, 1, 0.55, 0.34, 0.2, 0.26, 0.1, 0.13, 0.05, 0.07, 0.03, 0.04]));
    for (const f of [119.94, 120.31]) { const o = c.createOscillator(), a = g(0.5, B.hum); o.setPeriodicWave(harm); o.frequency.value = f; o.connect(a); mod(a.gain, 0.13 + (f % 1) / 4, 0.07); o.start(); }
    const bg = g(0.5, B.buzz); noise(this.bank.white).connect(filt('bandpass', 4300, 3)).connect(bg); mod(bg.gain, 120, 0.4);
    // room tone
    for (const m of [1, 1.498, 2.003]) { const o = c.createOscillator(), a = g(0.5 / m, B.drone); o.frequency.value = 55 * m; o.connect(a); mod(a.gain, 0.05 * m, 0.18 / m); o.start(); this.drones.push(o); }
    const hv = filt('lowpass', 340); noise(this.bank.brown).connect(hv).connect(B.hvac); mod(hv.frequency, 0.07, 90);
    noise(this.bank.white, 0.8).connect(filt('bandpass', 172, 9)).connect(g(0.7, B.hvac));
    const w1 = filt('bandpass', 420, 2.4), w2 = filt('bandpass', 860, 5), wg = g(0.5, B.wind);
    noise(this.bank.white, 0.9).connect(w1).connect(B.wind); noise(this.bank.white, 1.1).connect(w2).connect(wg);
    mod(w1.frequency, 0.11, 170); mod(w1.frequency, 0.037, 120); mod(w2.frequency, 0.083, 260); mod(wg.gain, 0.19, 0.4);
    const ml = filt('lowpass', 260, 1.2); ml.connect(B.machinery);
    for (const f of [48.7, 49.3, 73.4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(g(0.28, ml)); o.start(); }
    const wa = filt('lowpass', 620), wbg = g(0.25, B.water); noise(this.bank.brown, 0.8).connect(wa).connect(B.water); noise(this.bank.white, 0.7).connect(filt('bandpass', 1300, 1.4)).connect(wbg); mod(wa.frequency, 0.21, 230); mod(wbg.gain, 0.33, 0.2);
    // the threshold, always somewhere ahead of you
    const panner = c.createPanner(); panner.panningModel = 'equalpower'; panner.refDistance = 3; panner.rolloffFactor = 0.2; panner.connect(this.bus.fx);
    const gain = g(0, panner), pulse = g(0.6, gain), lp = filt('lowpass', 520); lp.connect(pulse);
    const osc = [55, 82.7, 110.6, 164.4].map((f, i) => { const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.connect(g(0.42 / (i + 1), lp)); o.start(); return o; });
    this.thresh = { gain, pulse, panner, osc };
  }
  private impulse(secs: number, bright: number): AudioBuffer {
    const key = `${secs.toFixed(1)}:${bright}`;
    let b = this.irs.get(key);
    if (!b) {
      const sr = this.ctx.sampleRate, n = Math.floor(sr * (secs + 0.05)); b = this.ctx.createBuffer(2, n, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch); let y = 0;
        for (let i = 0; i < n; i++) { const t = i / sr, k = clamp(bright * Math.exp(-t * 1.6 / secs), 0.03, 1); y += ((Math.random() * 2 - 1) - y) * k; d[i] = y * Math.exp(-6.2 * t / secs) * Math.min(1, t * 400); }
        for (let e = 0; e < 5; e++) { const i = Math.floor(sr * rnd(0.004, 0.02 + secs * 0.03)); if (i < n) d[i] = d[i]! + (Math.random() < 0.5 ? -1 : 1) * 0.35 * bright; }
      }
      this.irs.set(key, b);
    }
    return b;
  }
  private setRoom(r: RoomInst | undefined, a: AmbienceDef) {
    if (!r) return;
    const soft = a.footstep === 'carpet' || a.footstep === 'snow';
    const raw = r.features.outdoor ? 0.4 : (0.18 + Math.cbrt(roomVolume(r)) * 0.16) * (0.5 + a.reverb * 1.7) * (soft ? 0.6 : 1);
    const secs = Math.max(0.4, Math.round(clamp(raw, 0.2, 4.5) * 2.5) / 2.5), key = `${secs}:${soft}`;  // 0.4 s steps keep the cache small
    this.set(this.send.gain, (0.12 + a.reverb * 0.55) * (soft ? 0.6 : 1), 0.4);
    if (key === this.verbKey) return;
    this.verbKey = key; this.verbOn ^= 1;
    const on = this.verbs[this.verbOn]!, off = this.verbs[this.verbOn ^ 1]!;
    on.conv.buffer = this.impulse(secs, soft ? 0.25 : 0.7);
    this.set(on.gain.gain, 0.9, 0.12); this.set(off.gain.gain, 0, 0.12);
  }
  private surfaceAt(v: GameView, at: Spot): Surface {
    const r = v.rooms.get(at.room);
    return !r ? 'concrete' : waterDepthAt(r, at.x, at.z) > 0.04 ? 'water' : this.ambienceOf(r).footstep;
  }
  private ambienceOf(r: RoomInst | undefined): AmbienceDef { return !r || r.floorId === 'hub' ? HUB : lib.FLOORS?.get(r.floorId)?.ambience ?? UNKNOWN; }

  // ---- IAudio ---------------------------------------------------------------------------------------------------
  unlock() { const c = this.ctx as AudioContext; if (c.state !== 'running' && c.resume) void c.resume().catch(() => {}); for (const v of this.voices.values()) void v.el?.play().catch(() => {}); }
  applySettings(s: Settings) {
    this.s = s;
    this.set(this.master.gain, clamp(s.master), 0.05); this.set(this.bus.amb.gain, clamp(s.ambience), 0.05); this.set(this.bus.fx.gain, clamp(s.effects), 0.05); this.set(this.bus.self.gain, clamp(s.effects), 0.05);
    this.set(this.bus.voice.gain, clamp(s.voice), 0.05); this.set(this.bus.music.gain, clamp(s.music), 0.05);
  }
  onEvent(ev: GameEvent, view: GameView) {
    this.view = view;
    switch (ev.e) {
      case 'sound': {
        if (!Object.hasOwn(RECIPES, ev.key)) return;
        const at = ev.room !== undefined && ev.x !== undefined && ev.z !== undefined ? { room: ev.room, x: ev.x, z: ev.z } : null;
        if (ev.key === 'step') { // walkers already make their own steps; this is for everything else
          const p = view.pose; if (!at || (at.room === p.room && Math.hypot(at.x - p.x, at.z - p.z) < 1.2) || view.players.some(q => q.room === at.room && Math.hypot(at.x - q.x, at.z - q.z) < 1.2)) return;
        }
        // the creature just spoke through the simulation: do not talk over it
        if (at && ev.key.startsWith('e_')) for (const b of this.beasts.values()) if (b.room === at.room && Math.hypot(b.x - at.x, b.z - at.z) < 2) b.nextVocal = this.ctx.currentTime + rnd(3, 7);
        this.play(ev.key, at, clamp(ev.vol ?? 1, 0, 1.5)); break;
      }
      case 'transit': this.play('transit', null, 0.7); break;
      case 'shift': this.play('shift', null, 0.55); break;
      case 'hurt': this.play('hurt', null, clamp(0.45 + ev.amount / 60, 0.45, 1)); break;
      case 'died': this.play('die'); break;
      case 'doc': this.play('page', null, 0.6); break;
      case 'milestone': this.play('unlock', null, 0.7); break;
      case 'ping': this.play('ping', { room: ev.room, x: ev.x, z: ev.z }, 1.2); break;
      case 'chat': if (ev.radio) this.squelch(0.5); break;
    }
  }
  update(view: GameView) {
    this.view = view;
    const c = this.ctx, now = c.currentTime, dt = clamp(view.dt, 0, 0.25), p = view.pose, L = c.listener, f = forward(p.yaw);
    if (L.positionX) { L.positionX.value = p.x; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = 0; L.forwardZ.value = f.z; }
    else { L.setPosition(p.x, 0, p.z); L.setOrientation(f.x, 0, f.z, 0, 1, 0); }
    const room = view.rooms.get(p.room), a = this.ambienceOf(room), hub = !room || room.floorId === 'hub';
    this.setRoom(room, a);
    this.ambience(view, room, a, hub, dt, now);
    this.selfSteps(view, room, dt);
    this.others(view, dt);
    this.creatures(view, dt, now);
    this.hubLoops(view, hub);
    this.threshold(view, now, dt);
    this.mind(view, now);
    for (const [id, v] of this.voices) this.placeVoice(id, v, view);
  }

  // ---- places ---------------------------------------------------------------------------------------------------
  private ambience(view: GameView, room: RoomInst | undefined, a: AmbienceDef, hub: boolean, dt: number, now: number) {
    const power = view.base?.power.state ?? null, out = !!view.run?.blackout && !hub;
    const dark = out || !!room?.features.dark || (hub && power === 'blackout');
    let working = 0, nearest = 9;
    for (const l of room?.lights ?? []) if (!l.broken) { working++; nearest = Math.min(nearest, Math.hypot(l.x - view.pose.x, l.z - view.pose.z)); }
    this.lit += ((dark || (room?.lights.length && !working) ? 0 : 1) - this.lit) * Math.min(1, dt * 6);
    if (out && !this.wasBlackout) this.play('blackout', null, 0.6);
    this.wasBlackout = out;
    if (hub && this.power && power && power !== this.power) this.play(power === 'ok' ? 'power_up' : 'power_down', null, 0.6);
    this.power = power;
    // a silent thing nearby is heard as the room going quiet
    let hush = 1;
    for (const b of this.beasts.values()) if (b.def?.voice === 'silence') { const h = this.space.locate(view, b.room, b.x, b.z); if (h) hush = Math.min(hush, clamp((Math.hypot(h.x - view.pose.x, h.z - view.pose.z) - 2) / 12, 0.08, 1)); }
    if (hush < 0.35) this.caption('[the hum fades. it is too quiet]', null, 40);
    const near = 0.55 + 0.45 * clamp(1 - nearest / 5), sag = power === 'brownout' && hub ? 0.6 : 1, B = this.beds;
    this.set(B.hum.gain, a.hum * 0.085 * this.lit * near * hush * sag);
    this.set(B.buzz.gain, a.hum * 0.03 * this.lit * near * hush);
    this.set(B.drone.gain, (0.03 + a.reverb * 0.05) * hush, 0.6);
    this.set(B.hvac.gain, a.hvac * 0.2 * (dark ? 0.15 : 1) * hush, 0.5);
    this.set(B.wind.gain, (a.wind + (room?.features.outdoor ? 0.15 : 0)) * 0.3 * hush, 0.8);
    this.set(B.machinery.gain, a.machinery * 0.12 * hush, 0.5);
    this.set(B.water.gain, Math.max(a.water, room?.features.water ? 0.4 : 0) * 0.2 * hush, 0.5);
    if (a.tone !== this.droneTone) { this.droneTone = a.tone; [1, 1.498, 2.003].forEach((m, i) => this.set(this.drones[i]!.frequency, clamp(a.tone, 25, 400) * m, 0.8)); }
    if (!room) return;
    if (a.drip > 0 && now > this.next.drip) {
      this.next.drip = now + rnd(0.4, 2.4) / Math.max(0.12, a.drip);
      const f = rnd(900, 1900);
      this.shot(b => b.tone('sine', f, f * 1.7, 0, 0.07, 0.16, 0.002).tone('sine', f * 0.6, f * 0.95, 0.07, 0.09, 0.05), { room: room.id, x: rnd(-0.45, 0.45) * room.w, z: rnd(-0.45, 0.45) * room.d }, 0.6 * hush, { to: this.bus.amb });
    }
    if (a.machinery > 0.15 && now > this.next.thump) {
      this.next.thump = now + 1.35;
      this.shot(b => b.tone('sine', 62, 36, 0, 0.3, 0.3, 0.01).noise(0.02, 0.16, 0.07, 'bandpass', 640, 300, 2).noise(0.62, 0.3, 0.05, 'highpass', 2600, 1700, 0.7, 0.08), null, a.machinery * 0.35 * hush, { to: this.bus.amb });
    }
    if (a.oneshots.length && now > this.next.shot) {
      this.next.shot = now + rnd(11, 34) * (hub ? 2.5 : 1);
      const o = ONESHOTS[a.oneshots[Math.floor(Math.random() * a.oneshots.length)]!];
      // from beyond one of the doors, or from a wall that has none
      const far = room.doors.map(d => d.to?.room).filter((r): r is string => !!r && view.rooms.has(r)), via = far[Math.floor(Math.random() * far.length)];
      const at = via && Math.random() < 0.75 ? { room: via, x: rnd(-2, 2), z: rnd(-2, 2) } : { room: room.id, x: (Math.random() < 0.5 ? -1 : 1) * room.w * 0.75, z: rnd(-0.6, 0.6) * room.d };
      if (o) { const h = this.shot(b => o.play(b, a.footstep), at, 0.75 * hush, { to: this.bus.amb, cut: 1700 }); if (h !== false) this.caption(o.caption, h, 10); }
    }
  }
  private selfSteps(view: GameView, room: RoomInst | undefined, dt: number) {
    const p = view.pose;
    if (view.self.state !== 'alive' || !room || p.speed < 0.25) { this.stride = Math.min(this.stride, 0.45); return; }
    this.stride += p.speed * dt;
    if (this.stride < (p.sprinting ? 1.25 : p.crouch ? 0.6 : 0.82)) return;
    this.stride = 0;
    const s = this.surfaceAt(view, p);
    this.shot(b => step(b, s), null, (p.sprinting ? 0.85 : p.crouch ? 0.16 : 0.42) * rnd(0.85, 1.1));
    if (view.self.carrying && Math.random() < 0.35) this.shot(b => ONESHOTS.creak.play(b, s), null, 0.25);
  }
  private others(view: GameView, dt: number) {
    const here = new Set<string>();
    for (const p of view.players) {
      here.add(p.id);
      let w = this.walkers.get(p.id); if (!w) this.walkers.set(p.id, (w = { stride: Math.random() * 0.8 }));
      if (p.state !== 'alive' || !p.moving) { w.stride = 0.4; continue; }
      w.stride += (p.moving === 2 ? 4.6 : p.crouch ? 1.2 : 2.5) * dt;
      if (w.stride < (p.moving === 2 ? 1.25 : 0.82)) continue;
      w.stride = 0;
      const h = this.shot(b => step(b, this.surfaceAt(view, p)), p, p.moving === 2 ? 1.5 : p.crouch ? 0.3 : 0.85);
      if (h && h.hops > 0) this.caption('[footsteps]', h, 12);
    }
    for (const id of this.walkers.keys()) if (!here.has(id)) this.walkers.delete(id);
  }

  // ---- things that live here ------------------------------------------------------------------------------------
  private creatures(view: GameView, dt: number, now: number) {
    for (const b of this.beasts.values()) b.seen = false;
    for (const e of view.entities) {
      let b = this.beasts.get(e.id);
      if (!b) this.beasts.set(e.id, (b = { def: lib.ENTITIES?.get(e.def), rig: this.rig(this.bus.fx, true, 0.6), x: e.x, z: e.z, room: e.room, stride: 0, steps: [], nextVocal: now + rnd(0.5, 5), hushUntil: 0, nextHush: now + rnd(8, 25), seen: true }));
      b.seen = true;
      this.creature(view, e, b, dt, now);
    }
    for (const [id, b] of this.beasts) if (!b.seen) { this.beasts.delete(id); this.kill(b.rig); }
  }
  private creature(view: GameView, e: EntityView, b: Beast, dt: number, now: number) {
    const moved = b.room === e.room ? Math.hypot(e.x - b.x, e.z - b.z) : 0;
    b.x = e.x; b.z = e.z; b.room = e.room;
    if (e.state === 'dead') { b.steps.length = 0; return; }
    const loc = this.space.locate(view, e.room, e.x, e.z);
    this.place(b.rig, loc, 1);
    // now and then it simply stops making any sound at all
    if (now > b.nextHush) { b.hushUntil = now + rnd(2.5, 7) * (0.6 + e.heat); b.nextHush = b.hushUntil + rnd(10, 30); }
    const hushed = now < b.hushUntil, big = b.def?.look.scale ?? 1, human = !!e.disguise;
    if (!b.def || !FLOATS.has(b.def.look.shape)) {
      b.stride += Math.min(moved, 1);
      if (b.stride > (human ? 0.79 : 0.7 + 0.35 * big)) {
        b.stride = 0;
        // its steps arrive late, by an amount that wanders: the ear and the eye disagree
        const late = (human ? 0.09 : 0.16) + 0.3 * e.heat * (0.5 + 0.5 * Math.sin(now * 0.7 + e.phase));
        if (!hushed && Math.random() > 0.08) b.steps.push({ at: now + late, room: e.room, x: e.x, z: e.z, v: human ? 0.85 : clamp(0.55 + 0.4 * big, 0.5, 1.6) });
      } else if (b.stride > 0.2 && moved < 0.25 * dt) { // it has stopped. one step more than it took
        b.stride = 0;
        if (Math.random() < 0.4 && !hushed) b.steps.push({ at: now + rnd(0.35, 0.7), room: e.room, x: e.x, z: e.z, v: 0.5 });
      }
      while (b.steps.length && b.steps[0]!.at <= now) {
        const s = b.steps.shift()!, surf = this.surfaceAt(view, s);
        const h = this.shot(k => { if (human) step(k, surf); else { step(k, surf, 0, 0.8); k.tone('sine', 66 / big, 36 / big, 0, 0.12, 0.3); } }, s, s.v, { hrtf: true });
        if (h) this.caption(human ? '[footsteps]' : '[footsteps that do not match]', h, human ? 12 : 9);
      }
    }
    const v = b.def?.voice;
    if (!v || v === 'silence' || now < b.nextVocal) return;
    const voc = VOCAL[v], hunting = e.state === 'hunting' ? 1 : e.state === 'alerted' ? 0.6 : 0.3;
    b.nextVocal = now + rnd(voc.every[0], voc.every[1]) / (0.5 + hunting) * (human ? 3 : 1);
    if (hushed || !loc || this.live > 30) return;
    const g = this.ctx.createGain(); g.connect(b.rig.lp);
    const rate = rnd(0.72, 1.12) / Math.cbrt(clamp(big, 0.4, 3)), brush = new Brush(this.bank, g, this.ctx.currentTime + 0.02), peak = 0.28 + 0.4 * hunting;
    brush.grain(voc.kind, 0, rate, peak, { offset: rnd(0, 0.4) });
    if (Math.random() < 0.35 + e.heat * 0.4) brush.grain(voc.kind, rnd(0.05, 0.4), rate * (Math.random() < 0.5 ? 0.5 : 1.5), peak * 0.5, { reverse: true });
    if (e.heat > 0.6) for (let i = 0; i < 4; i++) brush.grain(voc.kind, 0.3 + i * 0.09, rate * 1.02, peak * 0.4, { offset: 0.3, dur: 0.07 }); // stuck tape
    this.live++;
    setTimeout(() => { this.live--; g.disconnect(); }, (brush.end + 0.3) * 1000);
    this.caption(CAPTIONS[voc.key]!, loc, 7);
  }

  // ---- home -----------------------------------------------------------------------------------------------------
  private hubLoops(view: GameView, hub: boolean) {
    for (const l of this.loops.values()) l.seen = false;
    let radio: (Spot & { level: number }) | null = null;
    const home = view.rooms.get('hub') ?? (hub ? view.rooms.get(view.pose.room) : undefined), base = view.base;
    if (home && base) {
      const live = base.power.state !== 'blackout';
      const keep = (id: string, x: number, z: number, level: number, make: () => Omit<Loop, 'seen'>, volt = 1) => {
        let l = this.loops.get(id); if (!l) this.loops.set(id, (l = { ...make(), seen: true }));
        l.seen = true; this.place(l.rig, this.space.locate(view, home.id, x, z), level);
        if (l.pitch) this.set(l.pitch, 0.7 + 0.3 * clamp(volt), 0.4);
      };
      for (const f of base.furniture) {
        const id = f.itemId, powered = f.powered && f.on;
        if (/\.(fridge|freezer)\./.test(id) && powered) keep(f.uid, f.x, f.z, 0.2, () => this.motor([50, 100, 150.4, 201], 260, 0.1), f.volt);
        else if (/\.generator\./.test(id) && f.on && (id.includes('anomalous') || f.fuel === undefined || f.fuel > 0)) keep(f.uid, f.x, f.z, 0.6, () => this.motor([31, 62, 93.5, 124], 480, 0.5, 15.5));
        else if (/\.(stove|kettle)\./.test(id) && powered && view.self.station === 'stove') keep(f.uid, f.x, f.z, 0.3, () => this.kettle());
        else if (id === 'furniture.radio.tabletop' && powered) radio ??= { room: home.id, x: f.x, z: f.z, level: 0.55 };
      }
      const term = home.props.find(p => p.kind === 'fix_terminal');
      if (term && live) keep('terminal', term.x, term.z, 0.11, () => this.motor([118, 236.5], 700, 0.6));
      if (!radio && live && !base.furniture.some(f => f.itemId === 'furniture.radio.tabletop')) radio = { room: home.id, x: home.w * 0.42, z: -home.d * 0.42, level: 0.1 }; // someone left one on behind the wall
    }
    for (const [id, l] of this.loops) if (!l.seen) { this.loops.delete(id); this.kill(l.rig, () => l.stop()); }
    // music belongs to the hub and only to the hub
    if (radio && hub) {
      this.tune ??= new RadioTune(this.bank, this.rig(this.bus.music, false, 0.35));
      this.tune.tick();
      const h = this.space.locate(view, radio.room, radio.x, radio.z); this.place(this.tune.rig, h, radio.level);
      if (radio.level > 0.3) this.caption('[a radio, playing something from before]', h, 240);
    } else if (this.tune) this.place(this.tune.rig, null, 0);
  }
  private motor(freqs: number[], cut: number, noise: number, chug = 0): Omit<Loop, 'seen'> {
    const c = this.ctx, rig = this.rig(this.bus.amb, false, 0.25), lp = c.createBiquadFilter(), amp = c.createGain(), pitch = c.createConstantSource();
    lp.type = 'lowpass'; lp.frequency.value = cut; amp.gain.value = chug ? 0.55 : 0.9; lp.connect(amp).connect(rig.lp); pitch.offset.value = 1; pitch.start();
    const src: AudioScheduledSourceNode[] = [pitch];
    freqs.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), m = c.createGain(); o.type = chug ? 'sawtooth' : 'triangle'; o.frequency.value = 0; m.gain.value = f; pitch.connect(m).connect(o.frequency); g.gain.value = 0.4 / (i + 1); o.connect(g).connect(lp); o.start(); src.push(o); });
    const n = c.createBufferSource(), ng = c.createGain(); n.buffer = this.bank.brown; n.loop = true; ng.gain.value = noise; n.connect(ng).connect(lp); n.start(); src.push(n);
    if (chug) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = chug; g.gain.value = 0.35; o.connect(g).connect(amp.gain); o.start(); src.push(o); }
    return { rig, pitch: pitch.offset, stop: () => src.forEach(s => s.stop()) };
  }
  private kettle(): Omit<Loop, 'seen'> {
    const c = this.ctx, rig = this.rig(this.bus.amb, false, 0.3), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(), t = c.currentTime;
    n.buffer = this.bank.white; n.loop = true; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(1500, t + 9); g.gain.setValueAtTime(0.05, t); g.gain.linearRampToValueAtTime(0.4, t + 9);
    o.frequency.setValueAtTime(1700, t); o.frequency.linearRampToValueAtTime(2350, t + 12); og.gain.setValueAtTime(0, t); og.gain.setValueAtTime(0, t + 8); og.gain.linearRampToValueAtTime(0.06, t + 12);
    n.connect(f).connect(g).connect(rig.lp); o.connect(og).connect(rig.lp); n.start(); o.start();
    return { rig, stop: () => { n.stop(); o.stop(); } };
  }

  // ---- the way back ---------------------------------------------------------------------------------------------
  private threshold(view: GameView, now: number, dt: number) {
    const s = view.self.signal, th = this.thresh, run = view.run;
    if (!s || !run) { this.set(th.gain.gain, 0, 0.4); return; }
    const u = clamp(run.total > 0 ? run.t / run.total : 0), str = clamp(s.strength), sealing = run.phase === 'sealing';
    const d = forward(s.yaw + (Math.random() - 0.5) * s.jitter * 1.2), P = th.panner;
    P.positionX.value = view.pose.x + d.x * 4; P.positionZ.value = view.pose.z + d.z * 4;
    this.set(th.gain.gain, run.phase === 'sealed' ? 0 : (0.02 + 0.3 * str * str) * (0.75 + 0.5 * u), 0.3);
    // slow breath at the start, a racing pulse at the end
    this.pulse = (this.pulse + (0.35 + 2.6 * u * u + (sealing ? 1.4 : 0)) * dt) % 1;
    this.set(th.pulse.gain, 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.cos(this.pulse * Math.PI * 2), 2 + 3 * u), 0.03);
    th.osc.forEach((o, i) => this.set(o.detune, u * 160 + (sealing ? 120 : 0) + Math.sin(now * (1 + i)) * s.jitter * 60, 0.2));
    if (str > 0.6 && run.phase !== 'sealed') { const e = forward(s.yaw); this.caption(u > 0.8 ? '[the threshold, pulsing fast]' : '[the threshold hums]', { x: view.pose.x + e.x * 4, z: view.pose.z + e.z * 4, hops: 0, cut: 0, gain: 1 }, u > 0.8 ? 14 : 30); }
  }

  // ---- you ------------------------------------------------------------------------------------------------------
  private mind(view: GameView, now: number) {
    const me = view.self, k = me.corruption, p = view.pose, room = view.rooms.get(p.room);
    const bad = clamp(k.sanity), fear = clamp(Math.max(bad, k.proximity * 0.7));
    const g = clamp(Math.max(k.sanity, k.stability * 0.9, k.proximity * 0.75) + k.base * 0.3) * clamp(this.s.glitch);
    this.set(this.wow.gain, 0.00025 * g + 0.0032 * g * g, 0.4); this.set(this.flutter.gain, 0.00014 * g * g, 0.4);
    const under = me.breath < 0.999 && waterDepthAt(room ?? NOWHERE, p.x, p.z) > 1;
    this.set(this.tone.frequency, under ? 420 : me.state === 'downed' ? 900 : lerp(20000, 5200, Math.max(clamp(k.health * 1.3 - 0.4), g * 0.5)), 0.2);
    if (g > 0.35 && now > this.next.dropout) {
      const len = rnd(0.03, 0.05 + 0.22 * g), d = this.drop.gain;
      this.next.dropout = now + len + 0.1 + rnd(2, 12) / (0.3 + g);
      d.setValueAtTime(1, now); d.linearRampToValueAtTime(0.12, now + 0.008); d.setValueAtTime(0.12, now + len); d.linearRampToValueAtTime(1, now + len + 0.02);
      if (Math.random() < 0.5) this.shot(b => b.noise(0, len, 0.12, 'highpass', 3000), null, g, { to: this.bus.self });
    }
    if (me.state === 'dead') return;
    const heart = Math.max(clamp((fear - 0.3) / 0.7), clamp((k.health - 0.45) / 0.55), me.state === 'downed' ? 0.8 : 0);
    if (heart > 0.02 && now > this.next.beat) {
      this.next.beat = now + 60 / lerp(62, 138, heart);
      this.shot(b => b.tone('sine', 62, 38, 0, 0.13, 0.5, 0.008).tone('sine', 52, 34, 0.19 - heart * 0.05, 0.14, 0.34, 0.008), null, 0.18 + 0.6 * heart, { to: this.bus.self });
      if (heart > 0.25) this.caption('[heartbeat]', null, 25);
    }
    const effort = Math.max(clamp((bad - 0.4) / 0.6), clamp((35 - me.stamina) / 35), me.sick ? 0.3 : 0);
    if (effort > 0.05 && !under && now > this.next.breath) {
      const len = lerp(1.5, 0.55, effort), inhale = this.inhale = !this.inhale; this.next.breath = now + len * (inhale ? 1 : 1.15);
      this.shot(b => { if (inhale) b.noise(0, len * 0.8, 0.17, 'bandpass', 900, 1700, 1.1, len * 0.4); else b.noise(0, len * 0.9, 0.2, 'bandpass', 1100, 520, 1, len * 0.25); }, null, 0.2 + 0.5 * effort, { to: this.bus.self });
      if (bad > 0.6) this.caption('[ragged breathing]', null, 30);
    }
    if (bad > 0.5 && now > this.next.whisper) {
      this.next.whisper = now + rnd(4, 15) / (0.4 + bad);
      const a = rnd(0, 6.28), d = rnd(0.6, 2);
      const h = this.shot(b => { b.grain('whisper', 0, rnd(0.8, 1.15), 0.3, { reverse: Math.random() < 0.5, offset: rnd(0, 0.5) }); if (bad > 0.75) b.grain('mimic', 0.3, 0.7, 0.12, { reverse: true, lp: 1600 }); }, { room: p.room, x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }, 0.35 + 0.6 * bad, { hrtf: true, to: this.bus.self });
      if (h) this.caption('[whispering, close]', h, 14);
    }
    if (bad > 0.65 && now > this.next.phantom) { // steps behind you, in time with none of yours
      this.next.phantom = now + rnd(14, 38);
      const r = rotY(rnd(-0.6, 0.6), 1, p.yaw), surf = this.surfaceAt(view, p);
      const h = this.shot(b => { for (let i = 0; i < 3; i++) step(b, surf, i * 0.46, 0.6 + i * 0.2); }, { room: p.room, x: p.x + r.x * 3, z: p.z + r.z * 3 }, 1, { hrtf: true });
      if (h) this.caption('[footsteps, behind you]', h, 20);
    }
  }

  // ---- people ---------------------------------------------------------------------------------------------------
  private squelch(vol: number) { this.shot(b => b.noise(0, 0.07, 0.3, 'bandpass', 1900, 1500, 0.8).tone('square', 1150, 1150, 0.05, 0.05, 0.03), null, vol, { to: this.bus.voice }); }
  attachVoice(playerId: string, stream: MediaStream) {
    this.detachVoice(playerId);
    const c = this.ctx as AudioContext;
    if (!c.createMediaStreamSource || !stream.getAudioTracks().length) return;
    // Chromium only pulls a remote WebRTC stream through WebAudio while a media element is also playing it
    let el: HTMLAudioElement | null = null;
    if (typeof Audio !== 'undefined') { el = new Audio(); el.muted = true; el.srcObject = stream; void el.play().catch(() => {}); }
    const src = c.createMediaStreamSource(stream), rig = this.rig(this.bus.voice, true, 0.45);
    rig.panner.refDistance = 2; rig.panner.rolloffFactor = 1.4;
    src.connect(rig.lp);
    const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), drive = c.createWaveShaper(), comp = c.createDynamicsCompressor(), radio = c.createGain(), hiss = c.createGain(), hissSrc = c.createBufferSource(), hb = c.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 420; lp.type = 'lowpass'; lp.frequency.value = 2700; lp.Q.value = 1.1;
    const curve = new Float32Array(513); for (let i = 0; i < 513; i++) curve[i] = Math.tanh((i / 256 - 1) * 3.2) * 0.8; drive.curve = curve;
    comp.threshold.value = -30; comp.ratio.value = 9; radio.gain.value = 0; hiss.gain.value = 0;
    src.connect(hp).connect(lp).connect(drive).connect(comp).connect(radio).connect(this.bus.voice);
    hissSrc.buffer = this.bank.white; hissSrc.loop = true; hb.type = 'bandpass'; hb.frequency.value = 1900; hb.Q.value = 0.6; hissSrc.connect(hb).connect(hiss).connect(this.bus.voice); hissSrc.start();
    this.voices.set(playerId, { el, rig, radio, hiss, hissSrc, nodes: [src, hp, lp, drive, comp, radio, hiss, hb], wasTalking: false });
  }
  detachVoice(playerId: string) {
    const v = this.voices.get(playerId); if (!v) return;
    this.voices.delete(playerId);
    v.hissSrc.stop(); for (const n of v.nodes) n.disconnect(); v.rig.gain.disconnect(); v.rig.panner.disconnect();
    if (v.el) { v.el.pause(); v.el.srcObject = null; }
  }
  private hasRadio(view: GameView): boolean {
    const i = view.inv;
    return !!i && [i.pockets, i.rig, i.backpack].some(c => c?.items.some(s => s.itemId === RADIO_ITEM && !!s.on && s.dur !== 0));
  }
  private placeVoice(id: string, v: Voice, view: GameView) {
    const p: PlayerView | undefined = view.players.find(q => q.id === id);
    const mute = () => { this.place(v.rig, null, 0); this.set(v.radio.gain, 0, 0.05); this.set(v.hiss.gain, 0, 0.05); };
    if (!p || p.state === 'dead') return mute();
    const h = this.space.locate(view, p.room, p.x, p.z), d = h ? Math.hypot(h.x - view.pose.x, h.z - view.pose.z) : 99, talking = p.talking > 0.02;
    this.place(v.rig, h, 1.25);
    const band = view.run ? lib.FLOORS?.get(view.run.floorId)?.radio ?? 'clear' : 'clear', away = !h || h.hops > 0 || d > 9;
    // PlayerView.radio means both ends can use the band; on a blocked floor it is false, and a switched-on set only gives static
    const onAir = away && p.radio, jammed = away && !p.radio && band === 'blocked' && this.hasRadio(view);
    const fade = band === 'distorted' && Math.random() < 0.06 ? 0.1 : 1;
    this.set(v.radio.gain, onAir && band !== 'blocked' ? (band === 'distorted' ? 0.42 : 0.6) * fade : 0, 0.03);
    this.set(v.hiss.gain, !talking ? 0 : jammed || (onAir && band === 'blocked') ? 0.14 : onAir ? (band === 'distorted' ? 0.09 : 0.018) : 0, 0.03);
    if ((onAir || jammed) && talking !== v.wasTalking) { this.squelch(0.35); if (talking) this.caption(jammed ? '[radio: static]' : `[radio: ${p.name}]`, null, 8); }
    v.wasTalking = talking;
  }
}

/** Stand-in used where WebAudio does not exist: the game stays playable, silently. */
class MuteAudio implements IAudio { onCaption: IAudio['onCaption'] = null; unlock() {} applySettings() {} update() {} onEvent() {} attachVoice() {} detachVoice() {} }

/** Never throws. The context is created on the first unlock() so browsers do not log autoplay warnings. */
export function createAudio(): IAudio {
  const Ctx = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return new MuteAudio();
  let engine: AudioEngine | null = null, failed = false, settings: Settings | null = null, cap: IAudio['onCaption'] = null, errors = 0;
  const waiting = new Map<string, MediaStream>();
  const guard = (f: () => void) => { try { f(); } catch (e) { if (errors++ < 5) console.warn('[audio]', e); } };
  return {
    get onCaption() { return cap; }, set onCaption(f) { cap = f; if (engine) engine.onCaption = f; },
    unlock() {
      if (!engine && !failed) guard(() => {
        failed = true;                             // stays set only if construction throws
        engine = new AudioEngine(new Ctx({ latencyHint: 'interactive' })); failed = false;
        engine.onCaption = cap; if (settings) engine.applySettings(settings);
        for (const [id, s] of waiting) engine.attachVoice(id, s);
        waiting.clear();
      });
      guard(() => engine?.unlock());
    },
    applySettings(s) { settings = s; guard(() => engine?.applySettings(s)); },
    update(v) { guard(() => engine?.update(v)); },
    onEvent(e, v) { guard(() => engine?.onEvent(e, v)); },
    attachVoice(id, s) { if (engine) guard(() => engine!.attachVoice(id, s)); else waiting.set(id, s); },
    detachVoice(id) { waiting.delete(id); guard(() => engine?.detachVoice(id)); },
  };
}
