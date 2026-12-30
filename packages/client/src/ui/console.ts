/**
 * The threshold console, drawn as the switchgear it is. One big lever sends you wherever the door lands.
 * Behind the cover is the routing rack: route card, drift tape, thumbwheels, cord, scope. That is the only way to choose.
 */
import type { Command, FloorDef, RouteView } from '@threshold/shared';
import { FLOORS, RUNE_NAMES, RUNE_PATHS, routeOf } from '@threshold/content';
import type { GameView } from '../contracts.ts';
import { attr, btn, clear, cls, h, show, sty, svg, txt } from './dom.ts';
import { flickers, floorName, floorTitle, noise, type Ctx } from './lib.ts';
import { DANGER, type Panel } from './stations.ts';

const BLIND = 15, hz = (n: number) => `${(n / 10).toFixed(1)}`;
export const rune = (i: number, cl = 'rune') => svg(`<path d="${RUNE_PATHS[i] ?? ''}"/>`, '0 0 10 16', cl);
const FADERS = ['Height', 'Shift', 'Pitch'];

export class SelectorPanel implements Panel {
  readonly el: HTMLElement;
  private flaps = [...'ANYWHERE'].map(c => h('i', null, c)); private spin = 0; private wasRun = false; private seen = false;
  private lever: HTMLButtonElement; private tag = h('b'); private why = h('p', { class: 'sg-why', role: 'status' }); private kill: HTMLButtonElement; private sure = 0;
  private bank = h('b'); private need = h('u'); private bankT = h('span'); private lamp = h('i', { class: 'sg-lamp' });
  private open = false; private cover: HTMLButtonElement; private rack: HTMLElement; private card = h('div', { class: 'rk-card' }); private page = 0; private sig = '';
  private wheels = [0, 1, 2, 3].map(i => { const n = h('span', { class: 'wh-n' }), up = btn('+', () => this.op('digit', i, 1), { class: 'wh-b' }), dn = btn('\u2212', () => this.op('digit', i, -1), { class: 'wh-b' }); attr(up, 'aria-label', `Wheel ${i + 1} up`); attr(dn, 'aria-label', `Wheel ${i + 1} down`); return { n, el: h('div', { class: 'wh' }, up, n, dn) }; });
  private tape = h('span', { class: 'rk-tape' }); private jacks: HTMLButtonElement[]; private field: HTMLElement; private cord = svg('', '0 0 100 100', 'rk-cord'); private cordSig = '';
  private cv = h('canvas', { width: '360', height: '170', role: 'img', 'aria-label': 'Oscilloscope. The dashed trace is the signal, the solid one is yours' }); private g = this.cv.getContext('2d')!;
  private faders: { el: HTMLInputElement; till: number; sent: number; mark: HTMLElement }[]; private leds = Array.from({ length: 10 }, () => h('i')); private state = h('p', { class: 'rk-state', role: 'status' }); private carrier: HTMLButtonElement;

