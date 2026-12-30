/** Shape checks for everything a client can send. The simulation re-validates meaning (ownership, reach, costs). */
import { emoteDef, type Command, type ContainerRef, type InputCmd } from '@threshold/shared';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lim = 1e6): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim;
const optNum = (v: unknown, lim = 1e6) => v === undefined || num(v, lim);
const id = (v: unknown, max = 96): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const bool = (v: unknown): v is boolean => typeof v === 'boolean';
const KINDS = new Set(['door', 'prop', 'ground', 'furniture', 'outlet', 'player', 'entity']);
const target = (v: unknown) => isObj(v) && KINDS.has(v.kind as string) && id(v.id);
const ref = (v: unknown): v is ContainerRef => id(v) && /^(pockets|rig|backpack|secure|c:.+|loot:.+)$/.test(v);
const slot = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 64;
const FURN = new Set(['pickup', 'toggle', 'repair', 'scrap', 'unplug']);

export const MAX_INPUTS = 64;
export const MAX_VOICE_BYTES = 16 * 1024;
export const MAX_CHAT = 240;
/** Text players see from other players: no control or bidi-override characters, collapsed whitespace. */
export const cleanText = (s: unknown, max: number) => typeof s === 'string'
  ? [...s.slice(0, max * 8).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim() : '';
export const cleanName = (s: unknown) => cleanText(s, 20) || 'Wanderer';
export const validKey = (s: unknown): s is string => typeof s === 'string' && /^[\w-]{8,64}$/.test(s);

const input = (v: unknown): v is InputCmd => isObj(v) && num(v.seq, 1e12) && num(v.dt, 10) && num(v.mx, 10) && num(v.mz, 10) && num(v.yaw, 1e4) && num(v.pitch, 1e2) && bool(v.sprint) && bool(v.crouch) && (v.jump === undefined || bool(v.jump));
const uids = (v: unknown) => Array.isArray(v) && v.length <= 200 && v.every(u => id(u));

const checks: { [K in Command['t']]: (c: Obj) => boolean } = {
  input: c => Array.isArray(c.i) && c.i.length <= 512 && c.i.every(input),
  interact: c => isObj(c.target) && (target(c.target) || (c.target.kind === 'prop' && c.target.id === '')) && (c.alt === undefined || bool(c.alt)),
  takeoff: c => id(c.slot), look: c => isObj(c.look) && num(c.look.skin, 10) && num(c.look.height, 10), build: c => id(c.itemId) && num(c.x, 1e3) && num(c.z, 1e3) && num(c.rot, 1e3),
  cancel: () => true, raise: () => true, cord: c => optNum(c['next'], 1) && (c['target'] === null || (isObj(c['target']) && typeof (c['target'] as Obj)['id'] === 'string' && typeof (c['target'] as Obj)['kind'] === 'string')), finish: c => typeof c['zone'] === 'string' && typeof c['surface'] === 'string' && (c['id'] === null || (typeof c['id'] === 'string' && (c['id'] as string).length < 64)), dig: c => Number.isInteger(c['i']) && Number.isInteger(c['j']),
  move: c => (c.from === 'hands' || ref(c.from)) && id(c.uid) && ref(c.to) && optNum(c.x) && optNum(c.y) && (c.rot === undefined || c.rot === 0 || c.rot === 1) && optNum(c.count),
  equip: c => id(c.uid), unequip: () => true, use: c => id(c.uid),
  drop: c => id(c.uid) && optNum(c.count),
  hotbar: c => slot(c.slot) && (c.uid === null || id(c.uid)), slot: c => slot(c.slot),
  giveup: () => true, aim: c => bool(c['on']), salvage: c => uids(c['uids']),
  attack: () => true, reload: () => true,
  light: c => bool(c.on), camera: c => bool(c.raised), capture: c => bool(c.on),
  putdown: c => optNum(c.x) && optNum(c.z) && optNum(c.rot),
  furniture: c => id(c.uid) && FURN.has(c.op as string),
  nudge: c => id(c.uid) && num(c.x) && num(c.z) && num(c.rot),
  plug: c => id(c.uid) && id(c.outlet) && id(c.cable),
  terminal: c => c.op === 'submit' ? uids(c.uids) : c.op === 'buy' ? Number.isInteger(c.slot) && num(c.slot, 999) && (c.slot as number) >= 0 && optNum(c['n'], 99) : c.op === 'refresh',
  craft: c => id(c.recipe), reinforce: () => true, develop: () => true,
  unlock: c => id(c.floorId), resolve: c => id(c.archiveId), route: c => ['digit', 'jack', 'fade', 'carrier'].includes(c['op'] as string) && slot(c['i']) && num(c['v'], 100), open: () => true, zoom: c => num(c['v'], 10), power: c => id(c['id']) && bool(c['on']), seal: () => true,
  emote: c => c.id === null || (id(c.id, 24) && !!emoteDef(c.id)), showid: () => true, ping: c => c.target === undefined || target(c.target),
  chat: c => typeof c.text === 'string', console: c => typeof c['text'] === 'string',
  sort: c => ref(c.ref),
  difficulty: c => isObj(c.d) && ['sealTimer', 'aggression', 'spoilage', 'drain'].every(k => num((c.d as Obj)[k], 100)) && optNum((c.d as Obj)['routing']),
  voice: c => id(c.to) && isObj(c.data) && JSON.stringify(c.data).length <= MAX_VOICE_BYTES,
  talking: c => num(c.level, 100),
  respawn: () => true,
};

/** Returns a safe command or null. */
export function parseCommand(raw: unknown): Command | null {
  try {
    if (!isObj(raw) || typeof raw.t !== 'string' || !Object.hasOwn(checks, raw.t)) return null;
    if (!checks[raw.t as Command['t']](raw)) return null;
    const c = raw as unknown as Command;
    if (c.t === 'input' && c.i.length > MAX_INPUTS) c.i = c.i.slice(-MAX_INPUTS);
    if (c.t === 'chat' || c.t === 'console') { c.text = cleanText(c.text, MAX_CHAT); if (!c.text) return null; }
    return c;
  } catch { return null; }
}

export class TokenBucket {
  private tokens: number; private last = performance.now();
  /** consecutive refusals; reset by the next accepted message */
  refused = 0;
  constructor(private burst: number, private perSecond: number) { this.tokens = burst; }
  take(cost = 1, now = performance.now()): boolean {
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.last) / 1000) * this.perSecond);
    this.last = now;
    if (this.tokens < cost) { this.refused++; return false; }
    this.tokens -= cost; this.refused = 0;
    return true;
  }
}
