import type { BaseView, Command, Container, ContainerRef, EntityDef, FloorDef, InvView, ItemDef, ItemStack, Settings } from '@threshold/shared';
import { countOf, freshness } from '@threshold/shared';
import { ARCHIVE, ENTITIES, FLOORS, ITEMS, itemDef } from '@threshold/content';
import type { GameView, UIDeps } from '../contracts.ts';

export interface Ctx {
  deps: UIDeps;
  settings: Settings;
  send(c: Command): void;
  save(patch: Partial<Settings>): void;
  toast(text: string, tone?: 'info' | 'good' | 'warn' | 'bad' | 'eerie'): void;
  view(): GameView | null;
  /** Close whatever panel is open and hand the mouse back to the game. */
  close(): void;
  /** Close the panel and start placing a piece in the base. */
  build(itemId: string): void;
}
export const defs = (id: string): ItemDef | undefined => itemDef(id) ?? ITEMS.get(id);
export const itemName = (id: string) => defs(id)?.name ?? id;
export const floorOf = (id: string): FloorDef | undefined => FLOORS.get(id);
export const floorName = (id: string) => { const f = FLOORS.get(id); return f ? `Level ${f.number}` : id; };
/** "Level 4, The Abandoned Office" */
export const floorTitle = (f: FloorDef) => `Level ${f.number}${f.subtitle ? `, ${f.subtitle}` : ''}`;
export const entityOf = (id: string): EntityDef | undefined => ENTITIES.get(id);
export const archiveTitle = (id: string) => ARCHIVE.get(id)?.title ?? id;

const KEY_NAMES: Record<string, string> = {
  ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', Space: 'Space', Tab: 'Tab',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click',
};
export const keyLabel = (code: string | undefined) => !code ? 'unbound' : KEY_NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
export const kg = (n: number) => `${n < 10 ? n.toFixed(n % 1 ? 2 : 0).replace(/0$/, '') : n.toFixed(1)} kg`;
export const dur = (s: number) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`; };

/** Everything the player carries, with the container each stack is in. */
export function carried(view: GameView): { ref: ContainerRef | 'hands'; s: ItemStack }[] {
  const out: { ref: ContainerRef | 'hands'; s: ItemStack }[] = [];
  if (view.self.hands) out.push({ ref: 'hands', s: view.self.hands });
  const inv = view.inv;
  if (inv) for (const ref of ['pockets', 'rig', 'backpack', 'secure'] as const) for (const s of inv[ref]?.items ?? []) if (s.uid !== view.self.hands?.uid) out.push({ ref, s });
  return out;
}
export const stashOf = (view: GameView): Container | null =>
  view.base?.containers['stash'] ?? (view.inv?.openContainer?.ref === 'c:stash' ? view.inv.openContainer.c : null);
export const inHub = (view: GameView) => view.rooms.get(view.pose.room)?.floorId === 'hub';
/** Total of an item across carried containers, plus the stash and hub storage when in the hub. */
export function have(view: GameView, itemId: string): number {
  let n = carried(view).reduce((a, c) => a + (c.s.itemId === itemId ? c.s.count : 0), 0);
  if (inHub(view) && view.base) for (const c of Object.values(view.base.containers)) n += countOf(c, itemId);
  return n;
}
export const fullDocs = (b: BaseView | null) => b ? Object.values(b.archive).filter(a => a.level === 2).length : 0;
export function containerOf(inv: InvView, view: GameView, ref: ContainerRef): Container | null {
  if (ref === 'pockets' || ref === 'rig' || ref === 'backpack' || ref === 'secure') return inv[ref];
  if (inv.openContainer?.ref === ref) return inv.openContainer.c;
  return ref.startsWith('c:') ? view.base?.containers[ref.slice(2)] ?? null : null;
}

export function freshInfo(s: ItemStack, now: number): { f: number; label: string; tone: 'good' | 'warn' | 'bad' } | null {
  const d = defs(s.itemId);
  if (!d?.spoilageRate || !s.spoil) return null;
  const f = freshness(s, d, now);
  return { f, label: f <= 0 ? 'Spoiled' : f < 0.25 ? 'Turning' : f < 0.6 ? 'Ageing' : 'Fresh', tone: f < 0.25 ? 'bad' : f < 0.6 ? 'warn' : 'good' };
}
/** Durability, charge or film left, as a fraction with a readable label. */
export function wear(s: ItemStack): { f: number; label: string; kind: 'charge' | 'film' | 'durability' | 'filter' } | null {
  const d = defs(s.itemId);
  if (s.dur === undefined || !d) return null;
  if (d.wear) {
    if (!d.wear.filter) return null;
    return { f: s.dur / d.wear.filter, label: s.dur <= 0 ? 'Filter spent' : `${Math.max(1, Math.round(s.dur / 60))} min of filter left`, kind: 'filter' };
  }
  if (d.device) {
    const f = d.device.charge ? s.dur / d.device.charge : 0;
    return d.device.kind === 'camera'
      ? { f, label: `${Math.floor(s.dur)} of ${d.device.charge} shots left`, kind: 'film' }
      : { f, label: `${Math.round(f * 100)}% charge`, kind: 'charge' };
  }
  const max = d.weapon?.durability ?? Math.max(s.dur, 1);
  if (d.weapon?.kind === 'gun') { const q = s.dur / max, k = q > 0.66 ? 0 : q > 0.3 ? 1 : 2; return { f: [1, 0.55, 0.15][k]!, label: ['Clean action', 'Worn action', 'About to fail'][k]!, kind: 'durability' }; } // in steps, or the bar would count your shots for you
  return { f: s.dur / max, label: `${Math.ceil(s.dur)} of ${max} uses left`, kind: 'durability' };
}
export const hex = (n: number) => `#${(n & 0xffffff).toString(16).padStart(6, '0')}`;
export const hueColor = (hue: number) => `hsl(${hue <= 1 ? hue * 360 : hue} 45% 66%)`;
/** Deterministic 0..1 noise used for flicker so it never needs Math.random per element. */
export const noise = (t: number, k: number) => { const x = Math.sin(t * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
export const RARITY_LABEL = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', anomalous: 'Anomalous' } as const;
const still = matchMedia('(prefers-reduced-motion: reduce)');
/** Whether the interface may flicker or stutter at all. */
export const flickers = (s: Settings) => s.flicker && !still.matches;
