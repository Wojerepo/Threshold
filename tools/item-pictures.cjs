/**
 * Inventory pictures, rendered from the game's own models: node tools/item-pictures.cjs <built harness>
 * Build the harness first: cd packages/client/src/render/harness && npx vite build --outDir <dir> --emptyOutDir --base ./
 * Clothes and packs are not touched (their pictures come from the art pipeline), nor is anything with a drawing of its own.
 */
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
const H = path.resolve(process.argv[2]), A = path.join(__dirname, '../packages/client/public'), out = path.join(A, 'art/item-pictures.json');
/** These lose their whole pattern without the game's own surfaces, so a plain symbol says more. */
const SKIP = /rug\.woven|painting\.framed|component\.brass$/;
const type = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'), f = [H + u, A + u].find(f => fs.existsSync(f) && fs.statSync(f).isFile()); if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.ready');
  const ids = await p.evaluate(() => window.items().filter(i => !/^item\.(gear|pack)\./.test(i) && !window.drawn(i))); const pics = [], of = {};
  for (const id of ids.filter(i => !SKIP.test(i))) { const u = await p.evaluate(i => window.bag(i).catch(e => 'ERR ' + e.message), id); if (!u || u.startsWith('ERR')) { console.log('no picture', id, u); continue; } const k = pics.indexOf(u); of[id] = k < 0 ? pics.push(u) - 1 : k; }
  fs.writeFileSync(out, JSON.stringify({ of, pics }));
  console.log(`${Object.keys(of).length} items, ${pics.length} pictures, ${Math.round(fs.statSync(out).size / 1024)} kB`); await b.close(); srv.close();
});
