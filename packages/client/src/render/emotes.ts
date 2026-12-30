/**
 * Choreography for the emotes in shared/emotes.ts. Plain gestures and simple steps made for this game: each is a function of the
 * seconds since it began, so everybody watching sees the same beat. Coordinates are explained in motion.ts.
 */
import { clamp } from '@threshold/shared';
import { aimed, armAt, at1, at3, ease, mix3, settle, type Arm, type Foot, type Pose, type V3 } from './motion.ts';

export interface EmoteCtx { pitch: number; /** the right hand is holding something: gesture with the left */ busy: boolean }
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
/** 0 at rest, 1 for the length of the gesture. */
const hold = (t: number, up: number, down: number, end: number) => ease(t / up) * (1 - ease((t - down) / (end - down)));
/** Arms-only gestures are written for the right arm and handed to the left when the right is full. */
const one = (c: EmoteCtx, a: Arm, rest: Omit<Pose, 'r' | 'l'>): Pose => (c.busy ? { ...rest, l: a, ...(rest.spine ? { spine: [rest.spine[0], -rest.spine[1], -rest.spine[2]] as V3 } : {}), ...(rest.head ? { head: [rest.head[0], -rest.head[1], -rest.head[2]] as V3 } : {}) } : { ...rest, r: a });

const wave = (t: number, c: EmoteCtx): Pose => {
  const go = clamp((t - 0.32) / 0.12) * (1 - ease((t - 1.95) / 0.3)), s = sin((t - 0.32) * TAU * 1.75) * go, lag = sin((t - 0.32) * TAU * 1.75 - 0.7) * go, k = settle(t / 0.36, 0.08);
  return one(c, { at: mix3([0.3, 1.2, 0.2], [0.33 + s * 0.1, 1.71 - Math.abs(s) * 0.015, 0.24], k), f: [0.12 + lag * 0.42, 1, 0.08], p: [0.05, 0, 1], el: [0.75, -1, 0], curl: 0.08 }, { hip: [-0.02 * k, 0, 0], spine: [-0.03 * k, -0.06 * k + s * 0.02, -0.05 * k - s * 0.025], head: [-0.05 * k, 0, 0.1 * k + s * 0.02] });
};
const point = (t: number, c: EmoteCtx): Pose => {
  const P: Arm = { in: 'aim', at: [0.13, 1.44, 0.6], f: [-0.04, 0.03, 1], u: [-0.35, 1, 0], el: [0.6, -1, -0.2], curl: 1, idx: 0.02 }, back: Arm = { ...P, at: [0.24, 1.32, 0.2], f: [-0.1, 0.35, 1], curl: 0.9, idx: 0.5 }, jab = (x: number) => { const u = t - x; return u > 0 && u < 0.34 ? sin((u / 0.34) * Math.PI) : 0; }, j = jab(0.82) + jab(1.22) * 0.8;
  const a = armAt(t, [[0, back], [0.16, back], [0.36, { ...P, at: [0.13, 1.45, 0.62] }], [0.5, P]]); const q = aimed({ ...a, at: [a.at[0], a.at[1], a.at[2] - j * 0.07] }, clamp(c.pitch, -0.9, 0.9)), w = ease((t - 0.12) / 0.26);
  return one(c, q, { spine: [0.04 * w + j * 0.02, at1(t, [[0, 0], [0.16, -0.16], [0.4, 0.2], [0.55, 0.15]]), 0], head: [0.02 * w, -0.1 * w, 0], hip: [0, 0, 0.03 * w] });
};
const thumbs = (t: number, c: EmoteCtx): Pose => {
  const A: Arm = { at: [0.17, 1.31, 0.4], f: [-0.55, 0.05, 0.85], u: [0, 1, 0], el: [0.6, -1, -0.1], curl: 1, thumb: 1 }, low: Arm = { ...A, at: [0.22, 1.14, 0.26], curl: 0.8, thumb: 0.3 }, n = sin(clamp((t - 0.42) / 0.7) * TAU) * 0.09;
  return one(c, armAt(t, [[0, low], [0.14, low], [0.34, { ...A, at: [0.17, 1.355, 0.45] }], [0.5, A], [1.9, A]]), { head: [n + 0.03, 0, 0.05 * ease(t / 0.3)], spine: [-0.02, 0.08 * ease(t / 0.3), 0] });
};
const beckon = (t: number, c: EmoteCtx): Pose => {
  const k = clamp((t - 0.3) / 0.1) * (1 - ease((t - 2.05) / 0.2)), s = (0.5 - 0.5 * cos((t - 0.3) * TAU * 1.5)) * k, a = ease(t / 0.32);
  return one(c, { at: mix3([0.24, 1.15, 0.26], [0.2 - s * 0.03, 1.33 + s * 0.07, 0.45 - s * 0.1], a), f: [-0.1, 0.25 + s * 1.35, 1 - s * 1.05], p: [-0.1, 0.9 - s * 0.8, -0.35 - s * 0.75], el: [0.5, -1, 0], curl: 0.12 + s * 0.75, idx: 0.1 + s * 0.68 }, { spine: [0.05 * a - s * 0.06, 0.08 * a, 0], head: [-0.04 - s * 0.07, 0, -0.07 * a] });
};
const halt = (t: number, c: EmoteCtx): Pose => {
  const A: Arm = { at: [0.12, 1.43, 0.5], f: [-0.05, 1, -0.12], p: [0, 0.05, 1], el: [0.7, -0.8, 0], curl: 0.02 }, low: Arm = { ...A, at: [0.2, 1.36, 0.2], curl: 0.3 }, k = ease((t - 0.1) / 0.2);
  return one(c, armAt(t, [[0, low], [0.12, low], [0.27, { ...A, at: [0.12, 1.44, 0.56] }], [0.42, A], [2.1, { ...A, at: [0.12, 1.42, 0.49] }]]), { spine: [0.06 * k, 0.16 * k, 0], head: [0.03 * k, -0.13 * k, 0], hip: [0, -0.015 * k, 0.035 * k] });
};
const salute = (t: number, c: EmoteCtx): Pose => {
  const A: Arm = { in: 'head', at: [0.155, 1.655, 0.15], f: [-0.8, 0.52, 0.06], p: [0.1, -0.45, 0.85], el: [1, -0.35, 0], curl: 0 }, low: Arm = { ...A, at: [0.3, 1.2, 0.22], f: [-0.3, 0.6, 0.6], curl: 0.2 }, k = hold(t, 0.25, 1.75, 2.1);
  return one(c, armAt(t, [[0, low], [0.28, { ...A, at: [0.15, 1.665, 0.145] }], [0.38, A], [1.55, A], [1.75, { ...A, at: [0.17, 1.63, 0.3], f: [-0.5, 0.5, 0.6] }], [2.0, low]]), { spine: [-0.17 * k, 0, 0], head: [-0.02 * k, 0, 0], shrug: -0.1 * k });
};
const shrug = (t: number): Pose => {
  const k = settle((t - 0.1) / 0.32, 0.14) * (1 - ease((t - 1.45) / 0.45)), pre = sin(clamp(t / 0.24) * Math.PI) * 0.04, a: Arm = { at: mix3([0.27, 1.05, 0.2], [0.42, 1.2, 0.27], k), f: [0.75, 0.12, 0.7], p: [-0.1 + 0.2 * k, 1, 0], el: [0.12, -1, -0.45], curl: 0.22, idx: 0.12 };
  return { r: a, l: { ...a, at: [a.at[0] - 0.01, a.at[1] - 0.015, a.at[2]] }, shrug: 0.95 * k - pre * 3, hip: [0.02 * k, -0.012 * k - pre * 0.4, 0], spine: [-0.05 * k + pre, 0, 0], head: [-0.05 * k, 0.1 * k, 0.22 * k] };
};
const clap = (t: number): Pose => {
  const u = (t / 0.38) % 1, open = u < 0.12 ? u / 0.12 * 0.15 : u < 0.55 ? 0.15 + 0.85 * ease((u - 0.12) / 0.43) : 1 - ((u - 0.55) / 0.45) ** 2, n = 1 - open, a = (s: number): Arm => ({ at: [0.012 + open * 0.13, 1.27 + s * 0.012 + open * 0.02, 0.37], f: [0.1 * open - 0.05, 0.72, 0.7], p: [-1, 0, 0.05], el: [0.9, -0.8, 0], curl: 0.12 });
  return { r: a(1), l: a(-1), spine: [0.03 + 0.02 * n, 0.05 * sin(t * 1.9), 0.03 * sin(t * 1.9)], head: [-0.03 + 0.05 * n, 0, 0.05 * sin(t * 1.3)], hip: [0.02 * sin(t * 1.9), -0.008 * n, 0] };
};
const laugh = (t: number): Pose => {
  const k = hold(t, 0.35, 2.9, 3.4), sh = sin(t * TAU * 4.6) * (0.55 + 0.45 * sin(t * 2.3) ** 2) * k, bend = at1(t, [[0, 0], [0.35, -0.22], [1.05, -0.12], [1.55, 0.5], [2.3, 0.42], [3.0, 0.05], [3.4, 0]]), B: Arm = { at: [-0.02, 1.13, 0.215], f: [-0.95, 0.1, 0.25], p: [0, -0.05, -1], el: [0.9, -0.6, 0], curl: 0.15 };
  const slap = t > 1.5 && t < 2.6 ? Math.abs(sin((t - 1.5) * Math.PI * 1.9)) : 0, thigh: Arm = { in: 'root', at: [0.16, 0.8 + slap * 0.16, 0.25 + slap * 0.07], f: [-0.15, -0.6, 0.7], p: [0, -0.8, -0.6], el: [0.8, 0, -0.6], curl: 0.1 };
  return { l: { ...B, at: [B.at[0], B.at[1] + sh * 0.006, B.at[2]] }, r: t < 1.2 || t > 2.75 ? { ...B, at: [0.03, 1.2 + sh * 0.006, 0.225] } : thigh, spine: [bend + sh * 0.025, 0.06 * k, 0], head: [at1(t, [[0, 0], [0.4, -0.3], [1.1, -0.22], [1.6, 0.1], [3, 0]]) + sh * 0.03, 0.1 * sin(t * 2) * k, 0.08 * k], shrug: (0.22 + sh * 0.2) * k, hip: [0, -0.02 * k - Math.max(0, bend) * 0.1 + sh * 0.004, -Math.max(0, bend) * 0.14] };
};
const facepalm = (t: number): Pose => {
  const k = ease((t - 0.1) / 0.4) * (1 - ease((t - 2.55) / 0.45)), sh = sin((t - 0.95) * TAU * 1.05) * ease((t - 0.8) / 0.25) * (1 - ease((t - 2.15) / 0.3)), A: Arm = { in: 'head', at: [0.02, 1.665, 0.215], f: [-0.32, 0.95, -0.18], p: [-0.05, -0.12, -1], el: [0.55, -1, 0.2], curl: 0.14 }, low: Arm = { ...A, at: [0.14, 1.36, 0.36], f: [-0.2, 0.9, 0.2] };
  return { r: armAt(t, [[0, low], [0.12, low], [0.42, { ...A, at: [0.02, 1.665, 0.205] }], [0.6, A], [2.45, A], [2.9, low]]), l: { at: mix3([0.2, 1.05, 0.15], [-0.06, 1.13, 0.245], k), f: [-1, 0.12, 0.15], p: [0, 0, -1], el: [0.9, -0.7, 0], curl: 0.3 }, spine: [0.16 * k, 0, 0], head: [0.42 * k, sh * 0.2, 0], hip: [0.02 * k, -0.01 * k, 0], shrug: 0.12 * k };
};
/** Down onto the floor, and then breathing. The feet never leave their places. */
const sit = (t: number): Pose => {
  const br = sin(t * 1.35) * clamp(t - 1.3), hip = at3(t, [[0, [0, 0, 0]], [0.2, [0, -0.05, 0.02]], [0.75, [0.02, -0.52, -0.16]], [1.15, [0, -0.815, -0.38]], [1.3, [0, -0.8, -0.38]]]), pitch = at1(t, [[0, 0], [0.7, 0.75], [1.2, 0.2], [1.5, 0.28]]), k = ease((t - 1.0) / 0.45);
  const knee: Arm = { in: 'root', at: [0.15, 0.5 + br * 0.003, 0.06], f: [-0.25, -0.6, 0.75], p: [-0.35, -0.75, -0.5], el: [1, -0.1, 0.1], curl: 0.25 }, fwd: Arm = { in: 'root', at: [0.2, 0.62, 0.42], f: [0, 0, 1], p: [-0.5, -1, 0], curl: 0.2 }, floor: Arm = { in: 'root', at: [0.3, 0.05, -0.5], f: [0.3, -0.05, -1], p: [0, -1, 0], el: [0.6, 0, -1], curl: 0.05 };
  const foot = (x: number, z: number): Foot => ({ at: [x, 0, z], yaw: 0.2, knee: 0.16 });
  return { full: true, hip, turn: [at1(t, [[0, 0], [0.7, 0.25], [1.2, -0.3], [1.5, -0.32]]), 0, 0], spine: [pitch + br * 0.012 + 0.12 * k, 0, 0], head: [-0.25 * k - pitch * 0.2 - br * 0.01, 0.05 * sin(t * 0.37) * k, 0.03 * sin(t * 0.5) * k], feet: [foot(0.14, 0.08), foot(0.14, 0.13)], l: armAt(t, [[0, fwd], [0.8, fwd], [1.4, knee]]), r: t < 0.45 ? fwd : armAt(t, [[0.45, floor], [1.15, floor], [1.65, knee]]) };
};

