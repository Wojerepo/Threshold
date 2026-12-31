/** The breaker box by the door: a steel cabinet with a main switch, a breaker for every socket, and dials that say how long the lights will last. */
import type { BaseView } from '@threshold/shared';
import { rootOf } from '@threshold/shared';
import type { GameView } from '../contracts.ts';
import { attr, clear, cls, h, sty, svg, txt } from './dom.ts';
import { defs, itemName, type Ctx } from './lib.ts';
import type { Panel } from './stations.ts';

const mins = (m: number) => (!Number.isFinite(m) ? 'for ever' : m >= 120 ? `${Math.round(m / 60)} h` : m >= 1 ? `${Math.round(m)} min` : 'under a minute');
/** What the base is making, using, and how long that can go on. */
export function outlook(b: BaseView) {
  const P = b.power, gens = b.furniture.filter(f => defs(f.itemId)?.furniture?.fuelCap), fuel = gens.reduce((a, f) => a + (f.on ? f.fuel ?? 0 : 0), 0), cap = gens.reduce((a, f) => a + defs(f.itemId)!.furniture!.fuelCap!, 0), net = P.generation - P.draw;
  const fuelMin = P.burn > 0 ? fuel / P.burn : Infinity, bankMin = net < -0.01 ? P.stored / -net : Infinity, full = net > 0.01 && P.stored < P.capacity * 0.985 ? (P.capacity - P.stored) / net : 0;
  const say = P.state === 'blackout' ? 'Blackout. Nothing is running.' : b.breakers.includes('main') ? 'The main is off. The base is asleep.' : P.held ? `Generators resting. The bank lasts ${mins(bankMin)}.` : net < -0.01 ? `Using more than you make. Dark in ${mins(bankMin)}.` : P.burn > 0 && full > fuelMin ? `The fuel runs out in ${mins(fuelMin)}, before the bank is full.` : P.burn > 0 ? `${full ? `Bank full in ${mins(full)}. ` : 'Bank full, engine idling. '}Fuel for ${mins(fuelMin)}${full ? ' at this rate' : ''}.` : 'Holding steady.';
  return { gens, fuel, cap, net, say, bad: P.state !== 'ok' || net < -0.01 && !P.held };
}
const dial = (name: string) => { const hand = h('i', { class: 'bx-hand' }), v = h('b'); return { hand, v, el: h('div', { class: 'bx-dial' }, h('div', { class: 'bx-face' }, svg('<path d="M12 62A44 44 0 0 1 88 62"/><path class="lo" d="M12 62A44 44 0 0 1 20.500 32"/>', '0 0 100 70'), hand), h('span', null, name), v) }; };

