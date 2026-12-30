/** Base management: power, devices, a floor plan you can rearrange, cables, reinforcement and legacy storage. */
import { FIXTURES, isFixture } from '@threshold/shared';
import type { BaseView } from '@threshold/shared';
import { plugsIn, rootOf, crowded, furnitureTop, OUTLET_PLUGS, finishComfort, cellRect, coreRect, hubFits, clamp, countOf, doorPos, furnitureObbs, furnitureSolid, sizeOf, snapPlacement, voltage } from '@threshold/shared';
import type { GameView } from '../contracts.ts';
import { btn, clear, esc, h, sty, svg, txt } from './dom.ts';
import { itemArt } from './art.ts';
import { glyph, glyphFor, glyphMarkup } from './icons.ts';
import { affordable, costs, type Panel } from './stations.ts';
import { carried, defs, itemName, keyLabel, stashOf, type Ctx } from './lib.ts';

type Furn = BaseView['furniture'][number];
interface Drag { kind: 'move' | 'plug'; f: Furn; el: Element; ox: number; oz: number; x: number; z: number; rot: number; moved: boolean; line?: SVGElement }
const FIX: Record<string, string> = { fix_selector: 'Selector', fix_terminal: 'Terminal', fix_stash: 'Stash', fix_archive: 'Archive', fix_breakers: 'Breakers', battery_bank: 'Battery' };
const deg = (r: number) => ((-r * 180) / Math.PI).toFixed(1);
const part = <T extends SVGElement>(m: string) => svg(m, '0 0 1 1').firstElementChild as T;
const wires = (q: { draw?: number; generation?: number; capacity?: number } | undefined) => !!(q?.draw || q?.generation || q?.capacity);
const norm = (r: number) => Math.atan2(Math.sin(r), Math.cos(r));

