import { makeInvite, TOPS, crowded, furnitureTop, perches, topAt, BUILD_GRID, cellRect, digRefusal, digTarget, hubFits, defaultSettings, furnitureObb, furnitureObbs, furnitureSolid, snapPlacement, DEFAULT_KEYS, type Command, type InputCmd, type SaveGame, type Settings, type Snapshot } from '@threshold/shared';
import { ITEMS, itemDef } from '@threshold/content';
import { World } from '@threshold/sim';
import type { IAudio, IRenderer, IUI, MenuHost, Pick, Session, GameView } from './contracts.ts';
import * as render from './render/index.ts';
const { createRenderer } = render, createPreview = (render as { createPreview?: import('./contracts.ts').UIDeps['createPreview'] }).createPreview;
import { createUI } from './ui/index.ts';
import { createAudio } from './audio/index.ts';
import { connectRemote, joinRemote, type RemoteSession } from './net/remote.ts';
import { VoiceChat } from './net/voice.ts';
import { ClientState } from './game/state.ts';
import { Input } from './game/input.ts';
import { isFull, setFull } from './game/fullscreen.ts';
import { LocalSession } from './game/local.ts';
import { allSaves, getSave, putSave, removeSave } from './game/saves.ts';

interface Desktop { version: string; host(): Promise<{ address: string; port: number }>; quit(): void; lanAddresses(): Promise<string[]> | string[]; reach?(): Promise<{ reach: 'open' | 'norouter' | 'refused' | 'cgnat' | 'offline'; publicIp: string | null; port: number; address: string; localPort: number }>; unreach?(): Promise<void> }
const desktop = (globalThis as { thresholdDesktop?: Desktop }).thresholdDesktop;
const SKEY = 'threshold.settings';
function loadSettings(): Settings {
  const d = defaultSettings();
  try { const s = JSON.parse(localStorage.getItem(SKEY) ?? '{}'); Object.assign(d, s, { keys: { ...DEFAULT_KEYS, ...(s.keys ?? {}) } }); if (!s.captionsAsked) d.subtitles = false; } catch { /* storage blocked: defaults */ }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && !d.seenWarning) Object.assign(d, { headBob: false, cameraSway: 0, warp: false, flicker: false });
  if (!d.playerKey) d.playerKey = `p-${crypto.randomUUID()}`;
  return d;
}
let settings = loadSettings();
const canvas = document.getElementById('view') as HTMLCanvasElement, root = document.getElementById('ui')!;
let renderer: IRenderer, ui: IUI; const audio: IAudio = createAudio();
let session: Session | null = null, state = new ClientState(), voice: VoiceChat | null = null, hostBase: { base: string; id: string } | null = null;
const input = new Input(canvas, settings);
const send = (c: Command) => session?.send(c);

function saveSettings(s: Settings) { settings = s; input.settings = s; try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch { /* fine */ } renderer.applySettings(s); audio.applySettings(s); ui.applySettings(s); voice?.applySettings(s); }

