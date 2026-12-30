/** Models for the landmarks of level set K. One function per prop id in shared/props_k.ts. See places.ts for how they are written. */
import type { Geo } from './geo.ts';
import type { PropCtx } from './props.ts';
type F = (g: Geo, c: PropCtx) => void;
export const PLACES_K: Record<string, F> = {
};
/** How high things hang. */
export const HANG_K: Record<string, number> = {};
/** Light a thing gives: height, colour, strength, reach. */
export const GLOW_K: Record<string, [number, number, number, number]> = {};
