/** Gestures and dances: who may start one, and everything that ends it. */
import { emoteDef, type Command, type EmoteView, type InputCmd } from '@threshold/shared';
import type { Player } from './state.ts';
import type { World } from './world.ts';

/** Doing any of these is doing something else. */
export const ENDS: ReadonlySet<Command['t']> = new Set(['interact', 'use', 'attack', 'reload', 'equip', 'unequip', 'slot', 'drop', 'camera', 'capture', 'putdown', 'build', 'dig', 'craft', 'cord', 'showid', 'takeoff', 'nudge', 'plug', 'furniture', 'respawn']);
export function start(w: World, p: Player, id: string | null) {
  p.emote = null; const d = emoteDef(id); if (!d) return;
  if (p.state !== 'alive' || p.hiding || p.action || p.camera) return;
  if (p.carrying || p.helping) { w.toast(p, 'Your hands are full.', 'info'); return; }
  if (!d.walk && (p.m.y ?? 0) > 0.05 && Math.abs(p.m.vy ?? 0) > 0.01) return;
  p.station = null; p.emote = { id: d.id, at: w.time, yaw: p.m.yaw, heard: w.time + 0.5 };
}
/** Has this input ended it? Arms-only gestures survive walking, nothing survives a jump. */
export function moved(p: Player, i: InputCmd) { return !!i.jump || (!emoteDef(p.emote?.id)?.walk && (Math.abs(i.mx) + Math.abs(i.mz) > 0.1 || i.crouch)); }
export function tick(w: World, p: Player) {
  const e = p.emote; if (!e) return; const d = emoteDef(e.id);
  if (!d || p.state !== 'alive' || p.hiding || p.action || p.camera || p.carrying || p.helping || (d.dur && w.time - e.at >= d.dur)) { p.emote = null; return; }
  if (d.noise && w.time >= e.heard) { e.heard = w.time + d.noise.every; if (p.m.room !== 'hub') w.noise(p, d.noise.r); }
}
export const view = (p: Player): { emote?: EmoteView } => (p.emote ? { emote: { id: p.emote.id, at: p.emote.at, yaw: p.emote.yaw } } : {});
