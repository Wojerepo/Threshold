/** Grid inventory: worn containers on the left, the open container or stash on the right. */
import type { Container, ContainerRef, ItemCategory, ItemDef, ItemStack } from '@threshold/shared';
import { WEIGHT_CAP, WEIGHT_COMFORT, canPlace, canStack, clamp, findSpot, sizeOf, weightOf } from '@threshold/shared';
import type { GameView } from '../contracts.ts';
import { btn, clear, cls, h, show, sty, txt } from './dom.ts';
import { itemArt } from './art.ts';
import { glyph } from './icons.ts';
import { RARITY_LABEL, carried, containerOf, defs, freshInfo, inHub, itemName, keyLabel, kg, stashOf, wear, type Ctx } from './lib.ts';

type From = ContainerRef | 'hands';
interface Drag { uid: string; from: From; s: ItemStack; rot: 0 | 1; gx: number; gy: number; count: number | undefined; ghost: HTMLElement; mark: HTMLElement; x: number; y: number }
type Drop = { kind: 'cell'; ref: ContainerRef; grid: HTMLElement; x: number; y: number; ok: boolean; stack: boolean } | { kind: 'hands' | 'wear'; ok: boolean } | { kind: 'hot'; slot: number; ok: boolean } | { kind: 'out'; ok: boolean } | null;

const CATS: [string, ItemCategory[]][] = [
  ['All', []], ['Food and water', ['food', 'water']], ['Medical', ['medical']], ['Weapons and ammo', ['weapon', 'ammo']], ['Tools and tech', ['tool', 'tech', 'power', 'pack']],
  ['Building', ['component', 'cable', 'furniture', 'blueprint']], ['Research and keys', ['research', 'key']], ['Junk', ['junk']],
];
export function abbreviate(name: string, max: number): string {
  if (name.length <= max) return name;
  const words = name.split(' ');
  for (let i = words.length - 1; i >= 0 && words.join(' ').length > max; i--) words[i] = words[i]![0] + words[i]!.slice(1).replace(/[aeiou]/g, '');
  const s = words.join(' ');
  if (s.length <= max) return s;
  const each = Math.max(2, Math.floor((max - words.length + 1) / words.length));
  return words.map(w => w.slice(0, each)).join(' ').slice(0, max).trim();
}
export const useVerb = (d: ItemDef): string => {
  const u = d.use!;
  if (u.special) return ({ beacon: 'Place beacon', relay: 'Reopen threshold', spray: 'Spray', firesalt: 'Throw', greekfire: 'Throw', chlorine: 'Throw', noise: 'Throw', cake: 'Place', purify: 'Purify water', repair: 'Repair held item', battery: 'Recharge held device', film: 'Load camera', read: 'Read', outlet: 'Install outlet', stove: 'Cook' } as const)[u.special];
  return d.category === 'food' ? 'Eat' : d.category === 'water' ? 'Drink' : 'Use';
};
const canEquip = (d: ItemDef | undefined) => !!d && (!!d.weapon || !!d.device || d.use?.special === 'repair');

