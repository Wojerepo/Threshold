/** The host's console: a line to type on and what came back. */
import { CONSOLE } from '@threshold/shared';
import { ENTITIES, FLOORS, ITEMS } from '@threshold/content';
import { btn, h, show } from './dom.ts';
import type { Ctx } from './lib.ts';

export class HostConsole {
  open = false; private log = h('div', { class: 'hc-log', role: 'log', 'aria-live': 'polite', tabindex: '0' }); private input = h('input', { type: 'text', class: 'hc-in', maxlength: '200', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Console command', placeholder: 'help' });
  readonly el = h('section', { class: 'hostcon', hidden: true, 'aria-label': 'Host console' }, h('header', null, h('h2', null, 'Host console'), btn('Close', () => this.hide(), { class: 'x' })), this.log, h('div', { class: 'hc-row' }, h('span', { 'aria-hidden': 'true' }, '>'), this.input));
  private past: string[] = []; private at = 0; private ring: { list: string[]; i: number; set: string } | null = null;
  constructor(private ctx: Ctx, private closed: () => void) {
    this.el.addEventListener('keydown', e => {
      const code = this.ctx.settings.keys['console']; e.stopPropagation();
      if (e.key === 'Escape' || (e.code === code && e.code === 'Backquote')) { e.preventDefault(); this.hide(); return; }
      if (e.target !== this.input) return; if (e.key !== 'Tab' && e.key !== 'Shift') this.ring = null;
      if (e.key === 'Enter') { const t = this.input.value.trim(); if (!t) return; if (this.past.at(-1) !== t) this.past.push(t); this.at = this.past.length; this.input.value = ''; this.add([`> ${t}`], 'me'); this.ctx.send({ t: 'console', text: t }); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); this.at = Math.max(0, Math.min(this.past.length, this.at + (e.key === 'ArrowUp' ? -1 : 1))); this.input.value = this.past[this.at] ?? ''; }
      else if (e.key === 'Tab' && this.input.value.trim()) { e.preventDefault(); this.finish(e.shiftKey ? -1 : 1); }
    });
  }
  show() { if (this.open) return; this.open = true; show(this.el, true); if (!this.log.childElementCount) this.add(['Type a command and press Enter. Type help for the list. What you change here is saved with the base.'], 'dim'); this.input.focus(); this.log.scrollTop = 1e6; }
  hide(quiet = false) { if (!this.open) return; this.open = false; this.input.blur(); show(this.el, false); if (!quiet) this.closed(); }
  reset() { this.hide(true); this.log.replaceChildren(); this.input.value = ''; }
  add(lines: string[], cls = '') { for (const l of lines) this.log.append(h('div', { class: `hc-l ${cls}` }, l)); while (this.log.childElementCount > 400) this.log.firstElementChild!.remove(); this.log.scrollTop = 1e6; }
  /** Tab: finish the word, and again for the next one that fits. */
  private finish(step: number) {
    const v = this.input.value; if (this.ring && this.ring.set === v) { const r = this.ring; r.i = (r.i + step + r.list.length) % r.list.length; this.input.value = r.set = r.list[r.i]!; return; }
    const m = /^(\/?\s*)(\S+)(?:\s+(.*))?$/.exec(v); if (!m) return; const [, lead = '', cmd = '', rest] = m; let list: string[];
    if (rest === undefined && !/\s$/.test(v)) list = CONSOLE.filter(c => c.name.startsWith(cmd.toLowerCase())).map(c => `${lead}${c.name}${c.args ? ' ' : ''}`);
    else {
      const arg = CONSOLE.find(c => c.name === cmd.toLowerCase())?.arg ?? 'none', to = arg === 'item' ? /^(.*\sto\s+)(.*)$/i.exec(rest ?? '') : null, q = (to?.[2] ?? rest ?? '').toLowerCase(), people = ['me', ...(this.ctx.view()?.players.map(p => p.name) ?? []), 'all'].filter(Boolean);
      const from = to || arg === 'player' ? people : arg === 'item' ? [...ITEMS.values()].map(i => i.name) : arg === 'creature' ? [...ENTITIES.values()].map(e => e.name) : arg === 'level' ? [...FLOORS.values()].filter(f => f.status === 'active').map(f => f.subtitle || f.name).concat(cmd === 'open' ? 'random' : 'all') : arg === 'onoff' ? ['on', 'off'] : [];
      list = [...new Set(from)].filter(n => n.toLowerCase().includes(q)).sort((a, b) => +b.toLowerCase().startsWith(q) - +a.toLowerCase().startsWith(q) || a.localeCompare(b)).map(n => `${lead}${cmd} ${to?.[1] ?? ''}${n}`);
    }
    if (!list.length) return; this.ring = { list, i: 0, set: list[0]! }; this.input.value = list[0]!;
  }
}
