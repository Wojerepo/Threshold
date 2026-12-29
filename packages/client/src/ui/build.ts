/** Build menu: what can be put up, what it takes, and what is already standing. */
import type { FurnitureDef, ItemDef } from '@threshold/shared';
import { FINISHES, HUB_H, raiseCost, type Surface, type Zone, DIG, DIG_COST, DIG_MAX, HUB_TIERS } from '@threshold/shared';
import { ITEMS } from '@threshold/content';
import type { GameView } from '../contracts.ts';
import { btn, clear, h, svg } from './dom.ts';
import { glyph, glyphFor, glyphMarkup } from './icons.ts';
import { affordable, costs, type Panel } from './stations.ts';
import { defs, itemName, type Ctx } from './lib.ts';

type Group = NonNullable<FurnitureDef['build']>['group'];
const GROUPS: [Group | 'built' | 'finish', string, string][] = [['structure', 'Structure', 'wall'], ['finish', 'Finishes', 'people'], ['power', 'Power', 'bolt'], ['storage', 'Storage', 'box'], ['living', 'Living', 'bed'], ['work', 'Work', 'hammer'], ['light', 'Light', 'lantern'], ['built', 'Already built', 'check']];

/** Isometric drawing of a piece on a half-metre grid, to scale, with a person-high mark for size. */
export function pieceDiagram(d: ItemDef): SVGSVGElement {
  const F = d.furniture!, { w, d: dp, h: ht } = F.footprint, cx = Math.cos(Math.PI / 6), sy = 0.5, st = F.structure, slug = d.id;
  const P = (x: number, y: number, z: number) => `${((x - z) * cx).toFixed(3)} ${((x + z) * sy - y).toFixed(3)}`, poly = (c: string, ...pts: [number, number, number][]) => `<path class="${c}" d="M${pts.map(p => P(...p)).join('L')}z"/>`, line = (c: string, ...pts: [number, number, number][]) => `<path class="${c}" d="M${pts.map(p => P(...p)).join('L')}"/>`;
  const X = w / 2, Z = dp / 2, lift = F.hang ? Math.max(0.6, 2.1 - ht) : 0, y0 = lift, y1 = lift + ht, u = (a: number) => -X + a * w, v = (b: number) => y0 + b * ht, ext = Math.max(w, dp, 1.5) / 2 + 0.25;
  let s = ''; const n = Math.ceil(ext * 2) / 2;
  for (let i = -n; i <= n + 0.01; i += 0.5) s += line('pd-grid', [i, 0, -n], [i, 0, n]) + line('pd-grid', [-n, 0, i], [n, 0, i]);
  const face = (a0: number, b0: number, a1: number, b1: number, c = 'pd-in') => poly(c, [u(a0), v(b0), Z], [u(a1), v(b0), Z], [u(a1), v(b1), Z], [u(a0), v(b1), Z]), hl = (b: number) => line('pd-l', [u(0), v(b), Z], [u(1), v(b), Z]), vl = (a: number, b0 = 0, b1 = 1) => line('pd-l', [u(a), v(b0), Z], [u(a), v(b1), Z]);
  if (F.hang && lift) s += line('pd-hang', [0, y1, 0], [0, 2.7, 0]);
  if (st === 'floor') {
    s += poly('pd-top', [-X, 0.04, -Z], [X, 0.04, -Z], [X, 0.04, Z], [-X, 0.04, Z]);
    if (/wood/.test(slug)) for (let i = 1; i < 8; i++) s += line('pd-l', [-X, 0.05, -Z + (i * dp) / 8], [X, 0.05, -Z + (i * dp) / 8]); else for (let i = 1; i < 6; i++) s += line('pd-l', [-X, 0.05, -Z + (i * dp) / 6], [X, 0.05, -Z + (i * dp) / 6]) + line('pd-l', [-X + (i * w) / 6, 0.05, -Z], [-X + (i * w) / 6, 0.05, Z]);
  } else {
    const box = (a0: number, a1: number, b0: number, b1: number) => poly('pd-top', [u(a0), v(b1), -Z], [u(a1), v(b1), -Z], [u(a1), v(b1), Z], [u(a0), v(b1), Z]) + poly('pd-side', [u(a1), v(b0), Z], [u(a1), v(b0), -Z], [u(a1), v(b1), -Z], [u(a1), v(b1), Z]) + poly('pd-front', [u(a0), v(b0), Z], [u(a1), v(b0), Z], [u(a1), v(b1), Z], [u(a0), v(b1), Z]);
    if (st === 'door') s += box(0, 0.26, 0, 0.82) + box(0.74, 1, 0, 0.82) + box(0, 1, 0.82, 1) + hl(0.91);
    else if (/bunk/.test(slug)) s += box(0, 1, 0, 0.3) + line('pd-e', [-X, 0, Z], [-X, y1, Z]) + line('pd-e', [X, 0, Z], [X, y1, Z]) + line('pd-e', [X, 0, -Z], [X, y1, -Z]) + box(0, 1, 0.68, 0.86);
    else if (F.station === 'bench' || F.station === 'research' || /table/.test(slug)) { const k = Math.min(1, 0.95 / ht); s += line('pd-e', [X, 0, -Z], [X, v(k), -Z]) + box(0, 0.12, 0, k) + box(0.88, 1, 0, k) + box(0, 1, k * 0.88, k) + (ht > 1.1 ? poly('pd-in', [-X, v(k), -Z], [X, v(k), -Z], [X, y1, -Z], [-X, y1, -Z]) : ''); }
    else {
      s += box(0, 1, 0, 1);
      if (/window/.test(slug)) s += face(0.12, 0.42, 0.88, 0.86, 'pd-glass') + vl(0.37, 0.42, 0.86) + vl(0.63, 0.42, 0.86); else if (/mesh/.test(slug)) for (let i = 1; i < 10; i++) s += vl(i / 10) + hl(i / 10);
      else if (/sandbag/.test(slug)) for (let i = 1; i < 4; i++) { s += hl(i / 4); for (let j = 0; j < 4; j++) s += vl((j + (i % 2 ? 0.5 : 0.25)) / 4, (i - 1) / 4, i / 4); } else if (/tarp/.test(slug)) s += vl(0.2) + vl(0.45) + vl(0.7) + hl(0.95); else if (st) for (let i = 1; i < 6 && w > 0.5; i++) s += hl(i / 6);
      else if (F.storage) { const k = Math.min(4, Math.max(1, Math.round(ht * 1.8))); for (let i = 0; i < k; i++) s += face(0.08, (i + 0.12) / k, 0.92, (i + 0.88) / k) + line('pd-e', [u(0.42), v((i + 0.5) / k), Z], [u(0.58), v((i + 0.5) / k), Z]); } else s += `<svg x="-0.45" y="${-(y0 + ht / 2) - 0.45 + 0.15}" width=".9" height=".9" viewBox="0 0 24 24"><g class="pd-g">${glyphMarkup(glyphFor(d.id, d))}</g></svg>`;
    }
  }
  if (F.light) s += `<circle class="pd-glow" cx="0" cy="${-(y0 + ht * 0.4)}" r="${0.35 + F.light.intensity * 0.35}"/>`;
  const top = Math.max(st === 'floor' ? 0 : y1 + (X + Z) * sy, 1.7), left = -(n + n) * cx, H = top + n * 2 * sy + 0.3; s += `<path class="pd-man" d="M${left + 0.1} ${n * 0.2}v-1.700m-.08 0h.16m-.16 1.700h.16"/>`;
  return svg(s, `${left - 0.05} ${-top - 0.2} ${-2 * left + 0.1} ${H + 0.1}`, 'pd');
}

