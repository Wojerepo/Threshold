/** Camcorder on-screen display: vitals, compass, prompts, viewfinder, chat, captions. update() runs every frame and only writes on change. */
import { FLOORS } from '@threshold/content';
import { emoteDef, isFixture } from '@threshold/shared';
import type { DoorInst, GameEvent, ItemStack, PropInst, RoomInst, Settings, Target, Tone } from '@threshold/shared';
import { DIG_COST, OUTLET_PLUGS, WEIGHT_CAP, WEIGHT_COMFORT, clamp, portalTransform, propDef, rotY, wrapAngle } from '@threshold/shared';
import type { GameView, Pick } from '../contracts.ts';
import { attr, clear, cls, h, show, sty, svg, txt } from './dom.ts';
import { itemArt } from './art.ts';
import { glyph } from './icons.ts';
import { carried, defs, flickers, have, hueColor, inHub, itemName, keyLabel, noise, wear, type Ctx } from './lib.ts';

const PROP_NAMES: Record<string, string> = { fix_selector: 'threshold console', fix_terminal: 'requisition terminal', fix_stash: 'stash', fix_archive: 'archive', fix_breakers: 'breaker box', battery_bank: 'battery bank', meg_crate: 'M.E.G. crate', meg_table: 'M.E.G. table', tv: 'television', medkit_wall: 'wall medkit', backpack_abandoned: 'abandoned backpack', corpse: 'body', pool_bin: 'pool bin' };
const propName = (k: string) => PROP_NAMES[k] ?? k.replace(/_/g, ' ');
export interface Prompt { title?: string; lines: { key?: string; text: string }[] }