// ------------------------------------------------------------------------------------------------ dances
const beatDip = (b: number) => (0.5 + 0.5 * cos(b * TAU)); // 1 on the beat
/** Out, together, back, together, arms opening on the step and closing on the gather. */
const sidestep = (t: number): Pose => {
  const b = t / 0.52, c = b % 4, bar = Math.floor(b / 4) % 4, step = (k: number) => ease(clamp((c - k) / 0.72)), lift = (k: number) => sin(clamp((c - k) / 0.72) * Math.PI), W = 0.34, r = -0.12 - W * (step(0) - step(3)), l = 0.12 - W * (step(1) - step(2)), mid = (r + l) / 2, dip = beatDip(b), open = 0.5 + 0.5 * cos((b - 0.7) * Math.PI), way = cos(((b - 1) / 4) * TAU), roll = sin((b / 4) * TAU);
  const foot = (x: number, up: number, sg: number): Foot => ({ at: [x * sg, 0.085 * up, 0.03], yaw: 0.2, pitch: 0.3 * up }), arm = (sg: number): Arm => (bar === 3 ? { at: [0.2 + 0.12 * open, 1.3 + 0.16 * open, 0.34], f: [-0.25 + 0.5 * open, 0.75, 0.6], p: [-1, 0, 0.2], el: [1, -0.6, 0], curl: 0.1 } : { at: [0.12 + 0.24 * open, 1.12 + 0.06 * open + 0.05 * sg * roll, 0.33 - 0.09 * open], f: [-0.45 + 0.75 * open, 0.2, 0.85], u: [0, 1, 0], el: [0.9, -0.8, -0.2], curl: 0.85 - 0.25 * open });
  return { full: true, hip: [mid - 0.045 * way, -0.045 - 0.05 * dip, 0], turn: [0.03, 0.1 * way, 0.07 * way], spine: [0.05 + 0.05 * dip, 0.16 * roll, -0.13 * way], head: [0.02 + 0.09 * dip, 0.12 * way, 0.07 * way], shrug: 0.16 * dip, feet: [foot(r, lift(0) + lift(3), -1), foot(l, lift(1) + lift(2), 1)], r: arm(1), l: arm(-1) };
};
/** Knees on every beat, both hands high; every other bar they sway across together. */
const bounce = (t: number): Pose => {
  const b = t / 0.47, dip = beatDip(b) ** 1.3, sway = sin((b / 2) * Math.PI), bar = Math.floor(b / 8) % 2, w = bar ? 1 : 0.35, late = sin((b / 2) * Math.PI - 0.6), up = ease(t / 0.4), pump = 1 - dip;
  const arm = (sg: number): Arm => ({ at: [0.2 + late * 0.12 * w * sg, 1.62 + up * (0.2 + 0.09 * pump) - (bar ? 0 : 0.1 * Math.max(0, late * sg)), 0.1 + 0.05 * dip], f: [0.05 + late * 0.45 * w * sg, 1, 0.05 + 0.3 * dip], p: [-0.35, 0, 1], el: [1, 0.1, 0.2], curl: 0.14 }), foot = (sg: number): Foot => { const h = Math.max(0, sway * sg); return { at: [0.16, 0.055 * h, 0.03 + 0.02 * h], yaw: 0.22, pitch: 0.5 * h }; };
  return { full: true, hip: [0.075 * sway, -0.03 - 0.085 * dip, 0], turn: [0, 0.08 * sway, -0.05 * sway], spine: [-0.04 + 0.07 * dip, -0.06 * sway, 0.12 * late * w], head: [-0.08 + 0.13 * dip, 0, 0.1 * late], feet: [foot(1), foot(-1)], r: arm(1), l: arm(-1) }; // figure's left is +x: a hand going outward on the right goes inward on the left
};
/** Joints that move one at a time and stop dead, with a small rebound. */
const FRONT: Arm = { at: [0.23, 1.18, 0.42], f: [0, 0, 1], p: [-1, 0, 0], el: [0.15, -1, -0.3], curl: 0.05 }, HIGH: Arm = { at: [0.46, 1.68, 0.1], f: [0, 1, 0], p: [-0.2, 0, 1], el: [1, 0, 0.05], curl: 0.05 }, LOW: Arm = { at: [0.46, 1.08, 0.1], f: [0, -1, 0.05], p: [0, 0, -1], el: [1, 0.35, 0], curl: 0.05 }, SIDE: Arm = { at: [0.2, 0.93, 0.12], f: [0.05, -0.6, 0.8], p: [-1, 0, 0], el: [0.4, -0.6, -0.8], curl: 0.05 };
const ROBOT: { r: Arm; l: Arm; s: V3; h: V3; x: number }[] = [
  { r: FRONT, l: SIDE, s: [0, 0.32, 0], h: [0, 0, 0], x: 0.02 }, { r: SIDE, l: FRONT, s: [0, -0.32, 0], h: [0, 0, 0], x: -0.02 }, { r: FRONT, l: FRONT, s: [0, 0, 0], h: [0, 0.5, 0], x: 0 }, { r: FRONT, l: FRONT, s: [0.12, 0, 0], h: [0, -0.5, 0], x: 0 },
  { r: HIGH, l: LOW, s: [0, 0, 0.12], h: [0, 0, -0.14], x: -0.05 }, { r: LOW, l: HIGH, s: [0, 0, -0.12], h: [0, 0, 0.14], x: 0.05 }, { r: HIGH, l: HIGH, s: [-0.06, 0, 0], h: [-0.1, 0, 0], x: 0 }, { r: { ...LOW, at: [0.4, 1.0, 0.24] }, l: { ...LOW, at: [0.4, 1.0, 0.24] }, s: [0.5, 0, 0], h: [0.18, 0, 0], x: 0 },
];
const robot = (t: number): Pose => {
  const b = t / 0.5, i = Math.floor(b), u = (b - i) * 0.5, A = ROBOT[(i + 7) % 8]!, B = ROBOT[i % 8]!, k = (d: number, dur: number) => settle((u - d) / dur, 0.16), body = k(0, 0.15), arms = k(0.05, 0.16), head = k(0.13, 0.12), pose = (a: Arm, z: Arm) => (i ? armAt(arms, [[0, a], [1, z]], x => x) : armAt(arms, [[0, FRONT], [1, z]], x => x)), s = mix3(i ? A.s : [0, 0, 0], B.s, body), x = (i ? A.x : 0) + (B.x - (i ? A.x : 0)) * body, step = i % 2, up = sin(clamp(u / 0.24) * Math.PI);
  return { full: true, hip: [x, -0.035 - 0.02 * up - Math.max(0, s[0]) * 0.06, -Math.max(0, s[0]) * 0.12], turn: [0, s[1] * 0.3, 0], spine: s, head: mix3(i ? A.h : [0, 0, 0], B.h, head), feet: [{ at: [0.14, step ? 0 : 0.05 * up, 0.03], yaw: 0.08 }, { at: [0.14, step ? 0.05 * up : 0, 0.03], yaw: 0.08 }], r: pose(A.r, B.r), l: pose(A.l, B.l) };
};
const ALL: Record<string, (t: number, c: EmoteCtx) => Pose> = { wave, point, thumbs, beckon, halt, salute, shrug, clap, laugh, facepalm, sit, sidestep, bounce, robot };
export const emotePose = (id: string, t: number, c: EmoteCtx): Pose => ALL[id]?.(Math.max(0, t), c) ?? {};
