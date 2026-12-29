/** Base management: power, devices, a floor plan you can rearrange, cables, reinforcement and legacy storage. */
import type { BaseView } from '@threshold/shared';
import { OUTLET_PLUGS, clamp, doorPos, voltage } from '@threshold/shared';
import type { GameView } from '../contracts.ts';
import { btn, clear, esc, h, sty, svg, txt } from './dom.ts';
import { itemArt } from './art.ts';
import { glyph, glyphFor, glyphMarkup } from './icons.ts';
import { affordable, costs, type Panel } from './stations.ts';
import { carried, defs, itemName, keyLabel, stashOf, type Ctx } from './lib.ts';

type Furn = BaseView['furniture'][number];
interface Drag { kind: 'move' | 'plug'; f: Furn; el: Element; ox: number; oz: number; x: number; z: number; rot: number; moved: boolean; line?: SVGElement }
const FIX: Record<string, string> = { fix_selector: 'Selector', fix_terminal: 'Terminal', fix_stash: 'Stash', fix_archive: 'Archive', battery_bank: 'Battery' };
const deg = (r: number) => ((-r * 180) / Math.PI).toFixed(1);
const part = <T extends SVGElement>(m: string) => svg(m, '0 0 1 1').firstElementChild as T;
const wires = (q: { draw?: number; generation?: number; capacity?: number } | undefined) => !!(q?.draw || q?.generation || q?.capacity);
const norm = (r: number) => Math.atan2(Math.sin(r), Math.cos(r));

export class BasePanel implements Panel {
  readonly el: HTMLElement;
  private view: GameView | null = null; private sig = ''; private sel: string | null = null; private plugging: string | null = null; private confirm = false; private drag: Drag | null = null;
  private plan = h('div', { class: 'plan' }); private s: SVGSVGElement | null = null; private side = h('div', { class: 'base-side' }); private help = h('p', { class: 'mut plan-help' });
  private pw = h('div', { class: 'pw' }); private pBar = h('b'); private pTxt = h('span'); private pState = h('b', { class: 'pw-state' }); private pRate = h('span', { class: 'mut' });
  constructor(private ctx: Ctx) {
    this.pw.append(glyph('bolt'), this.pState, h('div', { class: 'bar' }, this.pBar), this.pTxt, this.pRate);
    this.el = h('div', { class: 'base' }, h('div', { class: 'base-main' }, this.pw, this.plan, this.help), this.side);
    window.addEventListener('pointermove', e => this.move(e)); window.addEventListener('pointerup', () => this.up());
  }
  get dragging() { return !!this.drag; }
  rotate(): boolean { const g = this.drag; if (!g || g.kind !== 'move') return false; g.rot += Math.PI / 2; g.moved = true; this.place(g); return true; }
  hide() { this.drag = null; this.sig = ''; this.plugging = null; this.confirm = false; }
  private cables(v: GameView) {
    const m = new Map<string, number>();
    for (const s of [...carried(v).map(c => c.s), ...(stashOf(v)?.items ?? [])]) if (defs(s.itemId)?.cable) m.set(s.itemId, defs(s.itemId)!.cable!.length);
    return [...m].map(([id, len]) => ({ id, len })).filter(c => c.len > 0).sort((a, b) => a.len - b.len);
  }
  update(view: GameView) {
    this.view = view; const b = view.base; if (!b) return; const p = b.power;
    txt(this.pState, p.state === 'ok' ? 'Power on' : p.state === 'brownout' ? 'Brownout' : 'Blackout'); if (this.pw.dataset['st'] !== p.state) this.pw.dataset['st'] = p.state;
    sty(this.pBar, 'width', `${clamp(p.stored / (p.capacity || 1)) * 100}%`); txt(this.pTxt, `${Math.floor(p.stored)} of ${Math.floor(p.capacity)} stored`);
    const net = p.generation - p.draw, mins = net < 0 ? p.stored / -net : 0;
    txt(this.pRate, `${p.generation.toFixed(1)} in, ${p.draw.toFixed(1)} out per minute. ${net > 0.05 ? 'Charging' : net >= 0 ? 'Holding' : `Empty in about ${mins < 1.5 ? 'a minute' : `${Math.round(mins)} minutes`}`}`);
    const sig = [b.rev, view.inv?.rev, this.sel, this.plugging, this.confirm, view.rooms.get('hub')?.rev].join('|');
    if (sig === this.sig || this.drag) return; this.sig = sig;
    if (this.sel && !b.furniture.some(f => f.uid === this.sel)) this.sel = null;
    this.drawPlan(view, b); this.drawSide(view, b);
  }

