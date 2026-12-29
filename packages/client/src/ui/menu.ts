/** Everything outside the game: first-launch warning, main menu, lobby, saves, credits. */
import { btn, clear, h, svg } from './dom.ts';
import { canFull, isFull, setFull } from '../game/fullscreen.ts';
import { SettingsPanel, slider, toggle } from './settings.ts';
import type { Ctx } from './lib.ts';

type Page = 'main' | 'new' | 'host' | 'join' | 'saves' | 'settings' | 'credits';
type SaveRow = { id: string; name: string; updatedAt: string; tier: number; hours: number };
const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? 'unknown date' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
const hours = (n: number) => n < 1 ? `${Math.round(n * 60)} min` : `${n.toFixed(1)} h`;

/** One frame of tape: the same yellow room everybody starts in. */
function backdrop() {
  let m = '<rect width="1600" height="900" fill="#1d1a0e"/><path d="M0 0H1600L1010 330H590z" fill="#8f8763"/><path d="M0 900H1600L1010 610H590z" fill="#6b5a2c"/><path d="M0 0L590 330V610L0 900z" fill="#b39a45"/><path d="M1600 0L1010 330V610L1600 900z" fill="#9c8538"/><path d="M590 330H1010V610H590z" fill="#a8903e"/>';
  for (let i = 1; i < 14; i++) { const k = Math.pow(i / 14, 1.6), x = 590 * (1 - k), y0 = 330 * (1 - k), y1 = 610 + 290 * k; m += `<path d="M${x} ${y0}V${y1}M${1600 - x} ${y0}V${y1}" stroke="#7e6b2b" stroke-width="${1 + k * 3}" opacity=".5"/>`; if (i % 3 === 0) m += `<path d="M${x} ${y0}H${1600 - x}" stroke="#6d674a" stroke-width="${1 + k * 2}"/>`; }
  for (let i = 0; i < 12; i++) m += `<path d="M${606 + i * 35} 330V610" stroke="#8d7831" stroke-width="1.5" opacity=".6"/>`;
  m += '<path d="M700 180h200l24 -58H676z" fill="#fff8d6"/><path d="M728 262h144l11-26H717z" fill="#f5edc4"/><path d="M560 60h480l30-60H530z" fill="#fffbe6"/>';
  m += '<path d="M590 590H1010V610H590zM0 860L590 590V610L0 900zM1600 860L1010 590V610L1600 900z" fill="#d8caa0" opacity=".55"/>';
  m += '<path d="M822 420h92v190h-92z" fill="#0c0a05"/><path d="M822 420h92v190h-6V426h-80v184h-6z" fill="#cdbb85"/><path d="M140 262L330 316V742L140 838z" fill="#0f0c06"/><path d="M140 262L330 316V742L320 747V326L150 278V833L140 838z" fill="#c7b47a"/>';
  return svg(m, '0 0 1600 900', 'mm-bg');
}