export class BasePanel implements Panel {
  readonly el: HTMLElement;
  private view: GameView | null = null; private sig = ''; private sel: string | null = null; private plugging: string | null = null; private confirm = false; private drag: Drag | null = null;
  private plan = h('div', { class: 'plan' }); private s: SVGSVGElement | null = null; private side = h('div', { class: 'base-side' }); private over = h('div', { class: 'over' }); private help = h('p', { class: 'mut plan-help' }); private tray = h('div', { class: 'cord-tray' }); private pick: string | null = null;
  private pw = h('div', { class: 'pw' }); private pBar = h('b'); private pTxt = h('span'); private pState = h('b', { class: 'pw-state' }); private pRate = h('span', { class: 'mut' });
  constructor(private ctx: Ctx) {
    this.pw.append(glyph('bolt'), this.pState, h('div', { class: 'bar' }, this.pBar), this.pTxt, this.pRate);
    this.el = h('div', { class: 'base' }, h('div', { class: 'base-main' }, this.pw, this.over, this.plan, this.tray, this.help), this.side);
    window.addEventListener('pointermove', e => this.move(e)); window.addEventListener('pointerup', () => this.up());
  }
  get dragging() { return !!this.drag; }
  rotate(): boolean { const g = this.drag; if (!g || g.kind !== 'move') return false; g.rot += Math.PI / 2; g.moved = true; this.place(g); return true; }
  hide() { this.drag = null; this.pick = null; this.sig = ''; this.plugging = null; this.confirm = false; }
  private cables(v: GameView) {
    const m = new Map<string, number>();
    for (const { s } of carried(v)) if (defs(s.itemId)?.cable) m.set(s.itemId, defs(s.itemId)!.cable!.length);
    return [...m].map(([id, len]) => ({ id, len })).filter(c => c.len > 0).sort((a, b) => a.len - b.len);
  }
  /** The cords in your pockets, to choose from. What is in the stash has to be taken out first. */
  private drawTray(v: GameView) {
    const all = this.cables(v), n = (id: string) => carried(v).reduce((a, c) => a + (c.s.itemId === id ? c.s.count : 0), 0), spare = (stashOf(v)?.items ?? []).filter(i => defs(i.itemId)?.cable).reduce((a, i) => a + i.count, 0);
    if (this.pick && !all.some(c => c.id === this.pick)) this.pick = null;
    clear(this.tray, all.length ? ['Cords on you:', ...all.map(c => h('button', { type: 'button', 'aria-pressed': String(this.pick === c.id), onclick: () => { this.pick = this.pick === c.id ? null : c.id; } }, `${itemName(c.id)}, ${c.len} m${n(c.id) > 1 ? ` x${n(c.id)}` : ''}`)), all.length > 1 && !this.pick ? h('span', { class: 'mut' }, 'The shortest that reaches is used unless you choose one.') : null] : h('span', { class: 'mut' }, `You are not carrying a cord, so nothing new can be plugged in.${spare ? ` There ${spare === 1 ? 'is 1' : `are ${spare}`} in the stash: take one out first.` : ' The terminal sells them, and the workbench makes them.'}`));
  }
  /** What can be run from a machine: the cord it already has, then the chosen one, or everything carried. */
  private options(f: Furn) { const own = f.cable && !f.cable.damaged ? [{ id: f.cable.itemId, len: f.cable.length }] : [], all = this.cables(this.view!); return this.pick ? all.filter(c => c.id === this.pick) : [...own, ...all]; }
  update(view: GameView) {
    this.view = view; const b = view.base; if (!b) return; const p = b.power;
    txt(this.pState, p.state === 'ok' ? 'Power on' : p.state === 'brownout' ? 'Brownout' : 'Blackout'); if (this.pw.dataset['st'] !== p.state) this.pw.dataset['st'] = p.state;
    sty(this.pBar, 'width', `${clamp(p.stored / (p.capacity || 1)) * 100}%`); txt(this.pTxt, `${Math.floor(p.stored)} of ${Math.floor(p.capacity)} stored`);
    const net = p.generation - p.draw, mins = net < 0 ? p.stored / -net : 0;
    txt(this.pRate, `${p.generation.toFixed(1)} in, ${p.draw.toFixed(1)} out per minute. ${net > 0.05 ? 'Charging' : net >= 0 ? 'Holding' : `Empty in about ${mins < 1.5 ? 'a minute' : `${Math.round(mins)} minutes`}`}`);
    this.overview(view, b);
    const sig = [b.rev, view.inv?.rev, this.sel, this.plugging, this.pick, this.confirm, view.rooms.get('hub')?.rev].join('|');
    if (sig === this.sig || this.drag) return; this.sig = sig;
    if (this.sel && !b.furniture.some(f => f.uid === this.sel)) this.sel = null;
    this.drawTray(view); this.drawPlan(view, b); this.drawSide(view, b);
  }

