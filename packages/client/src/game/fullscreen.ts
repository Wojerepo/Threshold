/** Full screen, with Escape kept for the game's own menus where the browser allows that. */
type Kb = { keyboard?: { lock?(k: string[]): Promise<void>; unlock?(): void } };
type Old = { webkitFullscreenElement?: Element; webkitExitFullscreen?(): void };
export const isFull = () => !!(document.fullscreenElement ?? (document as Old).webkitFullscreenElement);
export const canFull = () => document.fullscreenEnabled !== false;
/** Resolves to false when the page is not allowed to fill the screen. */
export async function setFull(on: boolean): Promise<boolean> {
  try {
    if (!on) { (navigator as Kb).keyboard?.unlock?.(); if (isFull()) await (document.exitFullscreen ? document.exitFullscreen() : (document as Old).webkitExitFullscreen?.()); return true; }
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?(): void };
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen(); else return false;
    void (navigator as Kb).keyboard?.lock?.(['Escape']).catch(() => {}); return true;
  } catch { return false; }
}
