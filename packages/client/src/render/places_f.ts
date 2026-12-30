/** Models for the landmarks of level set F. One function per prop id in shared/props_f.ts. See places.ts for how they are written. */
import type { Geo } from './geo.ts';
import type { PropCtx } from './props.ts';
type F = (g: Geo, c: PropCtx) => void;
export const PLACES_F: Record<string, F> = {
};
/** How high things hang. */
export const HANG_F: Record<string, number> = {};
/** Light a thing gives: height, colour, strength, reach. */
export const GLOW_F: Record<string, [number, number, number, number]> = {};