  /** One line of the state of the place: comfort, air, shelter, storage, crew, and what is running low. */
  private overview(view: GameView, b: BaseView) {
    const crew = view.players.filter(p => p.room === 'hub' && p.state !== 'dead').length + (view.self.room === 'hub' ? 1 : 0), all = view.players.length + 1, key = [b.rev, crew, all].join('|'); if (this.over.dataset['k'] === key) return; this.over.dataset['k'] = key;
    const seen = new Set<string>(); let comfort = finishComfort(b.finish, b.lift), shored = 0, scrub = false, fuel = 0, burn = 0, used = 0, size = 0, food = 0, water = 0;
    for (const f of b.furniture) {
      const q = defs(f.itemId)?.furniture; if (!q) continue; if (q.sanity && !seen.has(f.itemId) && (!q.draw || f.powered)) { seen.add(f.itemId); comfort += q.sanity; }
      if (q.structure && q.structure !== 'floor') shored++; if (f.itemId === 'furniture.scrubber.air' && f.powered) scrub = true; if (q.fuelPerMin && f.on) { fuel += f.fuel ?? 0; burn += q.fuelPerMin; }
    }
    for (const c of Object.values(b.containers)) { size += c.w * c.h; for (const i of c.items) { const d = defs(i.itemId), z = sizeOf(d, i.rot); used += z.w * z.h; food += Math.max(0, d?.use?.food ?? 0) * i.count; water += Math.max(0, d?.use?.water ?? 0) * i.count; } }
    const cans = Object.values(b.containers).reduce((a, c) => a + countOf(c, 'item.power.fuel_can'), 0), days = (n: number) => n / 30 / 3 / Math.max(1, all), mins = burn ? fuel / burn : 0, full = size ? used / size : 0;
    const low = [burn && mins < 6 && `fuel, ${Math.floor(mins)} min${cans ? ` and ${cans} ${cans === 1 ? 'can' : 'cans'}` : ', no spare cans'}`, days(food) < 1.5 && `food, ${days(food).toFixed(1)} days`, days(water) < 1.5 && `water, ${days(water).toFixed(1)} days`, full > 0.9 && 'storage space'].filter(Boolean) as string[];
    const cell = (ic: string, k: string, v: string, note: string, tone = '') => h('div', { class: `ov ${tone}` }, glyph(ic), h('div', null, h('span', null, k), h('b', null, v), h('small', null, note)));
    clear(this.over, cell('heart', 'Comfort', comfort < 2 ? 'Bleak' : comfort < 6 ? 'Bearable' : comfort < 14 ? 'Homely' : 'Snug', `${seen.size} ${seen.size === 1 ? 'thing helps' : 'things help'}`), cell('wind', 'Air', scrub ? 'Scrubbed' : 'Stale', scrub ? 'Masks refill here' : 'No scrubber running'),
      cell('wall', 'Shelter', `${shored} ${shored === 1 ? 'piece' : 'pieces'}`, shored ? `Breaches ${Math.round(Math.min(1.5, shored * 0.08) * 100)}% slower` : 'Walls and props slow a breach'), cell('box', 'Storage', `${Math.round(full * 100)}% full`, `${used} of ${size} cells`, full > 0.9 ? 'warn' : ''), cell('people', 'Crew', `${crew} of ${all} home`, view.run ? 'Threshold open' : 'Threshold sealed'),
      cell(low.length ? 'warn' : 'check', 'Running low', low.length ? low[0]!.replace(/^./, c => c.toUpperCase()) : 'Nothing', low.slice(1).join('; ') || (low.length ? '' : `Food ${days(food).toFixed(1)} days, water ${days(water).toFixed(1)}`), low.length ? 'warn' : ''));
  }

