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
