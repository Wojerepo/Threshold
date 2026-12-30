/** Requisition terminal and crafting panels. */
import type { CatalogSlot, RecipeDef } from '@threshold/shared';
import { REROLL_COST, appraise } from '@threshold/shared';
import { RECIPES } from '@threshold/content';
import type { GameView } from '../contracts.ts';
import { CATS } from './inventory.ts';
import { btn, clear, h, show, txt } from './dom.ts';
import { itemArt } from './art.ts';
import { glyph } from './icons.ts';
import { archiveTitle, carried, defs, dur, have, inHub, itemName, stashOf, type Ctx } from './lib.ts';

export interface Panel { el: HTMLElement; update(view: GameView): void; hide?(): void }
export const DANGER = ['Quiet', 'Low', 'Moderate', 'High', 'Severe', 'Extreme'];
/** "3 of 5 Scrap" chips; met and unmet differ by icon as well as colour. */
export const costs = (view: GameView, need: Record<string, number>) => h('ul', { class: 'costs' }, Object.entries(need).map(([id, n]) => {
  const got = have(view, id), ok = got >= n;
  return h('li', { class: ok ? 'ok' : 'no' }, glyph(ok ? 'check' : 'cross'), h('span', null, `${itemName(id)} ${Math.min(got, 999)}/${n}`));
}));
export const affordable = (view: GameView, need: Record<string, number> | undefined) => Object.entries(need ?? {}).every(([id, n]) => have(view, id) >= n);

