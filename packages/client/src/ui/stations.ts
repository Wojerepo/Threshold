/** Threshold selector, requisition terminal and crafting panels. */
import type { CatalogSlot, FloorDef, RecipeDef } from '@threshold/shared';
import { REROLL_COST, appraise, unlockCost } from '@threshold/shared';
import { FLOORS, RECIPES } from '@threshold/content';
import type { GameView } from '../contracts.ts';
import { attr, btn, clear, cls, h, show, sty, txt } from './dom.ts';
import { itemArt } from './art.ts';
import { glyph } from './icons.ts';
import { archiveTitle, carried, defs, dur, flickers, floorName, floorOf, floorTitle, fullDocs, have, hex, inHub, itemName, noise, stashOf, type Ctx } from './lib.ts';

export interface Panel { el: HTMLElement; update(view: GameView): void; hide?(): void }
export const DANGER = ['Quiet', 'Low', 'Moderate', 'High', 'Severe', 'Extreme'];
const floors = (): FloorDef[] => [...FLOORS.values()].sort((a, b) => a.number - b.number);
/** "3 of 5 Scrap" chips; met and unmet differ by icon as well as colour. */
export const costs = (view: GameView, need: Record<string, number>) => h('ul', { class: 'costs' }, Object.entries(need).map(([id, n]) => {
  const got = have(view, id), ok = got >= n;
  return h('li', { class: ok ? 'ok' : 'no' }, glyph(ok ? 'check' : 'cross'), h('span', null, `${itemName(id)} ${Math.min(got, 999)}/${n}`));
}));
export const affordable = (view: GameView, need: Record<string, number> | undefined) => Object.entries(need ?? {}).every(([id, n]) => have(view, id) >= n);
const count = (v: GameView) => carried(v).reduce((a, c) => a + c.s.count, 0);