function findProp(view: GameView, id: string): PropInst | undefined {
  const here = view.rooms.get(view.pose.room)?.props.find(p => p.id === id);
  if (here) return here;
  for (const r of view.rooms.values()) { const p = r.props.find(q => q.id === id); if (p) return p; }
  return undefined;
}
/** Door target ids are "<roomId>:<doorIndex>". */
function findDoor(view: GameView, id: string): DoorInst | undefined {
  const cut = id.lastIndexOf(':'), i = Number(id.slice(cut + 1));
  return view.rooms.get(cut > 0 ? id.slice(0, cut) : view.pose.room)?.doors.find(d => d.i === i);
}
/** Crosshair prompt for whatever is being looked at. */
export function describe(t: Target, view: GameView, s: Settings): Prompt | null {
  const E = keyLabel(s.keys['interact']), F = keyLabel(s.keys['alt']), X = keyLabel(s.keys['cord'] ?? 'KeyX');
  const all = carried(view), can = (k: 'pry' | 'breach') => all.some(c => defs(c.s.itemId)?.weapon?.[k]);
  switch (t.kind) {
    case 'ground': {
      const g = view.ground.find(x => x.id === t.id);
      if (!g) return null;
      if (g.cache) return { lines: [{ key: E, text: `Open ${g.cache === view.self.id ? 'your' : `${g.cache}'s`} cache` }] };
      if (g.held && g.held !== view.self.id) return { lines: [{ text: `${itemName(g.itemId)}, someone else is lifting it` }] };
      const d = defs(g.itemId);
      if (d?.carryItem) return { lines: [{ key: E, text: `Haul ${d.name}${d.furniture?.twoPlayer ? ' (two carriers)' : ''}` }] };
      const on = d?.wear || d?.pack ? [{ key: F, text: 'Put it on' }] : [];
      return { lines: [{ key: E, text: `Pick up ${g.count > 1 ? `${g.count}x ` : ''}${itemName(g.itemId)}` }, ...on] };
    }
    case 'prop': {
      const p = findProp(view, t.id);
      if (!p) return null;
      const d = propDef(p.kind), name = propName(p.kind), lines: Prompt['lines'] = [];
      if (p.job) { const j = FLOORS.get(view.run?.floorId ?? '')?.jobs?.find(j => j.id === p.job), prize = p.id.endsWith('-prize'), label = prize ? j?.prize?.name ?? name : p.kind.replaceAll('_', ' ');
        if (prize) return { title: label, lines: [{ key: E, text: p.locked ? 'Try it' : p.looted ? 'Look inside again' : 'Open it' }] };
        return { ...(j?.ordered ? { title: `Stamped ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][(p.step ?? 1) - 1]}` } : {}), lines: [p.on ? { text: 'Done' } : { key: E, text: j?.need && !have(view, j.need) ? `Needs ${itemName(j.need).toLowerCase()}` : `Work the ${label}` }] }; }
      if (p.kind === 'fix_breakers') return view.base?.boxOpen ? { lines: [{ key: E, text: 'Use the breakers' }, { key: F, text: 'Close the breaker box' }] } : { lines: [{ key: E, text: 'Open the breaker box' }] };
      if (p.kind.startsWith('fix_')) return { lines: [{ key: E, text: p.kind === 'fix_stash' || p.kind === 'fix_archive' ? `Open ${name}` : `Use ${name}` }, ...(isFixture(p.kind) ? [{ key: F, text: 'Pick it up and move it' }] : [])] };
      if (p.kind === 'battery_bank' && view.base) return { title: `Battery bank, ${Math.round(view.base.power.stored)} of ${Math.round(view.base.power.capacity)} stored`, lines: [] };
      if (p.locked) lines.push({ key: E, text: can('pry') ? `Pry open ${name}` : `Force ${name} open (slow and loud)` });
      else if (p.loot && !(p.looted && d.hide)) lines.push({ key: E, text: p.looted ? `Look in ${name} again` : `Search ${name}` });
      else if (d.hide) lines.push({ key: E, text: view.self.hiding ? 'Come out' : `Hide in ${name}` });
      if (p.haul) lines.push({ key: F, text: `Haul ${name}${defs(p.haul)?.furniture?.twoPlayer ? ' (two carriers)' : ''}` });
      const inside = view.players.filter(q => q.hiding && q.spot === p.id).map(q => q.name); if (inside.length) return { title: `${inside.join(' and ')} ${inside.length > 1 ? 'are' : 'is'} hiding in here`, lines };
      return lines.length ? { lines } : null;
    }
    case 'furniture': {
      const f = view.base?.furniture.find(x => x.uid === t.id);
      if (!f) return null;
      const d = defs(f.itemId)?.furniture, lines: Prompt['lines'] = [], st = d?.station;
      const fuelled = d?.fuelCap && (view.base?.furniture.find(x => x.uid === t.id)?.fuel ?? 0) < d.fuelCap - 1 && (have(view, 'item.power.fuel_can') || have(view, 'item.power.fuel_cell'));
      if (d?.fuelCap) lines.push({ key: E, text: fuelled ? 'Refuel' : f.on ? 'Switch off' : 'Switch on' });
      else if (d?.storage) lines.push({ key: E, text: 'Open' });
      else if (st === 'bench') lines.push({ key: E, text: 'Craft' });
      else if (st === 'stove') lines.push({ key: E, text: 'Cook' });
      else if (st === 'bed') lines.push({ key: E, text: 'Rest' });
      else if (st === 'seat') lines.push({ key: E, text: 'Sit down' });
      else if (st === 'watercooler' || st === 'vending' || st === 'hydroponics') lines.push({ key: E, text: (f.stock ?? 0) >= 1 ? 'Take one' : 'Check' });
      else if (st === 'shower') lines.push({ key: E, text: 'Wash' });
      else if (st === 'switch') lines.push({ key: E, text: 'Flip the lights' });
      else if (st === 'sensor' || st === 'starter' || st === 'shedder') lines.push({ key: E, text: f.on ? 'Switch off' : 'Switch on' });
      else if (st === 'crank') lines.push({ key: E, text: 'Pedal' });
      else if (st === 'map') lines.push({ key: E, text: 'Study the map' });
      else if (st === 'purifier') lines.push({ key: E, text: 'Filter dirty water' });
      else if (d?.draw || d?.light) lines.push({ key: E, text: f.on ? 'Switch off' : 'Switch on' });
      const electric = !!(d?.draw || d?.generation || d?.capacity), laying = view.self.cord, held = !!defs(view.self.hands?.itemId ?? '')?.cable;
      if (laying) { const mine = laying.uid === f.uid, fromOutlet = view.base?.outlets.some(o => o.id === laying.uid); return { title: itemName(f.itemId), lines: [mine ? { key: E, text: 'Take the cord back off' } : !electric ? { text: 'Does not use power' } : !fromOutlet ? { text: 'The other end goes in an outlet' } : f.cable ? { text: 'Already has a cord' } : { key: E, text: 'Plug the cord in here' }] }; }
      if (electric && !f.cable && view.base?.outlets.some(o => o.from === f.uid)) lines.push({ key: X, text: 'Pick up its plug' });
      else if (electric && !f.cable && held) { lines.length = 0; lines.push({ key: E, text: 'Plug one end of the cord in here' }); }
      else if (electric) lines.push(f.cable?.damaged ? { key: X, text: 'Splice the burnt cord (1 wiring)' } : f.cable ? { key: X, text: 'Unplug' } : all.some(c => defs(c.s.itemId)?.cable) ? { key: X, text: 'Run a cord from here' } : { text: 'Needs a cord. You are not carrying one' });
      lines.push({ key: F, text: `Pick up${d?.twoPlayer ? ' (two carriers)' : ''}` });
      const fuel = d?.fuelCap && view.base ? (view.base.power.held && f.on ? 'resting, ' : '') + `fuel ${Math.round(f.fuel ?? 0)} of ${d.fuelCap}` : '';
      const state = fuel ? fuel : d?.draw ? (!f.on ? 'off' : !f.cable ? 'not plugged in' : f.powered ? '' : 'no power') : '';
      return { title: itemName(f.itemId) + (f.condition <= 0 ? ', broken' : state ? `, ${state}` : ''), lines };
    }
    case 'outlet': {
      const o = view.base?.outlets.find(x => x.id === t.id);
      if (!o || !view.base) return null;
      const B = view.base, on = [...B.furniture.filter(f => f.cable?.outlet === o.id).map(f => itemName(f.itemId)), ...B.outlets.filter(q => q.from === o.id).map(q => itemName(q.itemId ?? ''))], max = OUTLET_PLUGS[o.kind], full = on.length >= max, c = view.self.cord, m = c && B.furniture.find(f => f.uid === c.uid), far = !!m && Math.hypot(m.x - o.x, m.z - o.z) > c!.length, held = !!defs(view.self.hands?.itemId ?? '')?.cable, some = all.some(q => defs(q.s.itemId)?.cable);
      if (o.kind === 'plug') return { title: `Plug of the ${itemName(B.furniture.find(f => f.uid === o.from)?.itemId ?? '').toLowerCase()}, not in anything`, lines: c ? [{ text: 'This needs a socket too' }] : [{ key: E, text: 'Pick up the plug' }] };
      const lines: Prompt['lines'] = [c?.uid === o.id ? { key: E, text: 'Take the cord back off' } : c && !m ? { text: 'Put this end down, or into a machine' } : full ? { text: 'No free socket' } : far ? { text: 'This cord will not reach' } : c ? { key: E, text: 'Plug in here' } : held ? { key: E, text: 'Plug the cord in here' } : o.from ? { key: E, text: on.length ? 'Unplug everything to move this end' : 'Pick up this end' } : some ? { key: E, text: 'Run a cord from here' } : { text: 'You are not carrying a cord' }];
      if (o.from && held && !c && !on.length) lines.push({ key: X, text: 'Pick up this end' });
      return { title: `${o.from ? itemName(o.itemId ?? '') : 'Outlet'}, ${on.length} of ${max} in use${on.length ? `: ${on.join(', ')}` : ''}`, lines };
    }
    case 'player': {
      const p = view.players.find(x => x.id === t.id);
      if (!p) return null;
      if (p.state === 'downed') return { lines: [{ key: E, text: `Revive ${p.name}` }] };
      if (p.carrying && !p.carryHelper && defs(p.carrying)?.furniture?.twoPlayer) return { title: p.name, lines: [{ key: E, text: 'Take the other end' }] };
      return { title: p.name, lines: [] };
    }
    case 'entity': {
      const e = view.entities.find(x => x.id === t.id); // a stolen face reads exactly like a friend
      return e?.disguise ? { title: e.disguise.name, lines: [] } : null;
    }
    case 'door': {
      const d = findDoor(view, t.id);
      if (!d) return { lines: [{ key: E, text: 'Open door' }] };
      if (d.kind === 'threshold') return { title: view.run ? 'Threshold' : 'Threshold, sealed', lines: [] };
      if (d.kind === 'locked') return { lines: [{ key: E, text: can('pry') ? 'Pry open door' : 'Force door open (slow and loud)' }] };
      if (d.kind === 'barricade') return { lines: [{ key: E, text: can('breach') ? 'Break down barricade' : 'Pull boards away (slow)' }] };
      return d.kind === 'open' && d.to ? null : { lines: [{ key: E, text: 'Open door' }] };
    }
  }
}

const GARBAGE = '0123456789#/¦▒=:';
const TONE_ICON: Record<Tone, string> = { info: 'info', good: 'check', warn: 'warn', bad: 'cross', eerie: 'eye' };

export class Hud {
  readonly el: HTMLElement;
  private s: Settings;
  // osd
  private rec = h('i', { class: 'rec-dot' }); private recTxt = h('span'); private stamp = h('span', { class: 'osd-stamp' }); private counter = h('span', { class: 'osd-dim' });
  private batt = h('span', { class: 'batt' }, h('i'), h('i'), h('i'), h('i')); private battTxt = h('span'); private roomTxt = h('span', { class: 'osd-dim' });
  private vit: Record<string, { row: HTMLElement; bar: HTMLElement; num: HTMLElement; note: HTMLElement }> = {};
  private vitals = h('div', { class: 'vitals' });
  private breath = h('div', { class: 'breath', hidden: true }, glyph('lung'), h('span', null, 'Air'), h('div', { class: 'bar' }, h('b')));
  private status = h('div', { class: 'status-tags' });
  private slots: { el: HTMLElement; icon: HTMLElement; count: HTMLElement; sig: string }[] = [];
  private held = h('div', { class: 'held' }, h('div', { class: 'held-name' }), h('div', { class: 'held-info' }), h('div', { class: 'held-bar' }, h('b')));
  private compass: HTMLElement; private needle: SVGElement; private gate: HTMLElement; private gateTxt = h('span', { class: 'gate-txt' });
  private prompt = h('div', { class: 'prompt', hidden: true }); private promptSig = '';
  private cross = h('div', { class: 'cross' });
  private ring: HTMLElement; private ringArc: SVGElement; private ringTxt = h('span');
  private giveTxt = h('span'); private giveBar = h('b'); private jobs = h('div', { class: 'osd-jobs' });
  private downed = h('div', { class: 'downed', hidden: true }); private downBar = h('b'); private downNum = h('span');
  private team = h('div', { class: 'team' }); private teamRows = new Map<string, { row: HTMLElement; st: HTMLElement; mic: HTMLElement }>();
  readonly toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  private subs = h('div', { class: 'subs', 'aria-live': 'polite' }); private capts: { text: string; dir: number | null; el: HTMLElement; until: number }[] = [];
  private place = h('div', { class: 'placing', hidden: true }); private placeSig = '';
  private pingLayer = h('div', { class: 'pings' }); private pings: { el: HTMLElement; d: HTMLElement; room: string; x: number; z: number; until: number }[] = [];
  private hurtEl = h('div', { class: 'hurt' }); private hurtV = 0;
  private finder: HTMLElement; private fTitle = h('div', { class: 'f-title' }); private fHint = h('div', { class: 'f-hint' }); private fQ = h('b'); private fMode = h('span'); private fZoom = h('span'); private fLeft = h('span'); private fRec = h('span', { class: 'f-rec' });
  private carry = h('div', { class: 'carry', hidden: true });
  private chatLog = h('div', { class: 'chat-log' }); private chatIn: HTMLInputElement; private chatBox: HTMLElement; chatOpen = false; private chatLines: { el: HTMLElement; until: number }[] = [];
  private clickHint = h('div', { class: 'click-hint', hidden: true }, 'Click to look around'); private unlockedFor = 0;
  private jobSig = ''; private gatePhase = 0; private bleedMax = 1; private epoch = Date.UTC(1996, 11, 29, 4, 12);

  constructor(private ctx: Ctx, private onChatClosed: () => void) {
    this.s = ctx.settings;
    for (const [k, ic, label] of [['health', 'heart', 'Health'], ['food', 'fork', 'Food'], ['water', 'drop', 'Water'], ['stamina', 'run', 'Stamina'], ['weight', 'weight', 'Weight'], ['filter', 'mask', 'Filter']] as const) {
      const bar = h('b'), num = h('span', { class: 'v-num' }), note = h('span', { class: 'v-note' });
      const track = h('div', { class: 'bar' }, bar);
      if (k === 'weight') track.append(h('i', { class: 'mark', style: `left:${(WEIGHT_COMFORT / WEIGHT_CAP) * 100}%` }));
      const row = h('div', { class: `v-row v-${k}` }, glyph(ic), h('span', { class: 'v-label' }, label), track, num, note);
      this.vit[k] = { row, bar, num, note }; this.vitals.append(row);
    }
    const bar = h('div', { class: 'hotbar' });
    for (let i = 0; i < 6; i++) {
      const icon = h('span', { class: 'hs-ico' }), count = h('span', { class: 'hs-n' });
      const el = h('div', { class: 'hs' }, h('span', { class: 'hs-k' }, String(i + 1)), icon, count);
      this.slots.push({ el, icon, count, sig: '' }); bar.append(el);
    }
    const cs = svg('<path class="c-ring" d="M10 50a40 40 0 1 1 80 0"/><path class="c-tick" d="M50 10v7M21.700 21.700l5 5M78.300 21.700l-5 5M10 50h7M90 50h-7"/><g class="c-needle"><path d="M50 14l5 32h-10z"/><circle cx="50" cy="50" r="3.500"/></g>', '0 0 100 58', 'c-svg');
    this.needle = cs.querySelector<SVGElement>('.c-needle')!;
    this.gate = h('div', { class: 'gate' }, svg('<path class="g-arch" d="M5 28V10a7 7 0 0 1 14 0v18"/><path class="g-sill" d="M2 28h20"/><path class="g-fill" d="M8 28V11a4 4 0 0 1 8 0v17z"/><path class="g-bar" d="M5 14l14 9M19 14L5 23"/>', '0 0 24 30'), this.gateTxt);
    this.compass = h('div', { class: 'compass', hidden: true }, cs, this.gate);
    const rs = svg('<circle cx="24" cy="24" r="20" class="r-bg"/><circle cx="24" cy="24" r="20" class="r-fg" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 24 24)"/>', '0 0 48 48');
    this.ringArc = rs.querySelector<SVGElement>('.r-fg')!;
    this.ring = h('div', { class: 'ring', hidden: true }, rs, this.ringTxt);
    this.finder = h('div', { class: 'finder', hidden: true },
      ...['tl', 'tr', 'bl', 'br'].map(c => h('i', { class: `fc ${c}` })), h('i', { class: 'f-ret' }, h('i')),
      h('div', { class: 'f-top' }, this.fRec, this.fMode, this.fZoom, this.fLeft),
      h('div', { class: 'f-bot' }, this.fTitle, h('div', { class: 'f-q' }, h('span', null, 'Framing'), h('div', { class: 'bar' }, this.fQ)), this.fHint));
    this.chatIn = h('input', { type: 'text', class: 'chat-in', maxlength: '200', 'aria-label': 'Chat message', placeholder: 'Message your team' });
    this.chatIn.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { const t = this.chatIn.value.trim(); if (/^\/\S/.test(t)) this.onCommand(t.slice(1)); else if (t) ctx.send({ t: 'chat', text: t }); this.closeChat(); }
      else if (e.key === 'Escape') { e.preventDefault(); this.closeChat(); }
      else if (e.key === 'Tab') e.preventDefault();
    });
    this.chatBox = h('div', { class: 'chat-box', hidden: true }, this.chatIn, h('span', { class: 'chat-help' }, 'Enter to send, Esc to close'));
    clear(this.downed, h('h2', null, 'You are down'), h('p', { class: 'd-help' }), h('p', { class: 'd-give' }, this.giveTxt, this.giveBar), h('div', { class: 'd-bar' }, h('span', null, 'Bleeding out'), h('div', { class: 'bar' }, this.downBar), this.downNum));
    this.el = h('div', { class: 'hud', hidden: true },
      this.hurtEl, this.finder, this.pingLayer,
      h('div', { class: 'osd-tl' }, h('div', { class: 'osd-rec' }, this.rec, this.recTxt), this.stamp, this.roomTxt, this.jobs, this.team),
      h('div', { class: 'osd-tr' }, h('div', { class: 'osd-batt' }, this.battTxt, this.batt), this.counter),
      this.compass, this.cross, this.mark, this.prompt, this.ring, this.downed, this.carry, this.place,
      h('div', { class: 'osd-bl' }, h('div', { class: 'chat' }, this.chatLog, this.chatBox), this.status, this.breath, this.vitals),
      h('div', { class: 'osd-bc' }, this.subs, bar), h('div', { class: 'osd-br' }, this.held), this.clickHint);
  }
  applySettings(s: Settings) { this.s = s; }

  toast(text: string, tone: Tone = 'info') {
    const el = h('div', { class: `toast t-${tone}` }, glyph(TONE_ICON[tone]), h('span', null, text));
    this.toasts.append(el);
    while (this.toasts.children.length > 5) this.toasts.firstElementChild!.remove();
    setTimeout(() => el.remove(), 3500 + text.length * 45);
  }
  caption(text: string, dir: number | null) {
    if (!this.s.subtitles) return;
    const now = performance.now(), old = this.capts.find(c => c.text === text);
    if (old) { old.until = now + 3500; if (dir !== null) { old.dir = dir; this.aim(old); } return; }
    const el = h('div', { class: 'sub' }, h('span', { class: 'sub-a' }, glyph('arrow')), h('span', null, text));
    const c = { text, dir, el, until: now + 2500 + text.length * 50 };
    this.aim(c); this.subs.append(el); this.capts.push(c);
    while (this.capts.length > 4) this.capts.shift()!.el.remove();
  }
  private aim(c: { dir: number | null; el: HTMLElement }) {
    const a = c.el.firstElementChild as HTMLElement;
    a.hidden = c.dir === null;
    if (c.dir !== null) a.style.transform = `rotate(${((-c.dir * 180) / Math.PI).toFixed(0)}deg)`;
  }
  chat(name: string, text: string, radio?: boolean, hue?: number) {
    const el = h('div', { class: 'chat-l' }, radio ? h('span', { class: 'chat-r' }, 'radio ') : null, h('b', { style: hue === undefined ? undefined : `color:${hueColor(hue)}` }, name), ' ', text);
    this.chatLog.append(el); this.chatLines.push({ el, until: performance.now() + 10000 });
    if (this.chatLines.length > 40) this.chatLines.shift()!.el.remove();
    this.chatLog.scrollTop = 1e6;
  }
  /** A message that starts with a slash is for the console. */
  onCommand: (t: string) => void = () => {};
  openChat() {
    this.chatOpen = true; show(this.chatBox, true); cls(this.chatLog, 'all', true);
    setTimeout(() => { this.chatIn.focus(); this.chatLog.scrollTop = 1e6; }, 0);
  }
  closeChat(quiet = false) {
    if (!this.chatOpen) return;
    this.chatOpen = false; this.chatIn.value = ''; this.chatIn.blur(); show(this.chatBox, false); cls(this.chatLog, 'all', false);
    if (!quiet) this.onChatClosed();
  }
  private mark = h('div', { class: 'hitm', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')); private told = false;
  onEvent(ev: GameEvent, view: GameView) {
    if (ev.e === 'blow' && ev.mine && ev.kind !== 'wall') { const m = this.mark; m.className = `hitm ${ev.kind}`; void m.offsetWidth; m.classList.add('go'); m.style.setProperty('--p', String(0.8 + ev.power * 0.5)); if (ev.kind === 'stop' && !this.told) { this.told = true; this.toast('That did nothing to it. Run, or find another way', 'warn'); } }
    if (ev.e === 'hurt') this.hurtV = Math.min(1, this.hurtV + 0.25 + ev.amount / 50);
    else if (ev.e === 'ping') {
      const p = view.players.find(x => x.id === ev.from), name = ev.from === view.self.id ? 'You' : p?.name ?? 'Someone';
      const d = h('span'), el = h('div', { class: 'ping' }, glyph('pin'), h('span', null, `${name} `, d));
      if (p) el.style.color = hueColor(p.hue);
      this.pingLayer.append(el);
      this.pings.push({ el, d, room: ev.room, x: ev.x, z: ev.z, until: view.t + 7 });
    }
  }
  reset() {
    for (const p of this.pings) p.el.remove(); this.pings = [];
    for (const c of this.capts) c.el.remove(); this.capts = [];
    this.toasts.replaceChildren(); this.chatLog.replaceChildren(); this.chatLines = []; this.closeChat(true); this.hurtV = 0;
  }

  /** Bar shown while a piece from the build menu is being placed. */
  placing(view: GameView, itemId: string | null) {
    const sig = itemId ? [itemId, view.base?.rev, view.inv?.rev, JSON.stringify(this.s.keys)].join('|') : ''; if (sig === this.placeSig) return; this.placeSig = sig; show(this.place, !!itemId); if (!itemId) return;
    const dig = itemId === 'dig', cost = dig ? DIG_COST : defs(itemId)?.furniture?.build?.cost ?? {}, k = (s: string) => h('kbd', null, s);
    clear(this.place, h('b', null, dig ? 'Dig out: face a wall' : itemName(itemId)), h('span', { class: 'pc' }, Object.entries(cost).map(([id, n]) => { const got = have(view, id); return h('span', { class: got >= n ? '' : 't-bad' }, `${itemName(id)} ${got}/${n}`); })), h('span', { class: 'pk' }, k(keyLabel(this.s.keys['interact'])), `or left mouse to ${dig ? 'dig' : 'place'} `, ...(dig ? [] : [k(keyLabel(this.s.keys['reload'])), 'or wheel to rotate ']), k('Esc'), 'or right mouse when done'));
  }
  update(view: GameView, pick: Pick | null, panel: boolean) {
    const { self } = view, s = this.s, now = performance.now(), hub = inHub(view);
    const c = self.corruption, k = flickers(s) ? s.glitch : 0;
    const bad = clamp(Math.max(c.sanity, c.stability * 0.8, c.proximity, c.base * 0.5)) * k;
    const beat = Math.floor(view.t * 8);
    const garble = (str: string, salt: number) => {
      if (bad < 0.12) return str;
      let out = '';
      for (let i = 0; i < str.length; i++) out += str[i]! >= '0' && str[i]! <= '9' && noise(beat, salt * 31 + i) < bad * bad * 0.5 ? GARBAGE[Math.floor(noise(beat, salt + i * 7) * GARBAGE.length)]! : str[i]!;
      return out;
    };
    cls(this.el, 'behind', panel); cls(this.toasts, 'low', panel);

    // --- tape header
    const rolling = self.recording > 0;
    const dotOn = !hub && (!flickers(s) || (bad > 0.25 ? noise(Math.floor(view.t * 10), 3) > bad * 0.6 : view.t % 1.6 < 1.1));
    cls(this.rec, 'on', dotOn || rolling); txt(this.recTxt, hub && !rolling ? 'STBY' : 'REC');
    const d = new Date(this.epoch + Math.floor(view.t / 60) * 60000), hh = d.getUTCHours();
    txt(this.stamp, garble(`${hh < 12 ? 'AM' : 'PM'} ${String(hh % 12 || 12).padStart(2)}:${String(d.getUTCMinutes()).padStart(2, '0')}  ${['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getUTCMonth()]} ${d.getUTCDate()} 1996`, 1));
    txt(this.roomTxt, view.rooms.get(view.pose.room)?.name ?? ''); const J = view.pose.room === 'hub' ? [] : view.run?.jobs ?? [], js = J.map(j => `${j.title}, ${j.done} of ${j.total}`).join('|'); if (js !== this.jobSig) { this.jobSig = js; clear(this.jobs, js ? js.split('|').map(t => h('span', { class: 'osd-dim' }, t)) : []); }
    const items = carried(view), dev = (kind: string) => items.find(i => defs(i.s.itemId)?.device?.kind === kind)?.s;
    const power = (self.hands && defs(self.hands.itemId)?.device && defs(self.hands.itemId)!.device!.kind !== 'camera' ? self.hands : null) ?? dev('flashlight') ?? dev('lantern') ?? dev('video');
    const pw = power ? wear(power) : null, bars = pw ? Math.ceil(pw.f * 4) : 0;
    attr(this.batt, 'data-n', String(bad > 0.45 && noise(beat, 9) < bad * 0.4 ? Math.floor(noise(beat, 11) * 5) : bars));
    cls(this.batt, 'low', !!pw && pw.f < 0.2); txt(this.battTxt, pw ? garble(`${itemName(power!.itemId)} ${Math.round(pw.f * 100)}%`, 2) : 'No battery');
    let shots = 0; for (const i of items) shots += i.s.shots?.length ?? 0;
    txt(this.counter, garble(rolling ? `TAPE ${self.recording.toFixed(1)}s` : `TAPE ${String(shots).padStart(3, '0')} ${shots === 1 ? 'take' : 'takes'}`, 4));

    // --- vitals
    const vit = (key: string, v: number, text: string, low: boolean, note: string, i: number) => {
      const r = this.vit[key]!;
      const f = bad > 0.3 && noise(beat, 20 + i) < bad * 0.25 ? clamp(v + (noise(beat, 40 + i) - 0.5) * bad * 0.5) : v;
      sty(r.bar, 'width', `${(clamp(f) * 100).toFixed(0)}%`); txt(r.num, garble(text, 10 + i)); cls(r.row, 'low', low); txt(r.note, note);
    };
    const pct = (n: number) => String(Math.ceil(n));
    vit('health', self.health / 100, pct(self.health), self.health < 30, self.health < 30 ? 'critical' : '', 0);
    vit('food', self.food / 100, pct(self.food), self.food < 20, self.food <= 0 ? 'starving' : self.food < 20 ? 'hungry' : '', 1);
    vit('water', self.water / 100, pct(self.water), self.water < 20, self.water <= 0 ? 'dehydrated' : self.water < 20 ? 'thirsty' : '', 2);
    vit('stamina', self.stamina / 100, pct(self.stamina), self.stamina < 15, self.canSprint ? '' : 'cannot sprint', 3);
    vit('weight', self.weight / (self.cap || WEIGHT_CAP), `${self.weight.toFixed(1)} kg`, self.weight > WEIGHT_COMFORT, self.weight >= (self.cap || WEIGHT_CAP) ? 'overloaded' : self.weight > WEIGHT_COMFORT ? 'heavy' : '', 4);
    const fl = self.filter ?? 1, bar = this.vit['filter']!; show(bar.row, !hub || fl < 0.5); vit('filter', fl, `${pct(fl * 100)}%`, fl < 0.15, fl <= 0 ? 'spent' : fl < 0.15 ? 'change it' : '', 5);
    show(this.breath, self.breath < 1); sty(this.breath.querySelector('b')!, 'width', `${(self.breath * 100).toFixed(0)}%`);
    const tags = [self.badAir && `wind:Bad air${fl <= 0 ? ', no filter' : fl < 0.15 ? ', filter failing' : ''}`, self.sick && 'sick:Sick', self.hiding && 'hide:Hidden', self.crouch && 'down:Crouched'].filter(Boolean).join('|');
    if (this.status.dataset['sig'] !== tags) { this.status.dataset['sig'] = tags; cls(this.status, 'urgent', !!self.badAir && fl < 0.15); clear(this.status, tags ? tags.split('|').map(t => { const [g, l] = t.split(':'); return h('span', { class: `tag ${g}` }, glyph(g!), l); }) : null); }

    // --- hotbar and held item
    const hot = view.inv?.hotbar ?? [];
    this.slots.forEach((sl, i) => {
      const uid = hot[i], st = uid ? items.find(x => x.s.uid === uid)?.s : undefined, w = st ? wear(st) : null;
      const sig = st ? `${st.itemId}` : '';
      if (sl.sig !== sig) { sl.sig = sig; clear(sl.icon, st ? itemArt(st.itemId, defs(st.itemId)) : null); }
      txt(sl.count, st ? (st.count > 1 ? `x${st.count}` : w && w.f < 0.2 ? 'low' : '') : '');
      cls(sl.el, 'on', !!uid && uid === self.hands?.uid); cls(sl.el, 'empty', !st);
      txt(sl.el.firstElementChild!, keyLabel(s.keys[`slot${i + 1}`]));
    });
    this.heldItem(self.hands, items.map(i => i.s), self.light);

    // --- carrying furniture
    const lead = hub && !self.carrying ? defs(self.hands?.itemId ?? '')?.cable : undefined;
    show(this.carry, !!self.carrying || !!lead); this.carry.classList.toggle('cords', !!lead);
    if (lead) {
      const c = self.cord, m = c && view.base?.furniture.find(q => q.uid === c.uid), e = m ?? (c && view.base?.outlets.find(q => q.id === c.uid)), run = e ? Math.min(lead.length, Math.hypot(e.x - self.x, e.z - self.z)) : 0;
      const kinds = new Map<string, number>(); for (const q of carried(view)) if (defs(q.s.itemId)?.cable) kinds.set(q.s.itemId, (kinds.get(q.s.itemId) ?? 0) + q.s.count);
      const sig = `cord${c?.uid}${self.hands!.itemId}${run.toFixed(1)}${[...kinds].join()}`;
      if (this.carry.dataset['sig'] !== sig) {
        this.carry.dataset['sig'] = sig; const key = (k: string) => h('kbd', null, k), many = kinds.size > 1;
        clear(this.carry, h('div', { class: 'cd-steps' }, h('span', { class: c ? 'done' : 'now' }, c ? `1. In the ${m ? itemName(m.itemId).toLowerCase() : 'outlet'}` : '1. Click a machine or an outlet'), h('span', { class: c ? 'now' : '' }, c ? (m ? '2. Now click a socket' : '2. Click a machine, or put the end down') : '2. Then click the other end')),
          c ? h('div', { class: `cd-run${run > lead.length - 0.7 ? ' tight' : ''}` }, h('i', { style: `width:${Math.round((run / lead.length) * 100)}%` }), h('span', null, `${run.toFixed(1)} of ${lead.length} m`)) : null,
          h('div', { class: 'cd-list' }, [...kinds].sort((x, y) => defs(x[0])!.cable!.length - defs(y[0])!.cable!.length).map(([id, n]) => h('span', { class: id === self.hands!.itemId ? 'on' : '' }, `${itemName(id)}, ${defs(id)!.cable!.length} m${n > 1 ? ` x${n}` : ''}`))),
          h('div', { class: 'cd-keys' }, many ? [c ? [key('Wheel'), ' or '] : null, key(keyLabel(s.keys['reload'])), ' other cord  '] : null, c ? [key(keyLabel(s.keys['drop'])), ' put it down  ', key('Right click'), ' cancel'] : null));
      }
    }
    if (self.carrying) {
      const d2 = defs(self.carrying.itemId)?.furniture, sig = `${self.carrying.itemId}|${hub}`;
      if (this.carry.dataset['sig'] !== sig) { this.carry.dataset['sig'] = sig; clear(this.carry, h('b', null, `Carrying ${itemName(self.carrying.itemId)}`), d2?.twoPlayer ? h('span', { class: 'osd-dim' }, 'Heavy. A second carrier makes this much faster') : null, h('span', null, h('kbd', null, keyLabel(s.keys['drop'])), hub ? ' Place here' : ' Put down', hub ? [' ', h('kbd', null, keyLabel(s.keys['rotate'])), ' Rotate'] : null)); }
    }

    // --- compass and threshold glyph
    show(this.compass, !!self.signal || (!!view.run && !hub));
    if (self.signal) {
      const g = self.signal, t = view.t, calm = flickers(s) ? 1 : 0.35;
      let a = -wrapAngle(g.yaw - view.pose.yaw);
      a += g.jitter * (Math.sin(t * 3.1 * calm) * 0.6 + Math.sin(t * 7.7 * calm + 1) * 0.5 * calm);
      if (g.jitter > 0.6) a += t * (g.jitter - 0.6) * 9 * calm;
      sty(this.needle, 'transform', `rotate(${((a * 180) / Math.PI).toFixed(0)}deg)`);
      const fl = flickers(s) && noise(beat, 60) < g.jitter * 0.45 ? 0.35 : 1;
      sty(this.compass.firstElementChild as SVGElement, 'opacity', ((0.25 + 0.75 * g.strength) * fl).toFixed(2));
    } else sty(this.compass.firstElementChild as SVGElement, 'opacity', '0.15');
    if (view.run) {
      // The only hint of remaining time: the pulse quickens from one beat in four seconds to two a second.
      const f = clamp(view.run.t / (view.run.total || 1)), period = 4 * Math.pow(0.125, f);
      this.gatePhase = (this.gatePhase + view.dt / period) % 1;
      const p = Math.pow(1 - this.gatePhase, 2), ph = view.run.phase;
      sty(this.gate, '--pulse', (ph === 'sealed' ? 0 : flickers(s) ? p : 0.3 + 0.5 * (0.5 + 0.5 * Math.cos(this.gatePhase * 6.283))).toFixed(2));
      attr(this.gate, 'data-phase', ph); txt(this.gateTxt, ph === 'sealing' ? 'Sealing' : ph === 'sealed' ? 'Sealed' : '');
    }

    // --- crosshair, prompt, timed action
    const alive = self.state === 'alive', seen = !!self.emote && !emoteDef(self.emote.id)?.walk && s.cameraSway > 0 /* the camera is off looking at you */, p: Prompt | null = !panel && !seen && alive && !self.action && !self.carrying && !self.camera && !view.aim ? (self.hiding ? { lines: [{ key: keyLabel(s.keys['interact']), text: 'Come out, or just walk' }] } as Prompt : pick ? describe(pick.target, view, s) : null) : null;
    const sig = p ? JSON.stringify(p) : '';
    if (sig !== this.promptSig) {
      this.promptSig = sig; show(this.prompt, !!p);
      if (p) clear(this.prompt, p.title ? h('div', { class: 'p-title' }, p.title) : null, p.lines.map(l => h('div', null, l.key ? h('kbd', null, l.key) : null, l.text)));
    }
    show(this.cross, alive && !seen && !self.camera && !panel && !view.aim); cls(this.cross, 'hot', !!p?.lines.some(l => l.key));
    show(this.ring, !!self.action);
    if (self.action) { attr(this.ringArc, 'stroke-dasharray', `${(clamp((view.t - self.action.start) / (self.action.dur || 1)) * 100).toFixed(0)} 100`); txt(this.ringTxt, self.action.label); }

    show(this.downed, self.state === 'downed');
    if (self.state === 'downed') {
      txt(this.downNum, `${Math.ceil(self.bleedout)}s`); this.bleedMax = Math.max(this.bleedMax, self.bleedout); sty(this.downBar, 'width', `${clamp(self.bleedout / this.bleedMax) * 100}%`);
      txt(this.giveTxt, `Hold ${keyLabel(s.keys['interact'])} to let go`); sty(this.giveBar, 'width', `${((view.giving ?? 0) * 12).toFixed(1)}rem`);
      const mates = view.players.filter(q => q.state === 'alive').length;
      txt(this.downed.querySelector('.d-help')!, mates ? `A teammate can revive you. Hold still, or ping your position with ${keyLabel(s.keys['ping'])}.` : 'Nobody is standing. Anything you carry stays here in a cache.');
    }
    else this.bleedMax = 1;
    this.viewfinder(view, garble);
    this.teammates(view);
    this.pingsUpdate(view);

    this.hurtV = Math.max(0, this.hurtV - view.dt * 1.4);
    sty(this.hurtEl, 'opacity', Math.max(this.hurtV, self.health < 25 && alive ? 0.35 : 0).toFixed(2));
    for (let i = this.capts.length; i--;) if (this.capts[i]!.until < now) this.capts.splice(i, 1)[0]!.el.remove();
    for (const l of this.chatLines) cls(l.el, 'old', l.until < now);
    this.unlockedFor = document.pointerLockElement || panel || this.chatOpen || self.state === 'dead' ? 0 : this.unlockedFor + view.dt;
    show(this.clickHint, this.unlockedFor > 0.7);
  }

  private heldItem(it: ItemStack | null, all: ItemStack[], light: boolean) {
    const [name, info, bar] = this.held.children as unknown as [HTMLElement, HTMLElement, HTMLElement];
    if (!it) { txt(name, light ? 'Empty hands, light on' : 'Empty hands'); txt(info, ''); show(bar, false); return; }
    const d = defs(it.itemId), w = wear(it), parts: string[] = [];
    void d; void all; // a gun never says what is left in it: that is for you to count
    if (it.count > 1) parts.push(`x${it.count}`);
    if (w) parts.push(w.label);
    txt(name, itemName(it.itemId)); txt(info, parts.join('  ')); show(bar, !!w);
    if (w) { sty(bar.firstElementChild as HTMLElement, 'width', `${clamp(w.f) * 100}%`); cls(bar, 'low', w.f < 0.2); }
  }
  private viewfinder(view: GameView, garble: (s: string, n: number) => string) {
    const { self } = view, kind = self.hands ? defs(self.hands.itemId)?.device?.kind : undefined;
    show(this.finder, self.camera); cls(this.el, 'filming', self.camera);
    if (!self.camera) return;
    const f = self.frame, w = self.hands ? wear(self.hands) : null;
    txt(this.fMode, kind === 'video' ? 'Video' : kind === 'scanner' ? 'Scan' : 'Photo');
    txt(this.fLeft, garble(kind === 'video' ? `Tape left ${Math.floor((self.hands?.dur ?? 0) / 60)}:${String(Math.floor((self.hands?.dur ?? 0) % 60)).padStart(2, '0')}` : w?.label ?? '', 5));
    cls(this.fRec, 'on', self.recording > 0); txt(this.fRec, self.recording > 0 ? `REC ${self.recording.toFixed(1)}s` : 'Standby');
    const lvl = !f ? 0 : f.q < 0.12 ? 1 : f.q < 0.45 || f.dead || f.film ? 2 : 3;
    attr(this.finder, 'data-q', String(lvl)); txt(this.fTitle, f ? `${f.title}${f.dead ? ', remains' : ''}` : 'Nothing to document');
    sty(this.fQ, 'width', `${clamp(f?.q ?? 0) * 100}%`);
    const FIX = { far: 'Too small in frame. Zoom in with the wheel, or get closer', off: 'Centre it', dark: 'Too dark. Put a light on it', moving: 'Hold still' };
    txt(this.fHint, !f ? 'Point at something unusual' : f.dead ? 'Dead. Remains only make a partial record' : f.film && f.q >= 0.12 ? 'A photo is only a partial record. This one needs video' : f.q >= 0.45 ? 'Good. This is enough for full documentation' : `${f.q >= 0.12 ? 'Partial record. ' : ''}${f.why ? FIX[f.why] : 'Hold it there'}`);
    txt(this.fZoom, view.pose.zoom > 1.04 ? `Zoom ${view.pose.zoom.toFixed(1)}x` : '');
  }
  private teammates(view: GameView) {
    const seen = new Set<string>();
    for (const p of view.players) {
      seen.add(p.id);
      let r = this.teamRows.get(p.id);
      if (!r) {
        const mic = h('span', { class: 'mic' }, glyph('mic')), st = h('span', { class: 'tm-st' });
        r = { row: h('div', { class: 'tm' }, h('i', { style: `background:${hueColor(p.hue)}` }), h('span', { class: 'tm-n' }, p.name), st, mic), st, mic };
        this.teamRows.set(p.id, r); this.team.append(r.row);
      }
      txt(r.st, p.state === 'downed' ? 'down' : p.state === 'dead' ? 'dead' : p.radio ? 'radio' : '');
      cls(r.row, 'bad', p.state !== 'alive'); cls(r.mic, 'on', p.talking > 0.08);
    }
    for (const [id, r] of this.teamRows) if (!seen.has(id)) { r.row.remove(); this.teamRows.delete(id); }
  }
  /** Project ping positions with the predicted camera pose; rooms next door are mapped through their portal. */
  private pingsUpdate(view: GameView) {
    if (!this.pings.length) return;
    const W = this.el.clientWidth, H = this.el.clientHeight, { pose } = view, here = view.rooms.get(pose.room);
    for (let i = this.pings.length; i--;) {
      const p = this.pings[i]!;
      if (p.until < view.t) { p.el.remove(); this.pings.splice(i, 1); continue; }
      const at = here ? locate(here, view.rooms, p) : null;
      show(p.el, true); cls(p.el, 'far', !at);
      if (!at) { txt(p.d, 'pinged another room'); sty(p.el, 'transform', `translate(${W / 2}px, ${H * 0.2}px) translate(-50%, -50%)`); continue; }
      const dx = at.x - pose.x, dz = at.z - pose.z, l = rotY(dx, dz, -pose.yaw), dist = Math.hypot(dx, dz), f = H / 2 / Math.tan((this.s.fov * Math.PI) / 360);
      const cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch), y = 0.3 - pose.eye, fwd = -l.z * cp + y * sp, up = y * cp + l.z * sp;
      let sx = W / 2 + (fwd > 0.1 ? (l.x / fwd) * f : Math.sign(l.x || 1) * W), sy = fwd > 0.1 ? H / 2 - (up / fwd) * f : H * 0.55;
      sx = clamp(sx, 60, W - 60); sy = clamp(sy, 80, H - 160);
      txt(p.d, `${Math.round(dist)} m`); sty(p.el, 'transform', `translate(${sx.toFixed(0)}px, ${sy.toFixed(0)}px) translate(-50%, -100%)`);
    }
  }
}
function locate(here: RoomInst, rooms: Map<string, RoomInst>, p: { room: string; x: number; z: number }) {
  if (p.room === here.id) return p;
  for (const d of here.doors) if (d.to?.room === p.room) { const b = rooms.get(p.room); if (b?.doors[d.to.door] && here.doors[d.i]) return portalTransform(here, d.i, b, d.to.door).invert(p.x, p.z); }
  return null;
}
