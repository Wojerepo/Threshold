/**
 * How things are held in first person, and how the hands travel. All of it is data: a hold for each kind of thing, a path for each kind of work,
 * a blow for each kind of weapon. Camera space throughout: right, up, back, in metres; turns are YXZ in radians.
 */
import type { Grip, GunSpec, V3 } from './items_arms.ts';
import { MELEE_SPEC, gunParts, isGun } from './items_arms.ts';

export type Six = readonly [number, number, number, number, number, number];
export interface HoldDef {
  /** where the right hand is, and how the thing is turned about it */ rest: Six;
  right: Grip; left?: Grip;
  /** up to the eye: for guns, and for things with a finder */ aim?: Six;
  /** what the thing does on its way up from below, at the bottom of the travel */ draw: Six;
  /** 0 a key, 1 a sledgehammer: how far it drags behind the turn of a head */ heavy: number;
  gun?: GunSpec; blow: string;
  /** the ready pose while running */ run?: Six;
}
export interface Box { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }

const Y: V3 = [0, 1, 0];
/** A fist round an upright handle, knuckles forward. */
const fist = (rad: number, y = 0, z: V3 = [0.32, -0.12, 0.94]): Grip => ({ p: [0, y, 0], y: Y, z, rad });
const RAISE_TOOL: Six = [0.05, -0.34, 0.08, 0.7, 0, -0.9], RAISE_SMALL: Six = [0.03, -0.3, 0.06, 0.35, 0, -0.35], RAISE_LONG: Six = [0.1, -0.42, 0.1, -0.35, 0.2, -0.7], RAISE_PISTOL: Six = [0.03, -0.3, 0.09, -0.95, 0.12, 0.2], RAISE_RIFLE: Six = [0.06, -0.34, 0.1, -0.55, 0.45, 0.25];
const RUN_PISTOL: Six = [-0.02, -0.05, 0.03, 0.75, 0.25, 0.1], RUN_RIFLE: Six = [-0.02, -0.03, 0.05, -0.3, 0.72, 0.18];

/** Sights that belong to scanned guns, measured off the models. */
const SCANNED: Record<string, GunSpec> = {
  nail_gun: { rake: 0.24, sight: [0.122, -0.04], long: false, left: { p: [-0.004, -0.03, -0.02], y: [0.1, 1, -0.24], z: [-0.55, -0.12, 0.8], rad: 0.038, flat: true }, muzzle: [0, 0.08, -0.18], port: [0.03, 0.08, -0.08], load: [0, -0.09, -0.11], round: 'rimfire', act: 'semi', kick: 0.4, moves: {} },
  kalthoff: { rake: 0.85, sight: [0.108, 0.1], long: true, left: { p: [0, 0.0, -0.32], y: [0.12, 0, -1], z: [-0.78, -0.52, 0.3], rad: 0.024, flat: true }, muzzle: [0, 0.075, -0.84], port: [0, 0.1, -0.06], load: [0.03, 0.06, -0.07], round: 'revolver', act: 'semi', kick: 1.2, moves: {} },
};
export const specOf = (id: string): GunSpec | null => (isGun(id) ? gunParts(id).spec : SCANNED[id.slice(id.lastIndexOf('.') + 1)] ?? null);

const gunHold = (s: GunSpec): HoldDef => {
  const lean = Math.min(s.rake, 0.36), c = Math.cos(lean), n = Math.sin(lean), /* a straight stock lies across the palm at a slant: a wrist only bends so far */ right: Grip = { p: [0, 0, 0], y: [0, c, -n], z: s.long ? [0.3, -0.12, 1] : [0.12, -0.1, 1], rad: s.long ? 0.021 : 0.0175, flat: (s.long || s.act === 'auto') && s.rake < 0.5 }, scope = s.sight[0] > 0.105 && s.sight[1] < -0.05;
  return s.long
    ? { rest: [0.12, -0.16, -0.33, 0.03, 0.055, -0.03], right, left: s.left, aim: [0, -s.sight[0], scope ? -0.275 : -0.27, 0, 0, 0], draw: RAISE_RIFLE, heavy: 0.6, gun: s, blow: 'none', run: RUN_RIFLE }
    : { rest: [0.115, -0.15, -0.42, 0.035, 0.05, -0.02], right, left: s.left, aim: [0, -s.sight[0], -0.46, 0, 0, 0], draw: RAISE_PISTOL, heavy: 0.25, gun: s, blow: 'none', run: RUN_PISTOL };
};
const blowOf = (id: string) => /box_cutter|kitchen_knife|null_blade/.test(id) ? 'slash' : /machete|sabre/.test(id) ? 'sweep' : /letter_opener|welding_torch|stapler|glass|trench_knife/.test(id) ? 'stab' : /cleaver|hammer$|ice_axe|pipe_wrench|hatchet|entrenching/.test(id) && !/sledge/.test(id) ? 'chop' : /fire_axe|sledge/.test(id) ? 'heavy' : /bat$|crowbar|pipe/.test(id) ? 'bat' : /pan$/.test(id) ? 'pan' : /baton/.test(id) ? 'flick' : /spear|pole|hook/.test(id) ? 'thrust' : /chain/.test(id) ? 'whip' : 'bash';

