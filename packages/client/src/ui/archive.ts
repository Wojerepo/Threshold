/** The Archive: a paper field journal. Read-only anywhere, actions only at the desk. */
import type { ArchiveDef } from '@threshold/shared';
import { RESOLVE_COST, unlockCost } from '@threshold/shared';
import { ARCHIVE, ENTITIES, FLOORS, ITEMS, MILESTONES, RECIPES } from '@threshold/content';
import type { GameView } from '../contracts.ts';
import { btn, clear, cls, h, svg, txt } from './dom.ts';
import { SILHOUETTE, glyph, glyphFor, glyphMarkup } from './icons.ts';
import { DANGER, type Panel } from './stations.ts';
import { defs, floorTitle, fullDocs, have, itemName, type Ctx } from './lib.ts';

type Tab = ArchiveDef['category'] | 'floors' | 'plans' | 'goals';
const TABS: [Tab, string][] = [['entity', 'Entities'], ['room', 'Rooms'], ['anomaly', 'Anomalies'], ['resource', 'Resources'], ['floors', 'Destinations'], ['plans', 'Blueprints'], ['goals', 'Milestones']];
const redact = (s: string, max = 40) => h('span', { class: 'redact', role: 'img', 'aria-label': 'Redacted' }, s.split(/\s+/).slice(0, max).map(w => [h('i', { style: `width:${Math.min(12, w.length) * 0.55}em` }), ' ']));