/** Green phosphor. Buys and sells; knows nothing else. */
/** Departments of the shop. The first is whatever is cheap today. */
const DEPS: [string, string[]][] = [['Bargains', []], ['Food', ['food', 'water']], ['Medical', ['medical']], ['Weapons', ['weapon']], ['Ammo', ['ammo']], ['Clothing', ['gear', 'pack']], ['Tools', ['tool', 'tech']], ['Power', ['power', 'cable']], ['Parts', ['component']], ['Furniture', ['furniture']], ['Odds and ends', ['junk', 'research', 'blueprint', 'key']]];
const SELL_BY = ['Worth, high to low', 'Worth, low to high', 'Worth per kilo', 'Name', 'Type', 'Where it is'], BUY_BY = ['Can buy first', 'Price, low to high', 'Price, high to low', 'Name', 'Type'];
const remember = (k: string, n: number) => { try { const v = Number(localStorage.getItem(`threshold.${k}`) ?? 0); return Number.isInteger(v) && v >= 0 && v < n ? v : 0; } catch { return 0; } }, keep = (k: string, v: number) => { try { localStorage.setItem(`threshold.${k}`, String(v)); } catch { /* not kept, then */ } };
/** Every word typed has to turn up somewhere in the text. */
const matches = (q: string, text: string) => { const t = text.toLowerCase(); return q.toLowerCase().split(/\s+/).every(w => t.includes(w)); };
export class TerminalPanel implements Panel {
  readonly el: HTMLElement;
  private sig = ''; private picked = new Set<string>(); private rc = h('b'); private next = h('span'); private list = h('div', { class: 'tm-list' }); private cat = h('div', { class: 'tm-cat' }); private sum = h('span'); private bSub: HTMLButtonElement; private bRef: HTMLButtonElement; private off: HTMLElement; private main: HTMLElement;
  private dep = 0; private deps = h('div', { class: 'tm-dep' }, DEPS.map(([n], i) => btn(n, () => { this.dep = this.dep === i ? -1 : i; this.sig = ''; const v = this.ctx.view(); if (v) this.update(v); this.cat.scrollTop = 0; })));
  private find = ['', '']; private sort = [remember('sellSort', SELL_BY.length), remember('buySort', BUY_BY.length)]; private kind = [0, 0]; private bAll: HTMLButtonElement; private shown: string[] = [];
  /** Search, type and order for one side of the screen. */
  private tools(i: 0 | 1, what: string, orders: string[], extra?: Node) {
    const redraw = () => { this.sig = ''; const v = this.ctx.view(); if (v) this.update(v); [this.list, this.cat][i]!.scrollTop = 0; };
    const q = h('input', { type: 'search', placeholder: 'Search', 'aria-label': `Search ${what}`, spellcheck: 'false', oninput: () => { this.find[i] = q.value.trim(); redraw(); } });
    const k = h('select', { hidden: i === 1, 'aria-label': `Type of ${what}`, onchange: () => { this.kind[i] = k.selectedIndex; redraw(); } }, CATS.map(c => h('option', null, c[0]))), o = h('select', { 'aria-label': `Order of ${what}`, onchange: () => { this.sort[i] = o.selectedIndex; keep(i ? 'buySort' : 'sellSort', o.selectedIndex); redraw(); } }, orders.map(n => h('option', null, n)));
    o.selectedIndex = this.sort[i]!; return h('div', { class: 'tm-tools' }, q, k, o, extra ?? null);
  }
  private fits(i: 0 | 1, id: string, more = '') { const d = defs(id), c = CATS[this.kind[i]!]![1]; return (!c.length || (!!d && c.includes(d.category))) && (!this.find[i] || matches(this.find[i]!, `${itemName(id)} ${d?.category ?? ''} ${more}`)); }
  private led = h('span', { class: 'pc-led' }, h('i'), 'Power');
  constructor(private ctx: Ctx) {
    this.bSub = btn('Submit selected', () => { this.ctx.send({ t: 'terminal', op: 'submit', uids: [...this.picked] }); this.picked.clear(); this.sig = ''; });
    this.bAll = btn('Select all', () => { const all = this.shown.every(u => this.picked.has(u)); for (const u of this.shown) if (all) this.picked.delete(u); else if (this.picked.size < 80) this.picked.add(u); this.sig = ''; const v = this.ctx.view(); if (v) this.update(v); }, { class: 'sm' });
    this.bRef = btn(`New catalog, ${REROLL_COST} RC`, () => this.ctx.send({ t: 'terminal', op: 'refresh' }));
    this.off = h('div', { class: 'tm-off', hidden: true }, h('p', null, 'No power'), h('p', null, 'The terminal needs mains. Restore the base power to use it.'));
    this.main = h('div', { class: 'tm-main' }, h('div', { class: 'tm-top' }, h('span', null, 'Requisition credit ', this.rc), this.next),
      h('div', { class: 'tm-cols' }, h('section', null, h('h3', null, 'Submit surplus'), this.tools(0, 'surplus', SELL_BY, this.bAll), this.list, h('div', { class: 'tm-foot' }, this.sum, this.bSub)), h('section', null, h('h3', null, 'Catalog'), this.tools(1, 'catalog', BUY_BY), this.deps, this.cat, h('div', { class: 'tm-foot' }, h('span', null, 'Search looks through every department.'), this.bRef))));
    this.el = h('div', { class: 'crtbox' }, h('div', { class: 'pc-bez' }, h('div', { class: 'phos' }, this.off, this.main), h('i', { class: 'pc-glass' })), h('div', { class: 'pc-chin' }, h('b', null, 'REQ-7 Data Terminal'), h('i', { class: 'pc-vent' }), h('i', { class: 'pc-knob' }), h('i', { class: 'pc-knob' }), this.led));
  }
  update(view: GameView) {
    const b = view.base; if (!b) return;
    const dead = b.power.state === 'blackout'; show(this.off, dead); show(this.main, !dead); this.led.classList.toggle('on', !dead); if (dead) return;
    txt(this.rc, `${b.rc} RC`); txt(this.next, `Catalog changes in ${dur(b.refreshIn)}`); this.bRef.disabled = b.rc < REROLL_COST;
    const sig = `${b.rev}|${view.inv?.rev}|${view.self.hands?.uid}`; if (sig === this.sig) return; this.sig = sig;
    const rows = [...carried(view).map(c => ({ s: c.s, where: c.ref === 'hands' ? 'held' : c.ref as string })), ...(stashOf(view)?.items ?? []).map(s => ({ s, where: 'stash' }))]; const name = (id: string) => itemName(id), type = (id: string) => defs(id)?.category ?? 'zz';
    const worth = (r: (typeof rows)[number]) => { const d = defs(r.s.itemId); return !d || d.unique ? 0 : appraise(d, r.s.count, b.submitted?.[r.s.itemId] ?? 0); }, mass = (r: (typeof rows)[number]) => Math.max(0.05, (defs(r.s.itemId)?.weight ?? 1) * r.s.count), by = this.sort[0];
    const list = rows.filter(r => this.fits(0, r.s.itemId, r.where)).sort((a, z) => Number(!worth(a)) - Number(!worth(z)) || (by === 0 ? worth(z) - worth(a) : by === 1 ? worth(a) - worth(z) : by === 2 ? worth(z) / mass(z) - worth(a) / mass(a) : by === 4 ? type(a.s.itemId).localeCompare(type(z.s.itemId)) : by === 5 ? a.where.localeCompare(z.where) : 0) || name(a.s.itemId).localeCompare(name(z.s.itemId)));
    for (const u of this.picked) if (!rows.some(r => r.s.uid === u)) this.picked.delete(u);
    this.shown = list.filter(r => worth(r) > 0).map(r => r.s.uid);
    const total = () => { const hid = [...this.picked].filter(u => !this.shown.includes(u)).length; this.bAll.disabled = !this.shown.length; txt(this.bAll, this.shown.length && this.shown.every(u => this.picked.has(u)) ? 'Select none' : 'Select all'); const n = new Map<string, number>(Object.entries(b.submitted ?? {})); let v = 0; for (const r of rows) if (this.picked.has(r.s.uid)) { const k = n.get(r.s.itemId) ?? 0; v += appraise(defs(r.s.itemId), r.s.count, k); n.set(r.s.itemId, k + r.s.count); } txt(this.sum, this.picked.size ? `${this.picked.size} selected, worth ${v} RC${hid ? `. ${hid} not shown` : ''}. Repeats pay less until the catalog changes.` : 'Select what you can spare.'); this.bSub.disabled = !this.picked.size; };
    const sc = this.list.scrollTop, sc2 = this.cat.scrollTop;
    clear(this.list, list.length ? list.map(({ s, where }) => {
      const d = defs(s.itemId), sold = b.submitted?.[s.itemId] ?? 0, v = appraise(d, s.count, sold), refuse = !d ? 'legacy' : d.unique ? 'refused' : !v ? 'refused' : '';
      const box = h('input', { type: 'checkbox', checked: this.picked.has(s.uid), disabled: !!refuse, onchange: () => { if (box.checked) this.picked.add(s.uid); else this.picked.delete(s.uid); total(); } });
      return h('label', { class: `tm-row${refuse ? ' off' : ''}` }, box, itemArt(s.itemId, d), h('span', { class: 'tm-n' }, itemName(s.itemId), s.count > 1 ? ` x${s.count}` : '', sold >= 4 && !refuse ? h('small', null, ' price reduced') : null), h('span', { class: 'tm-w' }, where), h('span', { class: 'tm-v' }, refuse || `${v} RC`));
    }) : h('p', { class: 'empty' }, rows.length ? 'Nothing here matches.' : 'Nothing to submit. Bring something back.'));
    const o = this.sort[1], can = (c: CatalogSlot) => c.stock > 0 && (!c.blueprint || b.blueprints.includes(c.blueprint)) && b.rc >= c.cost && affordable(view, c.components), offers = b.catalog.map((c, i) => ({ c, i })).filter(q => (this.find[1] || this.dep < 0 || (this.dep === 0 ? !!q.c.was : DEPS[this.dep]![1].includes(defs(q.c.itemId)?.category ?? ''))) && this.fits(1, q.c.itemId, defs(q.c.itemId)?.furniture?.effect ?? defs(q.c.itemId)?.description));
    clear(this.cat, offers.length ? offers.sort((a, z) => Number(!a.c.stock) - Number(!z.c.stock) || (o === 0 ? Number(can(z.c)) - Number(can(a.c)) : o === 1 ? a.c.cost - z.c.cost : o === 2 ? z.c.cost - a.c.cost : o === 4 ? type(a.c.itemId).localeCompare(type(z.c.itemId)) : 0) || (o === 0 ? a.i - z.i : name(a.c.itemId).localeCompare(name(z.c.itemId)))).map(({ c, i }) => this.slot(view, c, i)) : h('p', { class: 'empty' }, b.catalog.length ? 'Nothing in this catalog matches.' : 'Catalog empty.'));
    [...this.deps.children].forEach((e, i) => e.setAttribute('aria-pressed', String(!this.find[1] && i === this.dep)));
    this.list.scrollTop = sc; this.cat.scrollTop = sc2; total();
  }
  private slot(view: GameView, c: CatalogSlot, i: number) {
    const b = view.base!, d = defs(c.itemId), bp = !c.blueprint || b.blueprints.includes(c.blueprint), mats = affordable(view, c.components);
    const why = c.stock <= 0 ? 'Sold out' : !bp ? 'Needs blueprint' : b.rc < c.cost ? 'Not enough RC' : !mats ? 'Missing parts' : '';
    return h('div', { class: `tm-slot${why ? ' off' : ''}` }, itemArt(c.itemId, d), h('div', null, h('b', null, itemName(c.itemId)), h('p', null, d?.furniture?.effect ?? d?.description ?? 'No record'),
      !bp ? h('ul', { class: 'costs' }, h('li', { class: 'no' }, glyph('lock'), itemName(c.blueprint!))) : null, c.components && Object.keys(c.components).length ? costs(view, c.components) : null),
      h('div', { class: 'tm-buy' }, h('span', { class: c.was ? 'deal' : '' }, c.was ? h('s', null, `${c.was}`) : null, `${c.cost} RC`), h('span', { class: 'mut' }, c.stock > 0 ? `${c.stock} left` : ''), h('div', { class: 'row' }, btn(why || 'Buy', () => this.ctx.send({ t: 'terminal', op: 'buy', slot: i }), { disabled: !!why }), c.stock > 1 && !why && b.rc >= c.cost * 2 ? btn(`Buy ${Math.min(10, c.stock, Math.floor(b.rc / c.cost))}`, () => this.ctx.send({ t: 'terminal', op: 'buy', slot: i, n: Math.min(10, c.stock, Math.floor(b.rc / c.cost)) })) : null)));
  }
  hide() { this.sig = ''; this.picked.clear(); }
}