/** The hold for an item, from what it is and how big it came out. */
export function holdOf(id: string, hold: string, b: Box): HoldDef {
  const g = specOf(id); if (g) return gunHold(g); const blow = blowOf(id), w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z, my = (b.min.y + b.max.y) / 2, mx = (b.min.x + b.max.x) / 2, mz = (b.min.z + b.max.z) / 2, m = MELEE_SPEC[id.slice(id.lastIndexOf('.') + 1)];
  const small = (o: Partial<HoldDef> & Pick<HoldDef, 'rest' | 'right'>): HoldDef => ({ draw: RAISE_SMALL, heavy: 0.15, blow, ...o });
  if (/flashlight|meg_lamp/.test(id)) { const lamp = /meg_lamp/.test(id); return small({ rest: [0.2, -0.19, -0.46, 0.05, 0.07, 0], right: lamp ? { p: [0, b.max.y - 0.015, -0.01], y: [0, 0.1, -1], z: [0.9, 0.25, 0.35], rad: 0.012 } : { p: [0, my, 0.045], y: [-0.3, 0.12, -0.95], z: [0.9, -0.25, 0.3], rad: 0.021, flat: true }, draw: [0.03, -0.3, 0.08, -0.7, 0, 0.2] }); }
  if (/tool\.camera/.test(id)) return small({ rest: [0.175, -0.185, -0.43, -0.2, 0.22, -0.07], right: { p: [0.066, -0.012, -0.002], y: Y, z: [0.35, -0.22, 0.92], rad: 0.026 }, left: { p: [-0.03, -0.055, -0.03], y: [0.1, 0.12, -1], z: [-0.62, -0.7, 0.3], rad: 0.034, flat: true }, aim: [0.066, -0.055, -0.17, 0, 0, 0], draw: [0.0, -0.32, 0.08, -0.7, 0.1, -0.1], heavy: 0.35 });
  if (/video_camera/.test(id)) return small({ rest: [0.22, -0.17, -0.45, -0.08, 0.16, -0.04], right: { p: [0.1, 0.0, -0.01], y: [0.12, 0.35, -0.9], z: [0.5, -0.6, 0.45], rad: 0.03 }, left: { p: [-0.02, -0.095, -0.04], y: [0.1, 0, -1], z: [-0.62, -0.7, 0.3], rad: 0.03, flat: true }, aim: [0.1, -0.07, -0.26, 0, 0, 0], draw: [0.0, -0.34, 0.08, -0.6, 0.1, 0], heavy: 0.45 });
  if (/scanner/.test(id)) return small({ rest: [0.16, -0.2, -0.42, -0.35, -0.12, 0.03], right: { p: [0, -0.05, -0.004], y: [0.1, 1, 0], z: [0.8, -0.35, 0.5], rad: 0.03 }, aim: [0.03, -0.12, -0.3, -0.2, 0, 0], draw: RAISE_SMALL });
  if (/tech\.radio/.test(id)) return small({ rest: [0.17, -0.2, -0.43, -0.15, -0.35, 0.08], right: { p: [0, 0.01, 0], y: Y, z: [0.62, -0.25, 0.75], rad: 0.027 } });
  if (/lantern/.test(id)) return small({ rest: [0.27, -0.055, -0.52, 0, 0.3, 0], right: { p: [0, b.max.y - 0.012, 0], y: [-1, 0, -0.1], z: [0.2, -0.25, 1], rad: 0.009 }, heavy: 0.5 });
  if (/fuel_can|water\.jug|first_aid|repair_kit/.test(id) && h > 0.12) return small({ rest: [0.24, h > 0.3 ? 0.0 : -0.08, -0.55, 0.08, 0.35, 0.03], right: { p: [mx, b.max.y - 0.014, mz], y: [-0.95, 0, 0.1], z: [0.2, -0.25, 1], rad: 0.012 }, heavy: 0.6 });
  if (/extinguisher/.test(id) && !/tech/.test(id)) return small({ rest: [0.18, -0.19, -0.52, -0.25, 0.3, -0.1], right: { p: [0, -0.02, 0], y: Y, z: [0.6, -0.1, 0.8], rad: 0.046 }, left: { p: [0, -0.3, 0], y: Y, z: [-0.8, -0.3, 0.5], rad: 0.046 }, draw: RAISE_LONG, heavy: 0.8 });
  if (/spear|pool_pole|pool_hook|net_pole/.test(id)) return small({ rest: [0.19, -0.23, -0.36, -1.32, 0.02, 0.1], right: fist(0.016, 0, [0.8, 0.1, 0.55]), left: { p: [0, 0.4, 0], y: [0, 1, 0.1], z: [-0.55, 0.35, 0.75], rad: 0.016 }, draw: RAISE_LONG, heavy: 0.6 });
  if (/weapon\.chain/.test(id)) return small({ rest: [0.24, -0.16, -0.48, 0, 0.2, 0], right: fist(0.012), draw: RAISE_TOOL, heavy: 0.4 });
  if (hold === 'long' || m?.two) { const top = m?.two ?? 0.2; return small({ rest: [0.13, -0.2, -0.5, -0.42, 0.3, -0.42], right: fist(m?.rad ?? 0.017, top, [0.7, -0.1, 0.7]), left: { p: [0, -0.1, 0], y: Y, z: [-0.35, -0.35, 0.9], rad: m?.rad ?? 0.017 }, draw: RAISE_LONG, heavy: m ? 1 : 0.8 }); }
  if (hold === 'melee') return small({ rest: [0.235, -0.215, -0.46, -0.42, 0.24, -0.06], right: fist(m?.rad ?? 0.0155), draw: /knife|cutter|opener|blade/.test(id) ? [0.03, -0.26, 0.06, 0.6, 0, -2.4] : RAISE_TOOL, heavy: clampH(h) });
  if (/document|report|notes|newspaper|blueprint|page/.test(id) && h > d) return small({ rest: [0.17, -0.19, -0.4, -0.35, -0.12, 0.05], right: { p: [mx + w * 0.32, b.min.y + h * 0.22, mz], y: [0.45, 0.9, 0], z: [0.75, -0.55, 0.45], rad: 0.0115 } });
  // whatever is left is closed in the hand: upright things round their waist, flat ones by the edge
  const thin = Math.min(w, d) / 2, flat = h < 0.055; if (flat) { const r = Math.min(0.03, Math.max(0.0115, h / 2)); return small({ rest: [0.17, -0.165, -0.41, 0.5, -0.3, 0.08], right: { p: [b.max.x - Math.min(0.03, w * 0.25), my, mz], y: [-0.25, 0.1, -0.95], z: [0.9, -0.35, 0.2], rad: r } }); }
  const wide = Math.max(w, d) / 2, rad = Math.min(0.045, Math.max(0.0115, wide > 0.045 ? thin : (wide + thin) / 2)); return small({ rest: [0.19, -0.165, -0.43, 0.06, wide > 0.045 && w > d ? 0.3 : -0.2, 0.03], right: { p: [wide > rad ? mx + w / 2 - rad : mx, b.min.y + h * 0.42, mz], y: Y, z: [0.55, -0.2, 0.8], rad }, heavy: 0.25 });
}
const clampH = (h: number) => Math.min(0.7, Math.max(0.15, h * 0.9));

