/** Drives the real UI from a real World with the renderer, audio and network left out. Everything is on window.H for tests. */
import type { Command, SelfView, Settings, Target } from '@threshold/shared';
import { defaultSettings } from '@threshold/shared';
import { World } from '@threshold/sim';
import type { GameView, Pick } from '../../contracts.ts';
import { createUI } from '../index.ts';

const log: Command[] = [], builds: (string | null)[] = []; let resumed = 0;
const seen = !location.search.includes('first');
let settings: Settings = { ...defaultSettings(), seenWarning: seen };
Object.defineProperty(document, 'pointerLockElement', { get: () => H.locked ? document.body : null, configurable: true });
let world: World | null = null, view: GameView | null = null, pick: Pick | null = null, last = performance.now(), patchSelf: Partial<SelfView> = {}, patchView: Partial<GameView> = {}, live = true;
const ui = createUI({
  root: document.getElementById('ui')!, startBuild: id => { builds.push(id); }, settings, saveSettings: s => { settings = s; ui.applySettings(s); }, resume: () => { resumed++; },
  send: c => { log.push(c); world?.command('me', c); },
  menu: {
    canHost: true, playSolo: async () => start(), hostLobby: async () => start('KD7Q'), joinLobby: async () => { throw new Error('No lobby with that code. Check it with the host.'); },
    listSaves: async () => [{ id: 'a', name: 'Anchor base', updatedAt: '2026-12-28T20:00:00Z', tier: 2, hours: 6.4 }, { id: 'b', name: 'The one with the good couch', updatedAt: '2026-12-20T20:00:00Z', tier: 0, hours: 0.6 }],
    deleteSave: async () => {}, exportSave: async () => {}, importSave: async () => {}, leave: async () => { world = null; ui.showMenu(); },
  },
});
function start(code: string | null = null) {
  world = new World(World.newSave('Test', 7)); world.join('me', 'k1', 'Ash', true); world.join('p2', 'k2', 'Mara', false);
  view = null; ui.enterGame({ roomCode: code, ...(code ? { address: '192.168.1.20:2567', way: 'open' as const, invite: `TE29-43SC-2Z2C-J2AN-3A5S2-${code}` } : {}) }); step(0.05);
}
function step(dt: number) {
  if (!world) return; world.tick(dt); const s = world.snapshot('me'), rooms = view?.rooms ?? new Map(); for (const r of s.rooms ?? []) rooms.set(r.id, r); for (const r of s.dropRooms ?? []) rooms.delete(r);
  const self = { ...s.self, ...patchSelf };
  if (s.base && !s.base.catalog) s.base.catalog = view?.base?.catalog ?? []; // as the real client does
  view = { t: s.t, dt, self, pose: { room: self.room, x: self.x, z: self.z, yaw: self.yaw, pitch: 0, eye: 1.62, y: 0, air: false, zoom: 1, speed: 0, crouch: false, sprinting: false }, players: s.players, entities: s.entities, ground: s.ground, patches: s.patches, rooms, run: s.run, inv: s.inv ?? view?.inv ?? null, base: s.base ?? view?.base ?? null, uiOpen: ui.open, ...patchView };
  for (const e of s.events) ui.onEvent(e, view);
  ui.update(view, pick);
}
function frame(now: number) { const dt = Math.min(0.1, (now - last) / 1000); last = now; if (live) step(dt); requestAnimationFrame(frame); }
const KEYS: Record<string, string> = { Tab: 'inventory', KeyJ: 'archive', KeyB: 'build', KeyR: 'rotate', KeyT: 'chat', Escape: 'escape', KeyE: 'interact', KeyG: 'drop', Digit1: 'slot1', Digit2: 'slot2' };
window.addEventListener('keydown', e => { const a = KEYS[e.code]; if (a && view && ui.action(a, view)) e.preventDefault(); });
const H = {
  ui, log, builds, start, locked: true, get world() { return world!; }, get view() { return view!; }, get resumed() { return resumed; }, get settings() { return settings; },
  self: (p: Partial<SelfView>) => { patchSelf = p; }, patch: (p: Partial<GameView>) => { patchView = p; }, look: (t: Target | null) => { pick = t ? { target: t, dist: 1 } : null; }, set: (s: Partial<Settings>) => { settings = { ...settings, ...s }; ui.applySettings(settings); },
  live: (v: boolean) => { live = v; }, action: (n: string) => ui.action(n, view!),
};
declare global { interface Window { H: typeof H } }
window.H = H; ui.showMenu(); requestAnimationFrame(frame);
