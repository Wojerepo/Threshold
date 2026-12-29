// End-to-end: real client + real server in Chromium. node tests/e2e/play.cjs [outDir] [floor ids...]
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const out = process.argv[2] || 'test-output', floors = process.argv.slice(3), root = path.resolve(__dirname, '../..'); fs.mkdirSync(out, { recursive: true });
(async () => {
  const port = 25671, data = fs.mkdtempSync(path.join(os.tmpdir(), 'thr-')), srv = spawn('node', [path.join(root, 'packages/server/dist/main.mjs'), '--port', port, '--data', data, '--host', '127.0.0.1'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1500));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; let bad = 0;
  p.on('pageerror', e => errs.push('PAGE ' + e.stack.slice(0, 400))); p.on('console', m => { if (m.type() === 'error' || /THREE|shader/i.test(m.text())) errs.push(m.type() + ' ' + m.text().slice(0, 400)); });
  const shot = n => p.screenshot({ path: path.join(out, n + '.png') }), wait = ms => p.waitForTimeout(ms), ev = (f, a) => p.evaluate(f, a), ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
  await p.addInitScript(() => { localStorage.setItem('threshold.settings', JSON.stringify({ seenWarning: true, playerName: 'Tester', quality: 'medium' })); });
  await p.goto(`http://127.0.0.1:${port}/`); await wait(1500); await shot('menu');
  await p.getByRole('button', { name: /new base/i }).first().click(); await wait(500); const start = p.getByRole('button', { name: /^(start|create|open|begin)/i }).first(); if (await start.count()) await start.click(); await wait(5000); await shot('hub');
  ok(await ev(() => !!__threshold.view), 'entered the base'); await ev(() => { __threshold.input.noLock = true; document.documentElement.classList.add('no-lock'); });
  await p.keyboard.press('Tab'); await wait(800); await shot('inventory'); await p.keyboard.press('Tab'); await wait(300);
  for (const f of floors.length ? floors : ['floor.level_4']) {
    await ev(f => { const w = __threshold.session.world; if (!w.save.research.unlocked.includes(f)) w.save.research.unlocked.push(f); w.power.stored = 100; w.command('local', { t: 'select', floorId: f }); w.command('local', { t: 'open' }); const q = w.players.get('local'); Object.assign(q.m, { room: 'hub', x: 0, z: -6.5, yaw: 0, vx: 0, vz: 0 }); q.g.health = 100; }, f); await wait(300); for (let i = 0; i < 6; i++) { await ev(() => __threshold.face(0)); await wait(200); } await shot(`${f}-door`);
    await p.keyboard.down('KeyW'); await p.waitForFunction(() => __threshold.view.pose.room !== 'hub', null, { timeout: 40000 }).catch(() => {}); await p.keyboard.up('KeyW');
    ok(await ev(() => __threshold.view.pose.room !== 'hub'), `${f}: walked through the threshold`); await wait(1800); await shot(`${f}-in`);
    await ev(() => { const w = __threshold.session.world, r = [...w.run.rooms.values()].filter(r => r.depth >= 2).sort((a, b) => b.props.length - a.props.length)[0]; Object.assign(w.players.get('local').m, { room: r.id, x: 0, z: r.d / 2 - 1.2, yaw: 0 }); w.players.get('local').light = !w.roomLit(r); }); await wait(300); await ev(() => __threshold.face(0)); await wait(2600); await shot(`${f}-deep`);
    if (process.env.ENTITIES) for (const id of await ev(() => [...new Set(__threshold.session.world.run.floor.spawns.map(s => s.entity))])) {
      await ev(id => { const w = __threshold.session.world, q = w.players.get('local'), r = w.run.rooms.get(w.run.start); w.run.entities.length = 0; w.run.nextSpawn = 1e9; Object.assign(q.m, { room: r.id, x: 0, z: 2 }); q.g.health = 100; q.light = true; w.testSpawn(id, r.id, 0, -1.4); const e = w.run.entities[0]; if (e) { e.stun = 1e6; e.yaw = Math.PI; e.heat = 0.6; } }, id); await wait(300); await ev(() => __threshold.face(0)); await wait(1500); await shot('ent-' + id.slice(7)); }
    await ev(() => { const w = __threshold.session.world; w.endRun('test'); const q = w.players.get('local'); if (q.state === 'dead') w.respawn(q); }); await wait(1200); await shot(`${f}-end`); await p.keyboard.press('Escape'); await wait(400);
    await ev(() => { const bt = [...document.querySelectorAll('button')].find(b => /back to base|continue|resume|close/i.test(b.textContent) && b.offsetParent); bt?.click(); }); await wait(400);
  }
  ok(!errs.length, 'no console errors'); [...new Set(errs)].slice(0, 12).forEach(e => console.log(e)); await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
})();
