import type { RoomInst, Standing } from '@threshold/shared';
import { itemDef } from '@threshold/content';
import type { GameView } from '../contracts.ts';
export { propY } from './props.ts';
export { furnitureProp as furnitureKind } from './room.ts';
/** Everything in a room that might have a flat top. */
export function standing(view: GameView, room: RoomInst): Standing[] {
  if (room.floorId !== 'hub') return room.props; const b = view.base; if (!b) return []; const was = seen.get(b); if (was) return was;
  const out = b.furniture.flatMap(f => { const d = itemDef(f.itemId)?.furniture; return d ? [{ kind: d.prop, x: f.x, z: f.z, rot: f.rot }] : []; }); seen.set(b, out); return out;
}
const seen = new WeakMap<object, Standing[]>();
/** Height at which something fixed to a wall or ceiling of the base hangs; 0 for things that stand. */
export const hangY = (kind: string, h: number) => (kind === 'ceiling_lamp' ? h - 0.75 : kind === 'string_lights' ? h - 0.5 : kind === 'wall_lamp' ? 1.75 : kind === 'map_board' ? 0.95 : kind === 'tube_lamp' ? h - 0.36 : ({ wall_switch: 1.15, motion_sensor: 2.2, auto_starter: 1.2, load_shedder: 1.2, home_noticeboard: 1.05, home_tapestry: 0.75 } as Record<string, number>)[kind] ?? 0);