// ------------------------------------------------------------------------------------------------ work done with the hands
/** [at 0..1, item x y z rx ry rz, left hand x y z], added to the hold; the left hand counts from its free place at the lower left. `loop` repeats every n seconds. */
export type Key = readonly [number, number, number, number, number, number, number, number, number, number];
/** `left`: the other hand helps. `swap`: the thing sits in the left hand and the right works on it. */
export interface Track { keys: readonly Key[]; loop?: number; left?: boolean; swap?: boolean }
const R0: Key = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], R1: Key = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
export const TRACKS: Record<string, Track> = {
  // mouth of the bottle to the mouth, then the far end comes up; two pulls and a breath
  drink: { keys: [R0, [0.12, -0.06, 0.05, 0.02, 0.15, 0.1, 0.1, 0, 0, 0], [0.24, -0.15, 0.075, 0.07, 0.95, 0.15, 0.12, 0, 0, 0], [0.36, -0.16, 0.115, 0.09, 1.5, 0.12, 0.08, 0, 0, 0], [0.5, -0.16, 0.135, 0.09, 1.68, 0.12, 0.06, 0, 0, 0], [0.58, -0.158, 0.118, 0.088, 1.52, 0.12, 0.08, 0, 0, 0], [0.74, -0.16, 0.14, 0.09, 1.76, 0.12, 0.06, 0, 0, 0], [0.86, -0.12, 0.05, 0.06, 0.75, 0.1, 0.1, 0, 0, 0], R1] },
  mug: { loop: 2.4, keys: [[0, -0.05, 0.03, 0.03, 0.05, 0, 0, 0, 0, 0], [0.25, -0.15, 0.08, 0.08, 0.35, 0.1, 0, 0, 0, 0], [0.4, -0.155, 0.1, 0.09, 0.8, 0.1, 0, 0, 0, 0], [0.55, -0.155, 0.11, 0.09, 0.98, 0.1, 0, 0, 0, 0], [0.7, -0.14, 0.07, 0.07, 0.3, 0.1, 0, 0, 0, 0], [1, -0.05, 0.03, 0.03, 0.05, 0, 0, 0, 0, 0]] },
  eat: { loop: 1.6, keys: [[0, -0.05, 0.045, 0.02, 0.1, 0.1, 0, 0, 0, 0], [0.26, -0.15, 0.09, 0.085, 0.75, 0.3, 0.1, 0, 0, 0], [0.38, -0.155, 0.075, 0.1, 0.9, 0.3, 0.12, 0, 0, 0], [0.47, -0.15, 0.08, 0.075, 0.7, 0.3, 0.05, 0, 0, 0], [0.72, -0.06, 0.045, 0.02, 0.15, 0.1, 0, 0, 0, 0], [1, -0.05, 0.045, 0.02, 0.1, 0.1, 0, 0, 0, 0]] },
  // spooned out of a tin or bowl held in the left hand
  spoon: { loop: 1.7, swap: true, left: true, keys: [[0, -0.11, 0.1, 0.02, -0.75, 0.75, -0.2, 0.15, 0.03, 0.0], [0.16, -0.14, 0.075, 0.02, -1.0, 0.85, -0.25, 0.15, 0.028, 0.0], [0.28, -0.12, 0.11, 0.03, -0.5, 0.7, 0, 0.15, 0.03, 0.0], [0.48, -0.15, 0.125, 0.11, 0.05, 0.9, 0.1, 0.15, 0.02, 0.0], [0.6, -0.15, 0.125, 0.115, -0.05, 0.9, 0.1, 0.15, 0.02, 0.0], [0.82, -0.12, 0.12, 0.04, -0.5, 0.75, -0.1, 0.15, 0.03, 0.0], [1, -0.11, 0.1, 0.02, -0.75, 0.75, -0.2, 0.15, 0.03, 0.0]] },
  use: { loop: 1.7, left: true, keys: [[0, -0.12, 0.075, 0.0, 0.3, 0.3, 0.15, 0.14, 0.075, 0.0], [0.25, -0.11, 0.09, -0.01, 0.42, 0.42, 0.3, 0.135, 0.08, 0.01], [0.5, -0.13, 0.075, 0.01, 0.3, 0.25, 0, 0.145, 0.07, 0.0], [0.75, -0.125, 0.06, 0.0, 0.2, 0.2, -0.1, 0.14, 0.08, -0.01], [1, -0.12, 0.075, 0.0, 0.3, 0.3, 0.15, 0.14, 0.075, 0.0]] },
  reach: { loop: 1.3, left: true, keys: [[0, -0.06, 0.02, -0.08, -0.25, 0.1, 0, 0.09, 0.03, -0.12], [0.3, -0.1, -0.02, -0.15, -0.4, 0.2, 0.1, 0.06, 0.04, -0.06], [0.55, -0.04, 0.01, -0.1, -0.25, 0, 0, 0.12, -0.03, -0.16], [0.8, -0.08, 0.04, -0.09, -0.3, 0.1, 0.05, 0.1, 0.01, -0.14], [1, -0.06, 0.02, -0.08, -0.25, 0.1, 0, 0.09, 0.03, -0.12]] },
  build: { loop: 0.8, left: true, keys: [[0, -0.06, 0.04, -0.02, -0.1, 0, 0, 0.13, 0.0, -0.08], [0.35, -0.03, 0.15, 0.05, 0.75, 0, -0.1, 0.13, 0.0, -0.08], [0.55, -0.08, -0.01, -0.09, -0.8, 0.1, 0.05, 0.13, -0.01, -0.085], [0.65, -0.08, 0.005, -0.08, -0.7, 0.1, 0.05, 0.13, 0.0, -0.08], [1, -0.06, 0.04, -0.02, -0.1, 0, 0, 0.13, 0.0, -0.08]] },
  // tipped into the palm and thrown back
  pills: { left: true, keys: [R0, [0.18, -0.12, 0.13, 0.0, 0.3, 0.2, 1.0, 0.18, 0.07, 0.0], [0.3, -0.115, 0.15, 0.0, 0.4, 0.2, 1.95, 0.18, 0.07, 0.0], [0.36, -0.115, 0.14, 0.0, 0.4, 0.2, 2.1, 0.18, 0.068, 0.0], [0.42, -0.115, 0.15, 0.0, 0.4, 0.2, 1.95, 0.18, 0.066, 0.0], [0.54, -0.02, 0.03, 0, 0.1, 0, 0.3, 0.19, 0.07, 0.05], [0.68, 0, -0.02, 0, 0, 0, 0, 0.23, 0.13, 0.12], [0.78, 0, -0.02, 0, 0, 0, 0, 0.23, 0.12, 0.13], R1] },
  // into the left forearm, held, drawn out
  inject: { left: true, keys: [R0, [0.2, -0.05, 0.16, 0.0, 0.2, 0.6, 0.9, 0.15, 0.07, 0.0], [0.36, -0.13, 0.13, 0.0, -0.2, 0.9, 1.3, 0.14, 0.07, 0.0], [0.44, -0.19, 0.1, 0.0, -0.3, 0.95, 1.35, 0.13, 0.065, 0.0], [0.74, -0.19, 0.095, 0.0, -0.3, 0.95, 1.35, 0.13, 0.065, 0.0], [0.84, -0.1, 0.14, 0.0, 0, 0.7, 1.0, 0.14, 0.07, 0.0], R1] },
  // round and round the left forearm
  bandage: { loop: 0.95, left: true, keys: [[0, -0.14, 0.17, -0.02, 0.2, 0.7, 0.2, 0.13, 0.08, 0.02], [0.25, -0.22, 0.12, -0.06, -0.3, 0.8, 0.6, 0.13, 0.084, 0.02], [0.5, -0.16, 0.06, 0.0, -0.6, 0.6, 0.9, 0.13, 0.08, 0.02], [0.75, -0.08, 0.11, 0.05, 0, 0.5, 0.4, 0.13, 0.076, 0.02], [1, -0.14, 0.17, -0.02, 0.2, 0.7, 0.2, 0.13, 0.08, 0.02]] },
  salve: { loop: 0.8, left: true, keys: [[0, -0.18, 0.11, 0.0, -0.3, 0.8, 0.4, 0.13, 0.08, 0.02], [0.5, -0.11, 0.13, 0.05, -0.3, 0.7, 0.4, 0.13, 0.08, 0.02], [1, -0.18, 0.11, 0.0, -0.3, 0.8, 0.4, 0.13, 0.08, 0.02]] },
  pour: { left: true, keys: [R0, [0.2, -0.06, 0.09, -0.08, -0.5, 0.2, 0.5, 0.14, 0.05, -0.08], [0.32, -0.06, 0.1, -0.14, -0.55, 0.3, 0.75, 0.14, 0.05, -0.1], [0.6, -0.06, 0.12, -0.14, -0.65, 0.3, 1.0, 0.14, 0.06, -0.1], [0.85, -0.06, 0.1, -0.14, -0.6, 0.3, 0.9, 0.14, 0.05, -0.1], R1] },
  // held out in both hands and tipped to the light; now and then a page
  read: { loop: 3.4, left: true, keys: [[0, -0.075, 0.1, 0.0, 0.3, 0.12, -0.04, 0.165, 0.115, 0.03], [0.4, -0.072, 0.104, 0.0, 0.32, 0.1, -0.03, 0.166, 0.118, 0.03], [0.46, -0.05, 0.112, 0.0, 0.28, 0.22, 0.08, 0.16, 0.11, 0.03], [0.54, -0.095, 0.112, 0.0, 0.34, -0.02, -0.1, 0.168, 0.118, 0.03], [0.6, -0.075, 0.1, 0.0, 0.3, 0.12, -0.04, 0.165, 0.115, 0.03], [1, -0.075, 0.1, 0.0, 0.3, 0.12, -0.04, 0.165, 0.115, 0.03]] },
  // pushed home with the heel of the hand
  fit: { left: true, keys: [R0, [0.22, -0.1, 0.13, 0.02, 0.4, 0.5, 0.3, 0.15, 0.1, 0.0], [0.4, -0.05, 0.13, 0.01, 0.3, 0.5, 0.2, 0.13, 0.11, 0.0], [0.5, -0.135, 0.115, 0.02, 0.3, 0.55, 0.3, 0.15, 0.1, 0.0], [0.62, -0.135, 0.115, 0.02, 0.3, 0.6, 0.6, 0.15, 0.1, 0.0], [0.72, -0.135, 0.115, 0.02, 0.3, 0.55, 0.1, 0.15, 0.1, 0.0], [0.84, -0.135, 0.115, 0.02, 0.3, 0.6, 0.6, 0.15, 0.1, 0.0], R1] },
  tinker: { loop: 2.1, left: true, keys: [[0, -0.11, 0.11, 0.02, 0.2, 0.4, 0, 0.15, 0.09, 0.0], [0.15, -0.11, 0.11, 0.02, 0.2, 0.4, 0.9, 0.15, 0.09, 0.0], [0.25, -0.1, 0.12, 0.03, 0.2, 0.4, 0, 0.15, 0.09, 0.0], [0.4, -0.11, 0.11, 0.02, 0.2, 0.4, 0.9, 0.15, 0.095, 0.0], [0.5, -0.1, 0.12, 0.03, 0.2, 0.4, 0, 0.16, 0.09, -0.01], [0.65, -0.06, 0.16, 0.04, 0.5, 0.2, 0.1, 0.16, 0.11, 0.01], [0.8, -0.07, 0.15, 0.04, 0.45, 0.25, 0.1, 0.16, 0.11, 0.01], [1, -0.11, 0.11, 0.02, 0.2, 0.4, 0, 0.15, 0.09, 0.0]] },
  // big swings into rock, both hands
  dig: { loop: 1.15, left: true, keys: [[0, -0.05, 0.05, 0.02, 0.3, 0, -0.1, 0.18, 0.02, -0.02], [0.4, 0.02, 0.2, 0.08, 1.25, 0.1, -0.35, 0.22, 0.14, 0.04], [0.56, -0.14, -0.04, -0.16, -1.0, 0, 0.25, 0.14, -0.03, -0.14], [0.66, -0.13, -0.01, -0.13, -0.8, 0, 0.2, 0.14, -0.01, -0.12], [1, -0.05, 0.05, 0.02, 0.3, 0, -0.1, 0.18, 0.02, -0.02]] },
};
/** Which movement goes with a timed action, by what is being used as well as by what it is called. */
export function trackOf(l: string, item = ''): string {
  if (/drink/i.test(l)) return /coffee|mug|tea|energy|juice|soda/.test(item) ? 'mug' : 'drink'; if (/eat/i.test(l)) return /can(ned|_)|soup|stew|chowder|cereal|dinner|rice|beans|noodle|mre/.test(item) ? 'spoon' : 'eat';
  if (/treat/i.test(l)) return /adrenal|syringe|sedative/.test(item) ? 'inject' : /pain|antibiotic|vitamin|antacid|pill/.test(item) ? 'pills' : /salve|jelly/.test(item) ? 'salve' : 'bandage';
  if (/reload/i.test(l)) return 'reload'; if (/refuel|water/i.test(l)) return 'pour'; if (/dig/i.test(l)) return 'dig'; if (/read|develop/i.test(l)) return 'read'; if (/hanging|finishing/i.test(l)) return 'salve';
  if (/build|pry|forc|upgrad|raising|tak(e|ing) apart|break/i.test(l)) return 'build'; if (/search|reviv|pick|lift|clear/i.test(l)) return 'reach'; if (/rest|sit|sleep/i.test(l)) return '';
  if (/battery|film|filter|cell/.test(item)) return 'fit'; if (/repair|kit|extender|beacon|outlet/.test(item) || /making|working/i.test(l)) return 'tinker'; return 'use';
}
const slopes = new WeakMap<object, number[][]>();
/** Through the keys without stopping at each: the hands slow down only where the path turns back. */
export function follow(keys: readonly (readonly number[])[], u: number, out: number[], n: number) {
  let m = slopes.get(keys); if (!m) { m = keys.map((k, i) => { const a = keys[i - 1], b = keys[i + 1]; return k.map((v, c) => { if (!c || !a || !b) return 0; const p = (v - a[c]!) / Math.max(1e-4, k[0]! - a[0]!), q = (b[c]! - v) / Math.max(1e-4, b[0]! - k[0]!); return p * q <= 0 ? 0 : (2 * p * q) / (p + q); }); }); slopes.set(keys, m); }
  let i = 1; while (i < keys.length - 1 && keys[i]![0]! < u) i++; const a = keys[i - 1]!, b = keys[i]!, h = Math.max(1e-4, b[0]! - a[0]!), t = Math.min(1, Math.max(0, (u - a[0]!) / h)), t2 = t * t, t3 = t2 * t, ma = m[i - 1]!, mb = m[i]!;
  for (let c = 0; c < n; c++) out[c] = (2 * t3 - 3 * t2 + 1) * a[c + 1]! + (t3 - 2 * t2 + t) * h * ma[c + 1]! + (3 * t2 - 2 * t3) * b[c + 1]! + (t3 - t2) * h * mb[c + 1]!;
}

