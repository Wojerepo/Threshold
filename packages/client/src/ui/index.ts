import './textures.css';
import './styles.css';
import './objects.css';
import type { GameEvent, RunSummary, Settings } from '@threshold/shared';
import type { GameView, IUI, LobbyInfo, Pick, UIDeps } from '../contracts.ts';
import { btn, clear, h, show, txt } from './dom.ts';
import { ArchivePanel } from './archive.ts';
import { onItemArt, probeItemArt } from './art.ts';
import { BasePanel } from './base.ts';
import { BuildPanel } from './build.ts';
import { Hud } from './hud.ts';
import { InventoryPanel } from './inventory.ts';
import { MenuScreen } from './menu.ts';
import { SettingsPanel } from './settings.ts';
import { HostConsole } from './hostcon.ts';
import { EmoteWheel } from './emotes.ts';
import { SelectorPanel } from './console.ts';
import { BreakerPanel } from './breakers.ts';
import { BenchPanel } from './bench.ts';
import { CraftPanel, TerminalPanel, type Panel } from './stations.ts';
import { canFull, isFull, setFull } from '../game/fullscreen.ts';
import { archiveTitle, dur, floorName, floorOf, floorTitle, inHub, type Ctx } from './lib.ts';

type Tab = 'inventory' | 'craft' | 'build' | 'base' | 'archive';
type Screen = Tab | 'selector' | 'terminal' | 'desk' | 'bench' | 'stove' | 'breakers';
const TITLES: Partial<Record<Screen, string>> = { selector: 'Threshold console', terminal: 'Requisition terminal', desk: 'Archive', bench: 'Workbench', stove: 'Stove' };