export class BuildPanel implements Panel {
  readonly el: HTMLElement; private group: Group | 'built' | 'finish' = 'structure'; private sig = ''; private confirm: string | null = null; private nav = h('div', { class: 'bd-nav', role: 'tablist' }); private body = h('div', { class: 'bd-body' });
  constructor(private ctx: Ctx) { this.el = h('div', { class: 'bd' }, this.nav, this.body); }
  hide() { this.sig = ''; this.confirm = null; }
  update(view: GameView) {
    const b = view.base; if (!b) return; const sig = [this.group, b.rev, view.inv?.rev, this.confirm, this.zone, !!view.self.action].join('|'); if (sig === this.sig) return; const same = this.sig.startsWith(`${this.group}|`), sc = this.body.scrollTop; this.sig = sig;
    clear(this.nav, GROUPS.map(([g, l, ic]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(g === this.group), class: `${g === this.group ? 'on' : ''}${g === 'built' ? ' sep' : ''}`, onclick: () => { this.group = g; } }, glyph(ic), l, h('small', null, g === 'built' ? b.furniture.length : ''))));
    if (this.group === 'built') this.built(view); else if (this.group === 'finish') this.finishes(view); else { const list = [...ITEMS.values()].filter(i => i.furniture?.build?.group === this.group).sort((x, y) => x.furniture!.build!.tier - y.furniture!.build!.tier); clear(this.body, h('div', { class: 'cards' }, [this.group === 'structure' ? this.dig(view) : null, ...list.map(i => this.card(view, i))])); }
    this.body.scrollTop = same ? sc : 0;
  }
  private why(v: GameView, d: ItemDef): string { const k = d.furniture!.build!, b = v.base!; return b.tier < k.tier ? `Needs a ${HUB_TIERS[k.tier]?.name.toLowerCase() ?? 'bigger base'}` : k.blueprint && !b.blueprints.includes(k.blueprint) ? `Needs ${itemName(k.blueprint)}` : affordable(v, k.cost) ? '' : 'Missing materials'; }
  private zone: Zone = 'core';
  /** Paper, paint, floors and ceilings for one part of the base at a time, and the height of the room. */
  private finishes(v: GameView) {
    const b = v.base!, z = this.zone, has = b.finish[z] ?? {}, any = b.dug.length > 0, busy = !!v.self.action, head: Record<Surface, string> = { wall: 'Walls', floor: 'Floor', ceiling: 'Ceiling' };
    const tab = (k: Zone, l: string) => btn(l, () => { this.zone = k; this.sig = ''; }, { class: `zone${z === k ? ' pri' : ''}`, disabled: k === 'dug' && !any, title: k === 'dug' && !any ? 'Dig something out first' : '' });
    const put = (surface: Surface, id: string | null) => { this.ctx.send({ t: 'finish', zone: z, surface, id }); if (id) this.ctx.close(); };
    const up = b.lift < HUB_H.length - 1, cost = raiseCost(b.lift), ok = affordable(v, cost);
    clear(this.body, h('div', { class: 'row fin-zone' }, h('span', { class: 'mut' }, 'Part of the base'), tab('core', 'Main room'), tab('dug', 'Dug-out rooms')),
      h('section', { class: 'fin-lift' }, h('div', null, h('h2', null, `Ceiling height: ${HUB_H[b.lift]!.toFixed(1)} m`), h('p', { class: 'mut' }, up ? `Raise it to ${HUB_H[b.lift + 1]!.toFixed(1)} m everywhere. Built walls grow to meet it.` : 'As high as the rock allows.')), up ? costs(v, cost) : null, up ? btn(ok ? 'Raise ceiling' : 'Missing materials', () => { this.ctx.send({ t: 'raise' }); this.ctx.close(); }, { class: 'pri', disabled: !ok || busy }) : null),
      ...(['wall', 'floor', 'ceiling'] as const).map(s => h('section', null, h('div', { class: 'fin-h' }, h('h2', null, head[s]), has[s] ? btn('Strip back to bare', () => put(s, null)) : h('span', { class: 'mut' }, 'Bare')),
        h('div', { class: 'swatches' }, FINISHES.filter(f => f.surface === s).map(f => { const on = has[s] === f.id, can = affordable(v, f.cost), sw = h('div', { class: 'sw', style: `background-image:url(./art/materials/${f.mat}_col.webp);background-color:#${f.tint.toString(16).padStart(6, '0')}` });
          return h('article', { class: `fin${on ? ' on' : ''}` }, sw, h('b', null, f.name), h('p', { class: 'mut' }, f.text), costs(v, f.cost), btn(on ? 'In use' : can ? 'Use' : 'Missing materials', () => put(s, f.id), { class: on ? '' : 'pri', disabled: on || !can || busy })); })))));
  }
  /** Not a piece: opens the ground next to the base. */
  private dig(v: GameView) {
    const b = v.base!, max = DIG_MAX[Math.min(DIG_MAX.length - 1, b.tier)]!, full = b.dug.length >= max, w = full ? 'Reinforce the base first' : affordable(v, DIG_COST) ? '' : 'Missing materials';
    return h('article', { class: `bcard${full ? ' locked' : ''}` }, h('div', { class: 'bcard-d dig' }, glyph('wall'), h('span', { class: 'dims' }, `${DIG} x ${DIG} x 2.9 m`)),
      h('div', { class: 'bcard-t' }, h('h2', null, 'Dig out'), h('p', null, 'Face an outer wall and clear the ground behind it. Make a corridor, a store, another room.'), h('p', { class: 'mut' }, `${b.dug.length} of ${max} sections dug. An axe, wrench or hammer in hand halves the time.`), costs(v, DIG_COST)),
      h('div', { class: 'bcard-f' }, h('span'), btn(w || 'Dig', () => this.ctx.build('dig'), { class: 'pri', disabled: !!w })));
  }
  private card(v: GameView, d: ItemDef) {
    const f = d.furniture!, k = f.build!, w = this.why(v, d), m = (n: number) => n.toFixed(n < 0.1 ? 2 : 1), locked = !!w && w !== 'Missing materials';
    return h('article', { class: `bcard${locked ? ' locked' : ''}` }, h('div', { class: 'bcard-d' }, pieceDiagram(d), h('span', { class: 'dims' }, `${m(f.footprint.w)} x ${m(f.footprint.d)} x ${m(f.footprint.h)} m`)),
      h('div', { class: 'bcard-t' }, h('h2', null, d.name), h('p', null, f.effect), f.draw || f.generation ? h('p', { class: 'mut' }, f.generation ? `Needs a cable to an outlet` : `Draws ${f.draw} per minute. Needs a cable`) : null, costs(v, k.cost)),
      h('div', { class: 'bcard-f' }, k.tier || k.blueprint ? h('span', { class: 'mut' }, k.tier ? `${HUB_TIERS[k.tier]?.name ?? 'Bigger base'} or larger` : '') : h('span'), btn(w ? [locked ? glyph('lock') : null, w] : 'Build', () => this.ctx.build(d.id), { class: 'pri', disabled: !!w })));
  }
  private built(v: GameView) {
    const b = v.base!, list = [...b.furniture].sort((x, y) => itemName(x.itemId).localeCompare(itemName(y.itemId)));
    clear(this.body, list.length ? h('div', { class: 'blist' }, list.map(f => {
      const d = defs(f.itemId), q = d?.furniture, next = q?.upgrade ? defs(q.upgrade) : undefined, op = (o: 'upgrade' | 'repair' | 'scrap' | 'pickup') => this.ctx.send({ t: 'furniture', uid: f.uid, op: o }), w = next?.furniture?.build ? this.why(v, next) : '';
      const full = (b.containers[f.uid]?.items.length ?? 0) > 0, back = Object.entries(d?.salvage ?? { 'item.component.scrap': 2 }).map(([id, n]) => `${Math.max(1, Math.round(n * (0.5 + f.condition / 2)))} ${itemName(id)}`).join(', '), fix = { 'item.component.scrap': 2, ...(q?.draw ? { 'item.component.wiring': 1 } : {}) };
      return h('article', { class: 'brow' }, q && d ? pieceDiagram(d) : glyph('unknown'), h('div', { class: 'brow-n' }, h('b', null, itemName(f.itemId), d ? null : h('span', { class: 'legacy' }, 'LEGACY')), h('span', { class: f.condition < 0.3 ? 't-bad' : 'mut' }, `Condition ${Math.round(f.condition * 100)}%`), h('div', { class: 'bar' }, h('b', { style: `width:${f.condition * 100}%` }))),
        h('div', { class: 'brow-u' }, next?.furniture?.build ? [h('p', null, h('span', { class: 'mut' }, 'Upgrades to '), next.name), costs(v, next.furniture.build.cost)] : h('p', { class: 'mut' }, this.confirm === f.uid ? '' : 'No further upgrade'), this.confirm === f.uid ? h('p', { class: 't-warn' }, full ? 'Empty it before dismantling' : `Gives back ${back}`) : null),
        h('div', { class: 'row' }, next?.furniture?.build ? btn(w || 'Upgrade', () => op('upgrade'), { class: 'pri', disabled: !!w }) : null, f.condition < 0.99 ? btn('Repair', () => op('repair'), { disabled: !affordable(v, fix), title: Object.entries(fix).map(([i, n]) => `${n} ${itemName(i)}`).join(', ') }) : null,
          btn('Move', () => { this.ctx.close(); op('pickup'); }, { disabled: full, title: full ? 'Empty it first' : 'Pick it up and carry it' }), this.confirm === f.uid ? btn('Confirm', () => { this.confirm = null; op('scrap'); }, { class: 'danger', disabled: full }) : btn('Dismantle', () => { this.confirm = f.uid; })));
    })) : h('p', { class: 'mut' }, 'Nothing built yet. Start with a wall or somewhere to sleep.'));
  }
}
