// Bundles main + preload and stages the server library and the built client into dist/resources.
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL(p, import.meta.url));
const { version } = JSON.parse(readFileSync(at('package.json'), 'utf8'));
for (const [f, how] of [['../client/dist/index.html', '@threshold/client'], ['../server/dist/lib.mjs', '@threshold/server']]) if (!existsSync(at(f))) { console.error(`Missing ${f}: run "pnpm --filter ${how} build" first`); process.exit(1); }
rmSync(at('dist'), { recursive: true, force: true });
await build({ entryPoints: { main: at('src/main.ts'), preload: at('src/preload.ts') }, outdir: at('dist'), outExtension: { '.js': '.cjs' }, bundle: true, platform: 'node', target: 'node22', format: 'cjs', external: ['electron'], define: { __VERSION__: JSON.stringify(version) }, logLevel: 'info' });
mkdirSync(at('dist/resources/server'), { recursive: true });
cpSync(at('../server/dist/lib.mjs'), at('dist/resources/server/lib.mjs'));
cpSync(at('../server/dist/lib.mjs.LEGAL.txt'), at('dist/resources/server/THIRD-PARTY.txt'));
cpSync(at('../client/dist'), at('dist/resources/client'), { recursive: true });