function drawing(a: ArchiveDef) {
  if (a.category === 'resource') { const id = ITEMS.has(a.subject) ? a.subject : a.id.replace(/^archive\.resource\./, 'item.'); return svg(`<g transform="translate(26 16) scale(2)" class="line thin">${glyphMarkup(glyphFor(id, defs(id)))}</g>`, '0 0 100 80', 'sil'); }
  const e = a.category === 'entity' ? ENTITIES.get(a.subject) ?? [...ENTITIES.values()].find(x => x.doc.archive === a.id) : undefined;
  return svg(SILHOUETTE[e?.look.shape ?? (a.category === 'room' ? 'room' : 'anomaly')] ?? SILHOUETTE['anomaly']!, '0 0 100 80', 'sil');
}
export class ArchivePanel implements Panel {
  readonly el: HTMLElement; readOnly = false;
  private tab: Tab = 'entity'; private pick: string | null = null; private sig = ''; private tabs: HTMLElement;
  private left = h('div', { class: 'page left' }); private right = h('div', { class: 'page right' }); private rp = h('span', { class: 'rp' }); private dev: HTMLButtonElement; private ro = h('span', { class: 'ro' });
  constructor(private ctx: Ctx) {
    this.tabs = h('div', { class: 'j-tabs', role: 'tablist' }, TABS.map(([id, l]) => h('button', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => { this.tab = id; this.pick = null; } }, l)));
    this.dev = btn('Develop footage', () => ctx.send({ t: 'develop' }), { class: 'ink' });
    this.el = h('div', { class: 'journal' }, this.tabs, h('div', { class: 'j-top' }, this.rp, this.ro, this.dev), h('div', { class: 'spread' }, this.left, this.right));
  }
  update(view: GameView) {
    const b = view.base; if (!b) return;
    const sig = [b.rev, view.inv?.rev, this.tab, this.pick, this.readOnly].join('|'); if (sig === this.sig) return; this.sig = sig;
    for (const t of this.tabs.children) { const on = (t as HTMLElement).dataset['tab'] === this.tab; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); }
    txt(this.rp, `${b.rp} research points`); txt(this.ro, this.readOnly ? 'Reading copy. Spend points at the archive desk in the base' : '');
    cls(this.dev, 'gone', this.readOnly); this.dev.disabled = !b.undeveloped; txt(this.dev, b.undeveloped ? `Develop footage (${b.undeveloped})` : 'No footage to develop');
    const sl = this.left.dataset['tab'] === this.tab ? this.left.scrollTop : 0; this.left.dataset['tab'] = this.tab;
    if (this.tab === 'floors') this.floors(view); else if (this.tab === 'plans') this.plans(view); else if (this.tab === 'goals') this.goals(view); else this.entries(view, this.tab);
    this.left.scrollTop = sl;
  }
  private entries(view: GameView, cat: ArchiveDef['category']) {
    const b = view.base!, all = [...ARCHIVE.values()].filter(a => a.category === cat), lvl = (id: string) => b.archive[id]?.level ?? 0;
    const legacy = cat === 'entity' ? Object.keys(b.archive).filter(id => !ARCHIVE.has(id)) : [];
    const cur = all.find(a => a.id === this.pick) ?? all.find(a => lvl(a.id) > 0) ?? all[0];
    clear(this.left, h('p', { class: 'j-count' }, `${all.filter(a => lvl(a.id) === 2).length} of ${all.length} documented in full, ${all.filter(a => lvl(a.id) === 1).length} in part`),
      h('div', { class: 'pols' }, all.map((a, i) => {
        const l = lvl(a.id);
        return h('button', { type: 'button', class: `pol l${l}${a === cur ? ' on' : ''}`, style: `--r:${((i * 37) % 5) - 2}deg`, onclick: () => { this.pick = a.id; } },
          h('span', { class: 'photo' }, l ? drawing(a) : h('b', null, '?')), h('span', { class: 'cap' }, l ? a.title : 'Unknown'), h('span', { class: 'lv' }, l === 2 ? 'Full' : l ? 'Partial' : 'No footage'));
      })),
      legacy.length ? h('p', { class: 'mut' }, 'Legacy entries kept from another build: ', legacy.join(', ')) : null);
    if (!cur) { clear(this.right, h('p', null, 'Nothing filed here yet.')); return; }
    const l = lvl(cur.id), rec = b.archive[cur.id];
    const line = (label: string, v: string | undefined) => v ? h('p', null, h('b', null, `${label} `), l === 2 ? v : redact(v, 14)) : null;
    clear(this.right,
      h('div', { class: 'dos-h' }, h('span', { class: `photo big l${l}` }, l ? drawing(cur) : h('b', null, '?')),
        h('div', null, h('h2', null, l ? cur.title : redact(cur.title)), cur.threat !== undefined ? h('p', null, `Threat: ${l ? DANGER[Math.min(5, cur.threat)]!.toLowerCase() : 'unknown'}`) : null,
          h('p', { class: 'stamp' }, l === 2 ? 'Documented' : l === 1 ? 'Partial record' : 'No record'), rec ? h('p', { class: 'mut' }, `${rec.shots} ${rec.shots === 1 ? 'capture' : 'captures'} on file`) : null)),
      l === 0 ? h('div', null, h('p', { class: 'note' }, 'Get it on film, tape or scanner and bring the footage home.'), h('p', null, redact(cur.partial || cur.full)))
        : h('div', null, h('p', { class: 'typed' }, cur.partial), l === 2 ? h('p', { class: 'typed' }, cur.full) : h('div', null, h('p', null, redact(cur.full)), h('p', { class: 'note' }, `Clearer footage completes this entry. Worth up to ${cur.rp} RP.`))),
      l ? [line('Weakness.', cur.weakness), line('Found.', cur.found), line('Leaves behind.', cur.drops)] : null,
      l === 2 && cur.variants?.length ? h('div', { class: 'vars' }, h('h3', null, 'Conflicting reports'),
        cur.variants.map(v => h('div', { class: 'var' }, h('p', null, h('b', null, `${v.source}: `), v.claim), rec?.resolved ? h('p', { class: 'note' }, v.verdict) : null)),
        rec?.resolved ? null : this.readOnly ? h('p', { class: 'mut' }, 'Unresolved') : btn(`Resolve reports, ${RESOLVE_COST} RP`, () => this.ctx.send({ t: 'resolve', archiveId: cur.id }), { class: 'ink', disabled: b.rp < RESOLVE_COST })) : null);
  }
  private floors(view: GameView) {
    const b = view.base!, docs = fullDocs(b), all = [...FLOORS.values()].sort((x, y) => x.number - y.number);
    const cur = all.find(f => f.id === this.pick) ?? all.find(f => !b.unlocked.includes(f.id) && f.status === 'active') ?? all[0];
    clear(this.left, h('p', { class: 'j-count' }, `${b.unlocked.length} of ${all.length} destinations open`), h('div', { class: 'j-list' }, all.map(f => {
      const o = b.unlocked.includes(f.id);
      return h('button', { type: 'button', class: f === cur ? 'on' : '', onclick: () => { this.pick = f.id; } }, glyph(o ? 'check' : 'lock'), h('b', null, `Level ${f.number}`), h('span', null, f.subtitle || f.name), h('em', null, o ? 'Open' : f.status === 'pending' ? 'No signal' : 'Locked'));
    })));
    if (!cur) { clear(this.right); return; }
    const o = b.unlocked.includes(cur.id), k = cur.unlock.key, hasK = !k || have(view, k) > 0, cost = unlockCost(cur), ok = hasK && docs >= cur.unlock.docs && b.rp >= cost && cur.status === 'active';
    const need = (met: boolean, s: string) => h('li', { class: met ? 'ok' : 'no' }, glyph(met ? 'check' : 'cross'), s);
    clear(this.right, h('h2', null, floorTitle(cur)), h('p', { class: 'typed' }, o ? cur.summary : cur.unlock.hint), h('p', null, `Danger: ${DANGER[cur.danger]!.toLowerCase()}`),
      cur.status === 'pending' ? h('p', { class: 'note' }, 'The channel exists. Nothing answers on it yet.') : o ? h('p', { class: 'stamp' }, 'Open')
        : h('div', null, h('h3', null, 'To open this channel'), h('ul', { class: 'costs' }, k ? need(hasK, itemName(k)) : null, need(docs >= cur.unlock.docs, `${Math.min(docs, cur.unlock.docs)} of ${cur.unlock.docs} subjects documented in full`), need(b.rp >= cost, `${Math.min(b.rp, cost)} of ${cost} research points`)),
          this.readOnly ? null : btn(`Unlock Level ${cur.number}`, () => this.ctx.send({ t: 'unlock', floorId: cur.id }), { class: 'ink', disabled: !ok })));
  }
  private plans(view: GameView) {
    const b = view.base!, all = [...ITEMS.values()].filter(i => i.category === 'blueprint'), known = b.blueprints, legacy = known.filter(id => !ITEMS.has(id));
    const cur = all.find(i => i.id === this.pick) ?? all.find(i => known.includes(i.id)) ?? all[0];
    clear(this.left, h('p', { class: 'j-count' }, `${known.length - legacy.length} of ${all.length} blueprints known`), h('div', { class: 'j-list' }, all.map(i => {
      const k = known.includes(i.id);
      return h('button', { type: 'button', class: i === cur ? 'on' : '', onclick: () => { this.pick = i.id; } }, glyph(k ? 'check' : 'lock'), h('b', { class: 'wide' }, k ? i.name : redact(i.name)), h('em', null, k ? 'Known' : 'Not found'));
    }), legacy.map(id => h('div', { class: 'leg' }, id, h('span', { class: 'legacy' }, 'LEGACY')))));
    if (!cur) { clear(this.right, h('p', null, 'No blueprints on file.')); return; }
    const k = known.includes(cur.id);
    clear(this.right, h('h2', null, k ? cur.name : redact(cur.name)), k ? [h('p', { class: 'typed' }, cur.description), (cur.blueprint?.recipes ?? []).map(r => {
      const d = RECIPES.get(r);
      return h('div', { class: 'var' }, h('b', null, d?.name ?? r), h('p', { class: 'mut' }, d ? (d.station === 'hand' ? 'Made by hand' : d.station === 'stove' ? 'Made on a stove' : 'Made at a workbench') : 'Legacy recipe'), d ? h('p', null, Object.entries(d.inputs).map(([i, n]) => `${n} ${itemName(i)}`).join(', ')) : null);
    })] : h('p', { class: 'note' }, 'Find the drawing in a level, carry it home and read it.'));
  }
  private goals(view: GameView) {
    const b = view.base!, n = (c: string) => Object.entries(b.archive).filter(([id, a]) => a.level === 2 && (c === 'any' || ARCHIVE.get(id)?.category === c)).length;
    clear(this.left, h('p', { class: 'j-count' }, `${b.milestones.length} of ${MILESTONES.length} milestones reached`), h('div', { class: 'goals' }, MILESTONES.map(m => {
      const done = b.milestones.includes(m.id), v = done ? m.count : Math.min(m.count, n(m.category));
      return h('div', { class: `goal${done ? ' done' : ''}` }, glyph(done ? 'check' : 'page'), h('div', null, h('p', null, m.text), h('div', { class: 'bar' }, h('b', { style: `width:${(v / m.count) * 100}%` }))), h('span', null, `${v}/${m.count}`), h('em', null, `${m.rp} RP${m.reward ? `, ${itemName(m.reward)}` : ''}`));
    })));
    const s = Object.entries(b.stats);
    clear(this.right, h('h2', null, 'Base record'), h('dl', { class: 'facts' }, s.map(([k, v]) => [h('dt', null, k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())), h('dd', null, String(Math.round(v)))])), s.length ? null : h('p', { class: 'mut' }, 'Nothing recorded yet.'));
  }
  hide() { this.sig = ''; }
}
