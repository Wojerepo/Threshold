import type { Settings } from '@threshold/shared';
/** Keyboard + mouse to actions. Uses pointer lock, and falls back to plain mouse movement (plus arrow keys) where lock is not allowed. */
export class Input {
  held = new Set<string>(); private dyaw = 0; private dpitch = 0; locked = false; noLock = false; private crouchOn = false; enabled = false;
  onAction: (a: string, down: boolean) => void = () => {}; onUnlock: () => void = () => {};
  private edge = 0; settings: Settings; private el: HTMLElement;
  constructor(el: HTMLElement, settings: Settings) {
    this.el = el; this.settings = settings;
    // seen before anything else, because chat and text fields keep their keys to themselves
    addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat) { this.esc = true; if (!this.locked) this.escAt = performance.now(); } }, true);
    addEventListener('keyup', e => { if (e.code === 'Escape') this.esc = false; }, true);
    addEventListener('keydown', e => this.key(e, true)); addEventListener('keyup', e => this.key(e, false));
    addEventListener('blur', () => { this.held.clear(); this.esc = false; });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked) { this.ever = true; this.fails = 0; if (!this.want) this.unlock(); } if (was && !this.locked) {
      this.held.clear();
      // the press that closed a menu can also take the mouse away again; that is not a request for the pause menu
      if (this.want && performance.now() - this.escAt < 500) { this.timer = window.setTimeout(() => this.ask(), 60); return; }
      this.want = false; this.leftAt = performance.now(); this.onUnlock();
    } });
    addEventListener('mousemove', e => {
      if (!this.enabled || !(this.locked || this.free)) return;
      // without pointer lock the cursor runs out of screen: keep turning while it rests at an edge
      if (this.noLock && !this.locked) this.edge = e.clientX < innerWidth * 0.05 ? 1 : e.clientX > innerWidth * 0.95 ? -1 : 0;
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // browsers sometimes report one huge jump on lock
      const k = 0.0021 * this.settings.sensitivity; this.dyaw -= e.movementX * k; this.dpitch -= e.movementY * k * (this.settings.invertY ? -1 : 1);
    });
    el.addEventListener('mousedown', e => { if (!this.enabled) return; if (!this.locked && !this.noLock) { this.lock(); return; } this.onAction(e.button === 2 ? 'secondary' : 'primary', true); });
    addEventListener('mouseup', e => { if (this.enabled) this.onAction(e.button === 2 ? 'secondary' : 'primary', false); });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  /** Escape is down; when it was last pressed with the mouse already free; when the mouse was last given up. */
  private esc = false; private escAt = -1e9; private leftAt = -1e9;
  /** We want the mouse, whether or not the browser has handed it over yet. */
  private want = false; private ever = false; private fails = 0; private timer = 0;
  get free() { return this.noLock || (this.want && !this.locked); }
  /**
   * Ask for the mouse and keep asking. Browsers refuse for about a second after Escape, and then may wait for the next
   * key or click, so one refusal says nothing about the next. Only a page that has never once managed it goes without.
   */
  lock() { if (this.noLock || !this.enabled) return; this.want = true; this.fails = 0; this.el.focus(); this.ask(); }
  private ask() {
    clearTimeout(this.timer); if (!this.want || this.locked || this.noLock || !this.enabled) return;
    if (this.esc) { this.timer = window.setTimeout(() => this.ask(), 40); return; } // browsers let go of the mouse on Escape, so taking it mid-press only loses it again
    let said = false; const no = () => { if (said) return; said = true; this.fails++; if (!this.ever && this.fails >= 12) { this.noLock = true; return; } if (this.fails < 14) this.timer = window.setTimeout(() => this.ask(), 200); };
    try { const r = this.el.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(no); if (!r) this.timer = window.setTimeout(() => { if (!this.locked) no(); }, 200); } catch { no(); }
  }
  /** A menu is open: stop asking. */
  rest() { this.want = false; clearTimeout(this.timer); }
  unlock() { this.rest(); if (document.pointerLockElement) document.exitPointerLock(); }
  private key(e: KeyboardEvent, down: boolean) {
    const t = e.target as HTMLElement | null; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !(e.code === 'Escape' && /^(range|checkbox)$/.test((t as HTMLInputElement).type))) return;
    const names = Object.entries(this.settings.keys).filter(([, c]) => c === e.code).map(([a]) => a); if (e.code === 'Escape') names.push('escape');
    if (!down) this.held.delete(e.code);
    if (down && e.code === 'Escape' && performance.now() - this.leftAt < 120) { e.preventDefault(); return; } // some browsers report the press as well as letting go: one press, one menu
    if (!this.enabled || e.repeat) { if (this.enabled && names.length) e.preventDefault(); return; }
    if (down) { this.held.add(e.code); if (this.want && !this.locked && e.code !== 'Escape') this.ask(); }
    if (names.length) e.preventDefault();
    if (down && names.includes('crouch') && !this.settings.holdCrouch) this.crouchOn = !this.crouchOn;
    if (down && names.includes('jump')) this.hop = performance.now();
    for (const n of names) this.onAction(n, down);
  }
  private on(a: string) { return this.held.has(this.settings.keys[a] ?? ''); }
  /** When jump was last pressed. A press just before landing still counts. */
  private hop = -1e9;
  /** Pressed and answered. */
  hopped() { this.hop = -1e9; }
  sample(dt: number, active: boolean) {
    const l = this.held.has('ArrowLeft') ? 1 : 0, r = this.held.has('ArrowRight') ? 1 : 0, u = this.held.has('ArrowUp') ? 1 : 0, d = this.held.has('ArrowDown') ? 1 : 0;
    const out = { mx: +this.on('right') - +this.on('left'), mz: +this.on('forward') - +this.on('back'), dyaw: this.dyaw + (l - r + (this.noLock && !this.locked ? this.edge * 0.8 : 0)) * 2.2 * dt, dpitch: this.dpitch + (u - d) * 1.5 * dt, sprint: this.on('sprint'), jump: performance.now() - this.hop < 140, crouch: this.settings.holdCrouch ? this.on('crouch') : this.crouchOn };
    this.dyaw = this.dpitch = 0; return active ? out : { ...out, mx: 0, mz: 0, dyaw: 0, dpitch: 0, sprint: false, jump: false };
  }
}