  // --- floor plan
  private drawPlan(view: GameView, b: BaseView) {
    const room = view.rooms.get('hub') ?? view.rooms.get(view.pose.room), w = room?.w ?? 9, d = room?.d ?? 8;
    let m = `<rect class="pl-floor" x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}"/>`;
    for (let i = Math.ceil(-w / 2); i < w / 2; i++) m += `<path class="pl-grid" d="M${i} ${-d / 2}V${d / 2}"/>`;
    for (let i = Math.ceil(-d / 2); i < d / 2; i++) m += `<path class="pl-grid" d="M${-w / 2} ${i}H${w / 2}"/>`;
    for (const r of room?.doors ?? []) { const p = doorPos({ w, d }, r), ns = r.wall === 'n' || r.wall === 's'; m += `<rect class="pl-door" x="${p.x - (ns ? 0.75 : 0.12)}" y="${p.z - (ns ? 0.12 : 0.75)}" width="${ns ? 1.5 : 0.24}" height="${ns ? 0.24 : 1.5}"/>`; }
    for (const q of room?.walls ?? []) m += `<path class="pl-wall" d="M${q.x1} ${q.z1}L${q.x2} ${q.z2}"/>`;
    for (const p of room?.props ?? []) if (FIX[p.kind]) m += `<g class="pl-fix" transform="translate(${p.x} ${p.z})"><rect x="-.6" y="-.32" width="1.2" height=".64" transform="rotate(${deg(p.rot)})"/><text x="${clamp(p.x, 0.9 - w / 2, w / 2 - 0.9) - p.x}" y=".09">${FIX[p.kind]}</text></g>`;
    const s = svg(m, `${-w / 2 - 0.5} ${-d / 2 - 0.5} ${w + 1} ${d + 1}`, 'plan-svg'); s.removeAttribute('aria-hidden');
    for (const f of b.furniture) {
      const o = f.cable && b.outlets.find(q => q.id === f.cable!.outlet);
      if (o) s.append(part(`<path class="pl-cable${f.cable!.damaged ? ' bad' : f.volt < 0.7 ? ' weak' : ''}" d="M${f.x} ${f.z}Q${(f.x + o.x) / 2 + 0.3} ${(f.z + o.z) / 2 + 0.4} ${o.x} ${o.z}"/>`));
    }
    for (const f of b.furniture) {
      const g = part<SVGGElement>(this.furn(f)); s.append(g);
      g.addEventListener('pointerdown', ev => {
        const e = ev as PointerEvent, pt = this.pt(e), kind = (e.target as Element).closest('.pl-plug') ? 'plug' : 'move'; if (e.button !== 0) return;
        this.drag = { kind, f, el: g, ox: pt.x - f.x, oz: pt.z - f.z, x: f.x, z: f.z, rot: f.rot, moved: false };
        if (kind === 'plug') { this.drag.line = part('<path class="pl-cable new" d=""/>'); s.append(this.drag.line); }
        e.preventDefault();
      });
    }
    for (const o of b.outlets) {
      const used = b.furniture.filter(f => f.cable?.outlet === o.id).length, max = OUTLET_PLUGS[o.kind] ?? 3;
      const g = part<SVGGElement>(`<g class="pl-out${used >= max ? ' full' : ''}${this.plugging ? ' pick' : ''}" transform="translate(${o.x} ${o.z})"><circle r=".24"/><path d="M-.08 -.1V.02M.08 -.1V.02M-.06 .11H.06"/><text x=".34" y=".09">${used}/${max}</text><title>Outlet, ${used} of ${max} sockets used</title></g>`);
      g.addEventListener('click', () => { if (this.plugging) this.plug(this.plugging, o.id); }); s.append(g);
    }
    this.s = s; clear(this.plan, s);
    txt(this.help, this.plugging ? 'Click an outlet to run the cable to.' : `Drag furniture to move it, ${keyLabel(this.ctx.settings.keys['rotate'])} turns it. Drag from a plug to an outlet to run a cable.`);
  }
  private furn(f: Furn) {
    const def = defs(f.itemId), fu = def?.furniture, w = fu?.footprint.w ?? 0.8, d = fu?.footprint.d ?? 0.8, k = Math.min(w, d, 1) * 0.85;
    const st = f.condition <= 0 ? 'broken' : fu?.draw ? (f.powered ? 'live' : 'dead') : '';
    return `<g class="pl-f ${st}${f.uid === this.sel ? ' sel' : ''}" transform="${this.tf(f.x, f.z, f.rot)}"><rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" rx=".05"/><path class="pl-front" d="M${-w * 0.3} ${d / 2 - 0.05}H${w * 0.3}"/><g class="pl-g" transform="scale(${k / 24}) translate(-12 -12)">${glyphMarkup(def ? glyphFor(f.itemId, def) : 'unknown')}</g>`
      + `${wires(fu) ? `<g class="pl-plug" transform="translate(${w / 2 + 0.06} ${-d / 2 - 0.06})"><circle r=".18"/><path d="M-.06 -.08V0M.06 -.08V0M0 .02V.09"/></g>` : ''}<title>${esc(itemName(f.itemId))}</title></g>`;
  }
  private tf(x: number, z: number, rot: number) { return `translate(${x.toFixed(3)} ${z.toFixed(3)}) rotate(${deg(rot)})`; }
  private pt(e: PointerEvent) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.s!.getScreenCTM()!.inverse()); return { x: p.x, z: p.y }; }
  private place(g: Drag) { g.el.setAttribute('transform', this.tf(g.x, g.z, g.rot)); g.el.classList.toggle('bad', !this.fits(g)); }
  /** Local preview only; the host has the final say. */
  private fits(g: Drag) {
    const v = this.view!, room = v.rooms.get('hub'), flat = (id: string) => (defs(id)?.furniture?.footprint.h ?? 1) < 0.4;
    const ext = (id: string, rot: number) => { const p = defs(id)?.furniture?.footprint ?? { w: 0.8, d: 0.8 }, c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)); return { w: (p.w * c + p.d * s) / 2, d: (p.w * s + p.d * c) / 2 }; };
    const e = ext(g.f.itemId, g.rot);
    if (room && (Math.abs(g.x) + e.w > room.w / 2 + 0.02 || Math.abs(g.z) + e.d > room.d / 2 + 0.02)) return false;
    return flat(g.f.itemId) || !v.base!.furniture.some(o => { if (o.uid === g.f.uid || flat(o.itemId)) return false; const q = ext(o.itemId, o.rot); return Math.abs(o.x - g.x) < e.w + q.w - 0.02 && Math.abs(o.z - g.z) < e.d + q.d - 0.02; });
  }
  private move(e: PointerEvent) {
    const g = this.drag; if (!g || !this.s) return;
    const p = this.pt(e);
    if (g.kind === 'plug') {
      g.x = p.x; g.z = p.z; if (Math.hypot(p.x - g.ox - g.f.x, p.z - g.oz - g.f.z) > 0.15) g.moved = true;
      const d = Math.hypot(p.x - g.f.x, p.z - g.f.z), max = this.cables(this.view!).at(-1)?.len ?? 0;
      g.line!.setAttribute('d', `M${g.f.x} ${g.f.z}L${p.x} ${p.z}`); g.line!.classList.toggle('bad', d > max);
      txt(this.help, max ? `${d.toFixed(1)} m run, ${Math.round(voltage(d) * 100)}% voltage. Your longest cable is ${max} m.` : 'You have no cables.'); return;
    }
    const nx = Math.round((p.x - g.ox) * 10) / 10, nz = Math.round((p.z - g.oz) * 10) / 10;
    if (Math.hypot(nx - g.f.x, nz - g.f.z) > 0.12) g.moved = true;
    if (g.moved) { g.x = nx; g.z = nz; this.place(g); }
  }
  private up() {
    const g = this.drag; if (!g) return; this.drag = null; this.sig = '';
    if (g.kind === 'plug') {
      g.line?.remove(); const o = this.view!.base!.outlets.map(q => ({ q, d: Math.hypot(q.x - g.x, q.z - g.z) })).sort((a, b) => a.d - b.d)[0];
      if (g.moved && o && o.d < 0.6) this.plug(g.f.uid, o.q.id); else { this.sel = g.f.uid; this.plugging = g.moved ? null : g.f.uid; } return;
    }
    this.sel = g.f.uid; this.confirm = false;
    if (!g.moved) { this.plugging = null; return; }
    if (!this.fits(g)) { this.ctx.toast('It does not fit there', 'warn'); return; }
    this.ctx.send({ t: 'nudge', uid: g.f.uid, x: g.x, z: g.z, rot: norm(g.rot) });
  }
  private plug(uid: string, outlet: string) {
    const v = this.view!, b = v.base!, f = b.furniture.find(x => x.uid === uid), o = b.outlets.find(x => x.id === outlet); this.plugging = null; this.sig = ''; if (!f || !o) return;
    const d = Math.hypot(f.x - o.x, f.z - o.z), all = this.cables(v), fit = all.find(c => c.len >= d);
    if (b.furniture.filter(x => x.uid !== uid && x.cable?.outlet === outlet).length >= (OUTLET_PLUGS[o.kind] ?? 3)) this.ctx.toast('That outlet is full', 'warn');
    else if (!all.length) this.ctx.toast('You have no cables. Buy one at the terminal or make one at the bench', 'warn');
    else if (!fit) this.ctx.toast(`That run is ${d.toFixed(1)} m. Your longest cable is ${all.at(-1)!.len} m`, 'warn');
    else this.ctx.send({ t: 'plug', uid, outlet, cable: fit.id });
  }

  // --- side column
  private status(x: Furn) {
    const q = defs(x.itemId)?.furniture;
    if (x.condition <= 0) return 'Broken';
    if (!x.on && !q?.capacity) return 'Off';
    if (!x.cable) return 'Unplugged';
    if (x.cable.damaged) return 'Cable damaged';
    if (q?.capacity) return `Stores ${q.capacity}`;
    if (q?.generation) return (x.fuel ?? 0) > 0 || !q.fuelPerMin ? `Making ${q.generation} per minute` : 'Out of fuel';
    return x.powered ? `${Math.round(x.volt * 100)}% voltage` : 'No power';
  }
  private drawSide(view: GameView, b: BaseView) {
    const sc = this.side.scrollTop, f = b.furniture.find(x => x.uid === this.sel), devs = b.furniture.filter(x => { const q = defs(x.itemId)?.furniture; return wires(q); });
    const legacy = [...b.legacy.items.map(i => `${i.itemId}${i.count > 1 ? ` x${i.count}` : ''}`), ...b.legacy.furniture.map(i => i.itemId)];
    clear(this.side, f ? this.detail(f) : h('p', { class: 'mut' }, 'Select furniture on the plan to manage it.'),
      h('section', null, h('h3', null, 'Devices'), devs.length ? h('div', { class: 'devs' }, devs.map(x => this.device(x))) : h('p', { class: 'mut' }, 'Nothing here uses power yet.')),
      h('section', null, h('h3', null, 'Reinforcement'), b.reinforce ? [h('p', null, b.reinforce.label), costs(view, b.reinforce.cost), btn('Reinforce', () => this.ctx.send({ t: 'reinforce' }), { class: 'pri', disabled: !affordable(view, b.reinforce.cost) })] : h('p', { class: 'mut' }, 'The base is as solid as it gets.')),
      legacy.length ? h('section', null, h('h3', null, 'Legacy storage'), h('p', { class: 'mut' }, 'From another build. Kept, never deleted. Items return if this build learns them again.'), h('ul', { class: 'legs' }, legacy.map(t => h('li', null, h('span', null, t), h('span', { class: 'legacy' }, 'LEGACY'))))) : null);
    this.side.scrollTop = sc;
  }
  private device(x: Furn) {
    const q = defs(x.itemId)!.furniture!, live = q.capacity ? !!x.cable && !x.cable.damaged : q.generation ? x.on && !!x.cable && !x.cable.damaged && x.condition > 0 && ((x.fuel ?? 0) > 0 || !q.fuelPerMin) : x.powered, n = !live ? 0 : q.generation ?? -(q.draw ?? 0);
    return h('div', { class: `dev${live ? ' live' : ''}` }, h('button', { type: 'button', class: 'dev-n', onclick: () => { this.sel = x.uid; this.confirm = false; } }, itemArt(x.itemId, defs(x.itemId)), h('span', null, itemName(x.itemId), h('small', null, this.status(x)))),
      h('span', { class: 'dev-d' }, `${n > 0 ? '+' : ''}${n.toFixed(1)}`), h('button', { type: 'button', role: 'switch', 'aria-checked': String(x.on), class: 'sw', 'aria-label': `${itemName(x.itemId)} power`, onclick: () => this.ctx.send({ t: 'furniture', uid: x.uid, op: 'toggle' }) }, h('i')));
  }
  private detail(f: Furn) {
    const d = defs(f.itemId), q = d?.furniture, op = (o: 'pickup' | 'toggle' | 'repair' | 'scrap' | 'unplug') => () => this.ctx.send({ t: 'furniture', uid: f.uid, op: o });
    return h('section', { class: 'sel-f' }, h('div', { class: 'cr-h' }, itemArt(f.itemId, d), h('div', null, h('h2', null, itemName(f.itemId), d ? null : h('span', { class: 'legacy' }, 'LEGACY')), h('p', { class: 'mut' }, q?.effect ?? 'Unknown to this build'))),
      h('dl', { class: 'facts' }, h('dt', null, 'Condition'), h('dd', null, `${Math.round(f.condition * 100)}%`),
        q?.draw ? [h('dt', null, 'Draw'), h('dd', null, `${q.draw} per minute`)] : null, wires(q) ? [h('dt', null, 'Status'), h('dd', null, this.status(f))] : null,
        f.cable ? [h('dt', null, 'Cable'), h('dd', null, `${itemName(f.cable.itemId)}, ${f.cable.length.toFixed(1)} m`)] : null, q?.fuelCap ? [h('dt', null, 'Fuel'), h('dd', null, `${(f.fuel ?? 0).toFixed(0)} of ${q.fuelCap}`)] : null),
      h('div', { class: 'row' }, q?.draw || q?.generation ? btn(f.on ? 'Switch off' : 'Switch on', op('toggle')) : null,
        wires(q) ? (f.cable ? btn('Unplug', op('unplug')) : btn(this.plugging ? 'Pick an outlet' : 'Plug in', () => { this.plugging = this.plugging ? null : f.uid; })) : null,
        btn('Turn', () => this.ctx.send({ t: 'nudge', uid: f.uid, x: f.x, z: f.z, rot: norm(f.rot + Math.PI / 2) })), f.cable?.damaged || f.condition < 0.99 ? btn('Repair', op('repair'), { title: f.cable?.damaged ? 'Splices the cable for 1 wiring' : q?.draw ? 'Costs 2 scrap and 1 wiring' : 'Costs 2 scrap' }) : null,
        btn('Pick up', () => { this.ctx.close(); op('pickup')(); }),
        this.confirm ? btn('Confirm scrap', () => { this.confirm = false; op('scrap')(); }, { class: 'danger' }) : btn('Scrap', () => { this.confirm = true; })));
  }
}
