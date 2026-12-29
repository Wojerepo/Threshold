import type { FloorDef } from '@threshold/shared';
import { level_0 } from './level_0.ts';
import { level_1 } from './level_1.ts';
import { level_2 } from './level_2.ts';
import { level_3 } from './level_3.ts';
import { level_4 } from './level_4.ts';
import { level_5 } from './level_5.ts';
import { level_6 } from './level_6.ts';
import { level_7 } from './level_7.ts';
import { level_8 } from './level_8.ts';
import { level_9 } from './level_9.ts';
import { level_11 } from './level_11.ts';
import { level_37 } from './level_37.ts';

/** Every floor, in numeric order. Level 4 is open from the start. */
export const FLOORS: FloorDef[] = [level_0, level_1, level_2, level_3, level_4, level_5, level_6, level_7, level_8, level_9, level_11, level_37];