  // --- floor plan
  private drawPlan(view: GameView, b: BaseView) {
    const room = view.rooms.get('hub') ?? view.rooms.get(view.pose.room), w = room?.w ?? 9, d = room?.d ?? 8;
    const c = coreRect(b.tier), rects = [c, ...b.dug.map(k => cellRect(...(k.split(',').map(Number) as [number, number])))], zEnd = Math.max(...rects.map(r => r.z1)) + 1.6, tall = zEnd + d / 2;
    const box = (r: { x0: number; x1: number; z0: number; z1: number }) => `M${r.x0} ${r.z0}H${r.x1}V${r.z1}H${r.x0}Z`;
    let m = `<rect class="pl-rock" x="${-w / 2 - 2}" y="${-d / 2}" width="${w + 4}" height="${tall + 2}"/><path class="pl-edge" d="${rects.map(box).join('')}"/><path class="pl-floor" d="${rects.map(box).join('')}"/>`;
    for (let i = Math.ceil(-w / 2); i < w / 2; i++) m += `<path class="pl-grid" d="M${i} ${-d / 2}V${zEnd}"/>`;
    for (let i = Math.ceil(-d / 2); i < zEnd; i++) m += `<path class="pl-grid" d="M${-w / 2} ${i}H${w / 2}"/>`;
    for (const r of room?.doors ?? []) { const p = doorPos({ w, d }, r), ns = r.wall === 'n' || r.wall === 's'; m += `<rect class="pl-door" x="${p.x - (ns ? 0.75 : 0.12)}" y="${p.z - (ns ? 0.12 : 0.75)}" width="${ns ? 1.5 : 0.24}" height="${ns ? 0.24 : 1.5}"/>`; }
    for (const q of [] as { x1: number; z1: number; x2: number; z2: number }[]) m += `<path class="pl-wall" d="M${q.x1} ${q.z1}L${q.x2} ${q.z2}"/>`;
    for (const p of room?.props ?? []) if (FIX[p.kind] && !isFixture(p.kind)) m += `<g class="pl-fix" transform="translate(${p.x} ${p.z})"><rect x="-.6" y="-.32" width="1.2" height=".64" transform="rotate(${deg(p.rot)})"/><text x="${clamp(p.x, 0.9 - w / 2, w / 2 - 0.9) - p.x}" y=".09">${FIX[p.kind]}</text></g>`;
    const s = svg(m, `${-w / 2 - 1} ${-d / 2 - 0.5} ${w + 2} ${tall + 0.5}`, 'plan-svg'); s.removeAttribute('aria-hidden');
    for (const f of b.furniture) {
      const o = f.cable && b.outlets.find(q => q.id === f.cable!.outlet);
      if (o) s.append(part(`<path class="pl-cable${f.cable!.damaged ? ' bad' : f.volt < 0.7 ? ' weak' : ''}" d="M${f.x} ${f.z}Q${(f.x + o.x) / 2 + 0.3} ${(f.z + o.z) / 2 + 0.4} ${o.x} ${o.z}"/>`));
    }
    for (const o of b.outlets) { const q = o.from && (b.outlets.find(e => e.id === o.from) ?? b.furniture.find(f => f.uid === o.from)); if (q) s.append(part(`<path class="pl-cable" d="M${q.x} ${q.z}Q${(q.x + o.x) / 2 - 0.3} ${(q.z + o.z) / 2 + 0.3} ${o.x} ${o.z}"/>`)); }
    const order = (f: Furn) => { const k = defs(f.itemId)?.furniture?.structure; return k === 'floor' ? 0 : k ? 2 : 1; };
    const own = this.own(view); for (const f of [...[...b.furniture].sort((x, y) => order(x) - order(y)), ...own]) {
      const g = part<SVGGElement>(this.furn(f)); if (isFixture(f.uid)) g.append(part(`<text class="pl-name" y=".09">${FIX[f.uid]}</text>`)); if (order(f)) s.append(g); else s.insertBefore(g, s.querySelector('.pl-fix'));
      g.addEventListener('pointerdown', ev => {
        const e = ev as PointerEvent, pt = this.pt(e), kind = (e.target as Element).closest('.pl-plug') ? 'plug' : 'move'; if (e.button !== 0) return;
        this.drag = { kind, f, el: g, ox: pt.x - f.x, oz: pt.z - f.z, x: f.x, z: f.z, rot: f.rot, moved: false };
        if (kind === 'plug') { this.drag.line = part('<path class="pl-cable new" d=""/>'); s.append(this.drag.line); }
        e.preventDefault();
      });
    }
    const src = b.furniture.find(f => f.uid === this.plugging), reach = src ? Math.max(0, ...this.options(src).map(c => c.len)) : 0; if (src && reach) s.append(part(`<circle class="pl-reach" cx="${src.x}" cy="${src.z}" r="${reach}"/>`));
    for (const o of b.outlets) {
      if (o.kind === 'plug') continue; const used = plugsIn(b.furniture, b.outlets, o.id), max = OUTLET_PLUGS[o.kind] ?? 3;
      const g = part<SVGGElement>(`<g class="pl-out${used >= max ? ' full' : ''}${src ? (Math.hypot(o.x - src.x, o.z - src.z) <= reach ? ' pick' : ' far') : ''}" transform="translate(${o.x} ${o.z})"><circle r=".24"/><path d="M-.08 -.1V.02M.08 -.1V.02M-.06 .11H.06"/><text x=".34" y=".09">${used}/${max}</text><title>${o.from ? 'End of a cord' : 'Outlet'}, ${used} of ${max} sockets used</title></g>`);
      g.addEventListener('click', () => { if (this.plugging) this.plug(this.plugging, o.id); }); s.append(g);
    }
    this.s = s; clear(this.plan, s);
    txt(this.help, src ? `Now click an outlet for the ${itemName(src.itemId).toLowerCase()}. The ring is how far your cord goes.` : `Drag furniture to move it, ${keyLabel(this.ctx.settings.keys['rotate'])} turns it. Structure snaps to the grid. To plug something in, drag from its plug to an outlet.`);
  }
  /** The stash, terminal and archive, as if they were furniture. */
  private own(v: GameView): Furn[] { return (v.rooms.get('hub')?.props ?? []).flatMap(p => (isFixture(p.kind) ? [{ uid: p.kind, itemId: FIXTURES[p.kind], x: p.x, z: p.z, rot: p.rot, condition: 1, on: true, cable: null, powered: true, volt: 1 } as Furn] : [])); }
  private furn(f: Furn) {
    const def = defs(f.itemId), fu = def?.furniture, w = fu?.footprint.w ?? 0.8, d = fu?.footprint.d ?? 0.8, k = Math.min(w, d, 1) * 0.85;
    if (fu?.structure) return this.structure(f, w, d, fu.structure);
    const st = f.condition <= 0 ? 'broken' : fu?.draw ? (f.powered ? 'live' : 'dead') : '';
    return `<g class="pl-f ${st}${f.uid === this.sel ? ' sel' : ''}" transform="${this.tf(f.x, f.z, f.rot)}"><rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" rx=".05"/><path class="pl-front" d="M${-w * 0.3} ${d / 2 - 0.05}H${w * 0.3}"/><g class="pl-g" transform="scale(${k / 24}) translate(-12 -12)">${glyphMarkup(def ? glyphFor(f.itemId, def) : 'unknown')}</g>`
      + `${wires(fu) ? `<g class="pl-plug" transform="translate(${w / 2 + 0.06} ${-d / 2 - 0.06})"><circle r=".18"/><path d="M-.06 -.08V0M.06 -.08V0M0 .02V.09"/></g>` : ''}<title>${esc(itemName(f.itemId))}</title></g>`;
  }
  private structure(f: Furn, w: number, d: number, kind: string) {
    const D = Math.max(d, 0.14), k = f.itemId, r = (x: number, ww: number, c = 'pl-solid') => `<rect class="${c}" x="${x}" y="${-D / 2}" width="${ww}" height="${D}"/>`; let s = '';
    if (kind === 'floor') { s = `<rect class="pl-tile" x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}"/>`; const n = /wood/.test(k) ? 7 : 4; for (let i = 1; i < n; i++) s += `<path class="pl-seam" d="M${-w / 2} ${-d / 2 + (i * d) / n}h${w}${/wood/.test(k) ? '' : `M${-w / 2 + (i * w) / n} ${-d / 2}v${d}`}"/>`; }
    else if (kind === 'door') s = `<rect class="pl-hit" x="${-w / 2}" y="${-D / 2}" width="${w}" height="${D}"/>` + r(-w / 2, (w - 0.95) / 2) + r(0.475, (w - 0.95) / 2) + '<path class="pl-swing" d="M-.475 0V.95A.95 .95 0 0 0 .475 0"/>';
    else s = r(-w / 2, w, /window/.test(k) ? 'pl-solid glass' : /mesh/.test(k) ? 'pl-solid mesh' : /tarp/.test(k) ? 'pl-solid tarp' : 'pl-solid') + (kind === 'pillar' ? `<path class="pl-seam" d="M${-w / 2} ${-D / 2}l${w} ${D}M${w / 2} ${-D / 2}l${-w} ${D}"/>` : '');
    return `<g class="pl-f pl-st ${kind}${f.uid === this.sel ? ' sel' : ''}" transform="${this.tf(f.x, f.z, f.rot)}">${s}<title>${esc(itemName(f.itemId))}</title></g>`;
  }
  private tf(x: number, z: number, rot: number) { return `translate(${x.toFixed(3)} ${z.toFixed(3)}) rotate(${deg(rot)})`; }
  private pt(e: PointerEvent) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.s!.getScreenCTM()!.inverse()); return { x: p.x, z: p.y }; }
  private place(g: Drag) { g.el.setAttribute('transform', this.tf(g.x, g.z, g.rot)); g.el.classList.toggle('bad', !this.fits(g)); }
  /** Local preview only; the host has the final say. */
  private fits(g: Drag) {
    const v = this.view!, room = v.rooms.get('hub'), q = defs(g.f.itemId)?.furniture; if (!q || !room) return true;
    const box = (o: { x: number; z: number; hw: number; hd: number; rot: number }) => { const c = Math.abs(Math.cos(o.rot)), s = Math.abs(Math.sin(o.rot)); return { x: o.x, z: o.z, w: o.hw * c + o.hd * s, d: o.hw * s + o.hd * c }; }, all = furnitureObbs({ x: g.x, z: g.z, rot: g.rot }, q).map(box);
    if (all.some(e => !hubFits(v.base!, e.x, e.z, e.w, e.d))) return false;
    const D = (id: string) => defs(id)?.furniture; if (furnitureTop(v.base!.furniture, D, q, g.x, g.z, g.f.uid)) return !crowded(v.base!.furniture, D, q, g.x, g.z, g.f.uid);
    return !furnitureSolid(q) || !v.base!.furniture.some(o => { const p = defs(o.itemId)?.furniture; if (!p || o.uid === g.f.uid || !furnitureSolid(p) || furnitureTop(v.base!.furniture, D, p, o.x, o.z, o.uid) || (q.structure && p.structure && !(p.structure === q.structure && o.x === g.x && o.z === g.z))) return false; return furnitureObbs(o, p).map(box).some(a => all.some(e => Math.abs(a.x - e.x) < a.w + e.w - 0.03 && Math.abs(a.z - e.z) < a.d + e.d - 0.03)); });
  }
  private move(e: PointerEvent) {
    const g = this.drag; if (!g || !this.s) return;
    const p = this.pt(e);
    if (g.kind === 'plug') {
      g.x = p.x; g.z = p.z; if (Math.hypot(p.x - g.ox - g.f.x, p.z - g.oz - g.f.z) > 0.15) g.moved = true;
      const d = Math.hypot(p.x - g.f.x, p.z - g.f.z), max = Math.max(0, ...this.options(g.f).map(c => c.len));
      g.line!.setAttribute('d', `M${g.f.x} ${g.f.z}L${p.x} ${p.z}`); g.line!.classList.toggle('bad', d > max);
      txt(this.help, max ? `${d.toFixed(1)} m run, ${Math.round(voltage(d) * 100)}% voltage. ${d > max ? `Too far: the cord is ${max} m.` : `The cord is ${max} m.`}` : 'You are not carrying a cord.'); return;
    }
    const q = defs(g.f.itemId)?.furniture, sn = q ? snapPlacement(q, p.x - g.ox, p.z - g.oz, g.rot) : { x: p.x - g.ox, z: p.z - g.oz }, nx = sn.x, nz = sn.z;
    if (Math.hypot(nx - g.f.x, nz - g.f.z) > 0.12) g.moved = true;
    if (g.moved) { g.x = nx; g.z = nz; this.place(g); }
  }
  private up() {
    const g = this.drag; if (!g) return; this.drag = null; this.sig = '';
    if (g.kind === 'plug') {
      g.line?.remove(); const o = this.view!.base!.outlets.filter(q => q.kind !== 'plug').map(q => ({ q, d: Math.hypot(q.x - g.x, q.z - g.z) })).sort((a, b) => a.d - b.d)[0];
      if (g.moved && o && o.d < 0.6) this.plug(g.f.uid, o.q.id); else { this.sel = g.f.uid; this.plugging = g.moved ? null : g.f.uid; } return;
    }
    this.sel = g.f.uid; this.confirm = false;
    if (!g.moved) { this.plugging = null; return; }
    if (!this.fits(g)) { this.ctx.toast('It does not fit there', 'warn'); return; }
    this.ctx.send({ t: 'nudge', uid: g.f.uid, x: g.x, z: g.z, rot: norm(g.rot) });
  }
  private plug(uid: string, outlet: string) {
    const v = this.view!, b = v.base!, f = b.furniture.find(x => x.uid === uid), o = b.outlets.find(x => x.id === outlet); this.plugging = null; this.sig = ''; if (!f || !o) return;
    const d = Math.hypot(f.x - o.x, f.z - o.z), all = this.options(f), fit = all.find(c => c.len >= d);
    if (plugsIn(b.furniture, b.outlets, outlet) - +(f.cable?.outlet === outlet) >= (OUTLET_PLUGS[o.kind] ?? 3)) this.ctx.toast('That outlet is full', 'warn');
    else if (!all.length) this.ctx.toast('You are not carrying a cord', 'warn');
    else if (!fit) this.ctx.toast(`That run is ${d.toFixed(1)} m. The cord is ${Math.max(...all.map(c => c.len))} m`, 'warn');
    else this.ctx.send({ t: 'plug', uid, outlet, cable: fit.id });
  }

  // --- side column
  private status(x: Furn) {
    const q = defs(x.itemId)?.furniture;
    if (x.condition <= 0) return 'Broken';
    if (!x.on && !q?.capacity) return 'Off';
    if (!x.cable) return 'Unplugged'; if (!rootOf(this.view!.base!.outlets, x.cable.outlet)) return 'Its cord leads nowhere';
    if (x.cable.damaged) return 'Cord burnt';
    if (q?.capacity) return `Stores ${q.capacity}`;
    if (q?.generation) return (x.fuel ?? 0) > 0 || !q.fuelPerMin ? `Making ${q.generation} per minute` : 'Out of fuel';
    return x.powered ? `${Math.round(x.volt * 100)}% voltage` : 'No power';
  }
  private drawSide(view: GameView, b: BaseView) {
    const sc = this.side.scrollTop, f = b.furniture.find(x => x.uid === this.sel) ?? this.own(view).find(x => x.uid === this.sel), devs = b.furniture.filter(x => { const q = defs(x.itemId)?.furniture; return wires(q); });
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
    if (isFixture(f.uid)) return h('section', { class: 'sel-f' }, h('h2', null, itemName(f.itemId)), h('p', { class: 'mut' }, 'Drag it on the plan to move it. What is in it comes along.'), h('div', { class: 'row' }, btn('Turn', () => this.ctx.send({ t: 'nudge', uid: f.uid, x: f.x, z: f.z, rot: norm(f.rot + Math.PI / 2) })), btn('Pick up', () => { this.ctx.close(); op('pickup')(); })));
    return h('section', { class: 'sel-f' }, h('div', { class: 'cr-h' }, itemArt(f.itemId, d), h('div', null, h('h2', null, itemName(f.itemId), d ? null : h('span', { class: 'legacy' }, 'LEGACY')), h('p', { class: 'mut' }, q?.effect ?? 'Unknown to this build'))),
      h('dl', { class: 'facts' }, h('dt', null, 'Condition'), h('dd', null, `${Math.round(f.condition * 100)}%`),
        q?.draw ? [h('dt', null, 'Draw'), h('dd', null, `${q.draw} per minute`)] : null, wires(q) ? [h('dt', null, 'Status'), h('dd', null, this.status(f))] : null,
        f.cable ? [h('dt', null, 'Cord'), h('dd', null, `${itemName(f.cable.itemId)}, ${f.cable.length.toFixed(1)} m`)] : null, q?.fuelCap ? [h('dt', null, 'Fuel'), h('dd', null, `${(f.fuel ?? 0).toFixed(0)} of ${q.fuelCap}`)] : null),
      h('div', { class: 'row' }, q?.draw || q?.generation ? btn(f.on ? 'Switch off' : 'Switch on', op('toggle')) : null,
        wires(q) ? (f.cable ? btn('Unplug', op('unplug')) : btn(this.plugging ? 'Now pick an outlet' : 'Plug in', () => { this.plugging = this.plugging ? null : f.uid; }, { disabled: !this.cables(this.view!).length, title: 'Needs a cord in your pockets' })) : null,
        btn('Turn', () => this.ctx.send({ t: 'nudge', uid: f.uid, x: f.x, z: f.z, rot: norm(f.rot + Math.PI / 2) })), f.cable?.damaged || f.condition < 0.99 ? btn('Repair', op('repair'), { title: f.cable?.damaged ? 'Splices the cord for 1 wiring' : q?.draw ? 'Costs 2 scrap and 1 wiring' : 'Costs 2 scrap' }) : null,
        btn('Pick up', () => { this.ctx.close(); op('pickup')(); }),
        this.confirm ? btn('Confirm scrap', () => { this.confirm = false; op('scrap')(); }, { class: 'danger' }) : btn('Scrap', () => { this.confirm = true; })));
  }
}