/** How friends can get in, said so a host can act on it. */
const WAY: Record<NonNullable<LobbyInfo['way']>, (fwd: string) => string> = {
  opening: () => 'Asking your router to let friends in. This takes a few seconds.',
  open: () => 'Your router is letting friends in. Send this to anyone; no VPN needed.',
  norouter: f => `Your router did not answer, so only people on your network can join yet. Turn on UPnP in the router, or forward ${f || 'the port'}. The invite stays the same.`,
  refused: f => `Your router refused to open a way in. Allow UPnP in its settings, or forward ${f || 'the port'}. The invite stays the same.`,
  cgnat: () => 'Your router opened, but something in front of it shares your address, often the internet provider. Friends elsewhere probably cannot get in: let someone else host, or ask the provider for a public address.',
  offline: () => 'No internet connection found. People on your network can still join.',
};
export function createUI(deps: UIDeps): IUI {
  let settings = deps.settings, view: GameView | null = null, mode: 'boot' | 'menu' | 'game' = 'boot', info: LobbyInfo = { roomCode: null };
  let tab: Tab | null = null, suppressed: string | null = null, peek = false, screen: Screen | null = null, paused: false | 'main' | 'settings' = false, summary: RunSummary | null = null, deathText: string | null = null, deadAt = 0, dead = false, placing: string | null = null;
  const root = h('div', { class: 'ui', style: 'pointer-events:none' }); // inline: only panels may catch the mouse, whatever the host page says
  const ctx: Ctx = {
    deps, get settings() { return settings; }, send: c => deps.send(c), toast: (t, tone) => hud.toast(t, tone), view: () => view, close: () => closePanels(), build: id => { closePanels(); placing = id; deps.startBuild(id); },
    save: patch => { settings = { ...settings, ...patch }; apply(settings); deps.saveSettings(settings); },
  };
  const hud = new Hud(ctx, () => { if (!isOpen()) deps.resume(); });
  const con = new HostConsole(ctx, () => { if (!isOpen()) deps.resume(); });
  const wheel = new EmoteWheel(ctx);
  hud.onCommand = t => { if (!view?.self.isHost) { hud.toast('Only the host can use commands', 'warn'); return; } con.add([`> ${t}`], 'me'); con.show(); freeMouse(); deps.send({ t: 'console', text: t }); };
  const inv = new InventoryPanel(ctx), base = new BasePanel(ctx), build = new BuildPanel(ctx), hand = new CraftPanel(ctx), bench = new CraftPanel(ctx), arch = new ArchivePanel(ctx), sel = new SelectorPanel(ctx), term = new TerminalPanel(ctx), pauseSet = new SettingsPanel(ctx);
  hand.station = 'hand';
  const panelOf: Record<Screen, Panel> = { inventory: inv, craft: hand, build, base, archive: arch, desk: arch, selector: sel, terminal: term, bench: new BenchPanel(ctx, bench), stove: bench, breakers: new BreakerPanel(ctx) };

  // --- layers
  const tabs = h('div', { class: 'shell-tabs', role: 'tablist' }), title = h('h2'), body = h('div', { class: 'shell-body' });
  const win = h('div', { class: 'shell-win' }, h('header', null, title, tabs, btn('Close', () => closePanels(), { class: 'x' })), body);
  const shell = h('div', { class: 'shell', hidden: true }, win), modal = h('div', { class: 'modal', hidden: true }), load = h('div', { class: 'loading', hidden: true, role: 'status' }, h('div', { class: 'ld-bars', 'aria-hidden': 'true' }), h('p')), fatalEl = h('div', { class: 'fatal', hidden: true, role: 'alert' }), overlay = h('div', { class: 'overlay' });
  const menu = new MenuScreen(ctx, t => loading(t));
  overlay.append(hud.toasts); inv.mountOverlay(overlay);
  root.append(hud.el, wheel.el, shell, modal, con.el, menu.el, overlay, load, fatalEl); deps.root.append(root);
  // Typing never reaches the game. keyup still does, so keys held before focusing a field are released properly.
  root.addEventListener('keydown', e => {
    const t = e.target as HTMLElement; if (!t.matches?.('input:not([type=checkbox]):not([type=range]), textarea, select')) return;
    e.stopPropagation(); if (e.key === 'Escape') t.blur();
  });
  root.addEventListener('contextmenu', e => { if (!(e.target as Element).matches('input')) e.preventDefault(); });

  function scale() { document.documentElement.style.fontSize = `${(10 * settings.uiScale * Math.max(0.85, Math.pow(Math.min(innerWidth / 1280, innerHeight / 720), 0.55))).toFixed(2)}px`; }
  function apply(s: Settings) { settings = s; scale(); root.dataset['colors'] = s.colorMode; root.dataset['subs'] = String(s.subtitleSize); root.classList.toggle('calm', !s.flicker || s.glitch === 0); hud.applySettings(s); }
  window.addEventListener('resize', scale);

  const isOpen = () => mode !== 'game' || !!paused || !!summary || dead || !!screen || hud.chatOpen || con.open;
  const stationKey = (v: GameView) => v.self.station ? `st:${v.self.station}` : v.self.open ? `open:${v.self.open}` : null;
  function want(v: GameView): Screen | null {
    if (v.self.state === 'dead') return null;
    const k = stationKey(v); if (!k) { suppressed = null; peek = false; }
    if (k && k !== suppressed && !peek) {
      const s = v.self.station;
      if (s === 'selector' || s === 'terminal' || s === 'bench' || s === 'stove' || s === 'breakers') return s;
      return s === 'archive' ? 'desk' : 'inventory';
    }
    if ((tab === 'base' || tab === 'build') && !inHub(v)) tab = null;
    return peek ? 'inventory' : tab;
  }
  function sync() {
    if (!view) return;
    const next = want(view);
    if (next !== screen) {
      const prev = screen; if (prev) panelOf[prev].hide?.();
      screen = next; show(shell, !!next); win.dataset['screen'] = next ?? '';
      if (next) { stopPlacing(); if (next === 'bench' || next === 'stove') bench.station = next; if (next === 'archive' || next === 'desk') arch.readOnly = next === 'archive'; clear(body, panelOf[next].el); drawTabs(); hud.closeChat(true); freeMouse(); }
      else { body.replaceChildren(); if (!isOpen()) deps.resume(); }
    }
    if (!screen || (pressed && !inv.dragging && !base.dragging && screen !== 'selector')) return; // never rebuild a button between press and release
    const f = document.activeElement, sel1 = 'button, input, select, [tabindex]', at = f && f !== body && body.contains(f) ? [...body.querySelectorAll(sel1)].indexOf(f) : -1;
    panelOf[screen].update(view);
    if (at >= 0 && !body.contains(document.activeElement)) body.querySelectorAll<HTMLElement>(sel1)[at]?.focus({ preventScroll: true });
  }
  let pressed = false;
  shell.addEventListener('pointerdown', () => { pressed = true; });
  for (const e of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(e, () => setTimeout(() => { pressed = false; }, 0));
  /** The host page owns placement and can end it on its own keys, so watch for the same ones. */
  function stopPlacing() { if (placing) { placing = null; deps.startBuild(null); } }
  window.addEventListener('keydown', e => { const k = settings.keys; if (placing && !isOpen() && (e.code === 'Escape' || e.code === k['alt'] || e.code === k['camera'])) placing = null; }, true);
  window.addEventListener('mousedown', e => { if (placing && e.button === 2 && !isOpen()) placing = null; }, true);
  let tabSig = '';
  function drawTabs() {
    const t = TITLES[screen!], hub = !!view && inHub(view), sig = `${screen}|${hub}`; if (sig === tabSig) return; tabSig = sig;
    txt(title, t ?? ''); show(title, !!t); show(tabs, !t); if (t) return;
    const list: [Tab, string][] = [['inventory', 'Gear'], ['craft', 'Craft by hand'], ...(hub ? [['build', 'Build'], ['base', 'Base']] as [Tab, string][] : []), ['archive', 'Archive']];
    clear(tabs, list.map(([id, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === screen), class: id === screen ? 'on' : '', onclick: () => { leaveStation(); tab = id; sync(); } }, l)));
  }
  /** Tell the host we are done with a station or container, and ignore it until the host agrees. */
  function leaveStation() { const k = view && stationKey(view); if (k && k !== suppressed) { suppressed = k; deps.send({ t: 'cancel' }); } peek = false; }
  function closePanels() { inv.cancelDrag(); leaveStation(); tab = null; sync(); }

  function freeMouse() { if (document.pointerLockElement) document.exitPointerLock(); }

  // --- modal screens
  function drawModal() {
    show(modal, !!paused || dead || !!summary); modal.className = `modal${dead && !paused ? ' m-dead' : ''}`; if (modal.hidden) return; freeMouse();
    if (paused === 'settings') { pauseSet.render(); clear(modal, h('div', { class: 'card wide vcr' }, h('div', { class: 'mm-ph' }, h('h2', null, 'Settings'), btn('Back', () => { paused = 'main'; drawModal(); })), pauseSet.el)); return; }
    if (paused) {
      const code = info.roomCode, copy = btn('Copy', () => { const t = info.invite ?? (info.address ? `${info.address} ${code}` : code!); void navigator.clipboard?.writeText(t).then(() => txt(copy, 'Copied'), () => txt(copy, 'Copy failed')); setTimeout(() => txt(copy, 'Copy'), 1500); });
      const others = view?.players.length ?? 0;
      clear(modal, h('div', { class: 'card vcr' }, h('h2', null, code ? 'Menu' : 'Paused'), code ? h('p', { class: 'mut' }, 'The base keeps running while this is open.') : null, h('div', { class: 'stack' }, btn('Resume', () => unpause(), { class: 'pri' }), btn('Settings', () => { paused = 'settings'; drawModal(); }), view?.self.isHost ? btn('Host console', () => { paused = false; con.show(); drawModal(); }) : null, canFull() ? btn(isFull() ? 'Leave full screen' : 'Full screen', () => { void setFull(!isFull()).then(ok => { if (!ok) hud.toast('This window does not allow full screen', 'warn'); setTimeout(drawModal, 150); }); }) : null),
        code ? h('div', { class: 'roomcode' }, h('span', null, info.invite ? 'Invite' : 'Room code'), h('b', { class: info.invite ? 'inv' : '' }, info.invite ?? code), copy, info.way ? h('small', { class: `way w-${info.way}` }, WAY[info.way](info.forward ?? '')) : info.address ? h('small', { class: 'mut' }, info.address) : null, info.invite && info.address ? h('small', { class: 'mut' }, `Same network: ${info.address}, room code ${code}`) : null, h('small', { class: 'mut' }, others ? `${others + 1} people here` : 'Nobody else is here yet')) : null,
        view && !inHub(view) && view.run && !dead ? h('p', { class: 'warnline' }, 'You are past the threshold. Leaving now can cost you what you carry.') : null,
        h('div', { class: 'stack' }, btn(code && !view?.self.isHost ? 'Leave lobby' : 'Save and leave', () => { paused = false; drawModal(); loading('Leaving'); void deps.menu.leave().finally(() => loading(null)); }))));
      modal.querySelector<HTMLButtonElement>('.pri')?.focus(); return;
    }
    if (dead) {
      const b = btn('Wake up at the base', () => deps.send({ t: 'respawn' }), { class: 'pri', disabled: true }); setTimeout(() => { b.disabled = false; b.focus(); }, Math.max(0, deadAt + 2300 - performance.now()));
      clear(modal, h('div', { class: 'death' }, h('span', { class: 'd-osd' }, 'End of tape'), h('h1', null, 'You died'), h('p', null, deathText ?? 'The recording ends here.'), h('p', { class: 'mut' }, 'What you carried is in a cache where you fell, if the level kept that room. Your secure container is still with you.'), b)); return;
    }
    const s = summary!, name = (id: string) => id === view?.self.id ? 'You' : view?.players.find(p => p.id === id)?.name ?? id, f = floorOf(s.floorId);
    const row = (k: string, v: string) => [h('dt', null, k), h('dd', null, v)];
    clear(modal, h('div', { class: 'card sum' }, h('span', { class: 'sum-no' }, 'Form 12, expedition return'), h('span', { class: `sum-st${s.lost.length ? ' bad' : ''}` }, s.lost.length && !s.extracted.length ? 'Lost' : s.lost.length ? 'Incomplete' : 'Returned'), h('h2', null, s.lost.length && !s.extracted.length ? 'Nobody came back' : 'Threshold sealed'), h('p', null, s.reason), h('dl', { class: 'facts' }, row('Destination', f ? floorTitle(f) : s.floorId), row('Time open', dur(s.seconds)), row('Made it back', s.extracted.map(name).join(', ') || 'Nobody'), s.lost.length ? row('Lost', s.lost.map(name).join(', ')) : null, row('Rooms entered', String(s.rooms)), row('New footage', s.docs ? `${s.docs} ${s.docs === 1 ? 'subject' : 'subjects'}. Develop it at the archive` : 'None')), h('div', { class: 'stack' }, btn('Back to the base', () => { summary = null; drawModal(); if (!isOpen()) deps.resume(); }, { class: 'pri' }))));
    modal.querySelector<HTMLButtonElement>('.pri')?.focus();
  }
  function unpause() { paused = false; drawModal(); if (!isOpen()) deps.resume(); }
  function loading(t: string | null) { show(load, t !== null); if (t !== null) txt(load.lastElementChild!, t); }
  function resetGame() { closeAll(); con.reset(); stopPlacing(); inv.dispose(); hud.reset(); summary = null; deathText = null; dead = false; paused = false; view = null; drawModal(); }
  function closeAll() { wheel.cancel(); tab = null; suppressed = null; peek = false; if (screen) panelOf[screen].hide?.(); screen = null; tabSig = ''; show(shell, false); body.replaceChildren(); }

  apply(settings); probeItemArt(); onItemArt(() => inv.redraw());
  return {
    applySettings: apply,
    showMenu(error) { mode = 'menu'; resetGame(); show(hud.el, false); loading(null); menu.show(error); },
    lobby(i) { const was = info.way; info = { ...info, ...i }; if (i.way === 'open') hud.toast('Friends can join from anywhere. The invite is in the pause menu', 'good'); else if (i.way && i.way !== 'opening' && i.way !== was) hud.toast('Only your own network can join yet. The pause menu says why', 'warn'); if (paused === 'main') drawModal(); },
    enterGame(i) { info = i; mode = 'game'; resetGame(); menu.hide(); loading(null); show(hud.el, true); if (i.roomCode) hud.toast(`Room code ${i.roomCode}. It is in the pause menu too`, 'info'); },
    update(v, pick) {
      if (mode !== 'game') return;
      view = v;
      if ((v.self.state === 'dead') !== dead) { dead = v.self.state === 'dead'; if (dead) { deadAt = performance.now(); closeAll(); hud.closeChat(true); } else deathText = null; drawModal(); if (!isOpen()) deps.resume(); }
      sync(); if (screen) drawTabs();
      if (placing && (!inHub(v) || dead || v.self.state !== 'alive' || v.self.carrying)) stopPlacing();
      if (wheel.open && (isOpen() || v.self.state !== 'alive')) wheel.cancel();
      hud.placing(v, placing); hud.update(v, placing ? null : pick, !!screen || !!paused || !!summary || dead);
    },
    onEvent(ev: GameEvent, v) {
      if (mode !== 'game') return;
      switch (ev.e) {
        case 'toast': hud.toast(ev.text, ev.tone); break;
        case 'caption': hud.caption(ev.text, null); break;
        case 'chat': hud.chat(ev.from === v.self.id ? 'You' : ev.name, ev.text, ev.radio, v.players.find(p => p.id === ev.from)?.hue); break;
        case 'console': con.add(ev.lines, ev.bad ? 'bad' : ''); break;
        case 'died': deathText = ev.text; if (dead) drawModal(); break;
        case 'runEnd': summary = ev.summary; closePanels(); drawModal(); break;
        case 'doc': hud.toast(`${ev.level === 2 ? 'Documented' : 'Partial record'}: ${ev.title || archiveTitle(ev.archiveId)}, +${ev.rp} RP`, 'good'); break;
        case 'shot': hud.toast(ev.shot.subject ? `Captured: ${ev.title}` : 'Nothing useful in frame', ev.shot.subject ? 'good' : 'info'); break;
        case 'milestone': hud.toast(ev.text, 'good'); break;
        case 'kick': this.showMenu(ev.reason); break;
        case 'hurt': case 'blow': case 'ping': hud.onEvent(ev, v); break;
      }
    },
    caption: (t, d) => { if (mode === 'game') hud.caption(t, d); },
    get open() { return isOpen(); }, wheel,
    action(name, v) {
      if (mode !== 'game') return name === 'escape' ? menu.back() : false;
      view = v;
      if (pauseSet.rebinding) return true;
      if (name === 'escape') {
        if (placing && !isOpen()) { stopPlacing(); return true; }
        if (con.open) con.hide(); else if (hud.chatOpen) hud.closeChat(); else if (inv.dragging) inv.cancelDrag(); else if (inv.menuOpen) inv.closeMenu(); else if (inv.inspecting) inv.closeInspect();
        else if (paused === 'settings') { paused = 'main'; drawModal(); } else if (paused) unpause(); else if (summary && !dead) { summary = null; drawModal(); if (!isOpen()) deps.resume(); }
        else if (screen) closePanels(); else { paused = 'main'; drawModal(); }
        return true;
      }
      if (name === 'console' && !paused) { if (con.open) con.hide(); else if (v.self.isHost) { hud.closeChat(true); con.show(); freeMouse(); } else hud.toast('Only the host has the console', 'info'); return true; }
      if (con.open) return true;
      if (paused || summary || dead) return name !== 'inventory' && name !== 'talk'; // Tab keeps moving focus in dialogs
      if (hud.chatOpen) return true;
      if (name === 'talk') return false;
      if (name === 'inventory') {
        if (screen === 'terminal') peek = true; else if (peek) peek = false; else if (screen) { closePanels(); return true; } else tab = 'inventory';
        sync(); return true;
      }
      if (name === 'archive') { if (screen === 'archive' || screen === 'desk') closePanels(); else { leaveStation(); tab = 'archive'; sync(); } return true; }
      if (name === 'build') { if (screen === 'build') closePanels(); else if (inHub(v)) { leaveStation(); tab = 'build'; sync(); } else if (!screen) hud.toast('You can only build in the base', 'info'); return true; }
      if (name === 'chat') { if (!screen) hud.openChat(); return true; }
      if (name === 'emotes' && !screen) { wheel.show(v); return true; }
      if (!screen) return false;
      if ((name === 'rotate' || name === 'reload') && (inv.rotate() || base.rotate())) return true;
      if (screen === 'inventory' && inv.itemAction(name)) return true;
      if (name === 'interact' && stationKey(v)) closePanels();
      return true;
    },
    closePanels() { if (mode === 'game') { closePanels(); hud.closeChat(true); } },
    loading,
    fatal(t) { show(load, false); show(fatalEl, true); clear(fatalEl, h('div', { class: 'card' }, h('h2', null, 'The game stopped'), h('p', null, t), h('p', { class: 'mut' }, 'Your base is saved automatically, so reloading should bring you back close to here.'), btn('Reload', () => location.reload(), { class: 'pri' }))); fatalEl.querySelector('button')?.focus(); },
  };
}
