/** Models for the landmarks of level set B. One function per prop id in shared/props_b.ts. See places.ts for how they are written. */
import type { Geo } from './geo.ts';
import type { PropCtx } from './props.ts';
type F = (g: Geo, c: PropCtx) => void;
export const PLACES_B = {} satisfies Record<string, F>;
/** Mounting height for things that hang rather than stand (metres), and light given off: height, colour, strength, range. */
export const HANG_B: Record<string, number> = {};
export const GLOW_B: Record<string, [number, number, number, number]> = {};
