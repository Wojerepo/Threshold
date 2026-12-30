import { expect, it } from 'vitest';
import { propDef } from '@threshold/shared';
import { PROPS_A } from '../packages/shared/src/props_a.ts';
import { PROPS_B } from '../packages/shared/src/props_b.ts';
import { PROPS_C } from '../packages/shared/src/props_c.ts';
import { PROPS_D } from '../packages/shared/src/props_d.ts';
import { PROPS_E } from '../packages/shared/src/props_e.ts';
import { PROPS_F } from '../packages/shared/src/props_f.ts';
import { PROPS_G } from '../packages/shared/src/props_g.ts';
import { PROPS_H } from '../packages/shared/src/props_h.ts';
import { PROPS_I } from '../packages/shared/src/props_i.ts';
import { PROPS_J } from '../packages/shared/src/props_j.ts';
import { PROPS_K } from '../packages/shared/src/props_k.ts';
import { PROPS_X } from '../packages/shared/src/props_x.ts';

it('no level set quietly replaces a prop that another one defines', () => {
  for (const set of [PROPS_A, PROPS_B, PROPS_C, PROPS_D, PROPS_E, PROPS_F, PROPS_G, PROPS_H, PROPS_I, PROPS_J, PROPS_K, PROPS_X] as Record<string, unknown>[])
    for (const k in set) expect(propDef(k as never), k).toBe(set[k]);
});
