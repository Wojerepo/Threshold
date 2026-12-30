/** Grid inventory: worn containers on the left, the open container or stash on the right. */
import type { Container, ContainerRef, ItemCategory, ItemDef, ItemStack, Look, WearSlot } from '@threshold/shared';
import { WEIGHT_CAP, WEIGHT_COMFORT, canPlace, canStack, clamp, findSpot, sizeOf, weightOf } from '@threshold/shared';
import type { GameView, UIDeps } from '../contracts.ts';
import { btn, clear, cls, h, show, sty, svg, txt, type Child } from './dom.ts';
import { figure, itemArt } from './art.ts';
import { STATS, delta, gearRows, loadPenalty, wearStats, wornWith, type Worn } from './gear.ts';
import { slider } from './settings.ts';
import { glyph } from './icons.ts';
import { RARITY_LABEL, archiveTitle, carried, containerOf, defs, floorName, freshInfo, inHub, itemName, keyLabel, kg, stashOf, wear, type Ctx } from './lib.ts';

type From = ContainerRef | 'hands' | `worn:${string}`;
const away = (f: From) => /^(c|loot|worn):/.test(f);
interface Drag { uid: string; from: From; s: ItemStack; rot: 0 | 1; gx: number; gy: number; count: number | undefined; ghost: HTMLElement; mark: HTMLElement; x: number; y: number }
type Drop = { kind: 'cell'; ref: ContainerRef; grid: HTMLElement; x: number; y: number; ok: boolean; stack: boolean } | { kind: 'hands' | 'wear'; ok: boolean; why?: string } | { kind: 'hot'; slot: number; ok: boolean } | { kind: 'out'; ok: boolean } | null;

export const CATS: [string, ItemCategory[]][] = [
  ['All', []], ['Food and water', ['food', 'water']], ['Medical', ['medical']], ['Weapons and ammo', ['weapon', 'ammo']], ['Gear and packs', ['gear', 'pack']], ['Tools and tech', ['tool', 'tech', 'power']],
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
  if (u.special) return ({ glow: 'Drop one', cutkey: 'Hold on to it', chalk: 'Draw arrow', extender: 'Plant here', rope: 'Pay out / tie off', beacon: 'Place beacon', relay: 'Reopen threshold', spray: 'Spray', firesalt: 'Throw', greekfire: 'Throw', chlorine: 'Throw', noise: 'Throw', cake: 'Place', purify: 'Purify water', repair: 'Repair held item', battery: 'Recharge held device', film: 'Load camera', read: 'Read', outlet: 'Install outlet', stove: 'Cook', filter: 'Fit new filter' } as const)[u.special];
  return d.category === 'food' ? 'Eat' : d.category === 'water' ? 'Drink' : 'Use';
};
const canEquip = (d: ItemDef | undefined) => !!d && (!!d.weapon || !!d.device || !!d.cable || d.use?.special === 'repair');

