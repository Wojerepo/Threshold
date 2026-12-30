/** The emote wheel. It never takes the mouse from the game: movement of the mouse steers it while it is up. */
import { EMOTES } from '@threshold/shared';
import { attr, cls, h, show, txt } from './dom.ts';
import { keyLabel, type Ctx } from './lib.ts';
import type { GameView } from '../contracts.ts';

const N = EMOTES.length, KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'BracketLeft', 'BracketRight'], MARK = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '[', ']'], RX = 32, RY = 19.5;
export class EmoteWheel {
  open = false; private at = -1; private x = 0; private y = 0; private since = 0; private stamp = 0; private frames = 0;
  private items = EMOTES.map((e, i) => { const a = (i / N) * Math.PI * 2; return h('div', { class: 'ew-i', id: `ew-${i}`, role: 'option', 'aria-selected': 'false', style: `left:${(Math.sin(a) * RX).toFixed(2)}rem;top:${(-Math.cos(a) * RY).toFixed(2)}rem` }, h('kbd', { 'aria-hidden': 'true' }, MARK[i]!), h('span', null, e.name)); });
  private name = h('b'); private hint = h('small'); private hand = h('i', { class: 'ew-hand', 'aria-hidden': 'true' });
  private live = h('p', { class: 'sr', 'aria-live': 'assertive' });
  readonly el = h('section', { class: 'ewheel', hidden: true, 'aria-label': 'Emotes' }, h('div', { class: 'ew-ring', role: 'listbox', 'aria-label': 'Emotes' }, this.hand, this.items, h('div', { class: 'ew-mid' }, this.name, this.hint)), this.live);
  constructor(private ctx: Ctx) {
    // ahead of the game's own keys, which use the same numbers and arrows
    window.addEventListener('keydown', e => {
      if (!this.open || (e.target as HTMLElement)?.matches?.('input, textarea')) return; const n = KEYS.indexOf(e.code);
      if (n >= 0) { this.set(n); this.choose(); } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') this.set(this.at < 0 ? 0 : (this.at + 1) % N); else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') this.set(this.at < 0 ? N - 1 : (this.at + N - 1) % N);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') this.choose(); else if (e.code === 'Escape') this.cancel(); else return; e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    // when keys really went down and up, however late a slow frame lets us hear of it
    for (const n of ['keydown', 'keyup'] as const) window.addEventListener(n, e => { this.stamp = e.timeStamp; }, true);
    window.addEventListener('blur', () => this.cancel());
  }
  show(v: GameView) {
    if (this.open) { this.cancel(); return; } if (v.self.state !== 'alive' || v.self.hiding) return;
    this.open = true; this.since = this.stamp; this.frames = 0; this.x = this.y = 0; this.at = 0; this.set(-1); show(this.el, true);
  }
  /** The key came up. A tap leaves the wheel open, for choosing with arrows, numbers or a click. */
  release() { if (!this.open) return; if (this.at >= 0) this.choose(); else if (this.stamp - this.since > 350 && this.frames > 8) this.cancel(); }
  /** Called every frame while it is up. */
  steer(dx: number, dy: number) { this.frames++; if (!this.open || (!dx && !dy)) return; this.x += dx; this.y += dy; const d = Math.hypot(this.x, this.y), M = 70; if (d > M) { this.x *= M / d; this.y *= M / d; } if (d > 26) this.set(Math.round((Math.atan2(this.x, -this.y) / (Math.PI * 2)) * N + N) % N); }
  choose() { if (!this.open) return; const e = EMOTES[this.at]; this.cancel(); if (e) this.ctx.send({ t: 'emote', id: e.id }); }
  cancel() { if (!this.open) return; this.open = false; show(this.el, false); }
  private set(i: number) {
    if (i === this.at) return; this.at = i; this.items.forEach((x, k) => { cls(x, 'on', k === i); attr(x, 'aria-selected', String(k === i)); }); const e = EMOTES[i]; cls(this.el, 'none', !e); if (e) this.hand.style.transform = `rotate(${(i / N) * 360}deg)`;
    txt(this.name, e?.name ?? 'Emotes'); txt(this.hint, e ? (e.walk ? 'Works while walking' : e.dur ? 'Standing still' : 'Until you move') : `Move the mouse, or press a number. ${keyLabel(this.ctx.settings.keys['emotes'] ?? 'KeyZ')} or Esc closes`); txt(this.live, e?.name ?? 'Emotes. Arrows to browse, Enter to choose, Escape to close');
  }
}
