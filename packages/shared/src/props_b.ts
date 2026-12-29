/** Furniture and landmarks for level set B. Same shape as PROPS in props.ts; ids must be new. */
import type { PropDef } from './props.ts';
const p = (w: number, d: number, h: number, solid = true, extra: Omit<PropDef, 'w' | 'd' | 'h' | 'solid'> = {}): PropDef => ({ w, d, h, solid, ...extra });
void p;
export const PROPS_B = {} satisfies Record<string, PropDef>;
