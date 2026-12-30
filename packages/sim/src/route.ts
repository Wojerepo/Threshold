/**
 * The threshold console. Left alone it throws people wherever the door happens to land.
 * Aiming it takes a route card, today's drift, the right jack, and matching the trace on the scope. The signal holds still while you do it.
 * The host owns every setting, so a crew can work the same console together and nobody can skip the work.
 */
import type { Command, FloorDef, RouteView } from '@threshold/shared';
import { clamp } from '@threshold/shared';
import { FLOORS, RUNES, routeOf } from '@threshold/content';
import type { World } from './world.ts';
import type { Player } from './state.ts';

export const BLIND_COST = 15;
/** How long the relay holds a caught route before it slips again. */
export const HELD_FOR = 60;
export interface RouteState { digits: number[]; drift: number; jack: number; fade: number[]; on: boolean; lock: number; held: number; base: number[]; idle: number; last: string | null }

export const newRoute = (rnd: () => number, last: string | null = null): RouteState => {
  const d = Math.floor(rnd() * 160) + 15;
  return { digits: [0, 0, 0, 0].map(() => Math.floor(rnd() * 10)), drift: rnd() < 0.5 ? -d : d, jack: -1, fade: [0.5, 0.5, 0.5], on: false, lock: 0, held: 0, base: [0, 1, 2].map(() => 0.24 + rnd() * 0.52), idle: 0, last };
};
const dialled = (r: RouteState) => r.digits.reduce((n, d) => n * 10 + d, 0) - r.drift;
/** The level these wheels point at, whatever the jack says. Only levels in your own route book answer. */
export function tuned(w: World): FloorDef | null {
  const f = dialled(w.route); return [...FLOORS.values()].find(x => x.status === 'active' && w.save.research.unlocked.includes(x.id) && routeOf(x).freq === f) ?? null;
}
/** Where the signal sits. It does not move: there are three faders and one pair of hands. */
export function aim(w: World, f: FloorDef): number[] {
  let h = 0; for (const c of f.id) h = (h * 31 + c.charCodeAt(0)) % 997; return w.route.base.map((b, i) => 0.14 + ((b + h * [0.137, 0.271, 0.419][i]!) % 0.72)); // each level has a shape of its own, different every time the console resets
}
/** How close is close enough. Deeper levels ask for a steadier eye, not a faster hand. */
export const slack = (f: FloorDef) => 0.09 - 0.007 * f.danger;
export const holdFor = (f: FloorDef) => 1.5 + 0.3 * f.danger;

export function command(w: World, p: Player, c: Extract<Command, { t: 'route' }>): void {
  const r = w.route; if (p.station !== 'selector' || w.run) return; r.idle = 0; const click = () => w.sound('click', 'hub', p.m.x, p.m.z), lose = () => { r.lock = 0; r.held = 0; w.selected = null; };
  if (c.op === 'digit' && r.digits[c.i] !== undefined) { r.digits[c.i] = (r.digits[c.i]! + (c.v > 0 ? 1 : 9)) % 10; lose(); click(); }
  else if (c.op === 'jack' && c.v >= -1 && c.v < RUNES.length) { r.jack = Math.floor(c.v); lose(); click(); }
  else if (c.op === 'fade' && r.fade[c.i] !== undefined) r.fade[c.i] = clamp(c.v);
  else if (c.op === 'carrier') { if (c.v > 0 && w.power.stored < 1) { w.toast(p, 'The console is dead. The bank is empty.', 'warn'); return; } r.on = c.v > 0; if (!r.on) lose(); click(); }
}
export function tick(w: World, dt: number): void {
  const r = w.route; if (!r.on) return; const f = tuned(w);
  r.idle += dt; if ([...w.players.values()].some(p => p.station === 'selector')) r.idle = Math.min(r.idle, 5);
  if (w.run || r.idle > 15 || w.power.stored <= 0) { r.on = false; r.lock = r.held = 0; w.selected = null; w.touchBase(); return; }
  w.power.stored = Math.max(0, w.power.stored - 0.25 * dt);
  if (r.held > 0) { r.held -= dt; if (r.held <= 0) { r.held = 0; r.lock = 0.35; w.selected = null; w.sound('reject', 'hub', 0, -9); w.touchBase(); } return; }
  const at = f && routeOf(f).rune === r.jack ? aim(w, f) : null, ok = !!at && at.every((t, i) => Math.abs(t - r.fade[i]!) <= slack(f!));
  r.lock = clamp(r.lock + (ok ? dt / holdFor(f!) : -dt / (at ? 12 : 2)));
  if (r.lock >= 1 && f) { r.held = HELD_FOR; w.selected = f.id; w.sound('unlock', 'hub', 0, -9); w.touchBase(); }
}
/** Somewhere. A place you have not been lately, and preferably nothing like the last one. */
export function blind(w: World): FloorDef {
  const all = [...FLOORS.values()].filter(f => f.status === 'active'), R = w.save.research; if (!w.save.stats.runs) { const first = all.find(f => R.unlocked.includes(f.id)); if (first) return first; }
  const docs = Object.values(R.archive).filter(a => a.level === 2).length, been = R.recent ?? (w.route.last ? [w.route.last] : []), last = [...FLOORS.values()].find(f => f.id === been.at(-1));
  const can = all.filter(f => R.unlocked.includes(f.id) || f.unlock.docs <= docs + REACH), pool = can.length ? can : all;
  // like a shuffled deck: nothing comes round again until well over half of what is in reach has been seen
  const stale = new Set(been.slice(-Math.max(1, Math.floor(pool.length * 0.65)))), fresh = pool.filter(f => !stale.has(f.id));
  return w.rng.weighted(fresh.length ? fresh : pool, f => (R.unlocked.includes(f.id) ? 1 : 1 / (1 + Math.max(0, f.unlock.docs - docs) * 0.06)) * (been.includes(f.id) ? 0.5 : 1) * (last && kin(f, last) ? 0.25 : 1)) ?? pool[0]!;
}
/** How far past your own research the lever can throw you, in finished archive entries. */
export const REACH = 14;
/** Built of the same stuff under the same sort of sky: two of those in a row feel like one place. */
const kin = (a: FloorDef, b: FloorDef) => !!a.palette.sky === !!b.palette.sky && (!!a.palette.sky || a.palette.wallTex === b.palette.wallTex);
export function view(w: World): RouteView {
  const r = w.route, f = r.on ? tuned(w) : null, right = !!f && routeOf(f).rune === r.jack;
  return { digits: [...r.digits], drift: r.drift, jack: r.jack, fade: [...r.fade], on: r.on, lock: r.lock, held: r.held, ghost: f && r.on ? aim(w, f) : null, crossed: !!f && !right, slack: f ? slack(f) : 0 };
}
