/** Things people work with their hands on a level, and the lockers that open when the work is done. `on` is lit once it has been worked. */
import type { Geo } from './geo.ts';
import type { PropCtx } from './props.ts';
import { T } from './textures.ts';
type F = (g: Geo, c: PropCtx) => void;
const met = (g: Geo, c: number, gloss = 0.45) => g.paint(T.paintmetal, c, { gloss, grime: 0.35 });
const lamp = (g: Geo, on: boolean, x: number, y: number, z: number, r = 0.022) => g.paint(T.flat, on ? 0x58e08a : 0xd8402c, { em: on ? 1 : 0.55, gloss: 0.6, grime: 0 }).ball(x, y, z, r, r, r, 10, 7);
export const PLACES_JOBS: Record<'gun_safe' | 'weapon_rack' | 'breaker_panel' | 'valve_wheel' | 'field_radio' | 'signal_lever', F> = {
  gun_safe(g, c) {
    met(g, 0x3c4a3e, 0.35).box(0, 0, -0.27, 0.88, 1.58, 0.04, 0.01); for (const s of [-1, 1]) g.box(s * 0.42, 0, 0, 0.04, 1.58, 0.56, 0.01); g.box(0, 0, 0, 0.88, 0.05, 0.56, 0.01).box(0, 1.54, 0, 0.88, 0.05, 0.56, 0.01); g.paint(T.flat, 0x101210, { gloss: 0.05 }).box(0, 0.05, -0.24, 0.8, 1.49, 0.01, 0);
    met(g, 0x59605a).box(0, 1.1, -0.02, 0.8, 0.025, 0.46, 0); if (c.looted || c.on) for (let i = 0; i < 3; i++) g.box(-0.24 + i * 0.24, 0.05, -0.12, 0.02, 0.9, 0.04, 0);
    const open = c.looted ? -1.5 : 0; g.push(-0.42, 0, 0.27, open); met(g, 0x465648, 0.4).box(0.42, 0.02, 0, 0.84, 1.54, 0.05, 0.012); met(g, 0x33403a, 0.4).box(0.42, 0.16, 0.03, 0.66, 1.26, 0.01, 0.004); met(g, 0xb8bcb8, 0.9); g.push(0.62, 0.86, 0.045, 0, Math.PI / 2).cyl(0, 0, 0, 0.055, 0.05, 0.03, 20).pop(); g.push(0.62, 0.62, 0.05).box(0, 0, 0, 0.17, 0.028, 0.028, 0.008).box(0, -0.07, 0, 0.028, 0.17, 0.028, 0.008).pop();
    lamp(g, !c.locked, 0.62, 1.04, 0.04, 0.016); g.paint(T.flat, 0xd8d4b8, { gloss: 0.1 }).box(0.34, 1.2, 0.036, 0.36, 0.09, 0.002, 0); g.pop();
  },
  weapon_rack(g, c) {
    g.paint(T.wood, 0x6a5236, { gloss: 0.2 }).box(0, 0, 0, 1.5, 0.12, 0.44, 0.01).box(0, 0.12, -0.19, 1.5, 1.36, 0.04, 0.006); for (const s of [-1, 1]) g.box(s * 0.73, 0.12, -0.02, 0.04, 1.36, 0.36, 0.006); g.box(0, 1.0, 0.02, 1.42, 0.07, 0.08, 0.01); g.paint(T.fabric, 0x39442e, { gloss: 0.05 }); for (let i = 0; i < 6; i++) g.box(-0.6 + i * 0.24, 1.07, 0.02, 0.09, 0.02, 0.09, 0.004);
    const n = c.looted ? 1 : 4; for (let i = 0; i < n; i++) { const x = -0.6 + [0, 2, 3, 5][i]! * 0.24; g.push(x, 0.12, 0.03, 0, -0.07); g.paint(T.wood, 0x7a4e2c, { gloss: 0.45 }).box(0, 0, 0, 0.04, 0.3, 0.09, 0.012).box(0, 0.42, 0.005, 0.036, 0.34, 0.045, 0.01); met(g, 0x2c3032, 0.75).box(0, 0.28, 0, 0.032, 0.18, 0.05, 0.004).cyl(0, 0.4, -0.012, 0.011, 0.01, 0.78, 10); g.pop(); }
  },
  breaker_panel(g, c) {
    met(g, 0x59635c, 0.3).box(0, 0.35, 0, 0.66, 1.3, 0.2, 0.012); met(g, 0x3b4440, 0.3).box(0, 0.42, 0.095, 0.56, 1.14, 0.02, 0.006); met(g, 0x6c726c); g.cyl(-0.2, 0, 0, 0.03, 0.03, 0.36, 12).cyl(0.2, 0, 0, 0.03, 0.03, 0.36, 12).cyl(0, 1.64, 0, 0.035, 0.035, 0.12, 12);
    g.paint(T.flat, 0x161817, { gloss: 0.4 }); for (let r = 0; r < 4; r++) for (const x of [-0.13, 0.13]) g.box(x, 0.52 + r * 0.12, 0.11, 0.15, 0.08, 0.02, 0.004); g.push(0, 1.16, 0.12, 0, c.on ? -0.75 : 0.75); g.paint(T.flat, 0xb8301f, { gloss: 0.6 }).box(0, -0.02, 0.06, 0.075, 0.05, 0.17, 0.014); g.pop(); met(g, 0xb8b8b0, 0.7).box(0, 1.08, 0.108, 0.2, 0.2, 0.012, 0.006); lamp(g, !!c.on, 0, 1.44, 0.108, 0.026);
  },
  valve_wheel(g, c) {
    met(g, 0x7a4a34, 0.25).cyl(0, 0, 0, 0.13, 0.13, 0.05, 20).cyl(0, 0.05, 0, 0.085, 0.085, 0.62, 18).cyl(0, 0.62, 0, 0.13, 0.13, 0.06, 20); g.push(0, 0.38, 0, 0, 0, Math.PI / 2).cyl(0, -0.4, 0, 0.075, 0.075, 0.8, 18).cyl(0, -0.4, 0, 0.12, 0.12, 0.05, 18).cyl(0, 0.35, 0, 0.12, 0.12, 0.05, 18).pop(); met(g, 0xa8aca6, 0.7).cyl(0, 0.68, 0, 0.022, 0.022, 0.34, 10);
    g.push(0, 1.0, 0, c.on ? 0.7 : 0); g.paint(T.paintmetal, c.on ? 0x3f7a4a : 0xb0382a, { gloss: 0.5 }); const pts: [number, number, number][] = []; for (let i = 0; i <= 24; i++) pts.push([Math.cos((i / 24) * Math.PI * 2) * 0.22, 0, Math.sin((i / 24) * Math.PI * 2) * 0.22]); g.tube(pts, 0.019, 8); for (let i = 0; i < 3; i++) g.push(0, 0, 0, (i * Math.PI) / 3).box(0, -0.011, 0, 0.42, 0.022, 0.026, 0.006).pop(); g.cyl(0, -0.03, 0, 0.045, 0.045, 0.06, 14); g.pop(); lamp(g, !!c.on, 0.1, 0.52, 0.1, 0.016);
  },
  field_radio(g, c) {
    g.paint(T.wood, 0x6e6242, { gloss: 0.1 }).box(0, 0, 0, 0.78, 0.5, 0.5, 0.012); g.paint(T.paintmetal, 0x4a5638, { gloss: 0.3 }).box(0, 0.5, 0, 0.62, 0.42, 0.36, 0.02); g.paint(T.flat, 0x23281c, { gloss: 0.3 }).box(0, 0.54, 0.181, 0.56, 0.34, 0.006, 0); met(g, 0xb0b2a6, 0.8); for (const [x, y, r] of [[-0.18, 0.76, 0.05], [0.18, 0.64, 0.032], [0.08, 0.64, 0.02]] as const) g.push(x, y, 0.185, 0, Math.PI / 2).cyl(0, 0, 0, r, r * 0.9, 0.03, 18).pop();
    g.paint(T.flat, c.on ? 0xffd890 : 0x5a5440, { em: c.on ? 0.9 : 0.06, gloss: 0.6 }).box(0.12, 0.74, 0.186, 0.22, 0.09, 0.004, 0); met(g, 0x8a8e88, 0.8).cyl(0.26, 0.92, -0.12, 0.006, 0.003, 1.15, 6); g.paint(T.flat, 0x15170f, { gloss: 0.4 }).tube([[-0.3, 0.62, 0.17], [-0.42, 0.4, 0.26], [-0.36, 0.2, 0.3], [-0.24, 0.52, 0.27]], 0.009, 6).box(-0.22, 0.5, 0.24, 0.06, 0.05, 0.2, 0.02); lamp(g, !!c.on, 0.26, 0.84, 0.184, 0.012);
  },
  signal_lever(g, c) {
    met(g, 0x4a4e48, 0.35).box(0, 0, 0, 0.46, 0.1, 0.46, 0.015).box(-0.09, 0.1, 0, 0.04, 0.34, 0.3, 0.01).box(0.09, 0.1, 0, 0.04, 0.34, 0.3, 0.01); g.push(0, 0.2, 0, 0, c.on ? 0.55 : -0.55); met(g, 0xb8bab2, 0.8).box(0, 0, 0, 0.045, 0.86, 0.03, 0.006); g.paint(T.flat, 0xa82c20, { gloss: 0.6 }).cyl(0, 0.82, 0, 0.034, 0.03, 0.2, 14); g.pop(); lamp(g, !!c.on, 0, 0.13, 0.2, 0.02);
  },
};
