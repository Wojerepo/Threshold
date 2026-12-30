import { canFull, isFull, setFull } from '../game/fullscreen.ts';
import type { Difficulty, Settings } from '@threshold/shared';
import { DEFAULT_KEYS } from '@threshold/shared';
import type { GameView } from '../contracts.ts';
import { btn, clear, h } from './dom.ts';
import { inHub, keyLabel, type Ctx } from './lib.ts';

const KEY_LABELS: [string, [string, string][]][] = [
  ['Movement', [['forward', 'Walk forward'], ['back', 'Walk back'], ['left', 'Step left'], ['right', 'Step right'], ['sprint', 'Sprint'], ['crouch', 'Crouch'], ['jump', 'Jump']]],
  ['Hands', [['interact', 'Interact'], ['alt', 'Haul or pick up'], ['drop', 'Drop or put down'], ['reload', 'Reload'], ['rotate', 'Rotate item or furniture'], ['light', 'Flashlight'], ['camera', 'Raise camera'], ['slot1', 'Hotbar 1 (or scroll)'], ['slot2', 'Hotbar 2'], ['slot3', 'Hotbar 3'], ['slot4', 'Hotbar 4'], ['slot5', 'Hotbar 5'], ['slot6', 'Hotbar 6']]],
  ['Team and screens', [['inventory', 'Inventory'], ['archive', 'Archive'], ['build', 'Build menu'], ['cord', 'Plug in or unplug a cord'], ['chat', 'Chat'], ['talk', 'Push to talk'], ['ping', 'Ping'], ['showId', 'Show ID']]],
];
type NumKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
let uid = 0;
const field = (label: string, note: string | undefined, control: (id: string) => Node) => { const id = `set-${uid++}`; return h('div', { class: 'field' }, h('div', { class: 'f-l' }, h('label', { for: id, id: `${id}-l` }, label), note ? h('small', null, note) : null), control(id)); };
export const toggle = (label: string, on: boolean, set: (v: boolean) => void, note?: string) => field(label, note, id => {
  const b = h('button', { type: 'button', id, role: 'switch', class: 'sw', 'aria-checked': String(on), 'aria-labelledby': `${id}-l`, onclick: () => { on = !on; b.setAttribute('aria-checked', String(on)); set(on); } }, h('i')); return b;
});
export const slider = (label: string, v: number, min: number, max: number, step: number, fmt: (n: number) => string, set: (v: number) => void, note?: string, live = true) => field(label, note, id => {
  const out = h('output', { for: id }, fmt(v)), go = () => set(Number(inp.value));
  const inp = h('input', { type: 'range', id, min, max, step, oninput: () => { out.textContent = fmt(Number(inp.value)); if (live) go(); }, onchange: () => { if (!live) go(); } }); inp.value = String(v);
  return h('span', { class: 'sl' }, inp, out);
});
export const choice = <T extends string | number>(label: string, v: T, opts: [T, string][], set: (v: T) => void, note?: string) => field(label, note, id => {
  const wrap = h('div', { class: 'seg', role: 'radiogroup', id, 'aria-labelledby': `${id}-l` }, opts.map(([k, l]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === v), onclick: (e: MouseEvent) => { for (const c of wrap.children) c.setAttribute('aria-checked', String(c === e.currentTarget)); set(k); } }, l))); return wrap;
});
const pct = (n: number) => `${Math.round(n * 100)}%`;
type Group = 'Accessibility' | 'Controls' | 'Audio' | 'Video' | 'Difficulty';

