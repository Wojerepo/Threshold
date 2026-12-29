import { PACK } from '../../packages/content/src/index.ts';
import { validate, warnings } from './validate.ts';

const errors = validate(PACK), warn = warnings(PACK);
const { items, recipes, floors, entities, archive, milestones } = PACK;
console.log(`content ${PACK.version}: ${items.length} items, ${recipes.length} recipes, ${floors.length} floors (${floors.reduce((a, f) => a + f.modules.length, 0)} rooms), ${entities.length} entities, ${archive.length} archive entries, ${milestones.length} milestones`);
for (const w of warn) console.warn(`  warn   ${w}`);
for (const e of errors) console.error(`  error  ${e}`);
console.log(errors.length ? `${errors.length} error(s)` : 'ok');
if (errors.length) process.exitCode = 1;
