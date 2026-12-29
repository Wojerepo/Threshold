/** Solo play: the same host-authoritative World the server runs, in the page. */
import { TICK_HZ, type Command, type SaveGame, type Snapshot } from '@threshold/shared';
import { World } from '@threshold/sim';
import type { Session } from '../contracts.ts';
import { putSave } from './saves.ts';

export class LocalSession implements Session {
  mode = 'solo' as const; roomCode = null; playerId = 'local';
  onSnapshot: ((s: Snapshot) => void) | null = null; onClose = null;
  readonly world: World;
  private timer: ReturnType<typeof setInterval>; private last = performance.now(); private saveIn = 15; private saving: Promise<void> = Promise.resolve();
  private flush = () => { void this.save(); };
  paused = false;
  constructor(raw: SaveGame, key: string, name: string) {
    this.world = World.load(raw); this.world.join('local', key, name, true);
    this.timer = setInterval(() => this.step(), 1000 / TICK_HZ);
    addEventListener('pagehide', this.flush); document.addEventListener('visibilitychange', this.flush);
  }
  private step() {
    const now = performance.now(), dt = Math.min(0.25, (now - this.last) / 1000); this.last = now;
    if (this.paused || document.hidden) return;
    this.world.tick(dt); this.onSnapshot?.(this.world.snapshot('local'));
    if ((this.saveIn -= dt) <= 0) { this.saveIn = 15; if (this.world.dirty) void this.save(); }
  }
  save() { const s = this.world.toSave(); return (this.saving = this.saving.then(() => putSave(s)).catch(e => console.warn('Save failed', e))); }
  send(c: Command) { this.world.command('local', c); }
  async close() { clearInterval(this.timer); removeEventListener('pagehide', this.flush); document.removeEventListener('visibilitychange', this.flush); await this.save(); }
}