/** Item facts for the tooltip and, with more detail, the inspect window. */
export function tooltip(s: { itemId: string; count: number } & Partial<ItemStack>, now: number, worn: Worn = {}, full = false): HTMLElement {
  const d = defs(s.itemId), rows: [string, Child, string?][] = [];
  if (d) {
    rows.push(['Weight', s.count > 1 ? `${kg(d.weight * s.count)} (${kg(d.weight)} each)` : kg(d.weight)]);
    if (full && !d.carryItem) rows.push(['Size', `${d.gridSize.w} by ${d.gridSize.h}`]);
    const f = s.uid ? freshInfo(s as ItemStack, now) : null, w = s.uid ? wear(s as ItemStack) : null;
    if (f) rows.push(['Freshness', `${f.label}, ${Math.round(f.f * 100)}%`, f.tone]);
    if (w) rows.push([{ charge: 'Charge', film: 'Film', filter: 'Filter', durability: 'Durability' }[w.kind], w.label, w.f < 0.2 ? 'bad' : undefined]);
    if (s.shots?.length) rows.push(['Footage', `${s.shots.length} undeveloped`]);
    const u = d.use;
    if (u) {
      const e = [u.food && `${u.food > 0 ? '+' : ''}${u.food} food`, u.water && `${u.water > 0 ? '+' : ''}${u.water} water`, u.health && `${u.health > 0 ? '+' : ''}${u.health} health`, u.stamina && `${u.stamina > 0 ? '+' : ''}${u.stamina} stamina`, u.stopsBleed && 'stops bleeding', u.curesSick && 'cures sickness', u.sanity && (u.sanity > 0 ? 'steadies you' : 'unsettles you'), u.sick && 'may make you sick'].filter(Boolean);
      if (e.length) rows.push(['Effect', e.join(', ')]);
    }
    for (const [k, v] of gearRows(s as ItemStack, worn)) rows.push([k, v]);
    if (d.pack) rows.push(['Holds', `${d.pack.w} by ${d.pack.h}`]);
    if (d.weapon) rows.push(['Damage', `${d.weapon.damage}, heard at ${d.weapon.noise} m`]);
    if (full && d.weapon) { if (d.weapon.mag) rows.push(['Holds', `${d.weapon.mag}, ${itemName(d.weapon.ammo!).toLowerCase()}`]); rows.push(['Damage', d.weapon.pellets ? `${d.weapon.pellets} x ${d.weapon.damage}` : String(d.weapon.damage)], ['Pace', `${(1 / d.weapon.cooldown).toFixed(1)} a second`]); rows.push(['Reach', `${d.weapon.reach} m`]); if (d.weapon.pry) rows.push(['Opens', 'Locked doors and containers']); if (d.weapon.breach) rows.push(['Breaks', 'Barricades']); if (d.weapon.ammo) rows.push(['Takes', itemName(d.weapon.ammo)]); }
    if (d.cable) rows.push(['Reach', `${d.cable.length} m`]);
    if (d.fuel) rows.push(['Fuel', `${d.fuel} units`]);
    rows.push(['Appraisal', d.unique ? 'Refused, one of a kind' : d.value ? `${d.value} RC each` : 'Refused']);
    if (full && d.salvage) rows.push(['Salvage', Object.entries(d.salvage).map(([id, n]) => `${n} ${itemName(id)}`).join(', ')]);
    if (full && d.sourceFloors.length) rows.push(['Found on', d.sourceFloors.length > 9 ? 'Most levels' : d.sourceFloors.map(x => floorName(x)).join(', ')]);
    if (full && s.shots?.length) rows.push(['On film', s.shots.slice(0, 6).map(x => archiveTitle(x.subject)).join(', ')]);
  }
  return h('div', { class: 'tip-in' }, h('div', { class: 'tip-h' }, h('b', null, itemName(s.itemId)), h('span', null, d ? `${RARITY_LABEL[d.rarity]} ${d.category}` : 'Legacy')),
    h('p', null, d?.description ?? 'This build does not know this item. It is kept safe and will return if support for it does.'),
    h('dl', null, rows.map(([k, v, t]) => [h('dt', null, k), h('dd', { class: t ? `t-${t}` : undefined }, v)])));
}
type WornKey = WearSlot | 'rig' | 'backpack';
/** Slots around the figure: column, then where the leader line lands on the body (percent of the figure). */
const BODY: { key: WornKey | 'hand'; col: 0 | 1; x: number; y: number; name: string }[] = [
  { key: 'headwear', col: 0, x: 46, y: 9, name: 'Headwear' }, { key: 'head', col: 0, x: 44, y: 21, name: 'Respirator' }, { key: 'rig', col: 0, x: 40, y: 42, name: 'Rig' }, { key: 'hands', col: 0, x: 18, y: 62, name: 'Gloves' }, { key: 'accessory1', col: 0, x: 38, y: 54, name: 'Accessory' },
  { key: 'body', col: 1, x: 62, y: 38, name: 'Body suit' }, { key: 'backpack', col: 1, x: 66, y: 30, name: 'Backpack' }, { key: 'hand', col: 1, x: 82, y: 62, name: 'In hand' }, { key: 'accessory2', col: 1, x: 60, y: 54, name: 'Accessory' }, { key: 'feet', col: 1, x: 60, y: 92, name: 'Boots' },
];

export class InventoryPanel {
  readonly el: HTMLElement;
  private view: GameView | null = null; private sig = ''; private drag: Drag | null = null; private pend: { e: PointerEvent; s: ItemStack; from: From; el: HTMLElement } | null = null;
  private cell = 38; private hover: { s: ItemStack; from: From } | null = null; private tick = 0;
  private packs = h('div', { class: 'inv-col inv-packs' });
  private sum = h('div', { class: 'eq-sum' }); private map: HTMLElement; private cols = [h('div', { class: 'eq-col' }), h('div', { class: 'eq-col' })]; private fig = h('div', { class: 'fig' }); private lines = h('div', { class: 'eq-lines' }); private canvas = h('canvas', { 'aria-label': 'Your character. Drag to turn' });
  private preview: ReturnType<NonNullable<UIDeps['createPreview']>> | null = null; private tried = false; private lookSig = ''; private wardrobe = false; private wardBox = h('div', { class: 'ward', hidden: true }); private wardBtn: HTMLButtonElement; private inspect = h('div', { class: 'insp', hidden: true, role: 'dialog', 'aria-label': 'Inspect item' }); private right = h('div', { class: 'inv-col inv-open' });
  private wBar = h('b'); private wTxt = h('span'); private wWrap: HTMLElement; private hot = h('div', { class: 'inv-hot' });
  private tip = h('div', { class: 'tip', hidden: true }); private menu = h('div', { class: 'ctx', hidden: true, role: 'menu' });
  private query = ''; private cat = 0; private search: HTMLInputElement; private catSel: HTMLSelectElement; private tools: HTMLElement; private found = h('span', { class: 'mut' }); private rightBody = h('div', { class: 'grid-scroll' }); private rightHead = h('h3');

