/** Migrate save files to the current schema. Writes <file>.bak-v<n> first. Usage: pnpm migrate <file...> [--check] */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { SCHEMA_VERSION, migrate } from '@threshold/shared';
const args = process.argv.slice(2), check = args.includes('--check'), files = args.filter(a => !a.startsWith('--'));
if (!files.length) { console.log('Usage: pnpm migrate <save.json...> [--check]'); process.exit(1); }
let bad = 0;
for (const f of files) try {
  const raw = JSON.parse(readFileSync(f, 'utf8')), from = raw.schemaVersion, out = migrate(raw);
  if (from === SCHEMA_VERSION) console.log(`${f}: already at schema ${from}`);
  else { if (!check) { copyFileSync(f, `${f}.bak-v${from}`); writeFileSync(f, JSON.stringify(out, null, 1)); } console.log(`${f}: ${from} -> ${out.schemaVersion}${check ? ' (check only)' : ''}`); }
} catch (e) { bad++; console.error(`${f}: ${e instanceof Error ? e.message : e}`); }
process.exit(bad ? 1 : 0);
