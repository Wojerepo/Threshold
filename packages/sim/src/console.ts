/** The host's console. Everything here is a shortcut past the rules, so it checks who is asking and says what it did. */
import { ENTITIES, FLOORS, ITEMS } from '@threshold/content';
import { CONSOLE, hubMid } from '@threshold/shared';
import type { FloorDef } from '@threshold/shared';
import { spawn } from './ai.ts';
import type { Player } from './state.ts';
import type { World } from './world.ts';

class Oops extends Error {}
const no = (t: string): never => { throw new Oops(t); };
const plain = (s: string) => s.toLowerCase().replace(/[_\-']/g, ' ').replace(/[^a-z0-9 .]/g, '').replace(/\s+/g, ' ').trim();
/** Best match by name or id: the whole thing, then the start, then every word somewhere in it. The shortest wins. */
export function match<T>(all: Iterable<T>, q: string, names: (t: T) => string[]): T | null {
  const s = plain(q); if (!s) return null; let best: T | null = null, score = Infinity;
  for (const t of all) for (const raw of names(t)) {
    const n = plain(raw), k = n === s ? 0 : n.startsWith(s) ? 1000 : s.split(' ').every(w => n.includes(w)) ? 2000 : Infinity;
    if (k + n.length < score) { score = k + n.length; best = t; }
  }
  return best;
}
const tail = (id: string) => id.split('.').slice(1).join(' ');
const lname = (f: FloorDef) => `Level ${f.number}, ${f.subtitle || f.name}`;
const levels = () => [...FLOORS.values()].filter(f => f.status === 'active').sort((a, b) => a.number - b.number);
const level = (q: string) => (/^\d+$/.test(q) ? levels().find(f => f.number === +q) : match(levels(), q.replace(/^level\s+(?=\d)/i, ''), f => [f.subtitle, f.name])) ?? no(`No level called "${q}". Type: levels`);
const one = (n: number, s: string, many = s + 's') => `${n} ${n === 1 ? s : many}`;

export function run(w: World, me: Player, text: string): void {
  const say = (lines: string | string[], bad = false) => w.emit(me, { e: 'console', lines: [lines].flat(), ...(bad ? { bad } : {}) });
  if (!me.isHost) { say('Only the host can use the console.', true); return; }
  const [, name = '', rest = ''] = /^\/?\s*(\S*)\s*(.*)$/s.exec(text.trim())!;
  try { say(exec(w, me, name.toLowerCase(), rest.trim())); } catch (e) { if (e instanceof Oops) say(e.message, true); else throw e; }
}

/** Put somebody somewhere, with nothing still holding on to them. */
function move(w: World, p: Player, room: string, x: number, z: number) {
  const from = p.m.room; w.endAction(p); w.closeBox(p); w.stopRecording(p); w.releaseHelpers(p); p.camera = false; p.hiding = null; p.station = null; p.rope = null; p.queue.length = 0;
  Object.assign(p.m, { room, x, z, y: 0, vx: 0, vz: 0, vy: 0 }); p.field = null; p.fieldAt = -1; if (from !== room) w.crossed(p, from, room);
}
const home = (w: World, p: Player) => move(w, p, 'hub', 0, hubMid(w.save.base.tier) + 1);

function exec(w: World, me: Player, name: string, rest: string): string | string[] {
  const here = [...w.players.values()], tell = (p: Player, t: string) => { if (p !== me) w.toast(p, t, 'info'); };
  const who = (q: string, must = false): Player[] => {
    if (!q) return must ? no('Which player? Type: players') : [me]; if (/^(all|everyone|everybody)$/i.test(q)) return here; if (/^(me|myself)$/i.test(q)) return [me];
    return [match(here, q, p => [p.name]) ?? no(`Nobody here is called "${q}".`)];
  };
  const names = (ps: Player[]) => ps.map(p => (p === me ? 'you' : p.name)).join(', ');
  const run = w.run, need = () => run ?? no('The threshold is not open.');
  const onoff = (now: boolean) => (!rest ? !now : /^(on|yes|1|true)$/i.test(rest) ? true : /^(off|no|0|false)$/i.test(rest) ? false : no('Say on or off.'));
  switch (name) {
    case '': case 'help': case '?': {
      const d = rest && CONSOLE.find(c => c.name === rest.toLowerCase()); if (d) return `${d.name} ${d.args}  ${d.what}`; if (rest) return no(`There is no command called "${rest}".`);
      return ['Names can be partial. Players can be "all". Tab finishes a word, the up arrow brings back the last one.', ...[...new Set(CONSOLE.map(c => c.group))].flatMap(g => [`${g}:`, ...CONSOLE.filter(c => c.group === g).map(c => `  ${c.name} ${c.args}  ${c.what}`)])];
    }
    case 'heal': { const ps = who(rest); for (const p of ps) { if (p.state === 'dead') w.respawn(p); p.state = 'alive'; Object.assign(p.g, { health: 100, food: 100, water: 100, sanity: 100, sick: 0 }); p.stamina = 100; p.breath = 1; w.touchInv(p); tell(p, 'The host healed you.'); } return `Healed ${names(ps)}.`; }
    case 'god': case 'unseen': {
      const ps = who(rest), on = !ps.every(p => p[name]); for (const p of ps) { p[name] = on; tell(p, name === 'god' ? (on ? 'Nothing can hurt you now.' : 'You can be hurt again.') : on ? 'Nothing notices you now.' : 'You can be noticed again.'); }
      return `${name === 'god' ? 'God mode' : 'Unseen'} ${on ? 'on' : 'off'} for ${names(ps)}.`;
    }
    case 'speed': { const m = /^([\d.]+)\s*(.*)$/.exec(rest) ?? no('Give a number from 0.5 to 3. 1 is normal.'), n = Math.min(3, Math.max(0.5, +m[1]! || 1)), ps = who(m[2]!); for (const p of ps) p.boost = n; return `Speed ${n} for ${names(ps)}.`; }
    case 'goto': case 'tp': { const [p] = who(rest, true); if (p === me) return no('You are already there.'); if (p!.state === 'dead') return no(`${p!.name} is dead.`); move(w, me, p!.m.room, p!.m.x, p!.m.z); return `You are with ${p!.name}.`; }
    case 'bring': { const ps = who(rest, true).filter(p => p !== me); if (!ps.length) return no('Nobody else to bring.'); for (const p of ps) { if (p.state === 'dead') w.respawn(p); move(w, p, me.m.room, me.m.x, me.m.z); tell(p, 'The host brought you here.'); } return `Brought ${names(ps)}.`; }
    case 'home': case 'unstuck': { const ps = who(rest); for (const p of ps) { if (p.state === 'dead') w.respawn(p); home(w, p); tell(p, 'The host sent you home.'); } return `Sent ${names(ps)} home.`; }
    case 'kill': { const ps = who(rest, true); for (const p of ps) { p.god = false; w.die(p, 'The host decided.'); } return `Killed ${names(ps)}.`; }
    case 'give': {
      const m = /^(.*?)(?:\s+x?(\d+))?(?:\s+to\s+(.+))?$/i.exec(rest)!, d = match(ITEMS.values(), m[1]!, i => [i.name, tail(i.id), i.id]) ?? no(m[1] ? `No item called "${m[1]}". Type: items ${m[1]!.split(' ')[0]}` : 'Give what? Try: give almond water 5'), ps = who(m[3] ?? '');
      const pile = d.stackable ? d.maxStack : 1, n = Math.min(200, Math.max(1, +(m[2] ?? 1))); let floor = false;
      for (const p of ps) { if (p.state === 'dead') return no(`${p.name} is dead.`); let left = n; for (let i = 0; i < 40 && left > 0; i++) { const k = Math.min(left, pile); left -= k; if (!w.give(p, w.make(d.id, k))) floor = true; } tell(p, `The host gave you ${d.name.toLowerCase()}.`); }
      return `Gave ${names(ps)} ${Math.min(n, 40 * pile)} x ${d.name}.${floor ? ' Some of it is on the floor.' : ''}`;
    }
    case 'spawn': {
      const r = need(), m = /^(.*?)(?:\s+x?(\d+))?$/.exec(rest)!, d = match(ENTITIES.values(), m[1]!, e => [e.name, tail(e.id)]) ?? no(m[1] ? `No creature called "${m[1]}". Type: creatures` : 'Spawn what? Type: creatures'), n = Math.min(8, Math.max(1, +(m[2] ?? 1)));
      const at = r.rooms.get(me.m.room) ?? no('Go through the threshold first. Creatures appear near you.'), next = at.doors.map(q => q.to?.room).filter((id): id is string => !!id && id !== 'hub' && id !== r.start && r.rooms.has(id)); let made = 0;
      for (let i = 0; i < n; i++) { const room = next.length ? w.rng.pick(next) : at.id; if (spawn(w, r, d.id, room)) made++; }
      return made ? `${one(made, d.name, d.name)} ${next.length ? 'in the next room' : 'in this room'}.` : no('There was no room for it.');
    }
    case 'clear': { const r = need(), n = r.entities.length; r.entities.length = 0; return `Removed ${one(n, 'creature')}.`; }
    case 'peace': w.peace = onoff(w.peace); return w.peace ? 'No new creatures will arrive.' : 'Creatures can arrive again.';
    case 'open': {
      const f = /^(random|any)?$/i.test(rest) ? null : level(rest); if (run && here.some(p => run.rooms.has(p.m.room) && p.state !== 'dead')) return no('Someone is still inside. Type close first, which brings everyone home.');
      if (run) w.endRun('The host closed the threshold.'); w.openThreshold(me, f ?? 'random'); return `Open: ${lname(w.run!.floor)}.`;
    }
    case 'close': need(); for (const p of here) if (run!.rooms.has(p.m.room) && p.state !== 'dead') { home(w, p); tell(p, 'The host closed the threshold.'); } w.endRun('The host closed the threshold.'); return 'Closed. Everyone is home.';
    case 'timer': {
      const r = need(); if (r.phase === 'sealed') return no('It has already sealed. Type close to bring everyone home.'); const off = /^(off|none|never)$/i.test(rest), m = parseFloat(rest); if (!off && !(m > 0)) return no('Give a number of minutes, or off.');
      r.total = off ? 1e9 : r.t + Math.min(600, m) * 60; r.phase = 'open'; return off ? 'The threshold stays open until somebody closes it.' : `The threshold closes in ${one(Math.min(600, m), 'minute')}.`;
    }
    case 'lights': { const r = need(), on = onoff(r.blackoutUntil <= r.t); r.blackoutUntil = on ? 0 : Infinity; r.nextBlackout = r.t + 300; return on ? 'Lights on.' : 'Lights off.'; }
    case 'unlock': { const R = w.save.research, fs = /^all$/i.test(rest) ? levels() : [level(rest || no('Which level? Type: levels'))], fresh = fs.filter(f => !R.unlocked.includes(f.id)); R.unlocked.push(...fresh.map(f => f.id)); w.touchBase(); return fresh.length === 1 ? `${lname(fresh[0]!)} is in the route book.` : fresh.length ? `${fresh.length} levels added to the route book.` : 'Already in the route book.'; }
    case 'research': { const n = Math.round(parseFloat(rest)); if (!Number.isFinite(n)) return no('How many points?'); w.save.research.rp = Math.max(0, Math.min(1e6, w.save.research.rp + n)); w.touchBase(); return `The Archive has ${w.save.research.rp} research points.`; }
    case 'charge': if (!w.power.capacity) return no('There is no battery connected to charge.'); w.power.stored = w.power.capacity; w.touchBase(); return `${Math.round(w.power.capacity)} units in the bank.`;
    case 'refuel': { let n = 0; for (const f of w.save.base.furniture) { const cap = ITEMS.get(f.itemId)?.furniture?.fuelCap; if (cap) { f.fuel = cap; n++; } } w.touchBase(); return n ? `Filled ${one(n, 'generator')}.` : no('There are no generators.'); }
    case 'repair': for (const f of w.save.base.furniture) f.condition = 1; w.touchBase(); return 'Everything in the base is as good as new.';
    case 'players': return here.map(p => `${p.name}${p.isHost ? ' (host)' : ''}  ${p.state === 'alive' ? `${Math.round(p.g.health)} health` : p.state}, ${p.m.room === 'hub' ? 'at the base' : run?.rooms.get(p.m.room)?.name ?? 'somewhere'}${p.god ? ', god' : ''}${p.unseen ? ', unseen' : ''}${p.online ? '' : ', disconnected'}`);
    case 'items': case 'creatures': {
      const q = plain(rest).split(' '), all = [...new Set((name === 'items' ? [...ITEMS.values()] : [...ENTITIES.values()]).filter(i => q.every(s => plain(`${i.name} ${i.id}`).includes(s))).map(i => i.name))].sort();
      return all.length ? [all.slice(0, 80).join(', ') + (all.length > 80 ? `, and ${all.length - 80} more. Add a word to narrow it down.` : '')] : no('Nothing by that name.');
    }
    case 'levels': { const q = plain(rest), all = levels().filter(f => plain(lname(f)).includes(q)); return all.length ? all.map(f => `${f.number}  ${f.subtitle || f.name}${w.save.research.unlocked.includes(f.id) ? '  (in the route book)' : ''}`) : no('No level by that name.'); }
    default: return no(`There is no command called "${name}". Type: help`);
  }
}