/** Rows shown in the item tooltip; shared with other panels. */
export function tooltip(s: { itemId: string; count: number } & Partial<ItemStack>, now: number): HTMLElement {
  const d = defs(s.itemId), rows: [string, string, string?][] = [];
  if (d) {
    rows.push(['Weight', s.count > 1 ? `${kg(d.weight * s.count)} (${kg(d.weight)} each)` : kg(d.weight)]);
    if (!d.carryItem) rows.push(['Size', `${d.gridSize.w} by ${d.gridSize.h}`]);
    const f = s.uid ? freshInfo(s as ItemStack, now) : null, w = s.uid ? wear(s as ItemStack) : null;
    if (f) rows.push(['Freshness', `${f.label}, ${Math.round(f.f * 100)}%`, f.tone]);
    if (w) rows.push([w.kind === 'charge' ? 'Charge' : w.kind === 'film' ? 'Film' : 'Durability', w.label, w.f < 0.2 ? 'bad' : undefined]);
    if (s.ammo !== undefined) rows.push(['Loaded', `${s.ammo}${d.weapon?.mag ? ` of ${d.weapon.mag}` : ''}`]);
    if (s.shots?.length) rows.push(['Footage', `${s.shots.length} undeveloped`]);
    const u = d.use;
    if (u) {
      const e = [u.food && `${u.food > 0 ? '+' : ''}${u.food} food`, u.water && `${u.water > 0 ? '+' : ''}${u.water} water`, u.health && `${u.health > 0 ? '+' : ''}${u.health} health`, u.stamina && `+${u.stamina} stamina`, u.stopsBleed && 'stops bleeding', u.curesSick && 'cures sickness', u.sanity && (u.sanity > 0 ? 'steadies you' : 'unsettles you'), u.sick && 'may make you sick'].filter(Boolean);
      if (e.length) rows.push(['Effect', e.join(', ')]);
    }
    if (d.weapon) rows.push(['Damage', `${d.weapon.damage}, heard at ${d.weapon.noise} m`]);
    if (d.cable) rows.push(['Reach', `${d.cable.length} m`]);
    if (d.fuel) rows.push(['Fuel', `${d.fuel} units`]);
    rows.push(['Appraisal', d.unique ? 'Refused, one of a kind' : d.value ? `${d.value} RC each` : 'Refused']);
    if (d.secure) rows.push(['Secure', 'Fits the secure container']);
  }
  return h('div', { class: 'tip-in' }, h('div', { class: 'tip-h' }, h('b', null, itemName(s.itemId)), h('span', null, d ? `${RARITY_LABEL[d.rarity]} ${d.category}` : 'Legacy')),
    h('p', null, d?.description ?? 'This build does not know this item. It is kept safe and will return if support for it does.'),
    h('dl', null, rows.map(([k, v, t]) => [h('dt', null, k), h('dd', { class: t ? `t-${t}` : undefined }, v)])));
}

export class InventoryPanel {
  readonly el: HTMLElement;
  private view: GameView | null = null; private sig = ''; private drag: Drag | null = null; private pend: { e: PointerEvent; s: ItemStack; from: From; el: HTMLElement } | null = null;
  private cell = 38; private hover: { s: ItemStack; from: From } | null = null; private tick = 0;
  private left = h('div', { class: 'inv-col inv-worn' }); private mid = h('div', { class: 'inv-col inv-packs' }); private right = h('div', { class: 'inv-col inv-open' });
  private wBar = h('b'); private wTxt = h('span'); private wWrap: HTMLElement; private hot = h('div', { class: 'inv-hot' });
  private tip = h('div', { class: 'tip', hidden: true }); private menu = h('div', { class: 'ctx', hidden: true, role: 'menu' });
  private query = ''; private cat = 0; private search: HTMLInputElement; private catSel: HTMLSelectElement; private tools: HTMLElement; private found = h('span', { class: 'mut' }); private rightBody = h('div', { class: 'grid-scroll' }); private rightHead = h('h3');