async function start(s: Session) {
  session = s; state = new ClientState(); lastPick = null; ghostRot = 0;
  state.onHop = () => input.hopped();
  s.onSnapshot = (snap: Snapshot) => {
    const first = !state.view; state.apply(snap, performance.now()); const v = state.view!;
    if (first) { ui.loading(null); ui.enterGame({ roomCode: s.roomCode, ...(s.address ? { address: s.address } : {}) }); input.enabled = true; input.lock(); }
    for (const ev of snap.events) { renderer.onEvent(ev, v); audio.onEvent(ev, v); ui.onEvent(ev, v); if (ev.e === 'voice') voice?.handle(ev); if (ev.e === 'kick') void leave(ev.reason); }
  };
  s.onClose = reason => { void leave(reason); };
  audio.unlock(); voice = s.mode === 'solo' ? null : new VoiceChat(s, audio, settings);
  const note = (text: string, tone: 'info' | 'warn' | 'good') => { if (state.view) ui.onEvent({ e: 'toast', text, tone }, state.view); };
  if (voice) voice.onError = m => note(m, 'warn');
  if (s.mode !== 'solo') (s as RemoteSession).onStatus = st => note(st === 'reconnecting' ? 'Connection lost. Trying to get back in.' : 'Reconnected.', st === 'reconnecting' ? 'warn' : 'good');
}
async function leave(error?: string) {
  building = null;
  const s = session; session = null; voice?.dispose(); voice = null; input.enabled = false; input.unlock();
  if (s) { await s.close().catch(() => {}); if (hostBase) void desktop?.unreach?.().catch(() => {}); if (hostBase) await pull(hostBase.base, hostBase.id).catch(() => {}); hostBase = null; }
  state = new ClientState(); ui.loading(null); ui.showMenu(error);
}
/** After hosting, copy the base we hosted back into local storage if the server's copy is newer. */
async function pull(base: string, id: string) {
  const e = await fetch(`${base}/api/saves/${encodeURIComponent(id)}/export`); if (!e.ok) return;
  const theirs = (await e.json()) as SaveGame, mine = await getSave(id); if (!mine || theirs.updatedAt > mine.updatedAt) await putSave(theirs);
}
const menu: MenuHost = {
  canHost: !!desktop,
  ...(desktop ? { quit: () => desktop.quit() } : {}),
  async playSolo(id, name) {
    ui.loading('Opening the base');
    try { const raw = (id && (await getSave(id))) || World.newSave(name || 'Base'); await putSave(raw); await start(new LocalSession(raw, settings.playerKey, settings.playerName || 'Wanderer')); }
    catch (e) { ui.loading(null); ui.showMenu(e instanceof Error ? e.message : String(e)); }
  },
  async hostLobby(id, name) {
    ui.loading('Starting the lobby');
    try {
      const h = desktop ? await desktop.host() : { address: location.hostname, port: Number(location.port) || (location.protocol === 'https:' ? 443 : 80) };
      const base = desktop ? `http://127.0.0.1:${h.port}` : location.origin, raw = (id && (await getSave(id))) || World.newSave(name || 'Base');
      const up = await fetch(`${base}/api/saves/import`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(raw) });
      const saveId = up.ok ? raw.id : null;
      const s = await connectRemote({ address: desktop ? `127.0.0.1:${h.port}` : location.host, create: { saveId, name: raw.name }, playerName: settings.playerName, playerKey: settings.playerKey });
      s.address = `${h.address}:${h.port}`; hostBase = { base, id: raw.id }; await start(s);
      if (desktop?.reach) { // the router can take a few seconds: the lobby is open meanwhile
        ui.lobby({ way: 'opening', invite: makeInvite([s.address], s.roomCode!) });
        void desktop.reach().then(r => { if (session !== s) return; const lan = `${r.address}:${r.localPort}`; ui.lobby({ way: r.reach, forward: `TCP ${r.localPort} to ${r.address}`, invite: makeInvite(r.publicIp ? [`${r.publicIp}:${r.port}`, lan] : [lan], s.roomCode!) }); }, () => { if (session === s) ui.lobby({ way: 'norouter' }); });
      }
    } catch (e) { ui.loading(null); ui.showMenu(e instanceof Error ? e.message : String(e)); }
  },
  async joinLobby(address, code) {
    ui.loading('Knocking'); try { await start(await joinRemote({ address, code, playerName: settings.playerName, playerKey: settings.playerKey })); } catch (e) { ui.loading(null); ui.showMenu(e instanceof Error ? e.message : String(e)); }
  },
  async listSaves() { return (await allSaves()).map(s => ({ id: s.id, name: s.name, updatedAt: s.updatedAt, tier: s.base?.tier ?? 0, hours: (s.worldTime ?? 0) / 3600 })); },
  deleteSave: removeSave,
  async exportSave(id) {
    const s = await getSave(id); if (!s) return; const filename = `threshold-${s.name.replace(/\W+/g, '-').toLowerCase()}.json`, data = JSON.stringify(s, null, 1);
    // hosted as a claude.ai artifact: files go through its download permission
    const host = (globalThis as { claude?: { use?(n: string): Promise<{ save(f: { filename: string; data: string }): Promise<unknown> } | null> } }).claude;
    if (host?.use) { const d = await host.use('downloads'); if (!d) throw new Error('Saving files is not available here.'); await d.save({ filename, data }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  async importSave(file) { const raw = JSON.parse(await file.text()); const w = World.load(raw); const s = w.toSave(); if (await getSave(s.id)) s.id += `-${Date.now().toString(36)}`; await putSave(s); },
  leave: () => leave(),
};

// ------------------------------------------------------------------ actions
let lastPick: Pick | null = null, ghostRot = 0, recording = false, building: string | null = null;
const recorder = () => itemDef(state.view?.self.hands?.itemId ?? '')?.device?.kind;
/** Not a piece of furniture: the ghost shows which section of ground would be cleared. */
const DIGGING = 'dig';
function ghost() {
  if (building === DIGGING && !state.view?.self.carrying) { const v = state.view; if (!v?.base || v.pose.room !== 'hub' || v.self.action) return null; const c = digTarget(v.base, v.pose.x, v.pose.z, v.pose.yaw); if (!c) return null; const r = cellRect(...c); return { itemId: DIGGING, x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, rot: 0, valid: !digRefusal(v.base, ...c), cell: c }; }
  const v = state.view, itemId = v?.self.carrying?.itemId ?? building; if (!v || !itemId || v.pose.room !== 'hub') return null;
  const p = renderer.floorPoint(v), d = itemDef(itemId)?.furniture, r = v.rooms.get('hub'); if (!p || !d || !r) return null;
  const over = perches(d) && v.base ? aimTop(v) : null; if (over) { const rot = snapPlacement(d, over.x, over.z, v.pose.yaw + Math.PI + ghostRot).rot, x = Math.round(over.x * 20) / 20, z = Math.round(over.z * 20) / 20, y = furnitureTop(v.base!.furniture, id => itemDef(id)?.furniture, d, x, z); if (y) return { itemId, x, z, y, rot, valid: Math.hypot(x - v.pose.x, z - v.pose.z) < 4.5 && !crowded(v.base!.furniture, id => itemDef(id)?.furniture, d, x, z) }; }
  const s0 = snapPlacement(d, p.x, p.z, v.pose.yaw + Math.PI + ghostRot), snap = s0.rot; if (d.structure) { p.x = s0.x; p.z = s0.z; } const o = furnitureObb({ ...p, rot: snap }, d), c = Math.abs(Math.cos(snap)), s = Math.abs(Math.sin(snap)), ex = o.hw * c + o.hd * s, ez = o.hw * s + o.hd * c;
  const inside = !v.base || hubFits(v.base, p.x, p.z, ex, ez);
  const x = Math.max(-r.w / 2 + ex + 0.02, Math.min(r.w / 2 - ex - 0.02, p.x)), z = Math.max(-r.d / 2 + ez + 0.02, Math.min(r.d / 2 - ez - 0.02, p.z));
  return { itemId, x: d.structure ? Math.round(x / BUILD_GRID) * BUILD_GRID : x, z: d.structure ? Math.round(z / BUILD_GRID) * BUILD_GRID : z, rot: snap, valid: inside && Math.hypot(x - v.pose.x, z - v.pose.z) < 4.5 && (!building || !v.base || fits(v, itemId, x, z, snap)) };
}
/** Where the crosshair meets the nearest table top, if it meets one. */
function aimTop(v: GameView) {
  const c = Math.cos(v.pose.pitch), dx = -Math.sin(v.pose.yaw) * c, dy = Math.sin(v.pose.pitch), dz = -Math.cos(v.pose.yaw) * c; if (dy > -0.05) return null; let best: { x: number; z: number; t: number } | null = null;
  for (const f of v.base!.furniture) { const d = itemDef(f.itemId)?.furniture, h = d && TOPS[d.prop]; if (!d || !h || h > v.pose.eye) continue; const t = (h - v.pose.eye) / dy, x = v.pose.x + dx * t, z = v.pose.z + dz * t; if (t < 4 && (!best || t < best.t) && topAt([{ kind: d.prop, x: f.x, z: f.z, rot: f.rot }], x, z, 0.1)) best = { x, z, t }; }
  return best;
}
/** Same overlap rule the host applies, so the ghost does not lie. */
function fits(v: NonNullable<typeof state.view>, itemId: string, x: number, z: number, rot: number) {
  const d = itemDef(itemId)!.furniture!; if (!furnitureSolid(d)) return true;
  const box = (o: { x: number; z: number; hw: number; hd: number; rot: number }) => { const c = Math.abs(Math.cos(o.rot)), s = Math.abs(Math.sin(o.rot)); return { x: o.x, z: o.z, ex: o.hw * c + o.hd * s, ez: o.hw * s + o.hd * c }; };
  const mine = furnitureObbs({ x, z, rot }, d).map(box);
  for (const f of v.base!.furniture) { const q = itemDef(f.itemId)?.furniture; if (!q || !furnitureSolid(q) || furnitureTop(v.base!.furniture, id => itemDef(id)?.furniture, q, f.x, f.z, f.uid) || (d.structure && q.structure && !(q.structure === d.structure && f.x === x && f.z === z))) continue; for (const a of furnitureObbs(f, q).map(box)) for (const b of mine) if (Math.abs(a.x - b.x) < a.ex + b.ex - 0.03 && Math.abs(a.z - b.z) < a.ez + b.ez - 0.03) return false; }
  return true;
}
let held = false, giveAt = 0, aiming = false, shotAt = 0;
const gunInHand = (v: GameView) => itemDef(v.self.hands?.itemId ?? '')?.weapon?.kind === 'gun' && !v.self.carrying && !v.self.camera;
/** Keys that mean something for as long as they are down. */
function holding(v: GameView, now: number) {
  if (v.self.state !== 'downed') giveAt = 0; v.giving = giveAt ? Math.min(1, (now - giveAt) / 1600) : 0; if (v.giving >= 1) { giveAt = 0; send({ t: 'giveup' }); }
  if (aiming && (!gunInHand(v) || ui.open || v.self.action?.label === 'Reloading')) { aiming = false; send({ t: 'aim', on: false }); } v.aim = aiming; if (aiming) v.pose.zoom = 1.3;
  const w = itemDef(v.self.hands?.itemId ?? '')?.weapon; if (!held || ui.open || !w || w.kind === 'thrown' || (w.kind === 'gun' && w.action !== 'auto') || v.self.carrying || v.self.camera || v.self.cord || v.self.state !== 'alive') return;
  if (now > shotAt) { shotAt = now + w.cooldown * 1000 * 0.9; send({ t: 'attack' }); }
}
const stopBuild = () => { building = null; ghostRot = 0; };
const place = () => {
  if (building && !state.view?.self.carrying) { const g = ghost(); if (g && 'cell' in g && g.cell) { send({ t: 'dig', i: g.cell[0], j: g.cell[1] }); return; } if (g?.valid) send({ t: 'build', itemId: building, x: g.x, z: g.z, rot: g.rot }); return; } const g = ghost(); send(g ? { t: 'putdown', x: g.x, z: g.z, rot: g.rot } : { t: 'putdown' }); ghostRot = 0; };
input.onAction = (a, down) => {
  const v = state.view; if (!v || !session) return;
  if (a === 'talk') { voice?.setTalking(down); return; }
  if (a === 'emotes' && !down) { ui.wheel.release(); return; }
  if (ui.wheel.open && (a === 'primary' || a === 'secondary' || a === 'escape')) { if (down) { if (a === 'primary') ui.wheel.choose(); else ui.wheel.cancel(); } return; }
  if (down && building && a === 'escape') { stopBuild(); return; }
  if (down && ui.action(a, v)) { if (ui.open) input.unlock(); return; }
  if (ui.open) return;
  const S = v.self;
  if (building && down) { if (a === 'primary' || a === 'interact') { place(); return; } if (a === 'secondary' || a === 'alt' || a === 'camera') { stopBuild(); return; } if (a === 'reload') { ghostRot += itemDef(building)?.furniture?.structure ? Math.PI / 2 : Math.PI / 12; return; } }
  if (a === 'primary') held = down; if (a === 'interact') giveAt = down && S.state === 'downed' ? performance.now() : 0;
  if (a === 'secondary' && (!down || gunInHand(v))) { if (aiming !== down) { aiming = down; send({ t: 'aim', on: down }); } if (down) return; }
  if (!down) { if (a === 'primary' && recording) { recording = false; send({ t: 'capture', on: false }); } return; }
  if (S.state === 'dead') { if (a === 'interact' || a === 'primary') send({ t: 'respawn' }); return; }
  switch (a) {
    case 'interact': if (S.hiding) send({ t: 'interact', target: { kind: 'prop', id: 'out' } }); else if (S.carrying && !lastPick) place(); else if (lastPick) send({ t: 'interact', target: lastPick.target }); else if (S.cord) send({ t: 'cord', target: null }); break;
    case 'alt': if (S.carrying) place(); else if (lastPick) send({ t: 'interact', target: lastPick.target, alt: true }); break;
    case 'primary': if (S.cord || (v.pose.room === 'hub' && itemDef(S.hands?.itemId ?? '')?.cable)) { if (lastPick) send({ t: 'interact', target: lastPick.target }); else if (S.cord) send({ t: 'cord', target: null }); break; }  if (S.carrying) { place(); break; } if (S.camera) { recording = recorder() === 'video'; send({ t: 'capture', on: true }); } else if (['camera', 'video', 'scanner'].includes(recorder() ?? '')) send({ t: 'camera', raised: true }); else send({ t: 'attack' }); break;
    case 'secondary': case 'camera': if (S.cord && a === 'secondary') send({ t: 'cord', target: { kind: 'furniture', id: S.cord.uid } }); else if (['camera', 'video', 'scanner'].includes(recorder() ?? '')) send({ t: 'camera', raised: !S.camera }); else if (a === 'camera') { const all = [v.inv?.pockets, v.inv?.rig, v.inv?.backpack].flatMap(c => c?.items ?? []), cam = all.find(i => itemDef(i.itemId)?.device?.kind === 'video') ?? all.find(i => itemDef(i.itemId)?.device?.kind === 'camera'); if (cam) { send({ t: 'equip', uid: cam.uid }); send({ t: 'camera', raised: true }); } } break;
    case 'light': send({ t: 'light', on: !S.light }); break;
    case 'cord': if (v.pose.room === 'hub') send({ t: 'cord', target: lastPick?.target ?? null }); break;
    case 'reload': if (cordInHand(v)) send({ t: 'cord', target: null, next: 1 }); else if (S.carrying) ghostRot += Math.PI / 12; else send({ t: 'reload' }); break;
    case 'drop': if (S.carrying) place(); else if (S.cord) send({ t: 'cord', target: null }); else if (S.hands) send({ t: 'drop', uid: S.hands.uid }); break;
    case 'showId': send({ t: 'showid' }); break;
    case 'ping': send({ t: 'ping' }); break;
    default: { const m = /^slot(\d)$/.exec(a); if (m) send({ t: 'slot', slot: Number(m[1]) - 1 }); }
  }
};
let cursorOff = false; function canvasCursor(hide: boolean) { hide = hide && !input.noLock; if (hide !== cursorOff) { cursorOff = hide; document.documentElement.style.cursor = hide ? 'none' : ''; } }
addEventListener('keydown', e => { if ((e.altKey && e.code === 'Enter') || (e.code === 'F11' && !(window as { thresholdDesktop?: unknown }).thresholdDesktop)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) void setFull(!isFull()).then(ok => { if (!ok) ui.onEvent({ e: 'toast', text: 'This window does not allow full screen.', tone: 'warn' }, state.view!); }); } }, true);
input.onUnlock = () => { const v = state.view; if (session && v && ui.wheel.open) { ui.wheel.cancel(); input.lock(); return; } // Escape closes the wheel, not the game
  if (session && v && !ui.open) ui.action('escape', v); };
document.addEventListener('pointerlockerror', () => document.documentElement.classList.add('no-lock'));
let wheelAt = 0;
const cordInHand = (v: GameView) => v.pose.room === 'hub' && (!!v.self.cord || !!itemDef(v.self.hands?.itemId ?? '')?.cable);
/** Without furniture in hand the wheel walks through the hotbar, skipping empty slots. */
function cycle(dir: number) {
  const v = state.view, inv = v?.inv; if (!v || !inv || ui.open || v.self.state !== 'alive' || performance.now() - wheelAt < 90) return; wheelAt = performance.now();
  if (v.self.cord) { send({ t: 'cord', target: null, next: dir }); return; } // with one end in, the wheel changes cords
  const bar = inv.hotbar, now = bar.findIndex(u => !!u && u === v.self.hands?.uid), n = bar.length; for (let i = 1; i <= n; i++) { const k = (((now < 0 ? (dir > 0 ? -1 : 0) : now) + dir * i) % n + n) % n; if (bar[k] && k !== now) { send({ t: 'slot', slot: k, hold: true }); return; } }
}
/** With the camera up, the wheel is the lens. */
function lens(dir: number) { const v = state.view!, z = Math.min(3, Math.max(1, v.pose.zoom * (dir < 0 ? 1.18 : 1 / 1.18))); v.pose.zoom = z < 1.05 ? 1 : z; send({ t: 'zoom', v: v.pose.zoom }); }
addEventListener('wheel', e => { if (state.view?.self.camera && !ui.open && e.deltaY) { lens(Math.sign(e.deltaY)); return; } if (!building && !state.view?.self.carrying) { if (e.deltaY) cycle(Math.sign(e.deltaY)); return; } ghostRot += Math.sign(e.deltaY) * (building && itemDef(building)?.furniture?.structure ? Math.PI / 2 : Math.PI / 12); }, { passive: true });

// Some hosts sandbox the page without form submission. Raise the submit event ourselves so buttons and Enter always work.
const submit = (e: Event, f: HTMLFormElement | null | undefined) => { if (!f) return; e.preventDefault(); if (f.checkValidity()) f.dispatchEvent(new Event('submit', { cancelable: true })); else f.reportValidity(); };
addEventListener('click', e => { const b = (e.target as Element | null)?.closest?.('form button') as HTMLButtonElement | null; if (b?.type === 'submit') submit(e, b.form); }, true);
addEventListener('keydown', e => { const t = e.target as HTMLInputElement | null; if (e.key === 'Enter' && t?.tagName === 'INPUT' && !['checkbox', 'button', 'submit'].includes(t.type)) submit(e, t.form); }, true);

// ------------------------------------------------------------------ loop
let last = performance.now(), queue: InputCmd[] = [], sendAt = 0;
/** Behind an open panel the room only needs to look alive, so it is drawn about eight times a second. */
let drawnAt = 0, owed = 0;
function drawWorld(v: GameView, now: number) {
  owed += v.dt; if (ui.open && now - drawnAt < 120) return; const dt = v.dt; v.dt = Math.min(0.15, owed); owed = 0; drawnAt = now;
  renderer.setGhost(ghost()); renderer.render(v); v.dt = dt;
}
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000)); last = now;
  const v = state.view; if (!v || !session) return;
  v.uiOpen = ui.open; const active = !ui.open && (input.locked || input.free); if (ui.open) input.rest(); canvasCursor(active);
  const inp = input.sample(dt, active); if (ui.wheel.open) { const k = 0.0021 * Math.max(0.1, settings.sensitivity); ui.wheel.steer(-inp.dyaw / k, (-inp.dpitch / k) * (settings.invertY ? -1 : 1)); inp.dyaw = inp.dpitch = 0; }
  const cmd = state.frame(inp, dt, now); if (cmd) queue.push(cmd);
  if (queue.length && now >= sendAt) { sendAt = now + (session.mode === 'solo' ? 0 : 33); send({ t: 'input', i: queue }); queue = []; }
  lastPick = ui.open || v.self.state === 'dead' ? null : renderer.pick(v, v.self.carrying ? 0 : 2.6);
  holding(v, now); drawWorld(v, now); audio.update(v); voice?.update(v); ui.update(v, lastPick);
}
try {
  renderer = createRenderer(canvas);
  ui = createUI({ root, startBuild: id => { building = id; ghostRot = 0; }, ...(createPreview ? { createPreview } : {}), send, settings, saveSettings, menu, resume: () => { input.lock(); } });
  audio.onCaption = (t, d) => ui.caption(t, d);
  renderer.applySettings(settings); audio.applySettings(settings); ui.applySettings(settings);
  addEventListener('resize', () => renderer.resize()); addEventListener('pointerdown', () => audio.unlock(), { once: true });
  ui.showMenu(); requestAnimationFrame(frame);
  // served by a THRESHOLD server: lobbies can be hosted on it from the browser too
  if (!desktop && location.protocol.startsWith('http')) fetch('./health').then(r => r.ok ? r.json() : null).then(j => { if (j && typeof j === 'object') { menu.canHost = true; if (!session) ui.showMenu(); } }).catch(() => {});
} catch (e) { root.textContent = `THRESHOLD could not start: ${e instanceof Error ? e.message : e}. It needs WebGL 2.`; console.error(e); }
// test hook used by the end-to-end suite
Object.assign(globalThis, { __threshold: { get view() { return state.view; }, get session() { return session; }, send, items: ITEMS, input, face: (y: number, p?: number) => state.face(y, p) } });