/** Bench, stove and bare-hands crafting share one list. */
export class CraftPanel implements Panel {
  readonly el = h('div', { class: 'craft' }); private sig = ''; private pick: string | null = null; station: RecipeDef['station'] = 'bench';
  constructor(private ctx: Ctx) {}
  update(view: GameView) {
    const b = view.base, sig = [this.station, b?.rev, view.inv?.rev, b?.power.state, !!view.self.action, this.pick, inHub(view)].join('|'); if (sig === this.sig) return; this.sig = sig;
    const why = (r: RecipeDef): string => {
      if (r.blueprint && !b?.blueprints.includes(r.blueprint)) return `Needs ${itemName(r.blueprint)}`;
      const doc = r.requiresDocs?.find(d => b?.archive[d]?.level !== 2); if (doc) return `Document ${archiveTitle(doc)} first`;
      if (r.power && b && b.power.stored < r.power) return 'Not enough power';
      return affordable(view, r.inputs) ? '' : 'Missing materials';
    };
    const known = (r: RecipeDef) => !/^(Needs|Document)/.test(why(r));
    const list = [...RECIPES.values()].filter(r => r.station === this.station).sort((a, z) => Number(!!why(a)) - Number(!!why(z)) || Number(known(z)) - Number(known(a)) || a.name.localeCompare(z.name));
    const cur = list.find(r => r.id === this.pick) ?? list[0], sc = this.el.firstElementChild?.scrollTop ?? 0;
    const row = (r: RecipeDef) => { const w = why(r); return h('button', { type: 'button', class: `cr-row${r === cur ? ' on' : ''}${w ? ' off' : ''}`, onclick: () => { this.pick = r.id; } }, itemArt(r.output.id, defs(r.output.id)), h('span', null, h('b', null, r.name), h('small', null, w || 'Ready to make'))); };
    let det: Node = h('p', { class: 'mut' }, this.station === 'hand' ? 'Nothing you can make by hand.' : 'No recipes here.');
    if (cur) {
      const w = why(cur), od = defs(cur.output.id);
      det = h('div', { class: 'cr-det' }, h('i', { class: 'pin' }), h('div', { class: 'cr-h' }, itemArt(cur.output.id, od), h('div', null, h('h2', null, cur.name), h('p', { class: 'mut' }, `Makes ${cur.output.count} ${itemName(cur.output.id)}`))), h('p', null, od?.description ?? ''),
        h('h3', null, 'Materials'), costs(view, cur.inputs), cur.requiresDocs?.length || cur.blueprint ? h('div', null, h('h3', null, 'Knowledge'), h('ul', { class: 'costs' }, cur.blueprint ? h('li', { class: b?.blueprints.includes(cur.blueprint) ? 'ok' : 'no' }, glyph(b?.blueprints.includes(cur.blueprint) ? 'check' : 'lock'), itemName(cur.blueprint)) : null, (cur.requiresDocs ?? []).map(d => h('li', { class: b?.archive[d]?.level === 2 ? 'ok' : 'no' }, glyph(b?.archive[d]?.level === 2 ? 'check' : 'eye'), archiveTitle(d))))) : null,
        h('p', { class: 'mut' }, `Takes ${dur(cur.time)}${cur.power ? `, uses ${cur.power} power` : ''}. ${inHub(view) ? 'Materials come from what you carry and the stash.' : 'Materials come from what you carry.'}`),
        btn(w || (this.station === 'stove' ? 'Cook' : 'Make'), () => this.ctx.send({ t: 'craft', recipe: cur.id }), { class: 'pri', disabled: !!w || !!view.self.action }));
    }
    clear(this.el, h('div', { class: 'cr-list' }, list.map(row)), det); this.el.firstElementChild!.scrollTop = sc;
  }
  hide() { this.sig = ''; }
}
