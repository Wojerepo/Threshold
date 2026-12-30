import type { Wall } from '@threshold/shared';
import type { RoomBuilder } from '../../floors/helpers.ts';
export const page = (n: number) => `https://backrooms-wiki.wikidot.com/level-${n}`;
export const SIDES: Wall[] = ['n', 'e', 's', 'w'];
export const span = (b: RoomBuilder, w: Wall) => (w === 'n' || w === 's' ? b.w : b.d);
/** Runs of one thing along every wall, broken at the doors. `gates` repeats the room's doors. Pieces are `s` long and `gap` is what each door needs. */
export const fringe = (b: RoomBuilder, gates: string, kind: Parameters<RoomBuilder['wall']>[1], s: number, gap: number, inset = 0, sides: Wall[] = SIDES) => {
  const doors = gates.split(' ').map(q => ({ w: q[0] as Wall, at: Number(q.slice(1)) }));
  for (const w of sides) {
    const L = span(b, w) / 2 - (w === 'e' || w === 'w' ? inset : 0), cuts = doors.filter(d => d.w === w).map(d => d.at).sort((p, q) => p - q);
    let from = -L;
    for (const to of [...cuts, null]) { const end = to === null ? L : to - gap / 2, len = end - from; if (len >= s - 0.02) { const n = Math.max(1, Math.ceil(len / s - 0.05)); for (let i = 0; i < n; i++) b.wall(w, kind, from + s / 2 + (n > 1 ? (i * (len - s)) / (n - 1) : (len - s) / 2)); } if (to !== null) from = to + gap / 2; }
  }
  return b;
};
