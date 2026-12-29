/** Mouse capture and full screen, in a real browser: leave a menu every way there is and check the game has the mouse again. */
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), path = require('path'), fs = require('fs'), os = require('os');
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : JSON.stringify(x)); if (!c) fails++; };
(async () => {
  const port = 29100 + Math.floor(Math.random() * 500), srv = spawn('node', [path.join(__dirname, '../../packages/server/dist/main.mjs'), '--port', port, '--data', fs.mkdtempSync(path.join(os.tmpdir(), 't-')), '--host', '127.0.0.1'], { stdio: 'ignore' }); process.on('exit', () => srv.kill());
  await new Promise(r => setTimeout(r, 1500)); const b = await chromium.launch({ headless: false, args: ['--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', e => { console.log('PAGE', e.message); fails++; }); await p.addInitScript(() => localStorage.setItem('threshold.settings', JSON.stringify({ seenWarning: true, playerName: 'T', quality: 'low' })));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(1200); await p.getByRole('button', { name: /new base/i }).first().click(); await p.getByRole('button', { name: /^start/i }).first().click(); await p.waitForTimeout(6000);
  const st = () => p.evaluate(() => ({ locked: !!document.pointerLockElement, no: __threshold.input.noLock, free: __threshold.input.free, ui: __threshold.view.uiOpen })), until = async (f, ms = 5000) => { for (let t = 0; t < ms; t += 100) { if (f(await st())) return true; await p.waitForTimeout(100); } return false; };
  await p.mouse.click(480, 200); ok(await until(s => s.locked), 'the game takes the mouse', await st());
  for (const how of ['Tab', 'KeyB', 'resume', 'Escape', 'Escape', 'Escape']) {
    if (how === 'resume' || how === 'Escape') { await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(300); if (!(await st()).ui) await p.keyboard.press('Escape'); } else await p.keyboard.press(how);
    await p.waitForTimeout(500); const s = await st(); ok(s.ui && !s.locked, `${how}: menu opens and frees the mouse`, s);
    if (how === 'resume') await p.getByRole('button', { name: 'Resume' }).click(); else await p.keyboard.press(how); await p.waitForTimeout(100);
    const yaw = () => p.evaluate(() => __threshold.view.pose.yaw), y0 = await yaw(); await p.mouse.move(500, 220); await p.mouse.move(620, 220, { steps: 6 }); await p.waitForTimeout(300); ok(Math.abs(await yaw() - y0) > 0.01, `${how}: looking works straight away`);
    if (how === 'Escape') await p.keyboard.press('w'); ok(await until(s => s.locked), `${how}: mouse captured again`, await st()); ok(!(await st()).no, `${how}: never gives up on capture`);
  }
  await p.evaluate(() => { const el = document.querySelector('canvas'), real = el.requestPointerLock.bind(el); let n = 0; el.requestPointerLock = o => ++n <= 5 ? Promise.reject(new DOMException('The user has exited the lock before this request was completed.', 'SecurityError')) : real(o); });
  await p.keyboard.press('Tab'); await p.waitForTimeout(400); await p.keyboard.press('Tab'); ok(await until(s => s.locked), 'five refusals in a row and it still comes back', await st());
  await p.keyboard.press('Alt+Enter'); await p.waitForTimeout(700); ok(await p.evaluate(() => !!document.fullscreenElement), 'Alt+Enter fills the screen'); await p.keyboard.press('Alt+Enter'); await p.waitForTimeout(700); ok(await p.evaluate(() => !document.fullscreenElement), 'and leaves it');
  await p.keyboard.press('Tab'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(400); if (!(await st()).ui) await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Full screen' }).click(); await p.waitForTimeout(700); ok(await p.evaluate(() => !!document.fullscreenElement), 'the menu button fills the screen');
  // Escape in a menu closes that menu and nothing else, even when the browser spends the same press on letting the mouse go
  await p.evaluate(() => { addEventListener('keydown', e => { if (e.code === 'Escape') setTimeout(() => document.exitPointerLock(), 30); }); });
  if ((await st()).ui) { await p.keyboard.press('Escape'); await p.waitForTimeout(900); }
  for (const key of ['Tab', 'KeyB', 'KeyJ', 'KeyT']) {
    ok(await until(s => s.locked && !s.ui), `${key}: ready`, await st()); await p.keyboard.press(key); await p.waitForTimeout(500); ok((await st()).ui, `${key}: open`);
    await p.keyboard.press('Escape', { delay: 120 }); await p.waitForTimeout(1200); ok(!(await st()).ui, `${key}: Escape closes it and opens nothing`, await st()); ok(await p.evaluate(() => document.querySelector('.modal').hidden), `${key}: no pause menu`); ok(await until(s => s.locked), `${key}: mouse back`, await st());
  }
  await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(400); ok(await p.evaluate(() => !document.querySelector('.modal').hidden), 'with nothing open, Escape brings up the pause menu');
  await b.close(); srv.kill(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
