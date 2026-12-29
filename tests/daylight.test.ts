import { expect, it } from 'vitest';
import { PACK } from '../packages/content/src/index.ts';
import { daylight } from '../packages/sim/src/world.ts';

it('open levels count as lit by day and dark by night', () => {
  const day = PACK.floors.filter(f => f.palette.sky && f.modules.some(m => m.features?.outdoor)).filter(daylight).map(f => f.id);
  for (const n of [24, 28, 41, 46, 48, 80, 84, 94, 128, 144, 217, 361, 377]) expect(day, `level ${n}`).toContain(`floor.level_${n}`);
  for (const n of [97, 98, 118]) expect(day, `level ${n}`).not.toContain(`floor.level_${n}`);
});