// ------------------------------------------------------------------------------------------------ blows
/**
 * A blow in seconds at its usual pace: [when, x y z rx ry rz]. It draws back, is thrown at its fastest just before it lands, runs on by its own weight
 * and is gathered in. Never outlasts the weapon's cooldown. The ways alternate.
 */
export interface Blow { sec: number; ways: (readonly [number, number, number, number, number, number, number])[][] }
const S0 = [0, 0, 0, 0, 0, 0, 0] as const, S1 = [1, 0, 0, 0, 0, 0, 0] as const;
export const BLOWS: Record<string, Blow> = {
  none: { sec: 0.01, ways: [[S0, S1]] },
  slash: { sec: 0.4, ways: [[S0, [0.2, 0.09, 0.1, 0.05, 0.15, -0.55, -0.7], [0.36, -0.16, 0.04, -0.16, -0.45, 0.35, 0.35], [0.5, -0.36, -0.03, -0.12, -0.85, 0.95, 1.0], [0.62, -0.38, -0.06, -0.07, -0.85, 1.05, 1.1], S1], [S0, [0.22, -0.32, 0.07, 0.0, -0.5, 1.0, 0.95], [0.38, -0.12, 0.06, -0.18, -0.75, 0.25, 0.1], [0.52, 0.03, 0.03, -0.16, -0.85, -0.45, -0.75], [0.64, 0.06, 0.0, -0.08, -0.7, -0.5, -0.8], S1]] },
  sweep: { sec: 0.62, ways: [[S0, [0.22, 0.12, 0.16, 0.08, 0.55, -0.7, -0.75], [0.36, -0.1, 0.08, -0.2, -0.45, 0.2, 0.35], [0.47, -0.36, -0.06, -0.14, -1.15, 0.9, 1.15], [0.62, -0.42, -0.14, -0.04, -1.3, 1.15, 1.35], S1], [S0, [0.24, -0.34, 0.12, 0.02, 0.1, 1.15, 1.2], [0.38, -0.14, 0.08, -0.22, -0.75, 0.35, 0.3], [0.5, 0.06, -0.02, -0.16, -1.1, -0.55, -0.85], [0.64, 0.12, -0.08, -0.04, -1.1, -0.8, -1.1], S1]] },
  stab: { sec: 0.38, ways: [[S0, [0.22, 0.03, 0.03, 0.12, -0.75, 0.08, 0], [0.38, -0.08, 0.06, -0.2, -1.2, 0.12, 0], [0.48, -0.125, 0.065, -0.31, -1.32, 0.14, 0], [0.6, -0.12, 0.06, -0.28, -1.3, 0.14, 0], S1]] },
  chop: { sec: 0.56, ways: [[S0, [0.26, 0.0, 0.2, 0.09, 1.1, 0.05, -0.1], [0.38, -0.07, 0.12, -0.1, -0.1, 0.03, 0.02], [0.48, -0.12, -0.08, -0.2, -1.45, 0, 0.14], [0.58, -0.12, -0.12, -0.16, -1.6, 0, 0.15], [0.7, -0.09, -0.08, -0.1, -1.1, 0, 0.1], S1]] },
  heavy: { sec: 1.15, ways: [[S0, [0.24, 0.02, 0.17, 0.06, 1.05, 0.05, -0.12], [0.32, -0.04, 0.16, -0.06, 0.45, 0.02, 0.05], [0.41, -0.12, -0.08, -0.22, -1.25, 0, 0.3], [0.5, -0.13, -0.22, -0.16, -1.65, 0, 0.36], [0.64, -0.11, -0.2, -0.1, -1.45, 0, 0.3], S1], [S0, [0.25, 0.12, 0.1, 0.05, 0.45, -0.6, -0.65], [0.34, -0.06, 0.05, -0.18, -0.35, 0.05, 0.3], [0.43, -0.32, -0.08, -0.18, -1.2, 0.75, 1.15], [0.54, -0.42, -0.18, -0.06, -1.45, 1.05, 1.4], [0.68, -0.3, -0.14, -0.02, -1.0, 0.7, 0.95], S1]] },
  bat: { sec: 0.66, ways: [[S0, [0.26, 0.15, 0.07, 0.1, 0.4, -0.95, -1.05], [0.38, -0.05, 0.03, -0.2, -0.45, -0.05, 0.1], [0.48, -0.34, -0.02, -0.18, -0.95, 0.85, 1.05], [0.62, -0.44, -0.05, -0.03, -0.95, 1.35, 1.35], S1], [S0, [0.27, -0.33, 0.08, 0.03, 0, 1.2, 1.2], [0.4, -0.12, 0.04, -0.22, -0.7, 0.4, 0.25], [0.51, 0.08, 0.01, -0.18, -0.9, -0.5, -0.8], [0.65, 0.18, 0.0, -0.03, -0.75, -0.95, -1.15], S1]] },
  pan: { sec: 0.56, ways: [[S0, [0.26, 0.13, 0.12, 0.07, 0.4, -1.2, -0.4], [0.42, -0.12, 0.05, -0.22, -0.3, 0.5, 0.2], [0.53, -0.27, 0.01, -0.2, -0.5, 1.45, 0.5], [0.66, -0.31, -0.02, -0.1, -0.5, 1.6, 0.6], S1]] },
  flick: { sec: 0.42, ways: [[S0, [0.2, 0.06, 0.1, 0.05, 0.75, -0.25, -0.35], [0.36, -0.06, 0.03, -0.12, -0.6, 0.1, 0.15], [0.47, -0.13, -0.04, -0.15, -1.25, 0.25, 0.45], [0.58, -0.13, -0.07, -0.1, -1.2, 0.25, 0.45], S1], [S0, [0.22, -0.18, 0.08, 0.03, 0.3, 0.75, 0.85], [0.38, -0.03, 0.04, -0.13, -0.7, 0.1, 0.0], [0.5, 0.07, -0.03, -0.14, -1.1, -0.35, -0.65], [0.6, 0.08, -0.05, -0.08, -1.0, -0.4, -0.7], S1]] },
  thrust: { sec: 0.62, ways: [[S0, [0.26, 0.02, 0.02, 0.17, 0.06, 0.02, 0], [0.4, -0.04, 0.04, -0.12, 0.0, 0.02, 0], [0.5, -0.07, 0.06, -0.33, -0.06, 0.03, 0], [0.6, -0.07, 0.055, -0.31, -0.05, 0.03, 0], S1]] },
  whip: { sec: 0.7, ways: [[S0, [0.2, 0.1, 0.2, 0.08, 0.8, 0, -1.2], [0.38, -0.05, 0.24, 0.04, 0.4, 0, -3.4], [0.55, -0.26, 0.0, -0.24, -1.2, 0, -5.4], [0.68, -0.3, -0.06, -0.15, -0.9, 0, -5.9], [1, 0, 0, 0, 0, 0, -6.283]]] },
  bash: { sec: 0.55, ways: [[S0, [0.26, 0.02, 0.05, 0.13, 0.2, 0.15, 0.15], [0.4, -0.08, 0.08, -0.14, -0.15, 0.18, -0.1], [0.5, -0.15, 0.09, -0.29, -0.3, 0.2, -0.3], [0.62, -0.15, 0.08, -0.25, -0.3, 0.2, -0.3], S1]] },
  jab: { sec: 0.4, ways: [[[0, 0, -0.1, 0.1, 0, 0, 0], [0.2, 0.02, 0.0, 0.1, 0.1, 0, 0.1], [0.36, -0.11, 0.09, -0.14, -0.15, 0.12, -0.6], [0.45, -0.17, 0.12, -0.27, -0.2, 0.15, -0.9], [0.56, -0.16, 0.11, -0.22, -0.2, 0.15, -0.85], [1, 0, -0.25, 0.1, 0, 0, 0]]] },
};
/** Thrown overarm; the thing leaves the hand a third of the way through. */
export const THROW: readonly (readonly number[])[] = [[0, 0, 0, 0, 0, 0, 0], [0.24, 0.06, 0.2, 0.14, 1.0, -0.15, -0.3], [0.4, -0.06, 0.18, -0.16, -0.3, 0.1, 0.0], [0.55, -0.18, -0.04, -0.24, -1.3, 0.3, 0.3], [0.7, -0.2, -0.16, -0.12, -1.4, 0.35, 0.3], [1, 0, -0.32, 0.06, 0, 0, 0]];
