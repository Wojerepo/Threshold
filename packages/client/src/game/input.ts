import type { Settings } from '@threshold/shared';
/** Keyboard + mouse to actions. Uses pointer lock, and falls back to plain mouse movement (plus arrow keys) where lock is not allowed. */
export class Input {
  held = new Set<string>(); private dyaw = 0; private dpitch = 0; locked = false; noLock = false; private crouchOn = false; enabled = false;
  onAction: (a: string, down: boolean) => void = () => {}; onUnlock: () => void = () => {};
  private edge = 0; settings: Settings; private el: HTMLElement;
  constructor(el: HTMLElement, settings: Settings) {
    this.el = el; this.settings = settings;
    addEventListener('keydown', e => this.key(e, true)); addEventListener('keyup', e => this.key(e, false));
    addEventListener('blur', () => { this.held.clear(); });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked) { this.ever = true; this.fails = 0; if (!this.want) this.unlock(); } if (was && !this.locked) { this.want = false; this.held.clear(); this.onUnlock(); } });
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
    if (!this.enabled || e.repeat) { if (this.enabled && names.length) e.preventDefault(); return; }
    if (down) { this.held.add(e.code); if (this.want && !this.locked && e.code !== 'Escape') this.ask(); }
    if (names.length) e.preventDefault();
    if (down && names.includes('crouch') && !this.settings.holdCrouch) this.crouchOn = !this.crouchOn;
    for (const n of names) this.onAction(n, down);
  }
  private on(a: string) { return this.held.has(this.settings.keys[a] ?? ''); }
  sample(dt: number, active: boolean) {
    const l = this.held.has('ArrowLeft') ? 1 : 0, r = this.held.has('ArrowRight') ? 1 : 0, u = this.held.has('ArrowUp') ? 1 : 0, d = this.held.has('ArrowDown') ? 1 : 0;
    const out = { mx: +this.on('right') - +this.on('left'), mz: +this.on('forward') - +this.on('back'), dyaw: this.dyaw + (l - r + (this.noLock && !this.locked ? this.edge * 0.8 : 0)) * 2.2 * dt, dpitch: this.dpitch + (u - d) * 1.5 * dt, sprint: this.on('sprint'), crouch: this.settings.holdCrouch ? this.on('crouch') : this.crouchOn };
    this.dyaw = this.dpitch = 0; return active ? out : { ...out, mx: 0, mz: 0, dyaw: 0, dpitch: 0, sprint: false };
  }
}