  constructor(private ctx: Ctx) {
    this.wWrap = h('div', { class: 'wt' }, glyph('weight'), h('div', { class: 'bar wt-bar' }, this.wBar, h('i', { class: 'mark soft', style: `left:${(WEIGHT_COMFORT / WEIGHT_CAP) * 100}%` }), h('i', { class: 'mark hard' })), this.wTxt);
    this.search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search container', oninput: () => { this.query = this.search.value.toLowerCase(); this.filter(); } });
    this.catSel = h('select', { 'aria-label': 'Category', onchange: () => { this.cat = this.catSel.selectedIndex; this.filter(); } }, CATS.map(c => h('option', null, c[0])));
    this.tools = h('div', { class: 'inv-tools' }, this.search, this.catSel, btn('Sort', () => { const r = this.rightRef(); if (r) this.ctx.send({ t: 'sort', ref: r }); }, { class: 'sm' }));
    this.right.append(h('div', { class: 'inv-rh' }, this.rightHead, this.found), this.tools, this.rightBody);
    this.el = h('div', { class: 'inv' }, h('div', { class: 'inv-cols' }, this.left, this.mid, this.right), h('div', { class: 'inv-foot' }, this.hot, this.wWrap), h('div', { class: 'inv-help' }));
    this.el.addEventListener('pointerdown', e => this.down(e));
    this.el.addEventListener('contextmenu', e => { e.preventDefault(); const t = this.tileAt(e.target); if (t) this.openMenu(t.s, t.from, e.clientX, e.clientY); });
    this.el.addEventListener('pointerover', e => { const t = this.tileAt(e.target); this.hover = t; if (t && !this.drag && this.menu.hidden) this.showTip(t.s, e.clientX, e.clientY); else show(this.tip, false); });
    this.el.addEventListener('pointerleave', () => { this.hover = null; show(this.tip, false); });
    this.el.addEventListener('pointermove', e => { if (!this.tip.hidden) this.place(this.tip, e.clientX + 16, e.clientY + 16); });
    this.el.addEventListener('keydown', e => this.keyNav(e));
    window.addEventListener('pointermove', e => this.move(e));
    window.addEventListener('pointerup', e => this.up(e));
    window.addEventListener('pointercancel', () => this.cancelDrag());
    window.addEventListener('blur', () => this.cancelDrag());
    window.addEventListener('pointerdown', e => { if (!this.menu.hidden && !this.menu.contains(e.target as Node)) this.closeMenu(); }, true);
  }
  /** Tooltip, menu and ghost live above everything else. */
  mountOverlay(root: HTMLElement) { root.append(this.tip, this.menu); }
  get dragging() { return !!this.drag; }
  get menuOpen() { return !this.menu.hidden; }
  closeMenu() { show(this.menu, false); }
  hide() { this.cancelDrag(); this.closeMenu(); show(this.tip, false); this.hover = null; this.sig = ''; }