/** A console from the seventies: a tuning dial, a small tube and three honest buttons. */
export class SelectorPanel implements Panel {
  readonly el: HTMLElement;
  private idx = 0; private init = false; private tuned = 0; private angle = 0; private sig = ''; private frame = 0;
  private cv = h('canvas', { width: '192', height: '120', class: 'crt-cv', 'aria-hidden': 'true' }); private g = this.cv.getContext('2d')!; private noiseImg = this.g.createImageData(192, 120);
  private osd = h('div', { class: 'crt-osd' }); private dial: HTMLElement; private knob: HTMLElement; private card = h('div', { class: 'sel-card' });
  private bSel: HTMLButtonElement; private bOpen: HTMLButtonElement; private bSeal: HTMLButtonElement; private lamp = h('div', { class: 'lamp' }, h('i'), h('span')); private why = h('p', { class: 'why' });
  constructor(private ctx: Ctx) {
    this.knob = h('div', { class: 'knob', role: 'slider', tabindex: '0', 'aria-label': 'Channel' }, h('i'));
    this.dial = h('div', { class: 'dial' }, this.knob);
    this.knob.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); this.turn(this.idx + d); } });
    this.dial.addEventListener('wheel', e => { e.preventDefault(); this.turn(this.idx + Math.sign(e.deltaY)); }, { passive: false });
    this.knob.addEventListener('click', () => this.turn(this.idx + 1));
    this.bSel = btn('Lock channel', () => this.ctx.send({ t: 'select', floorId: floors()[this.idx]!.id }), { class: 'con' });
    this.bOpen = btn('Open threshold', () => this.ctx.send({ t: 'open' }), { class: 'con go' });
    this.bSeal = btn('Close', () => this.ctx.send({ t: 'seal' }), { class: 'con stop' });
    this.el = h('div', { class: 'console' }, h('div', { class: 'con-plate' }, h('span', null, 'Turn the dial, lock a channel, then open the door'), this.lamp),
      h('div', { class: 'con-main' }, h('div', { class: 'con-left' }, h('div', { class: 'crt' }, this.cv, this.osd), h('div', { class: 'con-btns' }, this.bSel, this.bOpen, this.bSeal), this.why), h('div', { class: 'con-right' }, this.dial, this.card)));
  }
  private turn(i: number) { const n = floors().length; if (!n) return; this.idx = ((i % n) + n) % n; this.tuned = 0; this.sig = ''; }
  update(view: GameView) {
    const all = floors(), b = view.base; if (!all.length || !b) return;
    if (!this.init) {
      this.init = true; const s = all.findIndex(f => f.id === (view.run?.floorId ?? b.selected)); this.idx = Math.max(0, s);
      all.forEach((f, i) => { const a = this.at(i, all.length); this.dial.append(h('button', { type: 'button', class: 'tick', 'aria-label': `Level ${f.number}`, style: `left:${50 + 44 * Math.sin(a)}%;top:${50 - 44 * Math.cos(a)}%`, onclick: () => this.turn(i) }, f.number)); });
    }
    this.tuned += view.dt;
    const f = all[this.idx]!, target = (this.at(this.idx, all.length) * 180) / Math.PI, d = ((target - this.angle + 540) % 360) - 180;
    this.angle += d * Math.min(1, view.dt * 14); sty(this.knob, 'transform', `rotate(${this.angle.toFixed(1)}deg)`);
    const open = b.unlocked.includes(f.id), pending = f.status !== 'active', power = b.power.stored >= f.powerCost, docs = fullDocs(b), keyId = f.unlock.key, hasKey = !keyId || have(view, keyId) > 0;
    const sig = [f.id, b.rev, view.inv?.rev, view.run?.phase, view.run?.inside.length, count(view), view.self.isHost].join('|');
    if (sig !== this.sig) {
      this.sig = sig; const kd = keyId ? defs(keyId)?.key : undefined, caches = b.caches.filter(c => c.floorId === f.id);
      this.dial.querySelectorAll('.tick').forEach((t, i) => { t.classList.toggle('on', i === this.idx); t.classList.toggle('sel', all[i]!.id === b.selected); t.classList.toggle('lock', !b.unlocked.includes(all[i]!.id)); });
      attr(this.knob, 'aria-valuetext', floorTitle(f)); attr(this.knob, 'aria-valuenow', String(this.idx));
      clear(this.card, h('h2', null, `Level ${f.number}`, h('small', null, f.subtitle || f.name)), h('p', { class: 'sel-sum' }, open ? f.summary : f.unlock.hint || f.summary),
        h('dl', { class: 'facts' }, h('dt', null, 'Danger'), h('dd', null, h('span', { class: 'pips', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map(i => h('i', { class: i <= f.danger ? 'on' : '' }))), DANGER[f.danger]),
          h('dt', null, 'Power to open'), h('dd', { class: power ? '' : 't-bad' }, `${f.powerCost} of ${Math.floor(b.power.stored)} stored`),
          kd ? [h('dt', null, 'Channel'), h('dd', null, `${kd.frequency} MHz, rune ${kd.rune}`)] : null,
          caches.length ? [h('dt', null, 'Caches left there'), h('dd', null, caches.map(c => `${c.owner}, ${c.count} ${c.count === 1 ? 'item' : 'items'}`).join('; '))] : null),
        open ? h('p', { class: 'state ok' }, glyph('check'), 'Channel known') : h('div', { class: 'locks' }, h('p', { class: 'state' }, glyph('lock'), pending ? 'No stable signal in this build' : 'Not unlocked. Unlock it at the archive'),
          pending ? null : h('ul', { class: 'costs' }, h('li', { class: hasKey ? 'ok' : 'no' }, glyph(hasKey ? 'check' : 'cross'), keyId ? itemName(keyId) : 'No key needed'), h('li', { class: docs >= f.unlock.docs ? 'ok' : 'no' }, glyph(docs >= f.unlock.docs ? 'check' : 'cross'), `${Math.min(docs, f.unlock.docs)}/${f.unlock.docs} subjects documented`), h('li', { class: b.rp >= unlockCost(f) ? 'ok' : 'no' }, glyph(b.rp >= unlockCost(f) ? 'check' : 'cross'), `${Math.min(b.rp, unlockCost(f))}/${unlockCost(f)} RP`))));
      const run = view.run, sel = b.selected ? floorOf(b.selected) : undefined;
      this.bSel.disabled = !!run || !open || b.selected === f.id; this.bOpen.disabled = !!run || !sel || b.power.stored < sel.powerCost; this.bSeal.disabled = !run || (!view.self.isHost && run.inside.length > 0);
      txt(this.why, run ? (run.inside.length ? `Open to ${floorName(run.floorId)}. ${run.inside.length} still inside. Closing it now abandons them.` : `Open to ${floorName(run.floorId)}. Nobody inside. It stays open until you close it.`) : !sel ? 'No channel locked.' : b.power.stored < sel.powerCost ? `${floorName(sel.id)} needs ${sel.powerCost} power. Fuel the generator or wait for the bank to charge.` : `Locked to ${floorName(sel.id)}. Ready to open.`);
      cls(this.lamp, 'on', !!run); txt(this.lamp.lastElementChild!, run ? 'Door open' : 'Door sealed');
    }
    txt(this.osd, this.tuned < 0.45 ? 'Tuning' : open ? `CH ${String(f.number).padStart(2, '0')}` : 'No signal');
    if (++this.frame % 3 === 0) this.draw(f, open, view.t);
  }
  private at(i: number, n: number) { return ((i / (n - 1)) * 300 - 150) * (Math.PI / 180); }
  private draw(f: FloorDef, open: boolean, t: number) {
    const g = this.g, W = 192, H = 120, p = f.palette, calm = !flickers(this.ctx.settings);
    g.fillStyle = hex(p.fog); g.fillRect(0, 0, W, H);
    const quad = (c: number, pts: number[]) => { g.fillStyle = hex(c); g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!); g.fill(); };
    quad(p.ceiling, [0, 0, W, 0, 124, 38, 68, 38]); quad(p.floor, [0, H, W, H, 124, 82, 68, 82]); quad(p.wall, [0, 0, 68, 38, 68, 82, 0, H]); quad(p.wall2, [W, 0, 124, 38, 124, 82, W, H]); quad(p.wall, [68, 38, 124, 38, 124, 82, 68, 82]);
    quad(p.light, [70, 8, 122, 8, 110, 24, 82, 24]); g.fillStyle = '#0a0908'; g.fillRect(86, 50, 20, 32); g.fillStyle = hex(p.trim); g.fillRect(84, 48, 24, 2); g.fillRect(84, 48, 2, 34); g.fillRect(106, 48, 2, 34);
    const st = this.tuned < 0.45 ? 1 : open ? 0.12 : 0.86, d = this.noiseImg.data, s0 = calm ? 7 : Math.floor(t * 20);
    const src = g.getImageData(0, 0, W, H).data; let r = (s0 * 9301 + 49297) | 0;
    for (let i = 0; i < d.length; i += 4) { r = (Math.imul(r, 1103515245) + 12345) | 0; const n = (r >>> 16) & 255, k = (i / 4 / W) & 1 ? 0.86 : 1; for (let c = 0; c < 3; c++) d[i + c] = (src[i + c]! * (1 - st) + n * 0.8 * st) * k; d[i + 3] = 255; }
    if (!calm && st > 0.5) { const y = Math.floor(noise(s0, 2) * H) * W * 4; for (let i = y; i < Math.min(d.length, y + W * 24); i++) d[i] = Math.min(255, d[i]! + 50); }
    g.putImageData(this.noiseImg, 0, 0);
  }
  hide() { this.init = false; this.dial.querySelectorAll('.tick').forEach(t => t.remove()); this.sig = ''; }
}