export class SettingsPanel {
  readonly el: HTMLElement; private group: Group = 'Accessibility'; private body = h('div', { class: 'set-body' }); private nav = h('div', { class: 'set-nav', role: 'tablist' }); private stop: (() => void) | null = null;
  constructor(private ctx: Ctx) { this.el = h('div', { class: 'set' }, this.nav, this.body); }
  get rebinding() { return !!this.stop; }
  cancelRebind() { this.stop?.(); }
  private host(): GameView | null { const v = this.ctx.view(); return v && v.self.isHost && v.base ? v : null; }
  render() {
    this.stop?.(); const groups: Group[] = ['Accessibility', 'Controls', 'Audio', 'Video', ...(this.host() ? ['Difficulty' as const] : [])];
    if (!groups.includes(this.group)) this.group = 'Accessibility';
    clear(this.nav, groups.map(g => h('button', { type: 'button', role: 'tab', 'aria-selected': String(g === this.group), class: g === this.group ? 'on' : '', onclick: () => { this.group = g; this.render(); } }, g)));
    clear(this.body, this[({ Accessibility: 'access', Controls: 'controls', Audio: 'audio', Video: 'video', Difficulty: 'difficulty' } as const)[this.group]]()); this.body.scrollTop = 0;
  }
  private n(k: NumKey, label: string, min: number, max: number, step: number, fmt = pct, note?: string, live = true) { return slider(label, this.ctx.settings[k], min, max, step, fmt, v => this.ctx.save({ [k]: v }), note, live); }
  private b(k: BoolKey, label: string, note?: string) { return toggle(label, this.ctx.settings[k], v => this.ctx.save({ [k]: v }), note); }
  private access() {
    const s = this.ctx.settings;
    return [h('h3', null, 'Flashing and motion'),
      this.n('glitch', 'Glitch intensity', 0, 1, 0.05, pct, 'Scales every distortion in the picture and the interface'), this.b('flicker', 'Flicker', 'Flashing lights, stuttering digits and strobing'), this.b('warp', 'Warping'), this.b('aberration', 'Colour fringing'), this.b('scanlines', 'Scanlines'), this.b('grain', 'Film grain'),
      this.b('headBob', 'Head bob'), this.b('maskFrame', 'Mask edges in view'), this.n('cameraSway', 'Camera sway', 0, 1, 0.05), this.n('fov', 'Field of view', 60, 110, 1, v => `${v}\u00b0`),
      h('h3', null, 'Reading and hearing'),
      this.b('subtitles', 'Subtitles', 'Speech and important sounds, with an arrow toward the source'), choice('Subtitle size', s.subtitleSize, [[1, 'Small'], [2, 'Medium'], [3, 'Large']], v => this.ctx.save({ subtitleSize: v })),
      choice('Colours', s.colorMode, [['default', 'Default'], ['deuteranopia', 'Deuteranopia'], ['protanopia', 'Protanopia'], ['tritanopia', 'Tritanopia'], ['highContrast', 'High contrast']], v => this.ctx.save({ colorMode: v }), 'Status always has an icon or a label as well'),
      this.n('uiScale', 'Interface scale', 0.8, 1.4, 0.05, pct, undefined, false), this.n('brightness', 'Brightness', 0.6, 1.8, 0.05)];
  }
  private controls() {
    const list = KEY_LABELS.map(([title, keys]) => [h('h3', null, title), h('div', { class: 'keys' }, keys.map(([k, l]) => this.keyRow(k, l)))]);
    return [this.n('sensitivity', 'Mouse sensitivity', 0.1, 3, 0.05, v => v.toFixed(2)), this.b('invertY', 'Invert vertical look'), this.b('holdCrouch', 'Hold to crouch', 'Off makes crouch a toggle'), list, h('div', { class: 'row' }, btn('Reset keys to default', () => { this.ctx.save({ keys: { ...DEFAULT_KEYS } }); this.render(); }))];
  }
  private keyRow(action: string, label: string) {
    const keys = this.ctx.settings.keys, code = keys[action] ?? DEFAULT_KEYS[action], shared = (a: string) => (a === 'reload' && action === 'rotate') || (a === 'rotate' && action === 'reload');
    const clash = KEY_LABELS.flatMap(g => g[1]).filter(([a]) => a !== action && !shared(a) && (keys[a] ?? DEFAULT_KEYS[a]) === code).map(x => x[1].toLowerCase());
    const b = h('button', { type: 'button', class: 'key', 'aria-label': `${label}, bound to ${keyLabel(code)}. Press to change`, onclick: () => this.listen(action, b) }, keyLabel(code));
    return h('div', { class: `key-row${clash.length ? ' clash' : ''}` }, h('span', null, label, clash.length ? h('small', null, `Also ${clash.join(', ')}`) : null), b);
  }
  private listen(action: string, b: HTMLElement) {
    this.stop?.(); b.textContent = 'Press a key'; b.classList.add('wait');
    const key = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code !== 'Escape') this.ctx.save({ keys: { ...this.ctx.settings.keys, [action]: e.code } }); this.stop?.(); const at = this.body.scrollTop; this.render(); this.body.scrollTop = at; };
    const away = (e: PointerEvent) => { if (e.target !== b) { this.stop?.(); this.render(); } };
    window.addEventListener('keydown', key, true); window.addEventListener('pointerdown', away, true);
    // cleared on the next task so an Escape that cancels a rebind cannot also close the menu
    this.stop = () => { window.removeEventListener('keydown', key, true); window.removeEventListener('pointerdown', away, true); setTimeout(() => { this.stop = null; }, 0); };
  }
  private audio() {
    return [h('h3', null, 'Volume'), this.n('master', 'Master', 0, 1, 0.05), this.n('ambience', 'Ambience', 0, 1, 0.05), this.n('effects', 'Effects', 0, 1, 0.05), this.n('voice', 'Voices', 0, 1, 0.05), this.n('music', 'Music', 0, 1, 0.05),
      h('h3', null, 'Microphone'), this.b('micEnabled', 'Use microphone', 'Entities can hear you too'), this.b('pushToTalk', 'Push to talk', 'Off keeps the microphone open')];
  }
  /** Reads the real state, because Escape or the browser can leave full screen without us. */
  private full() {
    if (!canFull()) return h('p', { class: 'mut' }, 'This window does not allow full screen. Open the page in its own tab, or use the desktop app.');
    const at = isFull(); return choice('Display', at ? 'full' : 'window', [['window', 'Window'], ['full', 'Full screen']], v => { void setFull(v === 'full').then(() => this.render()); }, 'Alt+Enter or F11 switches at any time');
  }
  private video() {
    const s = this.ctx.settings;
    return [this.full(), choice('Quality', s.quality, [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], v => this.ctx.save({ quality: v })), choice('Rooms drawn through doors', s.portalDepth, [[1, 'One'], [2, 'Two']], v => this.ctx.save({ portalDepth: v }), 'Two shows the room beyond the next room, at a cost')];
  }
  private difficulty() {
    const v = this.host()!, d: Difficulty = { ...v.base!.difficulty }, off = !!v.run || !inHub(v), send = (k: keyof Difficulty) => (n: number) => { d[k] = n; this.ctx.send({ t: 'difficulty', d: { ...d } }); }, x = (n: number) => `${n.toFixed(2)}x`;
    if (off) return h('p', { class: 'mut' }, 'Difficulty can only change in the base while the threshold is sealed.');
    return [h('p', { class: 'mut' }, 'Applies to everyone in this base. 1.00x is how the game is meant to feel.'), choice('Threshold time limit', d.sealTimer === 0 ? 'off' : 'on', [['on', '15 to 30 minutes'], ['off', 'None']], v => send('sealTimer')(v === 'off' ? 0 : 1), 'With none, it stays open until you close it at the console'), ...(d.sealTimer ? [slider('Time limit length', d.sealTimer, 0.5, 3, 0.25, x, send('sealTimer'), 'Higher gives longer runs', false)] : []), choice('Console signal', d.routing === 0 ? 'still' : 'wander', [['wander', 'Wanders'], ['still', 'Holds still']], v => send('routing')(v === 'still' ? 0 : 1), 'Holding still makes it much easier to aim the threshold'), slider('Entity aggression', d.aggression, 0, 2, 0.25, x, send('aggression'), undefined, false), slider('Food spoilage', d.spoilage, 0, 2, 0.25, x, send('spoilage'), undefined, false), slider('Hunger and thirst', d.drain, 0.25, 2, 0.25, x, send('drain'), undefined, false)];
  }
}