  private rightRef(): ContainerRef | null {
    const v = this.view; if (!v) return null;
    if (v.inv?.openContainer) return v.inv.openContainer.ref;
    return v.self.station === 'stash' ? 'c:stash' : v.self.open;
  }
  update(view: GameView) {
    this.view = view;
    const { inv, self } = view;
    if (!inv) return;
    const ref = this.rightRef(), rc = ref ? containerOf(inv, view, ref) : null, rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;
    const packW = Math.max(5, inv.rig?.w ?? 0, inv.backpack?.w ?? 0), cols = 6 + packW + (ref ? Math.max(5, rc?.w ?? 0) : 0);
    const cell = Math.max(24, Math.min(Math.round(3.8 * rem), Math.floor((innerWidth - 15 * rem) / cols)));
    const sig = [inv.rev, view.base?.rev, ref, rc?.items.length, self.hands?.uid, self.hands?.count, self.hands?.dur?.toFixed(0), self.hands?.ammo, cell, JSON.stringify(this.ctx.settings.keys)].join('|');
    if (sig !== this.sig) { this.sig = sig; this.cell = cell; this.el.style.setProperty('--cell', `${cell}px`); this.build(view, ref, rc); }
    const cap = self.cap || WEIGHT_CAP;
    sty(this.wBar, 'width', `${clamp(self.weight / cap) * 100}%`);
    const st = self.weight >= cap ? 'over' : self.weight > WEIGHT_COMFORT ? 'heavy' : 'ok';
    if (this.wWrap.dataset['st'] !== st) this.wWrap.dataset['st'] = st;
    txt(this.wTxt, `${self.weight.toFixed(1)} of ${cap} kg${st === 'over' ? ', overloaded' : st === 'heavy' ? ', slowed' : ''}`);
    if ((this.tick += view.dt) > 2) { this.tick = 0; this.freshen(); }
    if (this.drag) this.paint();
  }
  private build(view: GameView, ref: ContainerRef | null, rc: Container | null) {
    const inv = view.inv!, self = view.self, sc = this.rightBody.scrollTop;
    const wornSlot = (kind: 'rig' | 'backpack', id: string | null) => h('div', { class: 'eq', 'data-slot': kind }, id ? itemArt(id, defs(id)) : glyph(kind, 'ico ghost'), h('span', null, h('small', null, kind === 'rig' ? 'Rig' : 'Backpack'), id ? itemName(id) : 'None worn'));
    const hands = self.hands ? this.tile(self.hands, 'hands', true) : null;
    clear(this.left,
      h('h3', null, 'Hands'), h('div', { class: 'eq eq-hands', 'data-slot': 'hands' }, self.carrying ? h('span', { class: 'eq-c' }, itemArt(self.carrying.itemId, defs(self.carrying.itemId)), ` Carrying ${itemName(self.carrying.itemId)}`) : hands ?? h('span', { class: 'mut' }, 'Empty. Drag an item here to hold it')),
      wornSlot('rig', inv.rigItem), wornSlot('backpack', inv.packItem),
      this.section('Pockets', 'pockets', inv.pockets), this.section('Secure container', 'secure', inv.secure, 'Kept when you die'));
    clear(this.mid, inv.rig ? this.section('Rig', 'rig', inv.rig) : null, inv.backpack ? this.section('Backpack', 'backpack', inv.backpack) : null,
      !inv.rig && !inv.backpack ? h('p', { class: 'mut empty' }, 'No rig or backpack. Wear one to carry more') : null);
    show(this.right, !!ref);
    if (ref) {
      const title = view.inv?.openContainer?.title ?? (ref === 'c:stash' ? 'Stash' : 'Container'); txt(this.rightHead, title.charAt(0).toUpperCase() + title.slice(1));
      show(this.tools, ref.startsWith('c:'));
      clear(this.rightBody, rc ? this.grid(ref, rc) : h('p', { class: 'mut' }, 'Opening'));
      this.rightBody.scrollTop = sc;
    }
    clear(this.hot, inv.hotbar.concat(Array(Math.max(0, 6 - inv.hotbar.length)).fill(null)).slice(0, 6).map((uid, i) => {
      const it = uid ? carried(view).find(c => c.s.uid === uid)?.s : undefined;
      return h('button', { type: 'button', class: 'hs', 'data-hot': i, title: it ? `${itemName(it.itemId)}. Click to clear` : 'Drag an item here', onclick: () => { if (it) this.ctx.send({ t: 'hotbar', slot: i, uid: null }); } }, h('span', { class: 'hs-k' }, keyLabel(this.ctx.settings.keys[`slot${i + 1}`])), it ? itemArt(it.itemId, defs(it.itemId)) : null);
    }));
    clear(this.el.lastElementChild!, ...([['Shift-click', 'quick move'], ['Alt-drag', 'half stack'], [keyLabel(this.ctx.settings.keys['rotate']), 'rotate'], ['Right-click', 'options'], ['Drag outside', 'drop']] as const).map(([k, t]) => h('span', null, h('kbd', null, k), ` ${t}`)));
    this.filter();
    if (this.drag) { // the container changed under the cursor: keep dragging if the item still exists
      const f = this.find(this.drag.uid);
      if (!f) this.cancelDrag(); else { this.drag.s = f.s; this.drag.from = f.from; }
    }
    if (this.hover && !this.find(this.hover.s.uid)) { this.hover = null; show(this.tip, false); }
  }
  private section(title: string, ref: ContainerRef, c: Container, note?: string) {
    return h('section', null, h('h3', null, title, note ? h('small', null, note) : null, c.items.length > 1 ? btn('Sort', () => this.ctx.send({ t: 'sort', ref }), { class: 'link' }) : null), this.grid(ref, c));
  }
  private grid(ref: ContainerRef, c: Container) {
    return h('div', { class: `grid${c.secure ? ' secure' : ''}`, 'data-ref': ref, style: `width:${c.w * this.cell + 1}px;height:${c.h * this.cell + 1}px` }, c.items.map(s => this.tile(s, ref)));
  }
  private tile(s: ItemStack, from: From, free = false) {
    const d = defs(s.itemId), sz = sizeOf(d, free ? 0 : s.rot), C = this.cell, w = wear(s), f = this.view ? freshInfo(s, this.view.t) : null;
    const pos = free ? `width:${sz.w * C - 1}px;height:${sz.h * C - 1}px` : `left:${s.x * C + 1}px;top:${s.y * C + 1}px;width:${sz.w * C - 1}px;height:${sz.h * C - 1}px`;
    const big = Math.min(sz.w, sz.h), ch = Math.floor((sz.w * C - 6) / (C * 0.135));
    return h('button', { type: 'button', class: `tile cat-${d?.category ?? 'legacy'}${free ? ' free' : ''}`, style: pos, 'data-uid': s.uid, 'data-from': from, 'aria-label': `${itemName(s.itemId)}${s.count > 1 ? `, ${s.count}` : ''}` },
      f ? h('i', { class: `fresh t-${f.tone}`, style: `--f:${f.f.toFixed(2)}` }) : null,
      h('span', { class: 'tile-i', style: `width:${Math.round(C * (big > 1 ? 1.25 : 0.58))}px` }, itemArt(s.itemId, d)),
      h('span', { class: 'tile-n' }, d ? abbreviate(d.name, ch) : 'Legacy'),
      s.count > 1 ? h('span', { class: 'tile-c' }, s.count) : s.ammo !== undefined ? h('span', { class: 'tile-c' }, `${s.ammo}/${d?.weapon?.mag ?? '?'}`) : null,
      w ? h('i', { class: `dur${w.f < 0.2 ? ' low' : ''}`, style: `--f:${clamp(w.f).toFixed(2)}` }) : null, s.shots?.length ? h('span', { class: 'tile-s' }, glyph('eye')) : null);
  }
  private freshen() {
    if (!this.view) return;
    for (const el of this.el.querySelectorAll<HTMLElement>('.tile .fresh')) {
      const it = this.find(el.parentElement!.dataset['uid']!), f = it && freshInfo(it.s, this.view.t);
      if (f) { sty(el, '--f', f.f.toFixed(2)); if (el.className !== `fresh t-${f.tone}`) el.className = `fresh t-${f.tone}`; }
    }
  }
  private filter() {
    const cats = CATS[this.cat]![1]; let n = 0, all = 0;
    for (const el of this.rightBody.querySelectorAll<HTMLElement>('.tile')) {
      const it = this.find(el.dataset['uid']!), d = it && defs(it.s.itemId);
      const ok = (!this.query || (d?.name ?? it?.s.itemId ?? '').toLowerCase().includes(this.query)) && (!cats.length || (!!d && cats.includes(d.category)));
      el.classList.toggle('dim', !ok); all++; if (ok) n++;
    }
    txt(this.found, this.query || this.cat ? `${n} of ${all} match` : `${all} ${all === 1 ? 'item' : 'items'}`);
  }

