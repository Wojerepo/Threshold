/** The workbench: make things on one side, take them apart on the other. */
import { takeApart } from '@threshold/shared';
import { FLOORS } from '@threshold/content';
import type { GameView } from '../contracts.ts';
import { CATS } from './inventory.ts';
import { btn, clear, h, show, txt } from './dom.ts';
import { itemArt } from './art.ts';
import { carried, defs, itemName, stashOf, type Ctx } from './lib.ts';
import type { CraftPanel, Panel } from './stations.ts';

export class BenchPanel implements Panel {
  readonly el: HTMLElement; private apart = false; private picked = new Set<string>(); private sig = ''; private kind = 0; private find = '';
  private list = h('div', { class: 'sv-list' }); private out = h('div', { class: 'sv-out' }); private go: HTMLButtonElement; private pane: HTMLElement; private tabs: HTMLButtonElement[];
  constructor(private ctx: Ctx, private craft: CraftPanel) {
    const redraw = () => { this.sig = ''; const v = this.ctx.view(); if (v) this.update(v); }, tab = (label: string, on: boolean) => btn(label, () => { this.apart = on; redraw(); });
    this.tabs = [tab('Make', false), tab('Take apart', true)]; this.go = btn('Take apart', () => { this.ctx.send({ t: 'salvage', uids: [...this.picked] }); this.picked.clear(); redraw(); }, { class: 'pri' });
    const q = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search things to take apart', spellcheck: 'false', oninput: () => { this.find = q.value.trim().toLowerCase(); redraw(); } }), k = h('select', { 'aria-label': 'Type', onchange: () => { this.kind = k.selectedIndex; redraw(); } }, CATS.map(c => h('option', null, c[0])));
    this.pane = h('div', { class: 'salvage' }, h('div', { class: 'sv-tools' }, q, k, btn('Spare keys', () => { for (const u of this.spares()) this.picked.add(u); redraw(); }, { title: 'Keys for levels already in the route book, and doubles of the others' }), btn('Clear', () => { this.picked.clear(); redraw(); })), this.list, h('div', { class: 'sv-foot' }, this.out, this.go));
    this.el = h('div', { class: 'bench' }, h('div', { class: 'bench-tabs' }, this.tabs), craft.el, this.pane);
  }
  private rows() { const v = this.ctx.view(); return v ? [...carried(v).filter(c => c.ref !== 'hands').map(c => ({ s: c.s, where: String(c.ref) })), ...(stashOf(v)?.items ?? []).map(s => ({ s, where: 'stash' }))] : []; }
  /** Every key that no longer opens anything new. One of each unknown level is kept. */
  private spares() { const open = new Set(this.ctx.view()?.base?.unlocked ?? []), kept = new Set<string>(); return this.rows().filter(({ s }) => { const k = defs(s.itemId)?.key; if (!k || !FLOORS.has(k.floorId)) return false; if (open.has(k.floorId)) return true; if (kept.has(s.itemId)) return true; kept.add(s.itemId); return false; }).map(r => r.s.uid); }
  update(view: GameView) {
    this.tabs.forEach((t, i) => t.setAttribute('aria-pressed', String(!!i === this.apart))); show(this.craft.el, !this.apart); show(this.pane, this.apart); if (!this.apart) { this.craft.update(view); return; }
    const sig = `${view.base?.rev}|${view.inv?.rev}|${!!view.self.action}|${[...this.picked].length}`; if (sig === this.sig) return; this.sig = sig;
    const all = this.rows().map(r => ({ ...r, d: defs(r.s.itemId), gives: takeApart(defs(r.s.itemId), r.s) })).filter(r => r.gives), cats = CATS[this.kind]![1];
    for (const u of this.picked) if (!all.some(r => r.s.uid === u)) this.picked.delete(u);
    const rows = all.filter(r => (!cats.length || (r.d && cats.includes(r.d.category))) && (!this.find || itemName(r.s.itemId).toLowerCase().includes(this.find))).sort((a, b) => itemName(a.s.itemId).localeCompare(itemName(b.s.itemId))), top = this.list.scrollTop;
    const say = (g: Record<string, number>) => Object.entries(g).map(([id, n]) => `${n} ${itemName(id)}`).join(', ');
    clear(this.list, rows.length ? rows.map(({ s, d, where, gives }) => { const box = h('input', { type: 'checkbox', checked: this.picked.has(s.uid), onchange: () => { if (box.checked && this.picked.size < 80) this.picked.add(s.uid); else this.picked.delete(s.uid); total(); } }); return h('label', { class: 'sv-row' }, box, itemArt(s.itemId, d), h('span', null, h('b', null, itemName(s.itemId), s.count > 1 ? ` x${s.count}` : ''), h('small', null, where)), h('span', { class: 'sv-g' }, say(gives!))); }) : h('p', { class: 'mut' }, all.length ? 'Nothing here matches.' : 'Nothing you have comes apart into anything useful.'));
    const total = () => { const sum: Record<string, number> = {}; for (const r of all) if (this.picked.has(r.s.uid)) for (const [id, n] of Object.entries(r.gives!)) sum[id] = (sum[id] ?? 0) + n; txt(this.out, this.picked.size ? `You get ${say(sum)}.` : 'Tick what you want taken apart. It does not go back together.'); this.go.disabled = !this.picked.size || !!view.self.action; };
    this.list.scrollTop = top; total();
  }
  hide() { this.sig = ''; this.picked.clear(); this.craft.hide?.(); }
}