export class MenuScreen {
  readonly el = h('div', { class: 'menu', hidden: true }); readonly settings: SettingsPanel;
  private page: Page = 'main'; private saves: SaveRow[] = []; private error = ''; private body = h('div', { class: 'mm-body' }); private busy = false; private file: HTMLInputElement; private confirm: string | null = null;
  constructor(private ctx: Ctx, private setLoading: (t: string | null) => void) {
    this.settings = new SettingsPanel(ctx);
    this.file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => { const f = this.file.files?.[0]; this.file.value = ''; if (f) void this.run('Importing', async () => { await ctx.deps.menu.importSave(f); await this.load(); this.go('saves'); }); } });
  }
  show(error?: string) { this.el.hidden = false; this.error = error ?? ''; this.page = 'main'; if (!this.ctx.settings.seenWarning) this.warning(); else { this.frame(); void this.load().then(() => this.render()); } }
  hide() { this.el.hidden = true; clear(this.el); }
  back(): boolean { if (this.el.hidden || !this.ctx.settings.seenWarning || this.settings.rebinding) return false; if (this.page === 'main') return false; this.go('main'); return true; }
  private async load() { try { this.saves = (await this.ctx.deps.menu.listSaves()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); } catch (e) { this.saves = []; this.error = `Could not read your saves. ${msg(e)}`; } }
  private async run(label: string, fn: () => Promise<void>) {
    if (this.busy) return; this.busy = true; this.error = ''; this.setLoading(label);
    try { await fn(); } catch (e) { this.error = msg(e); if (!this.el.hidden) this.render(); } finally { this.busy = false; this.setLoading(null); }
  }
  private go(p: Page) { this.page = p; this.error = ''; this.confirm = null; this.render(); }

  private warning() {
    const s = this.ctx.settings, go = () => { this.ctx.save({ seenWarning: true }); this.show(); };
    const body = h('div', { class: 'warnbox' }, h('h1', null, 'Before you start'),
      h('p', null, 'This game contains flashing lights, flicker, static and distorted images. These may trigger seizures in people with photosensitive epilepsy, even with no history of it.'),
      h('p', null, 'Stop playing and see a doctor if you feel dizzy, notice your vision change, or your muscles twitch.'),
      toggle('Flicker', s.flicker, v => this.ctx.save({ flicker: v }), 'Off removes flashing lights and strobing'), slider('Glitch intensity', s.glitch, 0, 1, 0.05, n => `${Math.round(n * 100)}%`, v => this.ctx.save({ glitch: v }), 'Distortion in the picture and the interface'),
      h('div', { class: 'row' }, btn('Turn off flicker and glitch', () => { this.ctx.save({ flicker: false, glitch: 0, warp: false, aberration: false }); this.warning(); }), btn('Continue', go, { class: 'pri' })), h('p', { class: 'mut' }, 'You can change all of this later in Settings, under Accessibility.'));
    clear(this.el, body); body.querySelector<HTMLButtonElement>('.pri')!.focus();
  }
  private frame() {
    const name = h('input', { type: 'text', maxlength: '20', id: 'mm-name', value: this.ctx.settings.playerName, onchange: () => this.ctx.save({ playerName: name.value.trim() || 'Wanderer' }) });
    clear(this.el, backdrop(), h('div', { class: 'mm-shade' }), h('div', { class: 'mm-osd' }, h('span', null, '\u25b6 PLAY'), h('span', null, 'SP  0:00:00')), h('div', { class: 'mm-in' }, h('h1', { class: 'mm-title' }, 'THRESHOLD'), this.body), h('div', { class: 'mm-foot' }, h('label', { for: 'mm-name' }, 'Your name'), name), this.file);
    this.render();
  }
  private render() {
    const m = this.ctx.deps.menu, last = this.saves[0], err = this.error ? h('p', { class: 'mm-err', role: 'alert' }, this.error) : null;
    this.el.classList.toggle('wide', this.page !== 'main');
    const item = (label: string, note: string | null, fn: () => void, disabled = false) => h('button', { type: 'button', class: 'mm-i', disabled, onclick: fn }, h('span', null, label), note ? h('small', null, note) : null);
    const sub = (title: string, ...kids: Parameters<typeof h>[2][]) => clear(this.body, h('div', { class: `mm-panel p-${this.page}` }, h('div', { class: 'mm-ph' }, h('h2', null, title), btn('Back', () => this.go('main'))), err, kids));
    if (this.page === 'main') {
      clear(this.body, err, h('nav', { class: 'mm-list' },
        last ? item('Continue', last.name, () => void this.run('Opening the base', () => m.playSolo(last.id, last.name))) : null, item('New base', null, () => this.go('new')),
        item('Host lobby', m.canHost ? null : 'Needs the desktop app or a server', () => this.go('host'), !m.canHost), item('Join lobby', null, () => this.go('join')), item('Saves', null, () => this.go('saves')), item('Settings', null, () => this.go('settings')), item('Credits', null, () => this.go('credits')), canFull() ? item(isFull() ? 'Leave full screen' : 'Full screen', null, () => void setFull(!isFull()).then(ok => { if (!ok) this.error = 'This window does not allow full screen.'; setTimeout(() => this.render(), 150); })) : null, m.quit ? item('Quit', null, () => m.quit!()) : null));
      this.body.querySelector<HTMLButtonElement>('.mm-i')?.focus({ preventScroll: true });
    } else if (this.page === 'new') {
      const inp = h('input', { type: 'text', id: 'nb', maxlength: '32', value: 'Anchor base' });
      sub('New base', h('form', { class: 'form', onsubmit: (e: Event) => { e.preventDefault(); void this.run('Finding somewhere quiet', () => m.playSolo(null, inp.value.trim() || 'Anchor base')); } }, h('label', { for: 'nb' }, 'Base name'), inp, h('p', { class: 'mut' }, 'You start alone. Host this base from the main menu when you want company.'), h('button', { type: 'submit', class: 'btn pri' }, 'Start'))); inp.select();
    } else if (this.page === 'host') {
      const inp = h('input', { type: 'text', id: 'hb', maxlength: '32', value: 'Anchor base' });
      sub('Host lobby', h('p', null, 'Up to six people can play. The game asks your router to let friends in, then puts an invite to send them in the pause menu. If Windows asks about the firewall, allow it.'), this.saves.length ? h('div', { class: 'saves' }, this.saves.map(s => h('div', { class: 'save' }, this.info(s), btn('Host', () => void this.run('Opening the lobby', () => m.hostLobby(s.id, s.name)), { class: 'pri' })))) : null,
        h('form', { class: 'form inline', onsubmit: (e: Event) => { e.preventDefault(); void this.run('Opening the lobby', () => m.hostLobby(null, inp.value.trim() || 'Anchor base')); } }, h('label', { for: 'hb' }, 'Or a new base'), inp, h('button', { type: 'submit', class: 'btn' }, 'Host new base')));
    } else if (this.page === 'join') {
      const saved = get('threshold.lastAddress'), addr = h('input', { type: 'text', id: 'ja', value: saved, placeholder: 'Leave blank for this server', spellcheck: 'false' }), code = h('input', { type: 'text', id: 'jc', class: 'code', maxlength: '60', placeholder: 'Invite', autocomplete: 'off', spellcheck: 'false', required: true });
      sub('Join lobby', h('form', { class: 'form', onsubmit: (e: Event) => { e.preventDefault(); const c = code.value.trim().toUpperCase(); if (!c) return; put('threshold.lastAddress', addr.value.trim()); void this.run('Knocking', () => m.joinLobby(addr.value.trim(), c)); } }, h('label', { for: 'jc' }, 'Invite'), code, h('p', { class: 'mut' }, 'The host copies it from their pause menu. A five-letter room code works too, together with an address.'), h('label', { for: 'ja' }, 'Address, only with a room code'), addr, h('button', { type: 'submit', class: 'btn pri' }, 'Join'))); code.focus();
    } else if (this.page === 'saves') {
      sub('Saves', this.saves.length ? h('div', { class: 'saves' }, this.saves.map(s => h('div', { class: 'save' }, this.info(s), this.confirm === s.id
        ? h('div', { class: 'row' }, h('span', null, 'Delete for good?'), btn('Delete', () => void this.run('Deleting', async () => { await m.deleteSave(s.id); await this.load(); this.confirm = null; this.render(); }), { class: 'danger' }), btn('Keep', () => { this.confirm = null; this.render(); }))
        : h('div', { class: 'row' }, btn('Play', () => void this.run('Opening the base', () => m.playSolo(s.id, s.name)), { class: 'pri' }), btn('Export', () => void this.run('Exporting', () => m.exportSave(s.id))), btn('Delete', () => { this.confirm = s.id; this.render(); }))))) : h('p', null, 'No saves yet. Start a new base, or import one.'), h('div', { class: 'row' }, btn('Import save file', () => this.file.click())));
    } else if (this.page === 'settings') { this.settings.render(); sub('Settings', this.settings.el); }
    else sub('Credits', h('div', { class: 'cred' }, h('h3', null, 'Source material'), h('p', null, 'The setting, level names and entity names are derived from the Backrooms Wiki on Fandom, by its contributors, used under CC BY-SA 3.0.'), h('p', null, 'backrooms.fandom.com', h('br'), 'creativecommons.org/licenses/by-sa/3.0'), h('p', null, 'Changes were made: descriptions, statistics and behaviours were rewritten for this game. Material derived from the wiki stays under the same licence.'), h('h3', null, 'This game'), h('p', null, 'THRESHOLD is an unofficial fan work. It is not affiliated with or endorsed by Fandom or the wiki.'), h('p', null, 'Built with three.js and Colyseus, both under the MIT licence.')));
  }
  private info(s: SaveRow) { return h('div', { class: 'save-i' }, h('i', { class: 'reel', 'aria-hidden': 'true' }), h('b', null, s.name), h('span', { class: 'mut' }, `Tier ${s.tier}, ${hours(s.hours)} played, saved ${when(s.updatedAt)}`)); }
}
const msg = (e: unknown) => e instanceof Error && e.message ? e.message : 'Something went wrong. Try again.';
const get = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
