/**
 * The threshold console. Left alone it throws people wherever the door happens to land.
 * Aiming it takes a route card, today's drift, the right jack, and three hands on the scope until the relay catches.
 * The host owns every setting, so a crew can work the same console together and nobody can skip the work.
 */
import type { Command, FloorDef, RouteView } from '@threshold/shared';
import { clamp } from '@threshold/shared';
import { FLOORS, RUNES, routeOf } from '@threshold/content';
import type { World } from './world.ts';
import type { Player } from './state.ts';

export const BLIND_COST = 15;
/** How long the relay holds a caught route before it slips again. */
export const HELD_FOR = 20;
export interface RouteState { digits: number[]; drift: number; jack: number; fade: number[]; on: boolean; lock: number; held: number; base: number[]; phase: number[]; idle: number; last: string | null }

export const steady = (w: World) => w.save.difficulty.routing === 0;
export const newRoute = (rnd: () => number, last: string | null = null): RouteState => {
  const d = Math.floor(rnd() * 160) + 15;
  return { digits: [0, 0, 0, 0].map(() => Math.floor(rnd() * 10)), drift: rnd() < 0.5 ? -d : d, jack: -1, fade: [0.5, 0.5, 0.5], on: false, lock: 0, held: 0, base: [0, 1, 2].map(() => 0.24 + rnd() * 0.52), phase: [0, 1, 2].map(() => rnd() * 6.28), idle: 0, last };
};
const dialled = (r: RouteState) => r.digits.reduce((n, d) => n * 10 + d, 0) - r.drift;
/** The level these wheels point at, whatever the jack says. Only levels in your own route book answer. */
export function tuned(w: World): FloorDef | null {
  const f = dialled(w.route); return [...FLOORS.values()].find(x => x.status === 'active' && w.save.research.unlocked.includes(x.id) && routeOf(x).freq === f) ?? null;
}
/** Where the signal sits right now. Deeper levels wander further, faster, and forgive less. */
export function aim(w: World, f: FloorDef): number[] {
  const r = w.route, k = f.danger, amp = steady(w) ? 0 : 0.09 + 0.018 * k, om = 0.09 + 0.04 * k;
  return r.base.map((b, i) => clamp(b + amp * Math.sin(w.time * om * [1, 0.73, 1.31][i]! + r.phase[i]!)));
}
export const slack = (f: FloorDef) => 0.108 - 0.0072 * f.danger;
export const holdFor = (f: FloorDef) => 4 + 2 * f.danger;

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
/** Somewhere. Mostly known country, sometimes a level nobody has opened, and rarely the same one twice running. */
export function blind(w: World): FloorDef {
  const all = [...FLOORS.values()].filter(f => f.status === 'active'), R = w.save.research; if (!w.save.stats.runs) { const first = all.find(f => R.unlocked.includes(f.id)); if (first) return first; }
  const docs = Object.values(R.archive).filter(a => a.level === 2).length, last = w.route.last;
  const can = all.filter(f => R.unlocked.includes(f.id) || f.unlock.docs <= docs + 5);
  return w.rng.weighted(can.length ? can : all, f => (R.unlocked.includes(f.id) ? 1 : 0.8 / Math.max(1, f.danger)) * (f.id === last ? 0.15 : 1)) ?? all[0]!;
}
export function view(w: World): RouteView {
  const r = w.route, f = r.on ? tuned(w) : null, right = !!f && routeOf(f).rune === r.jack;
  return { digits: [...r.digits], drift: r.drift, jack: r.jack, fade: [...r.fade], on: r.on, lock: r.lock, held: r.held, ghost: f && r.on ? aim(w, f) : null, crossed: !!f && !right, slack: f ? slack(f) : 0 };
}