export class BreakerPanel implements Panel {
  readonly el: HTMLElement; private sig = ''; private rows = h('div', { class: 'bx-rows' }); private main: HTMLButtonElement; private say = h('p', { class: 'bx-say', role: 'status' }); private fuel = dial('Fuel'); private bank = dial('Bank'); private load = dial('Load');
  constructor(private ctx: Ctx) {
    this.main = h('button', { type: 'button', class: 'bx-main', role: 'switch', onclick: () => this.flip('main', !!this.base?.breakers.includes('main')) }, h('span', null, 'Main'), h('i'));
    this.el = h('div', { class: 'bx' }, h('div', { class: 'bx-top' }, this.main, this.fuel.el, this.bank.el, this.load.el), this.say, this.rows, h('p', { class: 'mut bx-tip' }, 'Flip a breaker to cut everything on that socket, or switch single machines. Food in a dead fridge spoils faster.'), h('button', { type: 'button', class: 'btn bx-shut', onclick: () => this.flip('door', false) }, 'Close the box'));
  }
  private get base() { return this.ctx.view()?.base ?? null; }
  private flip(id: string, on: boolean) { this.ctx.send({ t: 'power', id, on }); }
  private set(d: ReturnType<typeof dial>, k: number, text: string, low: boolean) { const f = Math.max(0, Math.min(1, k)); sty(d.hand, 'transform', `rotate(${(-62 + f * 124).toFixed(1)}deg)`); txt(d.v, text); cls(d.el, 'low', low); }
  update(v: GameView) {
    const b = v.base; if (!b) return; const P = b.power, o = outlook(b), off = b.breakers;
    this.set(this.fuel, o.cap ? o.fuel / o.cap : 0, o.gens.length ? `${o.fuel.toFixed(o.fuel < 10 ? 1 : 0)} of ${o.cap}` : 'No engine', !!o.gens.length && o.fuel / o.cap < 0.25);
    this.set(this.bank, P.stored / P.capacity, `${Math.round(P.stored)} of ${Math.round(P.capacity)}`, P.stored / P.capacity < 0.25); this.set(this.load, P.draw / Math.max(P.generation, 12, P.draw), `${P.draw.toFixed(1)} used, ${P.generation.toFixed(1)} made`, o.net < -0.01 && !P.held);
    txt(this.say, o.say); cls(this.say, 'bad', o.bad); const on = !off.includes('main'); attr(this.main, 'aria-checked', String(on)); cls(this.main, 'on', on);
    const sig = [b.rev, off.join(), P.held, P.shed, b.furniture.map(f => `${f.uid}${+f.on}${+f.powered}${f.cable?.outlet ?? ''}`).join()].join('|'); if (sig === this.sig) return; this.sig = sig;
    const electric = b.furniture.filter(f => { const d = defs(f.itemId)?.furniture; return d && (d.draw || d.generation || d.capacity); });
    const root = (f: BaseView['furniture'][number]) => (f.cable ? rootOf(b.outlets, f.cable.outlet)?.id : undefined);
    const machine = (f: BaseView['furniture'][number]) => { const d = defs(f.itemId)!.furniture!, cut = off.includes('main') || off.includes(root(f) ?? ''), state = !f.on ? 'Off' : cut ? 'Cut off' : f.cable?.damaged ? 'Burnt cord' : d.generation ? ((f.fuel ?? 1) <= 0 ? 'Empty' : P.held && d.fuelCap ? 'Resting' : 'Running') : d.capacity && !d.draw ? 'Storing' : f.powered ? 'On' : 'Waiting';
      return h('li', { class: f.on ? 'on' : '' }, h('button', { type: 'button', class: 'bx-sw', role: 'switch', 'aria-checked': String(f.on), 'aria-label': `${itemName(f.itemId)}, ${state}`, onclick: () => this.flip(f.uid, !f.on) }, h('i')), h('span', null, itemName(f.itemId)), h('em', null, d.draw ? `${d.draw} a min` : d.generation ? `makes ${d.generation}` : ''), h('small', null, state)); };
    const loose = electric.filter(f => !root(f)), row = (id: string, name: string, list: typeof electric, live: boolean) => h('section', { class: `bx-row${live ? ' on' : ''}` }, h('button', { type: 'button', class: 'bx-br', role: 'switch', 'aria-checked': String(live), 'aria-label': name, onclick: () => this.flip(id, !live) }, h('i')), h('div', null, h('h3', null, name, h('small', null, live ? `${list.reduce((a, f) => a + (f.on ? defs(f.itemId)?.furniture?.draw ?? 0 : 0), 0).toFixed(1)} a min` : 'Breaker off')), list.length ? h('ul', null, list.map(machine)) : h('p', { class: 'mut' }, 'Nothing plugged in')));
    clear(this.rows, b.outlets.filter(q => !q.from).map((q, i) => row(q.id, `${q.kind === 'strip' ? 'Outlet strip' : 'Wall socket'} ${i + 1}`, electric.filter(f => root(f) === q.id), !off.includes(q.id))), loose.length ? h('section', { class: 'bx-row' }, h('div', null, h('h3', null, 'Not plugged in'), h('p', { class: 'mut' }, loose.map(f => itemName(f.itemId)).join(', ')))) : null);
  }
}