/** Green phosphor. Buys and sells; knows nothing else. */
export class TerminalPanel implements Panel {
  readonly el: HTMLElement;
  private sig = ''; private picked = new Set<string>(); private rc = h('b'); private next = h('span'); private list = h('div', { class: 'tm-list' }); private cat = h('div', { class: 'tm-cat' }); private sum = h('span'); private bSub: HTMLButtonElement; private bRef: HTMLButtonElement; private off: HTMLElement; private main: HTMLElement;
  constructor(private ctx: Ctx) {
    this.bSub = btn('Submit selected', () => { this.ctx.send({ t: 'terminal', op: 'submit', uids: [...this.picked] }); this.picked.clear(); this.sig = ''; });
    this.bRef = btn(`New catalog, ${REROLL_COST} RC`, () => this.ctx.send({ t: 'terminal', op: 'refresh' }));
    this.off = h('div', { class: 'tm-off', hidden: true }, h('p', null, 'No power'), h('p', null, 'The terminal needs mains. Restore the base power to use it.'));
    this.main = h('div', { class: 'tm-main' }, h('div', { class: 'tm-top' }, h('span', null, 'Requisition credit ', this.rc), this.next),
      h('div', { class: 'tm-cols' }, h('section', null, h('h3', null, 'Submit surplus'), this.list, h('div', { class: 'tm-foot' }, this.sum, this.bSub)), h('section', null, h('h3', null, 'Catalog'), this.cat, h('div', { class: 'tm-foot' }, h('span', null, 'Prices are fixed. Stock is not.'), this.bRef))));
    this.el = h('div', { class: 'phos' }, this.off, this.main);
  }
  update(view: GameView) {
    const b = view.base; if (!b) return;
    const dead = b.power.state === 'blackout'; show(this.off, dead); show(this.main, !dead); if (dead) return;
    txt(this.rc, `${b.rc} RC`); txt(this.next, `Catalog changes in ${dur(b.refreshIn)}`); this.bRef.disabled = b.rc < REROLL_COST;
    const sig = `${b.rev}|${view.inv?.rev}|${view.self.hands?.uid}`; if (sig === this.sig) return; this.sig = sig;
    const rows = [...carried(view).map(c => ({ s: c.s, where: c.ref === 'hands' ? 'held' : c.ref as string })), ...(stashOf(view)?.items ?? []).map(s => ({ s, where: 'stash' }))].sort((a, z) => itemName(a.s.itemId).localeCompare(itemName(z.s.itemId)));
    for (const u of this.picked) if (!rows.some(r => r.s.uid === u)) this.picked.delete(u);
    const total = () => { const n = new Map<string, number>(Object.entries(b.submitted ?? {})); let v = 0; for (const r of rows) if (this.picked.has(r.s.uid)) { const k = n.get(r.s.itemId) ?? 0; v += appraise(defs(r.s.itemId), r.s.count, k); n.set(r.s.itemId, k + r.s.count); } txt(this.sum, this.picked.size ? `Worth ${v} RC. Repeats pay less until the catalog changes.` : 'Select what you can spare.'); this.bSub.disabled = !this.picked.size; };
    const sc = this.list.scrollTop, sc2 = this.cat.scrollTop;
    clear(this.list, rows.length ? rows.map(({ s, where }) => {
      const d = defs(s.itemId), sold = b.submitted?.[s.itemId] ?? 0, v = appraise(d, s.count, sold), refuse = !d ? 'legacy' : d.unique ? 'refused' : !v ? 'refused' : '';
      const box = h('input', { type: 'checkbox', checked: this.picked.has(s.uid), disabled: !!refuse, onchange: () => { if (box.checked) this.picked.add(s.uid); else this.picked.delete(s.uid); total(); } });
      return h('label', { class: `tm-row${refuse ? ' off' : ''}` }, box, itemArt(s.itemId, d), h('span', { class: 'tm-n' }, itemName(s.itemId), s.count > 1 ? ` x${s.count}` : '', sold >= 4 && !refuse ? h('small', null, ' price reduced') : null), h('span', { class: 'tm-w' }, where), h('span', { class: 'tm-v' }, refuse || `${v} RC`));
    }) : h('p', { class: 'empty' }, 'Nothing to submit. Bring something back.'));
    clear(this.cat, b.catalog.length ? b.catalog.map((c, i) => ({ c, i })).sort((a, z) => Number(!a.c.stock) - Number(!z.c.stock)).map(({ c, i }) => this.slot(view, c, i)) : h('p', { class: 'empty' }, 'Catalog empty.'));
    this.list.scrollTop = sc; this.cat.scrollTop = sc2; total();
  }
  private slot(view: GameView, c: CatalogSlot, i: number) {
    const b = view.base!, d = defs(c.itemId), bp = !c.blueprint || b.blueprints.includes(c.blueprint), mats = affordable(view, c.components);
    const why = c.stock <= 0 ? 'Sold out' : !bp ? 'Needs blueprint' : b.rc < c.cost ? 'Not enough RC' : !mats ? 'Missing parts' : '';
    return h('div', { class: `tm-slot${why ? ' off' : ''}` }, itemArt(c.itemId, d), h('div', null, h('b', null, itemName(c.itemId)), h('p', null, d?.furniture?.effect ?? d?.description ?? 'No record'),
      !bp ? h('ul', { class: 'costs' }, h('li', { class: 'no' }, glyph('lock'), itemName(c.blueprint!))) : null, c.components && Object.keys(c.components).length ? costs(view, c.components) : null),
      h('div', { class: 'tm-buy' }, h('span', null, `${c.cost} RC`), h('span', { class: 'mut' }, c.stock > 0 ? `${c.stock} left` : ''), btn(why || 'Buy', () => this.ctx.send({ t: 'terminal', op: 'buy', slot: i }), { disabled: !!why })));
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
      det = h('div', { class: 'cr-det' }, h('div', { class: 'cr-h' }, itemArt(cur.output.id, od), h('div', null, h('h2', null, cur.name), h('p', { class: 'mut' }, `Makes ${cur.output.count} ${itemName(cur.output.id)}`))), h('p', null, od?.description ?? ''),
        h('h3', null, 'Materials'), costs(view, cur.inputs), cur.requiresDocs?.length || cur.blueprint ? h('div', null, h('h3', null, 'Knowledge'), h('ul', { class: 'costs' }, cur.blueprint ? h('li', { class: b?.blueprints.includes(cur.blueprint) ? 'ok' : 'no' }, glyph(b?.blueprints.includes(cur.blueprint) ? 'check' : 'lock'), itemName(cur.blueprint)) : null, (cur.requiresDocs ?? []).map(d => h('li', { class: b?.archive[d]?.level === 2 ? 'ok' : 'no' }, glyph(b?.archive[d]?.level === 2 ? 'check' : 'eye'), archiveTitle(d))))) : null,
        h('p', { class: 'mut' }, `Takes ${dur(cur.time)}${cur.power ? `, uses ${cur.power} power` : ''}. ${inHub(view) ? 'Materials come from what you carry and the stash.' : 'Materials come from what you carry.'}`),
        btn(w || (this.station === 'stove' ? 'Cook' : 'Make'), () => this.ctx.send({ t: 'craft', recipe: cur.id }), { class: 'pri', disabled: !!w || !!view.self.action }));
    }
    clear(this.el, h('div', { class: 'cr-list' }, list.map(row)), det); this.el.firstElementChild!.scrollTop = sc;
  }
  hide() { this.sig = ''; }
}
