// Bundles the server into self-contained files: dist/main.mjs (CLI) and dist/lib.mjs (embedded by the desktop app).
import { build } from 'esbuild';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL(p, import.meta.url));
rmSync(at('dist'), { recursive: true, force: true });
await build({
  entryPoints: { main: at('src/main.ts'), lib: at('src/lib.ts') }, outdir: at('dist'), outExtension: { '.js': '.mjs' },
  bundle: true, platform: 'node', target: 'node22', format: 'esm', sourcemap: true, legalComments: 'linked', logLevel: 'info',
  // optional Colyseus integrations we never load
  external: ['@colyseus/tools', '@colyseus/redis-presence', '@colyseus/redis-driver', '@colyseus/auth', '@pm2/io', 'bufferutil', 'utf-8-validate', '@colyseus/uwebsockets-transport', '@colyseus/bun-websockets'],
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
// ship the web client next to the server when it has been built
if (existsSync(at('../client/dist/index.html'))) cpSync(at('../client/dist'), at('dist/public'), { recursive: true });