  constructor(private ctx: Ctx) {
    this.wWrap = h('div', { class: 'wt' }, glyph('weight'), h('div', { class: 'bar wt-bar' }, this.wBar, h('i', { class: 'mark soft', style: `left:${(WEIGHT_COMFORT / WEIGHT_CAP) * 100}%` }), h('i', { class: 'mark hard' })), this.wTxt);
    this.search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search container', oninput: () => { this.query = this.search.value.toLowerCase(); this.filter(); } });
    this.catSel = h('select', { 'aria-label': 'Category', onchange: () => { this.cat = this.catSel.selectedIndex; this.filter(); } }, CATS.map(c => h('option', null, c[0])));
    this.tools = h('div', { class: 'inv-tools' }, this.search, this.catSel, btn('Sort', () => { const r = this.rightRef(); if (r) this.ctx.send({ t: 'sort', ref: r }); }, { class: 'sm' }));
    this.right.append(h('div', { class: 'inv-rh' }, this.rightHead, this.found), this.tools, this.rightBody);
    this.wardBtn = btn('Wardrobe', () => { this.wardrobe = !this.wardrobe; this.drawWardrobe(); }, { class: 'sm' });
    this.map = h('div', { class: 'eq-map' }, this.lines, this.cols[0], h('div', { class: 'eq-fig' }, this.fig, this.wardBtn, this.wardBox), this.cols[1]);
    this.el = h('div', { class: 'inv' }, h('div', { class: 'inv-cols' }, h('div', { class: 'equip' }, this.sum, this.map), this.packs, this.right), h('div', { class: 'inv-foot' }, this.hot, this.wWrap, h('div', { class: 'dropzone', 'data-drop': true }, glyph('down'), 'Drop on the ground')), h('div', { class: 'inv-help' }));
    let turn: number | null = null;
    this.canvas.addEventListener('pointerdown', e => { turn = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', e => { if (turn !== null) { this.preview?.rotate((e.clientX - turn) * 0.012); turn = e.clientX; } });
    for (const n of ['pointerup', 'pointercancel']) this.canvas.addEventListener(n, () => { turn = null; });
    this.el.addEventListener('dblclick', e => { const t = this.tileAt(e.target), d = t && defs(t.s.itemId); if (!t || !d) return; if (t.from.startsWith('worn:')) this.takeOff(t.from.slice(5) as WornKey); else if ((d.wear || d.pack) && this.reach(t.from)) this.ctx.send({ t: 'equip', uid: t.s.uid }); });
    this.el.addEventListener('auxclick', e => { const t = this.tileAt(e.target); if (e.button === 1 && t) { e.preventDefault(); this.openInspect(t.s, e.clientX, e.clientY); } });
    this.el.addEventListener('pointerdown', e => this.down(e));
    this.el.addEventListener('contextmenu', e => { e.preventDefault(); const t = this.tileAt(e.target); if (t) this.openMenu(t.s, t.from, e.clientX, e.clientY); });
    this.el.addEventListener('pointerover', e => { const t = this.tileAt(e.target); this.hover = t; if (t && !this.drag && this.menu.hidden) this.showTip(t.s, e.clientX, e.clientY); else show(this.tip, false); this.drawSum(t?.s); });
    this.el.addEventListener('pointerleave', () => { this.hover = null; show(this.tip, false); this.drawSum(); });
    this.el.addEventListener('pointermove', e => { if (!this.tip.hidden) this.place(this.tip, e.clientX + 16, e.clientY + 16); });
    this.el.addEventListener('keydown', e => this.keyNav(e));
    window.addEventListener('pointermove', e => this.move(e));
    window.addEventListener('pointerup', e => this.up(e));
    window.addEventListener('pointercancel', () => this.cancelDrag());
    window.addEventListener('blur', () => this.cancelDrag());
    window.addEventListener('pointerdown', e => { if (!this.menu.hidden && !this.menu.contains(e.target as Node)) this.closeMenu(); }, true);
  }
  /** Tooltip, menu and ghost live above everything else. */
  mountOverlay(root: HTMLElement) { root.append(this.inspect, this.tip, this.menu); }
  /** Free the preview when the player leaves the game. */
  dispose() { this.preview?.dispose(); this.preview = null; this.tried = false; this.lookSig = ''; }
  redraw() { this.sig = ''; }
  get dragging() { return !!this.drag; }
  get menuOpen() { return !this.menu.hidden; }
  closeMenu() { show(this.menu, false); }
  hide() { this.cancelDrag(); this.closeMenu(); show(this.tip, false); show(this.inspect, false); this.wardrobe = false; show(this.wardBox, false); this.hover = null; this.sig = ''; }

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
    const packW = Math.max(5, inv.rig?.w ?? 0, inv.backpack?.w ?? 0), cols = packW + (ref ? Math.max(5, rc?.w ?? 0) : 0);
    const cell = Math.max(26, Math.min(Math.round(4.4 * rem), Math.floor((innerWidth - 68 * rem) / cols)));
    const sig = [innerWidth, innerHeight, inv.rev, view.base?.rev, ref, rc?.items.length, self.hands?.uid, self.hands?.count, self.hands?.dur?.toFixed(0), self.hands?.ammo, cell, JSON.stringify(this.ctx.settings.keys)].join('|');
    if (sig !== this.sig) { this.sig = sig; this.cell = cell; this.el.style.setProperty('--cell', `${cell}px`); this.build(view, ref, rc); }
    const cap = self.cap || WEIGHT_CAP;
    sty(this.wBar, 'width', `${clamp(self.weight / cap) * 100}%`);
    const st = self.weight >= cap ? 'over' : self.weight > WEIGHT_COMFORT ? 'heavy' : 'ok';
    if (this.wWrap.dataset['st'] !== st) this.wWrap.dataset['st'] = st;
    txt(this.wTxt, `${self.weight.toFixed(1)} of ${cap} kg${st === 'over' ? ', overloaded' : st === 'heavy' ? ', getting heavy' : ''}`);
    if ((this.tick += view.dt) > 2) { this.tick = 0; this.freshen(); }
    if (this.drag) this.paint();
    this.drawFigure(view);
  }
  private build(view: GameView, ref: ContainerRef | null, rc: Container | null) {
    const inv = view.inv!, self = view.self, sc = this.rightBody.scrollTop;
    for (const col of [0, 1] as const) clear(this.cols[col]!, BODY.filter(b => b.col === col).map(b => this.slot(b.key, b.name)));
    this.drawSum(this.hover?.s); show(this.wardBtn, inHub(view)); if (!inHub(view)) { this.wardrobe = false; show(this.wardBox, false); }
    clear(this.packs, self.carrying ? h('p', { class: 'carrying' }, `Both hands on the ${itemName(self.carrying.itemId)}`) : null, this.section('Pockets', 'pockets', inv.pockets), inv.rig ? this.section('Rig', 'rig', inv.rig) : null, inv.backpack ? this.section('Backpack', 'backpack', inv.backpack) : null,
      this.section('Secure container', 'secure', inv.secure, 'Kept when you die. Takes anything that fits'), !inv.rig && !inv.backpack ? h('p', { class: 'mut' }, 'No rig or backpack. Wear one to carry more') : null);
    requestAnimationFrame(() => this.drawLines());
    show(this.right, !!ref); this.right.dataset['kind'] = ref === 'c:stash' ? 'trunk' : ref?.startsWith('loot:') ? 'bin' : 'shelf';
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
    clear(this.el.lastElementChild!, ...([['Shift-click', 'quick move'], ['Alt-drag', 'half stack'], [keyLabel(this.ctx.settings.keys['rotate']), 'rotate'], ['Double-click', 'wear or take off'], ['Right-click', 'options'], ['Middle-click', 'inspect']] as const).map(([k, t]) => h('span', null, h('kbd', null, k), ` ${t}`)));
    this.filter();
    if (this.drag) { // the container changed under the cursor: keep dragging if the item still exists
      const f = this.find(this.drag.uid);
      if (!f) this.cancelDrag(); else { this.drag.s = f.s; this.drag.from = f.from; }
    }
    if (this.hover && !this.find(this.hover.s.uid)) { this.hover = null; show(this.tip, false); }
  }
  // --- the figure and what it wears
  private worn(): Worn { return this.view?.inv?.wear ?? {}; }
  /** Rig and backpack are stored as bare ids; give them a stand-in stack so tooltips and menus work the same. */
  private wornAt(key: WornKey): ItemStack | null {
    const inv = this.view?.inv; if (!inv) return null;
    if (key === 'rig' || key === 'backpack') { const id = key === 'rig' ? inv.rigItem : inv.packItem; return id ? { uid: `worn-${key}`, itemId: id, count: 1, x: 0, y: 0, rot: 0 } : null; }
    return inv.wear?.[key] ?? null;
  }
  private slot(key: WornKey | 'hand', name: string) {
    const it = key === 'hand' ? this.view!.self.hands : this.wornAt(key), d = it ? defs(it.itemId) : undefined, w = it ? wear(it) : null, long = !!d && d.gridSize.h > d.gridSize.w * 1.6;
    const blocked = key === 'headwear' && !it && defs(this.worn().body?.itemId ?? '')?.wear?.blocks?.includes('headwear');
    const ghost = { headwear: 'item.gear.hardhat', head: 'item.gear.mask_half', rig: 'item.pack.rig_basic', hands: 'item.gear.gloves_work', accessory1: 'item.gear.headlamp', body: 'item.gear.coveralls', backpack: 'item.pack.backpack_school', hand: 'item.tool.crowbar', accessory2: 'item.gear.headlamp', feet: 'item.gear.boots_work' }[key];
    return h('div', { class: `eq-slot${key === 'hand' ? ' eq-hands' : ''}${it ? '' : ' empty'}`, 'data-slot': key }, h('span', { class: 'eq-l' }, name),
      it ? h('button', { type: 'button', class: `tile worn${long && key === 'hand' ? ' long' : ''}`, 'data-uid': it.uid, 'data-from': key === 'hand' ? 'hands' : `worn:${key}`, 'aria-label': `${name}: ${itemName(it.itemId)}` }, itemArt(it.itemId, d)) : h('span', { class: 'eq-ghost', 'aria-hidden': 'true' }, key.startsWith('accessory') ? glyph('tape') : itemArt(ghost, defs(ghost))),
      h('span', { class: 'eq-n' }, it ? itemName(it.itemId) : blocked ? 'Suit covers it' : 'Empty'), w ? h('i', { class: `dur${w.f < 0.2 ? ' low' : ''}`, style: `--f:${clamp(w.f).toFixed(2)}` }) : null);
  }
  private drawLines() {
    const m = this.map.getBoundingClientRect(), f = (this.fig.firstElementChild ?? this.fig).getBoundingClientRect(); if (!m.width || !f.width) return;
    let d = '', dots = '';
    for (const b of BODY) {
      const el = this.map.querySelector(`[data-slot="${b.key}"]`); if (!el) continue; const r = el.getBoundingClientRect(), x0 = (b.col ? r.left : r.right) - m.left, y0 = r.top + r.height / 2 - m.top, x1 = f.left - m.left + (f.width * b.x) / 100, y1 = f.top - m.top + (f.height * b.y) / 100, k = b.col ? -1 : 1;
      d += `M${x0.toFixed(1)} ${y0.toFixed(1)}h${k * 10}L${x1.toFixed(1)} ${y1.toFixed(1)}`; dots += `<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="2.5"/>`;
    }
    clear(this.lines, svg(`<path d="${d}"/>${dots}`, `0 0 ${m.width} ${m.height}`));
  }
  private drawFigure(v: GameView) {
    if (!this.tried) { this.tried = true; try { this.preview = this.ctx.deps.createPreview?.(this.canvas) ?? null; } catch (e) { console.warn('Character preview unavailable', e); } }
    const s = v.self, list = Array.isArray(s.wear) ? s.wear : [], sig = JSON.stringify([list, s.look, s.hands?.itemId, !!this.preview]);
    if (sig !== this.lookSig) {
      this.lookSig = sig;
      if (this.preview) { if (this.canvas.parentElement !== this.fig) clear(this.fig, this.canvas); this.preview.set(list, s.look, s.hands?.itemId ?? null); }
      else clear(this.fig, h('img', { src: figure(list, s.look?.skin ?? 0.4, s.look?.body === 'b'), alt: 'Your character', draggable: 'false', onload: () => this.drawLines(), style: `transform-origin:bottom;transform:scale(${(0.95 + (s.look?.height ?? 0.5) * 0.05).toFixed(3)})` }));
    }
    this.preview?.frame(v.dt);
  }
  private drawSum(hover?: ItemStack) {
    const v = this.view; if (!v?.inv) return; const now = wearStats(this.worn()), it = hover && defs(hover.itemId)?.wear && !Object.values(this.worn()).some(x => x?.uid === hover.uid) ? hover : undefined, then = it ? wearStats(wornWith(this.worn(), it)) : now, load = loadPenalty(v.self.weight);
    clear(this.sum, h('h3', null, it ? `With ${itemName(it.itemId)}` : 'Protection'), STATS.map(s => {
      const a = now[s.k], b = then[s.k], f = (n: number) => clamp(s.mult ? n / 1.6 : s.k === 'armor' ? n * 2 : n) * 100;
      return h('div', { class: 'stat', title: s.what }, h('span', null, s.label), h('em', null, `${Math.round(b * 100)}%`), h('div', { class: 'bar' }, h('b', { style: `width:${Math.min(f(a), f(b))}%` }), a !== b ? h('i', { class: (b > a) !== !!s.low ? 'up' : 'dn', style: `left:${Math.min(f(a), f(b))}%;width:${Math.abs(f(b) - f(a))}%` }) : null, s.mult ? h('u', { style: `left:${f(1)}%` }) : null), delta(a, b, s.low));
    }), then.air ? h('p', { class: 'stat-p' }, `Own air for ${then.air} s under water`) : null,
      h('div', { class: 'move' }, h('h3', null, 'Movement'), h('b', null, `${Math.round(v.self.speed * 100)}%`), h('p', { class: load > 0.005 ? 't-warn' : 'mut' }, load > 0.005 ? `Load slows you ${Math.round(load * 100)}%` : 'Load is not slowing you'), v.self.canSprint ? null : h('p', { class: 't-bad' }, 'Cannot sprint')));
  }
  private drawWardrobe() {
    show(this.wardBox, this.wardrobe); const v = this.view; if (!this.wardrobe || !v) return;
    const look: Look = { ...v.self.look }, send = (p: Partial<Look>) => { Object.assign(look, p); this.ctx.send({ t: 'look', look: { ...look } }); }, n = (x: number) => `${Math.round(x * 100)}`;
    clear(this.wardBox, h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Body' }, (['a', 'b'] as const).map(k => h('button', { type: 'button', role: 'radio', 'aria-checked': String(look.body === k), onclick: () => { send({ body: k }); this.drawWardrobe2(k); } }, `Body ${k.toUpperCase()}`))),
      slider('Skin tone', look.skin, 0, 1, 0.05, n, x => send({ skin: x })), slider('Height', look.height, 0, 1, 0.05, n, x => send({ height: x })));
  }
  private drawWardrobe2(k: string) { this.wardBox.querySelectorAll('.seg button').forEach((b, i) => b.setAttribute('aria-checked', String('ab'[i] === k))); }
  private takeOff(key: WornKey) {
    if (key === 'head') { this.ctx.toast('The mask stays on. The air here is not safe. Swap it for another one instead', 'warn'); return; }
    this.ctx.send({ t: 'takeoff', slot: key });
  }
  private openInspect(s: ItemStack, x: number, y: number) {
    const v = this.view!, head = h('header', null, h('b', null, 'Inspect'), btn('Close', () => show(this.inspect, false), { class: 'sm' })); show(this.tip, false);
    clear(this.inspect, head, h('div', { class: 'insp-b' }, h('div', { class: 'insp-i' }, itemArt(s.itemId, defs(s.itemId))), tooltip(s, v.t, this.worn(), true)));
    show(this.inspect, true); this.place(this.inspect, x - 180, y - 120);
    head.addEventListener('pointerdown', e => {
      if ((e.target as Element).closest('button')) return; const r = this.inspect.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, mv = (q: PointerEvent) => this.place(this.inspect, q.clientX - dx, q.clientY - dy);
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', () => window.removeEventListener('pointermove', mv), { once: true });
    });
  }
  get inspecting() { return !this.inspect.hidden; }
  closeInspect() { show(this.inspect, false); }

  private section(title: string, ref: ContainerRef, c: Container, note?: string) {
    return h('section', null, h('h3', null, title, note ? h('small', null, note) : null, c.items.length > 1 ? btn('Sort', () => this.ctx.send({ t: 'sort', ref }), { class: 'link' }) : null), this.grid(ref, c));
  }
  private grid(ref: ContainerRef, c: Container) {
    return h('div', { class: `grid${c.secure ? ' secure' : ''}`, 'data-ref': ref, style: `width:${c.w * this.cell + 1}px;height:${c.h * this.cell + 1}px` }, [...c.items.map(s => this.tile(s, ref)), this.ghost(c)]);
  }
  /** What you are holding still has its place in the bag: drawn there, faded, and it can be dragged from there. */
  private ghost(c: Container) {
    const h0 = this.view?.self.hands, at = c.held; if (!h0 || !at || at.uid !== h0.uid) return null;
    const el = this.tile({ ...h0, x: at.x, y: at.y, rot: at.rot }, 'hands'); el.classList.add('inhand'); el.setAttribute('aria-label', `${itemName(h0.itemId)}, in your hands`); el.append(h('span', { class: 'tile-h' }, 'In hands')); return el;
  }
  private tile(s: ItemStack, from: From, free = false) {
    const d = defs(s.itemId), sz = sizeOf(d, free ? 0 : s.rot), C = this.cell, w = wear(s), f = this.view ? freshInfo(s, this.view.t) : null;
    const pos = free ? `width:${sz.w * C - 1}px;height:${sz.h * C - 1}px` : `left:${s.x * C + 1}px;top:${s.y * C + 1}px;width:${sz.w * C - 1}px;height:${sz.h * C - 1}px`;
    const ch = Math.floor((sz.w * C - 6) / (C * 0.135)), turned = !free && s.rot, W = sz.w * C - 1, H = sz.h * C - 1;
    return h('button', { type: 'button', class: `tile cat-${d?.category ?? 'legacy'}${free ? ' free' : ''}`, style: pos, 'data-uid': s.uid, 'data-from': from, 'aria-label': `${itemName(s.itemId)}${s.count > 1 ? `, ${s.count}` : ''}` },
      f ? h('i', { class: `fresh t-${f.tone}`, style: `--f:${f.f.toFixed(2)}` }) : null,
      h('span', { class: 'tile-i', style: turned ? `width:${H}px;height:${W}px;transform:rotate(90deg)` : `width:${W}px;height:${H}px` }, itemArt(s.itemId, d)),
      h('span', { class: 'tile-n' }, d ? abbreviate(d.name, ch) : 'Legacy'),
      s.count > 1 ? h('span', { class: 'tile-c' }, s.count) : null,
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
    const out: { s: ItemStack; from: From }[] = carried(v).map(c => ({ s: c.s, from: c.ref }));
    for (const b of BODY) if (b.key !== 'hand') { const it = this.wornAt(b.key); if (it) out.push({ s: it, from: `worn:${b.key}` }); }
    const ref = this.rightRef(), rc = ref && containerOf(v.inv, v, ref);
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
      const { s, from, el, e: d0 } = this.pend, r = el.getBoundingClientRect(), half = d0.altKey && !from.startsWith('worn:') && s.count > 1 ? Math.ceil(s.count / 2) : undefined;
      const ghost = h('div', { class: 'ghost' }), loose = from === 'hands' || from.startsWith('worn:'), rot = loose ? 0 : s.rot, sz = sizeOf(defs(s.itemId), rot);
      this.drag = { uid: s.uid, from, s, rot, gx: loose ? sz.w / 2 : (d0.clientX - r.left) / this.cell, gy: loose ? sz.h / 2 : (d0.clientY - r.top) / this.cell, count: half, ghost, mark: h('div', { class: 'mark-cells' }), x: e.clientX, y: e.clientY };
      this.tip.parentElement?.append(ghost); show(this.tip, false); this.closeMenu(); cls(this.el, 'dragging', true); this.drawGhost();
    }
    if (this.drag) { this.drag.x = e.clientX; this.drag.y = e.clientY; this.paint(); }
  }
  private drawGhost() {
    const g = this.drag!, sz = sizeOf(defs(g.s.itemId), g.rot);
    clear(g.ghost, h('span', { class: 'ghost-i', style: g.rot ? `width:${sz.h * this.cell}px;height:${sz.w * this.cell}px;transform:rotate(90deg)` : `width:${sz.w * this.cell}px;height:${sz.h * this.cell}px` }, itemArt(g.s.itemId, defs(g.s.itemId))), (g.count ?? g.s.count) > 1 ? h('span', { class: 'tile-c' }, g.count ?? g.s.count) : null, h('span', { class: 'ghost-t' }));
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
    if (g.from.startsWith('worn:')) { const c = el?.closest('.grid, .dropzone'); return c || !el?.closest('.eq-slot') ? { kind: 'wear', ok: g.from !== 'worn:head', why: g.from === 'worn:head' ? 'Swap it, never remove it' : 'Take off' } : null; }
    if (el?.closest('[data-drop]')) return { kind: 'out', ok: this.reach(g.from) };
    if (!el || !this.el.contains(el)) return el?.closest('.shell-win') ? null : { kind: 'out', ok: this.reach(g.from) };
    const hot = el.closest<HTMLElement>('[data-hot]'); if (hot) return { kind: 'hot', slot: Number(hot.dataset['hot']), ok: !d?.carryItem && !d?.wear && !away(g.from) };
    const slot = el.closest<HTMLElement>('[data-slot]')?.dataset['slot'];
    if (slot === 'hand') return { kind: 'hands', ok: canEquip(d) && g.from !== 'hands' };
    if (slot) return { kind: 'wear', ok: (d?.pack?.slot === slot || (!!d?.wear && (d.wear.slot === slot || (d.wear.slot === 'accessory' && slot.startsWith('accessory'))))) && this.reach(g.from), why: this.reach(g.from) ? undefined : 'Take it first' };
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
    for (const el of this.el.querySelectorAll('.eq-slot.over, .hs.over')) el.classList.remove('over', 'no');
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
      txt(note, t?.kind === 'out' ? (t.ok ? 'Drop' : 'Take it first') : t && 'why' in t && t.why ? t.why : t && !t.ok ? 'Does not go here' : '');
    }
  }
  private up(e: PointerEvent) {
    const p = this.pend; this.pend = null;
    if (!this.drag) { if (p && (e.shiftKey || e.ctrlKey || e.metaKey)) this.quick(p.s, p.from); return; }
    const g = this.drag, t = this.target(), { uid, from, count } = g;
    if (t?.ok && from.startsWith('worn:')) this.takeOff(from.slice(5) as WornKey);
    else if (t?.ok && !from.startsWith('worn:')) {
      if (t.kind === 'cell') { const same = t.ref === from && t.x === g.s.x && t.y === g.s.y && g.rot === g.s.rot && !count; if (!same) this.ctx.send({ t: 'move', from: from as ContainerRef, uid, to: t.ref, x: t.x, y: t.y, rot: g.rot, ...(count ? { count } : {}) }); }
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
    if (from.startsWith('worn:')) { this.takeOff(from.slice(5) as WornKey); return; }
    const v = this.view!, inv = v.inv!, open = this.rightRef(), d = defs(s.itemId);
    const order: ContainerRef[] = open && from !== open ? [open] : from === 'backpack' ? ['rig', 'pockets', 'secure'] : from === 'pockets' || from === 'rig' ? ['backpack', from === 'rig' ? 'pockets' : 'rig', 'secure'] : ['backpack', 'rig', 'pockets'];
    for (const ref of order) {
      const c = containerOf(inv, v, ref); if (!c) continue;
      if (c.items.some(i => canStack(i, s, d)) || findSpot(c, defs, s.itemId)) { this.ctx.send({ t: 'move', from: from as ContainerRef, uid: s.uid, to: ref }); return; }
    }
    this.ctx.toast('No room for that', 'warn');
  }

  // --- context menu, tooltip, keys
  /** The host acts on carried items, on the container that is open, and on hub storage while in the hub. */
  private reach(from: From) { return !away(from) || (from.startsWith('loot:') && this.view?.inv?.openContainer?.ref === from) || (from.startsWith('c:') && !!this.view && inHub(this.view)); }
  private openMenu(s: ItemStack, from: From, x: number, y: number) {
    const d = defs(s.itemId), v = this.view!, mine = this.reach(from), items: Node[] = [];
    const add = (label: string, fn: () => void, disabled = false) => items.push(h('button', { type: 'button', role: 'menuitem', disabled, onclick: () => { this.closeMenu(); fn(); } }, label));
    add('Inspect', () => this.openInspect(s, x, y));
    if (from.startsWith('worn:')) {
      const key = from.slice(5) as WornKey; add(key === 'head' ? 'Cannot be taken off, only swapped' : 'Take off', () => this.takeOff(key), key === 'head');
      clear(this.menu, h('div', { class: 'ctx-h' }, itemName(s.itemId)), items); show(this.tip, false); show(this.menu, true); this.place(this.menu, x, y); return;
    }
    if (d?.use && !d.device) add(useVerb(d), () => this.ctx.send({ t: 'use', uid: s.uid }), !mine);
    if (d?.device && ['radio', 'flashlight', 'lantern'].includes(d.device.kind)) add(d.device.kind === 'radio' ? (s.on ? 'Switch radio off' : 'Switch radio on') : v.self.light ? 'Switch light off' : 'Switch light on', () => this.ctx.send({ t: 'use', uid: s.uid }), !mine);
    if (d?.pack || d?.wear) add('Wear', () => this.ctx.send({ t: 'equip', uid: s.uid }), !mine);
    else if (from === 'hands') add('Put away', () => this.ctx.send({ t: 'unequip' }));
    else if (canEquip(d)) add('Hold', () => this.ctx.send({ t: 'equip', uid: s.uid }), !mine);
    add(from === this.rightRef() ? 'Take' : this.rightRef() ? 'Move across' : mine ? 'Move to another container' : 'Take', () => this.quick(s, from));
    if (s.count > 1) add(`Split off ${Math.floor(s.count / 2)}`, () => {
      const c = from === 'hands' ? null : containerOf(v.inv!, v, from as ContainerRef), spot = c && findSpot(c, defs, s.itemId);
      if (c && spot && from !== 'hands') this.ctx.send({ t: 'move', from: from as ContainerRef, uid: s.uid, to: from as ContainerRef, ...spot, count: Math.floor(s.count / 2) }); else this.ctx.toast('No room to split', 'warn');
    });
    if (v.self.station === 'terminal') add(d?.unique ? 'Terminal refuses this' : 'Submit to terminal', () => this.ctx.send({ t: 'terminal', op: 'submit', uids: [s.uid] }), !d?.value || !!d.unique);
    if (!away(from) && !d?.pack && !d?.wear) items.push(h('div', { class: 'ctx-hot' }, h('span', null, 'Hotbar'), Array.from({ length: 6 }, (_, i) => h('button', { type: 'button', role: 'menuitem', 'aria-label': `Assign to slot ${i + 1}`, class: v.inv!.hotbar[i] === s.uid ? 'on' : '', onclick: () => { this.closeMenu(); this.ctx.send({ t: 'hotbar', slot: i, uid: v.inv!.hotbar[i] === s.uid ? null : s.uid }); } }, i + 1))));
    if (mine) { if (s.count > 1) add('Drop one', () => this.ctx.send({ t: 'drop', uid: s.uid, count: 1 })); add(s.count > 1 ? 'Drop all' : 'Drop', () => this.ctx.send({ t: 'drop', uid: s.uid })); }
    clear(this.menu, h('div', { class: 'ctx-h' }, itemName(s.itemId)), items);
    show(this.tip, false); show(this.menu, true); this.place(this.menu, x, y);
    this.menu.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }
  private showTip(s: ItemStack, x: number, y: number) { clear(this.tip, tooltip(s, this.view!.t, this.worn())); show(this.tip, true); this.place(this.tip, x + 16, y + 16); }
  private place(el: HTMLElement, x: number, y: number) {
    el.style.left = `${Math.max(4, Math.min(x, innerWidth - el.offsetWidth - 8))}px`; el.style.top = `${Math.max(4, Math.min(y, innerHeight - el.offsetHeight - 8))}px`;
  }
  /** Hotbar digits and the drop key act on the hovered or focused item. */
  itemAction(name: string): boolean {
    const f = document.activeElement?.closest?.<HTMLElement>('.tile'), it = this.hover ?? (f && this.el.contains(f) ? this.find(f.dataset['uid']!) : null);
    if (!it || away(it.from)) return false;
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