  private all(): { s: ItemStack; from: From }[] {
    const v = this.view; if (!v?.inv) return [];
    const out: { s: ItemStack; from: From }[] = carried(v).map(c => ({ s: c.s, from: c.ref })), ref = this.rightRef(), rc = ref && containerOf(v.inv, v, ref);
    if (ref && rc) for (const s of rc.items) out.push({ s, from: ref });
    return out;
  }
  private find(uid: string) { return this.all().find(x => x.s.uid === uid) ?? null; }
  private tileAt(t: EventTarget | null) { const el = (t as Element | null)?.closest?.<HTMLElement>('.tile'); return el ? this.find(el.dataset['uid']!) : null; }

  // --- pointer
  private down(e: PointerEvent) {
    if (e.button !== 0) return;
    const el = (e.target as Element).closest<HTMLElement>('.tile'), it = el && this.find(el.dataset['uid']!);
    if (!el || !it) return;
    this.pend = { e, s: it.s, from: it.from, el };
  }
  private move(e: PointerEvent) {
    if (this.pend && !this.drag && Math.hypot(e.clientX - this.pend.e.clientX, e.clientY - this.pend.e.clientY) > 4) {
      const { s, from, el, e: d0 } = this.pend, r = el.getBoundingClientRect(), half = d0.altKey && s.count > 1 ? Math.ceil(s.count / 2) : undefined;
      const ghost = h('div', { class: 'ghost' }), rot = from === 'hands' ? 0 : s.rot;
      this.drag = { uid: s.uid, from, s, rot, gx: (d0.clientX - r.left) / this.cell, gy: (d0.clientY - r.top) / this.cell, count: half, ghost, mark: h('div', { class: 'mark-cells' }), x: e.clientX, y: e.clientY };
      this.tip.parentElement?.append(ghost); show(this.tip, false); this.closeMenu(); cls(this.el, 'dragging', true); this.drawGhost();
    }
    if (this.drag) { this.drag.x = e.clientX; this.drag.y = e.clientY; this.paint(); }
  }
  private drawGhost() {
    const g = this.drag!, sz = sizeOf(defs(g.s.itemId), g.rot);
    clear(g.ghost, itemArt(g.s.itemId, defs(g.s.itemId)), (g.count ?? g.s.count) > 1 ? h('span', { class: 'tile-c' }, g.count ?? g.s.count) : null, h('span', { class: 'ghost-t' }));
    g.ghost.style.width = `${sz.w * this.cell}px`; g.ghost.style.height = `${sz.h * this.cell}px`;
  }
  rotate(): boolean {
    const g = this.drag; if (!g) return false;
    if (defs(g.s.itemId)?.rotatable) { g.rot = g.rot ? 0 : 1; [g.gx, g.gy] = [g.gy, g.gx]; this.drawGhost(); this.paint(); }
    return true;
  }
  private target(): Drop {
    const g = this.drag!, v = this.view!, d = defs(g.s.itemId);
    const el = document.elementFromPoint(g.x, g.y);
    if (!el || !this.el.contains(el)) return el?.closest('.shell-win') ? null : { kind: 'out', ok: this.reach(g.from) };
    const hot = el.closest<HTMLElement>('[data-hot]'); if (hot) return { kind: 'hot', slot: Number(hot.dataset['hot']), ok: !d?.carryItem && !/^(c|loot):/.test(g.from) };
    const slot = el.closest<HTMLElement>('[data-slot]')?.dataset['slot'];
    if (slot === 'hands') return { kind: 'hands', ok: canEquip(d) && g.from !== 'hands' };
    if (slot) return { kind: 'wear', ok: d?.pack?.slot === slot };
    const grid = el.closest<HTMLElement>('.grid'); if (!grid || !v.inv) return null;
    const ref = grid.dataset['ref'] as ContainerRef, c = containerOf(v.inv, v, ref); if (!c) return null;
    const r = grid.getBoundingClientRect(), px = (g.x - r.left) / this.cell, py = (g.y - r.top) / this.cell;
    const over = c.items.find(i => { const s = sizeOf(defs(i.itemId), i.rot); return px >= i.x && px < i.x + s.w && py >= i.y && py < i.y + s.h; });
    if (over && canStack(over, g.s, d)) return { kind: 'cell', ref, grid, x: over.x, y: over.y, ok: true, stack: true };
    const x = Math.round(px - g.gx), y = Math.round(py - g.gy);
    return { kind: 'cell', ref, grid, x, y, ok: canPlace(c, defs, g.s.itemId, x, y, g.rot, g.count ? undefined : g.s.uid), stack: false };
  }
  private paint() {
    const g = this.drag; if (!g) return;
    sty(g.ghost, 'transform', `translate(${g.x - g.gx * this.cell}px, ${g.y - g.gy * this.cell}px)`);
    const t = this.target(), note = g.ghost.lastElementChild!;
    for (const el of this.el.querySelectorAll('.eq.over, .hs.over')) el.classList.remove('over', 'no');
    if (t?.kind === 'cell') {
      const sz = sizeOf(defs(g.s.itemId), g.rot);
      if (g.mark.parentElement !== t.grid) t.grid.append(g.mark);
      cls(g.mark, 'ok', t.ok); cls(g.mark, 'no', !t.ok);
      g.mark.style.cssText = `left:${t.x * this.cell}px;top:${t.y * this.cell}px;width:${sz.w * this.cell + 1}px;height:${sz.h * this.cell + 1}px`;
      txt(note, t.stack ? 'Stack' : t.ok ? '' : 'No room');
    } else {
      g.mark.remove();
      const el = t && t.kind !== 'out' ? document.elementFromPoint(g.x, g.y)?.closest('[data-hot],[data-slot]') : null;
      if (el) el.classList.add('over', ...(t!.ok ? [] : ['no']));
      txt(note, t?.kind === 'out' ? (t.ok ? 'Drop' : 'Take it first') : t && !t.ok ? 'Does not go here' : '');
    }
  }
  private up(e: PointerEvent) {
    const p = this.pend; this.pend = null;
    if (!this.drag) { if (p && (e.shiftKey || e.ctrlKey || e.metaKey)) this.quick(p.s, p.from); return; }
    const g = this.drag, t = this.target(), { uid, from, count } = g;
    if (t?.ok) {
      if (t.kind === 'cell') { const same = t.ref === from && t.x === g.s.x && t.y === g.s.y && g.rot === g.s.rot && !count; if (!same) this.ctx.send({ t: 'move', from, uid, to: t.ref, x: t.x, y: t.y, rot: g.rot, ...(count ? { count } : {}) }); }
      else if (t.kind === 'hot') this.ctx.send({ t: 'hotbar', slot: t.slot, uid });
      else if (t.kind === 'out') this.ctx.send({ t: 'drop', uid, ...(count ? { count } : {}) });
      else this.ctx.send({ t: 'equip', uid });
    }
    this.cancelDrag();
  }
  cancelDrag() {
    this.pend = null; const g = this.drag; if (!g) return;
    g.ghost.remove(); g.mark.remove(); this.drag = null; cls(this.el, 'dragging', false);
    for (const el of this.el.querySelectorAll('.over')) el.classList.remove('over', 'no');
  }
  /** Send a stack to the other side: worn containers <-> the open container, or between worn containers when nothing is open. */
  private quick(s: ItemStack, from: From) {
    const v = this.view!, inv = v.inv!, open = this.rightRef(), d = defs(s.itemId);
    const order: ContainerRef[] = open && from !== open ? [open] : from === 'backpack' ? ['rig', 'pockets', 'secure'] : from === 'pockets' || from === 'rig' ? ['backpack', from === 'rig' ? 'pockets' : 'rig', 'secure'] : ['backpack', 'rig', 'pockets'];
    for (const ref of order) {
      const c = containerOf(inv, v, ref); if (!c) continue;
      if (c.items.some(i => canStack(i, s, d)) || findSpot(c, defs, s.itemId)) { this.ctx.send({ t: 'move', from, uid: s.uid, to: ref }); return; }
    }
    this.ctx.toast('No room for that', 'warn');
  }