  constructor(private ctx: Ctx) {
    this.lever = h('button', { type: 'button', class: 'lever', onclick: () => { this.spin = 0; this.ctx.send({ t: 'open' }); } }, h('span', { class: 'lv-slot' }), h('span', { class: 'lv-arm' }, h('i')));
    this.kill = btn('Close', () => { const v = this.ctx.view(), n = v?.run?.inside.length ?? 0; if (n && performance.now() - this.sure > 4000) { this.sure = performance.now(); return; } this.sure = 0; this.ctx.send({ t: 'seal' }); }, { class: 'mush' });
    this.cover = h('button', { type: 'button', class: 'rk-cover', onclick: () => { this.open = true; this.sig = ''; } }, h('b', null, 'Manual routing'), h('span', null, 'For when it has to be somewhere in particular'), h('small', null, 'Lift off the cover'));
    this.jacks = RUNE_NAMES.map((n, i) => h('button', { type: 'button', class: 'jk', 'aria-label': `Jack ${n}`, title: n, onclick: () => this.op('jack', 0, this.ctx.view()?.self.route?.jack === i ? -1 : i) }, h('i'), rune(i)));
    this.field = h('div', { class: 'rk-jacks' }, this.jacks, this.cord);
    this.faders = FADERS.map((name, i) => {
      const mark = h('i'), el = h('input', { type: 'range', min: '0', max: '1', step: '0.005', 'aria-label': name }); const f = { el, till: 0, sent: 0, mark };
      const put = () => { const t = performance.now(); f.till = t + 350; if (t - f.sent > 45) { f.sent = t; this.op('fade', i, +el.value); } }; el.addEventListener('input', put); el.addEventListener('change', () => { f.till = performance.now() + 350; this.op('fade', i, +el.value); }); return f;
    });
    this.carrier = h('button', { type: 'button', class: 'tog', role: 'switch', 'aria-checked': 'false', onclick: () => this.op('carrier', 0, this.ctx.view()?.self.route?.on ? 0 : 1) }, h('i'), h('span', null, 'Carrier'));
    this.rack = h('div', { class: 'rk-in', hidden: true },
      h('div', { class: 'rk-a' }, this.card, h('div', { class: 'rk-set' }, h('div', { class: 'dymo' }, 'Route + drift'), h('div', { class: 'rk-wheels' }, this.wheels.slice(0, 3).map(w => w.el), h('em', null, '.'), this.wheels[3]!.el, h('span', { class: 'rk-hz' }, 'Hz')), h('div', { class: 'rk-drift' }, h('small', null, "Today's drift"), this.tape))),
      h('div', { class: 'rk-b' }, h('div', { class: 'dymo' }, 'Cord'), this.field),
      h('div', { class: 'rk-c' }, h('div', { class: 'rk-scope' }, this.cv, h('i')), h('div', { class: 'rk-fad' }, this.faders.map((f, i) => h('label', null, h('span', null, FADERS[i]!), f.el))), h('div', { class: 'rk-lock' }, this.carrier, h('div', { class: 'rk-leds', 'aria-hidden': 'true' }, this.leds), h('span', { class: 'dymo' }, 'Relay'))), this.state);
    this.el = h('div', { class: 'sg' },
      h('div', { class: 'sg-l' }, h('div', { class: 'sg-flap', 'aria-hidden': 'true' }, this.flaps, this.lamp),
        h('div', { class: 'sg-mid' }, h('div', { class: 'sg-bank' }, h('div', { class: 'sg-gauge' }, this.bank, this.need), this.bankT), h('div', { class: 'sg-lev' }, this.lever, h('div', { class: 'sg-tag' }, this.tag)), h('div', { class: 'sg-kill' }, this.kill)), this.why),
      h('div', { class: 'sg-r' }, this.cover, this.rack));
  }
  private op(op: Extract<Command, { t: 'route' }>['op'], i: number, v: number) { this.ctx.send({ t: 'route', op, i, v }); }
  update(view: GameView) {
    const b = view.base; if (!b) return; const run = view.run, r = view.self.route, calm = !flickers(this.ctx.settings);
    if (run && !this.wasRun && this.seen) this.spin = 2.4; this.wasRun = !!run; this.seen = true; this.spin = Math.max(0, this.spin - view.dt);
    const held = !!b.selected && !run, target = held ? FLOORS.get(b.selected!) : undefined, cost = target?.powerCost ?? BLIND, able = b.power.stored >= cost;
    const word = this.spin > 0 && calm ? 'JUMPING ' : run ? (run.blind ? 'UNKNOWN ' : `LEVEL ${String(FLOORS.get(run.floorId)?.number ?? 0).padStart(2, '0')}`) : target ? `LEVEL ${String(target.number).padStart(2, '0')}` : 'ANYWHERE';
    this.flaps.forEach((f, i) => { const busy = this.spin > 0 && !calm && this.spin > i * 0.26; txt(f, busy ? String.fromCharCode(65 + Math.floor(noise(Math.floor(view.t * 18), i) * 26)) : word[i] ?? ' '); });
    cls(this.lever, 'down', !!run); this.lever.disabled = !!run || !able; attr(this.lever, 'aria-label', target ? `Throw the lever. Opens to Level ${target.number}` : 'Throw the lever. Opens somewhere random'); cls(this.lamp, 'on', !!run); cls(this.el, 'aimed', held);
    txt(this.tag, run ? 'Open' : target ? `Level ${target.number}` : 'Anywhere');
    sty(this.bank, 'height', `${Math.min(100, (b.power.stored / Math.max(1, b.power.capacity)) * 100)}%`); sty(this.need, 'bottom', `${Math.min(98, (cost / Math.max(1, b.power.capacity)) * 100)}%`); txt(this.bankT, `${Math.floor(b.power.stored)} stored, ${cost} to open`); cls(this.bank.parentElement!, 'low', !able);
    const n = run?.inside.length ?? 0, ask = performance.now() - this.sure < 4000; this.kill.disabled = !run || (!view.self.isHost && n > 0); txt(this.kill, ask && n ? 'Sure?' : 'Close');
    txt(this.why, run ? n ? ask ? `${n} still inside. Press again to leave them there.` : `${n} still inside. It stays open until you close it.` : `${run.blind ? 'Nobody knows where it goes until somebody looks.' : `Open to ${floorName(run.floorId)}.`} Nobody inside. It stays open until you close it.`
      : !able ? `The lever needs ${cost} power. Fuel the generator or wait for the bank to charge.` : target ? `The relay has caught ${floorName(target.id)}. Throw the lever in the next ${Math.ceil(r?.held ?? 0)} seconds.` : 'Throw the lever and it lands where it lands.');
    show(this.cover, !this.open); show(this.rack, this.open); if (!this.open || !r) return;
    this.wheels.forEach((w, i) => { txt(w.n, String(r.digits[i])); w.el.querySelectorAll('button').forEach(q => { q.disabled = !!run; }); });
    txt(this.tape, `${r.drift > 0 ? '+' : '\u2212'} ${hz(Math.abs(r.drift))}`); attr(this.carrier, 'aria-checked', String(r.on)); this.carrier.disabled = !!run;
    this.jacks.forEach((j, i) => { cls(j, 'in', r.jack === i); j.disabled = !!run; });
    this.faders.forEach((f, i) => { if (performance.now() > f.till && document.activeElement !== f.el || performance.now() > f.till + 400) f.el.value = String(r.fade[i]); f.el.disabled = !!run; });
    const lit = r.held > 0 ? Math.ceil(r.held / 2) : Math.floor(r.lock * 10); this.leds.forEach((l, i) => { cls(l, 'on', i < lit); }); cls(this.rack, 'held', r.held > 0);
    txt(this.state, run ? 'The rack is dead while the door is open.' : !r.on ? 'Set the wheels to the card plus the drift, plug the cord in, then switch the carrier on.' : r.held > 0 ? 'Caught. Go.' : r.crossed ? 'Something answers, but on the wrong jack.' : !r.ghost ? 'Only static. No route in your book sits on that number.' : r.ghost.every((v, i) => Math.abs(v - r.fade[i]!) <= r.slack) ? 'All three match. The relay is catching, hands off.' : 'There it is. Move the three sliders until your line lies on the dashed one.');
    this.drawCord(r.jack); this.scope(r, view.t, calm);
    const all = [...FLOORS.values()].filter(f => b.unlocked.includes(f.id) && f.status === 'active').sort((x, y) => x.number - y.number), sig = [b.rev, this.page, all.length].join('|'); if (sig === this.sig) return; this.sig = sig;
    this.page = Math.min(Math.max(0, this.page), Math.max(0, all.length - 1)); const f = all[this.page]; if (f) this.drawCard(f, all, b.caches);
  }
  private drawCard(f: FloorDef, all: FloorDef[], caches: { floorId: string; owner: string; count: number }[]) {
    const k = routeOf(f), mine = caches.filter(c => c.floorId === f.id), go = (d: number) => { this.page = (this.page + d + all.length) % all.length; };
    const at = all.indexOf(f), lo = Math.max(0, Math.min(at - 3, all.length - 7)), near = all.slice(lo, lo + 7); // a handful of tabs; the index lists the rest
    const index = h('select', { 'aria-label': 'Find a level card', onchange: (e: Event) => { this.page = Number((e.target as HTMLSelectElement).value); } }, all.map((x, i) => h('option', { value: String(i), selected: x === f }, floorTitle(x)))) as HTMLSelectElement;
    clear(this.card, h('div', { class: 'rk-tabs' }, near.map(x => h('button', { type: 'button', class: x === f ? 'on' : '', 'aria-label': `Card for Level ${x.number}`, onclick: () => { this.page = all.indexOf(x); } }, x.number))),
      h('h2', null, floorTitle(f)), h('dl', null, h('dt', null, 'Route'), h('dd', null, h('b', null, hz(k.freq)), ' Hz'), h('dt', null, 'Jack'), h('dd', null, rune(k.rune), RUNE_NAMES[k.rune]), h('dt', null, 'Danger'), h('dd', null, DANGER[f.danger]!.toLowerCase()), h('dt', null, 'Draws'), h('dd', null, `${f.powerCost} power`)),
      mine.length ? h('p', { class: 'note' }, `Left there: ${mine.map(c => `${c.owner}'s things, ${c.count}`).join('; ')}`) : all.length < 2 ? h('p', { class: 'note' }, 'More cards come with every level unlocked at the archive.') : null, all.length > 1 ? h('div', { class: 'rk-flip' }, btn('Previous', () => go(-1), { class: 'sm' }), index, btn('Next', () => go(1), { class: 'sm' })) : null);
  }
  private drawCord(j: number) {
    const box = this.field.getBoundingClientRect(); const sig = `${j}|${Math.round(box.width)}`; if (sig === this.cordSig || !box.width) return; this.cordSig = sig; this.cord.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    const x0 = box.width - 14, y0 = box.height + 4; let x = x0 - 46, y = y0 - 20; if (j >= 0) { const r = this.jacks[j]!.firstElementChild!.getBoundingClientRect(); x = r.left + r.width / 2 - box.left; y = r.top + r.height / 2 - box.top; }
    const d = `M${x} ${y}C${x + 6} ${y + 60} ${x0 - 30} ${y0 + 26} ${x0} ${y0}`; this.cord.innerHTML = `<path class="sh" d="${d}"/><path d="${d}"/><g transform="translate(${x} ${y})"><circle r="8"/><circle class="t" r="3.500"/></g>`;
  }
  private scope(r: RouteView, t: number, calm: boolean) {
    const g = this.g, W = 360, H = 170, m = H / 2, s = calm ? 3 : Math.floor(t * 24); g.fillStyle = '#04120b'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(120,220,160,.17)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= W; x += 36) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); } for (let y = 13; y < H; y += 36) { g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); } g.stroke();
    if (!r.on) { g.strokeStyle = 'rgba(120,220,160,.35)'; g.beginPath(); g.moveTo(0, m); g.lineTo(W, m); g.stroke(); return; }
    const wave = (f: number[], rough = 0) => { g.beginPath(); for (let x = 0; x <= W; x += 3) { const y = m - (10 + f[0]! * 62) * Math.sin((x / W) * 6.283 * (1.4 + f[2]! * 2.6) + f[1]! * 7) + (rough ? (noise(s, x) - 0.5) * rough : 0); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); };
    g.lineWidth = 2.5; if (r.ghost) { g.strokeStyle = '#ffc861'; g.setLineDash([9, 7]); wave(r.ghost); g.setLineDash([]); } else { g.strokeStyle = 'rgba(255,200,97,.55)'; g.lineWidth = 1.2; for (let k = 0; k < (r.crossed ? 1 : 3); k++) { g.beginPath(); for (let x = 0; x <= W; x += 4) { const y = m + (noise(s + k, x) - 0.5) * (r.crossed ? 60 : 130) * (r.crossed ? Math.sin(x / 40) : 1); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } }
    g.strokeStyle = '#8dffb9'; g.lineWidth = 2.5; if (!calm) { g.shadowColor = '#4dff95'; g.shadowBlur = 7; } wave(r.fade); g.shadowBlur = 0;
    if (r.ghost) r.ghost.forEach((v, i) => { const ok = Math.abs(v - r.fade[i]!) <= r.slack; g.fillStyle = ok ? '#8dffb9' : '#ffc861'; g.font = '600 13px monospace'; g.fillText(`${FADERS[i]} ${ok ? 'on' : v > r.fade[i]! ? 'raise' : 'lower'}`, 8 + i * 120, H - 8); });
  }
  hide() { this.seen = false; this.sig = this.cordSig = ''; this.sure = 0; }
}
