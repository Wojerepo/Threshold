import type { Wall } from '@threshold/shared';
import type { RoomBuilder } from '../../floors/helpers.ts';
/** These five are nobody's canon, so they point at the front page. */
export const WIKI = 'https://backrooms.fandom.com/wiki/Backrooms_Wiki';
export const SIDES: Wall[] = ['n', 'e', 's', 'w'];
export const span = (b: RoomBuilder, w: Wall) => (w === 'n' || w === 's' ? b.w : b.d);