  // --- context menu, tooltip, keys
  /** The host acts on carried items, and on hub storage while in the hub. */
  private reach(from: From) { return !/^(c|loot):/.test(from) || (from.startsWith('c:') && !!this.view && inHub(this.view)); }
  private openMenu(s: ItemStack, from: From, x: number, y: number) {
    const d = defs(s.itemId), v = this.view!, mine = this.reach(from), items: Node[] = [];
    const add = (label: string, fn: () => void, disabled = false) => items.push(h('button', { type: 'button', role: 'menuitem', disabled, onclick: () => { this.closeMenu(); fn(); } }, label));
    if (d?.use && !d.device) add(useVerb(d), () => this.ctx.send({ t: 'use', uid: s.uid }), !mine);
    if (d?.device && ['radio', 'flashlight', 'lantern'].includes(d.device.kind)) add(d.device.kind === 'radio' ? (s.on ? 'Switch radio off' : 'Switch radio on') : v.self.light ? 'Switch light off' : 'Switch light on', () => this.ctx.send({ t: 'use', uid: s.uid }), !mine);
    if (d?.pack) add('Wear', () => this.ctx.send({ t: 'equip', uid: s.uid }));
    else if (from === 'hands') add('Put away', () => this.ctx.send({ t: 'unequip' }));
    else if (canEquip(d)) add('Hold', () => this.ctx.send({ t: 'equip', uid: s.uid }), !mine);
    add(from === this.rightRef() ? 'Take' : this.rightRef() ? 'Move across' : mine ? 'Move to another container' : 'Take', () => this.quick(s, from));
    if (s.count > 1) add(`Split off ${Math.floor(s.count / 2)}`, () => {
      const c = from === 'hands' ? null : containerOf(v.inv!, v, from), spot = c && findSpot(c, defs, s.itemId);
      if (c && spot && from !== 'hands') this.ctx.send({ t: 'move', from, uid: s.uid, to: from, ...spot, count: Math.floor(s.count / 2) }); else this.ctx.toast('No room to split', 'warn');
    });
    if (v.self.station === 'terminal') add(d?.unique ? 'Terminal refuses this' : 'Submit to terminal', () => this.ctx.send({ t: 'terminal', op: 'submit', uids: [s.uid] }), !d?.value || !!d.unique);
    if (!/^(c|loot):/.test(from) && !d?.pack) items.push(h('div', { class: 'ctx-hot' }, h('span', null, 'Hotbar'), Array.from({ length: 6 }, (_, i) => h('button', { type: 'button', role: 'menuitem', 'aria-label': `Assign to slot ${i + 1}`, class: v.inv!.hotbar[i] === s.uid ? 'on' : '', onclick: () => { this.closeMenu(); this.ctx.send({ t: 'hotbar', slot: i, uid: v.inv!.hotbar[i] === s.uid ? null : s.uid }); } }, i + 1))));
    if (mine) { if (s.count > 1) add('Drop one', () => this.ctx.send({ t: 'drop', uid: s.uid, count: 1 })); add(s.count > 1 ? 'Drop all' : 'Drop', () => this.ctx.send({ t: 'drop', uid: s.uid })); }
    clear(this.menu, h('div', { class: 'ctx-h' }, itemName(s.itemId)), items);
    show(this.tip, false); show(this.menu, true); this.place(this.menu, x, y);
    this.menu.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }
  private showTip(s: ItemStack, x: number, y: number) { clear(this.tip, tooltip(s, this.view!.t)); show(this.tip, true); this.place(this.tip, x + 16, y + 16); }
  private place(el: HTMLElement, x: number, y: number) {
    el.style.left = `${Math.max(4, Math.min(x, innerWidth - el.offsetWidth - 8))}px`; el.style.top = `${Math.max(4, Math.min(y, innerHeight - el.offsetHeight - 8))}px`;
  }
  /** Hotbar digits and the drop key act on the hovered or focused item. */
  itemAction(name: string): boolean {
    const f = document.activeElement?.closest?.<HTMLElement>('.tile'), it = this.hover ?? (f && this.el.contains(f) ? this.find(f.dataset['uid']!) : null);
    if (!it || /^(c|loot):/.test(it.from)) return false;
    if (/^slot[1-6]$/.test(name)) { this.ctx.send({ t: 'hotbar', slot: Number(name[4]) - 1, uid: it.s.uid }); return true; }
    if (name === 'drop') { this.ctx.send({ t: 'drop', uid: it.s.uid }); return true; }
    return false;
  }
  private keyNav(e: KeyboardEvent) {
    const cur = (e.target as Element).closest?.<HTMLElement>('.tile'); if (!cur) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); const it = this.find(cur.dataset['uid']!), r = cur.getBoundingClientRect(); if (!it) return;
      if (e.shiftKey) this.quick(it.s, it.from); else this.openMenu(it.s, it.from, r.right, r.top); return;
    }
    const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]; if (!dir) return;
    e.preventDefault(); e.stopPropagation();
    const mid = (el: Element) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] as const; }, [cx, cy] = mid(cur);
    let best: HTMLElement | null = null, bd = Infinity;
    for (const el of this.el.querySelectorAll<HTMLElement>('.tile')) { const [x, y] = mid(el), a = (x - cx) * dir[0] + (y - cy) * dir[1], b = Math.abs((x - cx) * dir[1]) + Math.abs((y - cy) * dir[0]); if (el !== cur && a > 4 && a + b * 2 < bd) { bd = a + b * 2; best = el; } }
    best?.focus();
  }
}
/** Total weight of the stash, for the base panel. */
export const stashWeight = (v: GameView) => { const c = stashOf(v); return c ? weightOf(c, defs) : 0; };
