/** Tiny stand-in for packages/sim so the server's own behaviour is tested in isolation and fast. */
import { SCHEMA_VERSION, defaultDifficulty, migrate, type Command, type GameEvent, type SaveGame, type Snapshot } from '../packages/shared/src/index.ts';
interface P { id: string; key: string; name: string; host: boolean; x: number; ack: number; events: GameEvent[]; fresh: boolean }
export class FakeWorld {
  static instances: FakeWorld[] = [];
  dirty = false; t = 0; players = new Map<string, P>(); commands: { from: string; c: Command }[] = [];
  constructor(public save: SaveGame) { FakeWorld.instances.push(this); }
  static newSave(name: string): SaveGame {
    const c = () => ({ w: 4, h: 4, items: [] });
    return {
      schemaVersion: SCHEMA_VERSION, id: `fake-${crypto.randomUUID()}`, name, createdAt: '', updatedAt: '', contentVersion: 'test', worldTime: 0, difficulty: defaultDifficulty(), seed: 1,
      base: { tier: 1, power: 0, furniture: [], outlets: [], dug: [], finish: {}, lift: 0 }, stash: c(), containers: {}, players: {}, economy: { rc: 0, catalog: [], refreshAt: 0, submitted: {} },
      research: { rp: 0, archive: {}, blueprints: [], unlocked: [], milestones: [] }, floors: {}, caches: [], stats: {}, legacy: { items: [], furniture: [], other: {} },
    };
  }
  static load(raw: unknown) { return new FakeWorld({ ...FakeWorld.newSave(''), ...migrate(raw) } as SaveGame); }
  join(id: string, key: string, name: string, host: boolean) {
    this.players.set(id, { id, key, name, host, x: 0, ack: 0, events: [], fresh: true });
    this.save.players[key] = { name } as never; this.dirty = true;
    return { ok: true as const };
  }
  leave(id: string) { this.players.delete(id); }
  setHost(id: string) { for (const p of this.players.values()) p.host = p.id === id; }
  command(from: string, c: Command) {
    this.commands.push({ from, c });
    const p = this.players.get(from); if (!p) return;
    if (c.t === 'input') for (const i of c.i) { p.ack = i.seq; p.x += i.mx * i.dt; }
    if (c.t === 'chat') { this.save.stats.chats = (this.save.stats.chats ?? 0) + 1; this.dirty = true; for (const q of this.players.values()) q.events.push({ e: 'chat', from, name: p.name, text: c.text }); }
    if (c.t === 'voice') this.players.get(c.to)?.events.push({ e: 'voice', from, data: c.data });
  }
  tick(dt: number) { this.t += dt; this.save.worldTime += dt; }
  snapshot(id: string): Snapshot {
    const p = this.players.get(id)!;
    const s = {
      t: this.t, self: { id, ack: p.ack, room: 'hub', x: p.x, z: 0, isHost: p.host }, entities: [], ground: [], patches: [], run: null, events: p.events,
      players: [...this.players.values()].filter(q => q !== p).map(q => ({ id: q.id, name: q.name, room: 'hub', x: q.x, z: 0 })),
      ...(p.fresh ? { rooms: [{ id: 'hub', rev: 1 }], inv: { rev: 1 }, base: { rev: 1, name: this.save.name } } : {}),
    } as unknown as Snapshot;
    p.events = []; p.fresh = false;
    return s;
  }
  toSave() { this.dirty = false; return structuredClone(this.save); }
}
