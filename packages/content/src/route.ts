/** What the route book says about each level: a carrier frequency in tenths of a hertz, and the jack its cord goes in. */
import type { FloorDef } from '@threshold/shared';
import { itemDef } from './index.ts';

export const RUNES = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᛃ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ'] as const;
/** Stroke drawings on a 10 by 16 grid, because few systems carry a runic font. */
export const RUNE_PATHS = ['M3 1V15M3 6L8 2M3 10L8 6', 'M2 15V1L8 7V15', 'M3 1V15M3 4L8 8L3 12', 'M3 1V15M3 1L8 5M3 6L8 10', 'M6 2L2 6L5 9M5 7L8 10L4 14', 'M3 15V1L8 4L3 7.500L8 15', 'M7 2L3 8L7 14', 'M1 2L9 14M9 2L1 14', 'M3 1V15M3 1L8 4.500L3 8', 'M2 1V15M8 1V15M2 6L8 10', 'M5 1V15M2 6L8 10', 'M5 1V15'] as const;
export const RUNE_NAMES = ['fehu', 'uruz', 'thurs', 'ansuz', 'jera', 'raido', 'kaun', 'gebo', 'wunjo', 'hagal', 'naud', 'isa'] as const;
export interface RouteCard { freq: number; rune: number }
export function routeOf(f: FloorDef): RouteCard {
  const k = f.unlock.key ? itemDef(f.unlock.key)?.key : undefined;
  return k ? { freq: Math.round(k.frequency * 10), rune: Math.max(0, RUNES.indexOf(k.rune as typeof RUNES[number])) } : { freq: 550, rune: 4 };
}
