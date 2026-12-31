/**
 * Item pictures. `itemArt` is the one place that decides what an item looks like in the interface:
 * a picture rendered from its 3D model if there is one, else a shaded drawing, else a line icon.
 * Drawings use 100 units per grid cell, are lit from the top left, and are handed to the page as images so filters run once.
 */
import type { ItemDef } from '@threshold/shared';
import { h } from './dom.ts';
import { itemIcon as lineIcon } from './icons.ts';

// light, middle and dark tone of each material
const MAT: Record<string, [string, string, string]> = {
  steel: ['#c3c7c5', '#878d8d', '#4a4f50'], iron: ['#7d8080', '#4f5353', '#282b2c'], black: ['#5a5c5b', '#303233', '#161718'], rubber: ['#575a58', '#34373a', '#17191a'], grey: ['#a3a69d', '#70746d', '#3f423f'],
  wood: ['#b88e5c', '#83603a', '#46321f'], leather: ['#9a7046', '#66472b', '#332315'], red: ['#c2543f', '#8c3022', '#4c1812'], orange: ['#dc8a3f', '#ad5c1e', '#5f310f'], yellow: ['#d9b850', '#a8852a', '#5c4715'],
  olive: ['#8a8c62', '#5c5f3e', '#313322'], green: ['#7f9a68', '#4f6a42', '#293a24'], blue: ['#7d9cb0', '#4a6a80', '#253947'], white: ['#e9e5d8', '#bdb9ab', '#7b786d'], bone: ['#ddd0ac', '#ad9e78', '#665b41'],
  brass: ['#dcbd74', '#a07f3b', '#55411a'], cloth: ['#aaa28d', '#777060', '#423e34'], navy: ['#69768a', '#3f4a5b', '#1f2630'], glass: ['#dfeceb', '#8fa9a9', '#46605f'], amber: ['#ecc173', '#b07b2c', '#5f3d10'], teal: ['#8bbab0', '#4d8077', '#25453f'],
};
const DEFS = Object.entries(MAT).map(([k, [a, b, c]]) => `<linearGradient id="${k}" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><linearGradient id="${k}C"><stop offset="0" stop-color="${b}"/><stop offset=".28" stop-color="${a}"/><stop offset=".62" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('')
  + '<filter id="v" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="3"/><feSpecularLighting surfaceScale="5" specularConstant=".75" specularExponent="16" lighting-color="#fff8e6" result="s"><feDistantLight azimuth="225" elevation="42"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s"/><feComposite in="SourceGraphic" in2="s" operator="arithmetic" k2="1" k3=".55"/></filter>'
  + '<filter id="g" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".07 .05" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .1 0 0 0 0 .08 0 0 0 0 .05 0 0 0 2.1 -1.08" result="n"/><feComposite in="n" in2="SourceAlpha" operator="in" result="n"/><feMerge result="m"><feMergeNode in="SourceGraphic"/><feMergeNode in="n"/></feMerge><feDropShadow in="m" dx="3" dy="5" stdDeviation="3" flood-opacity=".55"/></filter>';

const EDGE = 'stroke="#0e0d0b" stroke-opacity=".6" stroke-width="2" stroke-linejoin="round" filter="url(#v)"';
const p = (m: string, d: string) => `<path d="${d}" fill="url(#${m})" ${EDGE}/>`;                                  // shaded shape
const r = (m: string, x: number, y: number, w: number, hh: number, rx = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${rx}" fill="url(#${m})" ${EDGE}/>`;
const e = (m: string, cx: number, cy: number, rx: number, ry = rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${m})" ${EDGE}/>`;
const l = (d: string, c = '#14120f', w = 3, o = 0.6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`; // seam or line
const f = (d: string, c: string, o = 1) => `<path d="${d}" fill="${c}" fill-opacity="${o}"/>`;                     // flat patch
const t = (x: number, y: number, s: number, str: string, c = '#1b1813', rot = 0) => `<text x="${x}" y="${y}" font-family="Arial Narrow,Liberation Sans Narrow,Arial,sans-serif" font-weight="700" font-size="${s}" fill="${c}" fill-opacity=".8" text-anchor="middle" transform="rotate(${rot} ${x} ${y})">${str}</text>`;
const at = (tf: string, s: string) => `<g transform="${tf}">${s}</g>`;

// ------------------------------------------------------------------ respirators, 200 x 200, front view, face centred on (100, 96)
const strap = l('M52 78L18 54M148 78L182 54M56 128L22 146M144 128L178 146', '#2a2c2b', 11, 1) + l('M52 78L18 54M148 78L182 54M56 128L22 146M144 128L178 146', '#6d706c', 3, 0.5);
const cart = (x: number, y: number, m = 'grey', c = 28) => e('black', x, y, c + 3) + e(m, x, y, c) + e('black', x, y, c * 0.62) + l(`M${x - c * 0.4} ${y}H${x + c * 0.4}M${x - c * 0.34} ${y - 7}H${x + c * 0.34}M${x - c * 0.34} ${y + 7}H${x + c * 0.34}`, '#b9b7aa', 2, 0.6);
const shine = (d: string) => f(d, '#fff', 0.34);
const MASKS: Record<string, () => string> = {
  mask_dust: () => l('M44 84Q8 60 10 34M156 84Q192 60 190 34M46 120Q14 132 12 160M154 120Q186 132 188 160', '#c9c2a4', 5, 1) + p('white', 'M100 44C140 50 164 84 162 112 158 146 126 162 100 162S42 146 38 112C36 84 60 50 100 44z') + l('M50 92Q100 74 150 92M46 114Q100 100 154 114M54 136Q100 126 146 136', '#6f6a5a', 3, 0.45) + r('steel', 74, 46, 52, 9, 4) + f('M74 122q28 14 50-2 4 24-24 28-22-4-26-26z', '#7a5a33', 0.28),
  mask_improvised: () => l('M46 62L14 40M154 62L186 40', '#b9b096', 6, 1) + p('green', 'M52 22H148L160 96C156 130 130 142 100 142S44 130 40 96z') + `<path d="M56 28H144L152 92C146 118 126 128 100 128S54 118 48 92z" fill="#dff0dc" fill-opacity=".36"/>` + shine('M64 34h16l-8 74-14-14z') + r('cloth', 62, 134, 76, 36, 8) + r('green', 82, 160, 36, 30, 5) + p('grey', 'M34 100l132-10 2 16-132 12z') + l('M40 112l124-10', '#2b2a26', 2, 0.5) + l('M70 144h60M68 154h62', '#3a362c', 2, 0.6),
  mask_half: () => strap + p('rubber', 'M100 52C112 52 118 64 124 78 146 88 150 118 140 138 128 160 112 166 100 166S72 160 60 138C50 118 54 88 76 78 82 64 88 52 100 52z') + cart(48, 122, 'red') + cart(152, 122, 'red') + e('black', 100, 128, 19) + l('M88 124h24M88 131h24', '#8d8f8a', 3, 0.7) + l('M92 66Q100 60 108 66', '#a5a7a2', 3, 0.5),
  mask_fullface: () => strap + p('rubber', 'M100 12C148 12 168 46 164 88 160 132 134 176 100 178 66 176 40 132 36 88 32 46 52 12 100 12z') + p('glass', 'M100 24C140 24 154 50 152 80 148 104 128 112 100 112S52 104 48 80C46 50 60 24 100 24z') + shine('M66 34q14-6 26-6L70 100q-14-8-16-24z') + e('black', 100, 138, 22) + cart(48, 144, 'yellow', 25) + cart(152, 144, 'yellow', 25) + l('M88 134h24M88 142h24', '#8d8f8a', 3, 0.7),
  mask_surplus: () => l('M100 150C104 184 150 160 158 196', '#23251f', 25, 1) + l('M100 150C104 184 150 160 158 196', '#6f735f', 17, 1) + `<path d="M100 150C104 184 150 160 158 196" fill="none" stroke="#2a2c24" stroke-width="18" stroke-dasharray="2.500 5"/>` + p('grey', 'M100 8C146 8 164 44 160 86 156 122 132 156 100 158 68 156 44 122 40 86 36 44 54 8 100 8z') + e('black', 70, 78, 28) + e('teal', 70, 78, 21) + e('black', 130, 78, 28) + e('teal', 130, 78, 21) + shine('M58 66q8-8 18-8l-14 26q-7-6-4-18zM118 66q8-8 18-8l-14 26q-7-6-4-18z') + e('black', 100, 134, 20) + e('steel', 100, 134, 13) + l('M74 26Q100 14 126 26M100 12V46', '#3c3f36', 3, 0.5),
  mask_canister: () => strap + p('olive', 'M100 14C144 14 162 48 158 90 152 132 128 164 100 166 72 164 48 132 42 90 38 48 56 14 100 14z') + p('black', 'M46 66Q68 46 92 66 96 92 82 102 54 104 46 66z') + p('black', 'M154 66Q132 46 108 66 104 92 118 102 146 104 154 66z') + p('amber', 'M53 69Q69 56 86 70 88 88 79 95 59 94 53 69z') + p('amber', 'M147 69Q131 56 114 70 112 88 121 95 141 94 147 69z') + shine('M58 70q8-6 16-5l-9 22q-7-6-7-17z') + e('black', 100, 132, 20) + l('M89 128h22M89 136h22', '#8d8f8a', 3, 0.7) + at('rotate(-28 44 148)', r('olive', 14, 120, 48, 58, 8) + l('M14 134h48M14 164h48', '#1e2015', 3, 0.7) + t(38, 154, 13, 'NBC', '#e4d9ad')),
  mask_rebreather: () => at('translate(0 -4)', l('M64 130C10 140 10 200 60 224M136 130C190 140 190 200 140 224', '#141516', 30, 1) + l('M64 130C10 140 10 200 60 224M136 130C190 140 190 200 140 224', '#5b5f5e', 21, 1) + `<path d="M64 130C10 140 10 200 60 224M136 130C190 140 190 200 140 224" fill="none" stroke="#1b1d1e" stroke-width="22" stroke-dasharray="3 6"/>` + p('navy', 'M46 212Q100 194 154 212L162 284Q100 304 38 284z') + l('M60 230Q100 218 140 230M100 206V292', '#10151c', 3, 0.6) + r('yellow', 84, 244, 32, 20, 3) + p('black', 'M100 14C148 14 166 50 158 88 150 124 128 150 100 150S50 124 42 88C34 50 52 14 100 14z') + p('blue', 'M100 28C138 28 150 54 144 78 138 98 122 102 100 102S62 98 56 78C50 54 62 28 100 28z') + shine('M68 38q12-6 22-6L70 92q-9-6-9-18z') + e('steel', 100, 126, 17)),
  mask_meg: () => p('black', 'M100 10C150 10 170 46 164 90 158 134 132 170 100 172 68 170 42 134 36 90 30 46 50 10 100 10z') + p('navy', 'M100 24C146 24 158 52 152 86 144 112 126 120 100 120S56 112 48 86C42 52 54 24 100 24z') + f('M100 30C140 30 150 54 146 80L54 80C50 54 60 30 100 30z', '#c98b2e', 0.22) + shine('M66 34q12-5 24-5L68 104q-12-8-14-24z') + p('olive', 'M74 126h52l10 22q-14 20-36 20t-36-20z') + l('M84 136h32M82 145h36M86 154h28', '#14150f', 3.5, 0.8) + r('steel', 148, 40, 26, 34, 6) + e('white', 162, 57, 10) + '<circle cx="66" cy="138" r="4" fill="#9ddc6b"/>' + t(100, 20, 11, 'M.E.G.', '#e4d9ad'),
};

// ------------------------------------------------------------------ garments, 300 x 400, front view; shared with the figure on the equip screen
/** Main tone, trim tone, and what is drawn on top. */
const SUIT: Record<string, [string, string, string]> = {
  jacket_field: ['olive', 'cloth', 'hood zip pocket jeans'], coveralls: ['navy', 'navy', 'collar zip pocket belt oil'], hazmat_light: ['white', 'white', 'hood zip tape dirt'], hazmat_yellow: ['yellow', 'yellow', 'hood flap tape'], hazmat_orange: ['orange', 'black', 'hood flap band knee strap'],
  hazmat_sealed: ['blue', 'blue', 'bubble flap tape'], suit_meg: ['olive', 'olive', 'hood zip pocket knee strap'], parka: ['green', 'black', 'fur zip pocket long jeans'], drysuit: ['black', 'red', 'collar yoke knee'], turnout: ['bone', 'bone', 'collar flap band long'],
};
export function garment(slug: string): string {
  const [m, m2, x] = SUIT[slug] ?? SUIT['jacket_field']!, has = (k: string) => x.split(' ').includes(k), legs = has('jeans') ? 'cloth' : m2 === 'black' ? m : m2 === 'red' ? 'black' : m2, hem = has('long') ? 262 : 226;
  let s = '';
  if (has('hood')) s += p(m, 'M150 2C186 2 200 30 196 66L186 92H114L104 66C100 30 114 2 150 2z') + p('black', 'M150 18C174 18 180 40 178 62 172 84 162 90 150 90S128 84 122 62C120 40 126 18 150 18z');
  if (has('fur')) s += p('leather', 'M150 0C192 0 206 34 200 70L190 98H110L100 70C94 34 108 0 150 0z') + l('M112 20l-10-8M104 44l-12-2M104 70l-12 4M188 20l10-8M196 44l12-2M196 70l12 4M150 4v-6', '#c9a877', 6, 0.7) + p('black', 'M150 20C174 20 180 42 178 64 172 86 162 92 150 92S128 86 122 64C120 42 126 20 150 20z');
  if (has('bubble')) s += p(m, 'M150-8C206-8 216 40 208 92H92C84 40 94-8 150-8z') + p('glass', 'M150 8C188 8 194 38 188 70 180 86 166 88 150 88S120 86 112 70C106 38 112 8 150 8z') + shine('M124 20q10-6 20-7l-14 60q-14-8-14-26z');
  s += p(legs, `M98 214H202L212 386H164L151 262H149L136 386H88z`) + l('M150 240V262M104 300l26 6M196 300l-26 6M100 340l30-6M200 340l-30-6', '#0f0e0c', 3, 0.35);
  s += p(m, 'M108 84C84 90 72 102 66 126L38 236Q50 250 70 244L104 158z') + p(m, 'M192 84C216 90 228 102 234 126L262 236Q250 250 230 244L196 158z') + p(m, `M112 80Q150 96 188 80L208 106 206 ${hem}Q150 ${hem + 14} 94 ${hem}L92 106z`);
  s += l('M94 110Q104 150 98 196M206 110Q196 150 202 196M56 180l24 8M244 180l-24 8', '#0f0e0c', 3, 0.35);
  if (has('collar')) s += p(m2, 'M116 74Q150 96 184 74L190 92Q150 114 110 92z');
  if (has('yoke')) s += p('red', 'M94 106L112 86Q150 100 188 86L206 106 202 132Q150 146 98 132z');
  if (has('zip')) s += l(`M150 92V${hem + 4}`, '#12110f', 5, 0.8) + l(`M150 92V${hem + 4}`, '#b9b3a0', 1.5, 0.8);
  if (has('flap')) s += p(m, `M138 90H164V${hem + 4}H138z`) + l(`M144 110h14M144 140h14M144 170h14M144 200h14`, '#201c14', 4, 0.6);
  if (has('pocket')) s += r(m, 106, 118, 34, 30, 3) + r(m, 162, 118, 34, 30, 3) + l('M106 128h34M162 128h34', '#0f0e0c', 3, 0.5) + r(legs, 98, 290, 30, 34, 3) + r(legs, 172, 290, 30, 34, 3);
  if (has('belt')) s += r('leather', 94, 206, 112, 14, 2) + r('brass', 142, 204, 18, 18, 2);
  if (has('band')) s += l('M96 172H204M96 178H204M60 172l30 9M240 172l-30 9M92 346h42M166 346h42', '#e9e6cf', 9, 0.85) + l('M96 175H204M92 346h42M166 346h42', '#c9d25a', 3, 0.9);
  if (has('tape')) s += l('M40 226l34 10M260 226l-34 10M88 372h46M166 372h46', '#8d8d86', 11, 0.95);
  if (has('strap')) s += l('M112 92L142 214M188 92L158 214M96 168H204', '#17181a', 10, 0.95) + r('steel', 141, 160, 18, 16, 2);
  if (has('knee')) s += r('black', 92, 292, 40, 38, 10) + r('black', 168, 292, 40, 38, 10);
  if (has('oil')) s += f('M116 180q20-8 26 12t-16 18-18-12zM176 150q16 4 10 20t-20-2z', '#0b0b0a', 0.5);
  if (has('dirt')) s += f('M92 296q22-10 40 4l-2 40q-22 8-38-2zM168 296q22-10 40 4l-2 40q-22 8-38-2z', '#5d4a2c', 0.45);
  return s;
}
const glove = (m: string, m2: string) => p(m, 'M30 92V54L22 36Q24 28 32 32L42 46V16Q48 8 54 16V40L56 12Q62 5 68 13V40L72 18Q78 12 83 20L82 58 74 92z') + r(m2, 27, 80, 50, 14, 4) + l('M43 46V30M55 42V26M68 42V28', '#0e0d0b', 2.5, 0.5);
const boot = (m: string, m2: string, tall: number) => { const b = (x: number) => at(`translate(${x} 0)`, p(m, `M14 ${tall}H66L68 118Q92 128 96 150V164H12z`) + r(m2, 10, 160, 88, 14, 4) + l(`M44 ${tall + 24}l22 4M42 ${tall + 40}l24 4M42 ${tall + 56}l26 4`, '#cfc5a6', 3, 0.6)); return b(6) + b(94); };
const GEAR: Record<string, () => string> = {
  gloves_work: () => glove('leather', 'cloth'), gloves_nitrile: () => glove('blue', 'blue'), gloves_rubber: () => glove('black', 'rubber'), gloves_winter: () => glove('navy', 'cloth'), gloves_meg: () => glove('olive', 'black'),
  boots_work: () => boot('leather', 'black', 60), sneakers: () => boot('cloth', 'white', 96), boots_rubber: () => boot('green', 'black', 14), boots_winter: () => boot('bone', 'black', 40), boots_meg: () => boot('black', 'olive', 54),
  hardhat: () => p('yellow', 'M28 128C24 66 62 34 100 34S176 66 172 128z') + p('yellow', 'M12 126H188Q190 144 172 146H28Q10 144 12 126z') + l('M84 36V122M116 36V122', '#5a4310', 4, 0.5), helmet_rescue: () => p('red', 'M28 134C22 70 60 36 100 36S178 70 172 134z') + l('M62 60v40M138 60v40M100 50V44', '#1b0b08', 8, 0.7) + r('black', 76, 84, 48, 34, 6) + e('white', 100, 101, 13) + l('M36 134Q60 180 100 182T164 134', '#1b1b1a', 6, 1),
  beanie: () => p('navy', 'M16 66C14 26 34 12 50 12S86 26 84 66z') + r('navy', 11, 58, 78, 24, 8) + l('M22 62v16M34 62v16M46 62v16M58 62v16M70 62v16M80 62v16', '#10151c', 3, 0.5), trapper_hat: () => p('leather', 'M36 110C30 52 64 32 100 32S170 52 164 110z') + p('bone', 'M30 80H170V116H30z') + p('bone', 'M30 108H62L58 178Q34 170 30 108zM138 108H170Q166 170 142 178z'),
  headlamp: () => l('M8 50Q50 26 92 50', '#23272a', 14, 1) + r('orange', 30, 32, 40, 40, 8) + e('white', 50, 52, 13), filter: () => e('black', 50, 52, 38) + e('grey', 50, 50, 34) + e('black', 50, 50, 20) + l('M38 44h24M36 51h28M38 58h24', '#b9b7aa', 3, 0.7),
};

// ------------------------------------------------------------------ everyday items
const can = (m: string, label = '', y = 14) => r('steelC', 20, y, 60, 90 - y, 8) + r(`${m}C`, 20, y + 13, 60, 64 - y, 0) + e('steel', 50, y + 4, 29, 8) + e('grey', 50, y + 5, 22, 5) + (label ? f(`M20 ${y + 28}h60v18H20z`, '#ece3c5', 0.8) + t(50, y + 42, 14, label) : '');
const bottle = (m: string, liquid: number, label = '') => r('blue', 38, 5, 24, 13, 3) + p('glass', 'M40 18H60V26Q78 32 78 46V88Q78 96 70 96H30Q22 96 22 88V46Q22 32 40 26z') + `<path d="M25 ${liquid}H75V87Q75 93 69 93H31Q25 93 25 87z" fill="url(#${m})" fill-opacity=".72"/>` + shine('M30 44q2-8 8-10l-2 54h-6z') + (label ? f('M22 54h56v20H22z', '#e9e2c9', 0.85) + t(50, 69, 13, label) : '');
const tubs = (m: string, label: string) => r('white', 30, 8, 40, 20, 4) + l('M36 12v12M43 12v12M50 12v12M57 12v12M64 12v12', '#6b675a', 2, 0.5) + r(`${m}C`, 25, 26, 50, 66, 7) + f('M25 42h50v32H25z', '#efe9d8', 0.9) + t(50, 63, 14, label);
const haft = (m: string, y: number, y2: number, w = 18) => r(`${m}C`, 50 - w / 2, y, w, y2 - y, 7);
const DRAW: Record<string, () => string> = {
  'weapon.fire_axe': () => haft('wood', 40, 390) + l('M46 90V380', '#3a2817', 2, 0.4) + p('red', 'M34 28H66L96 14Q104 56 90 96L66 78H34L8 56z') + p('steel', 'M96 14Q104 56 90 96L82 90Q94 56 86 19z') + r('black', 39, 330, 22, 54, 6),
  'weapon.crowbar': () => p('iron', 'M42 52Q42 10 74 8 94 8 92 34L80 38Q82 24 72 24 58 26 58 54V268L66 292H34L42 268z') + l('M50 60V262', '#b8bcba', 3, 0.35) + f('M42 180h16v50H42z', '#8c3022', 0.55),
  'weapon.pipe_wrench': () => haft('red', 96, 292, 26) + p('steel', 'M20 20Q52 4 80 20V52H58V96H36V52H20z') + l('M58 28h18M58 36h18M58 44h18M40 66h16M40 74h16M40 82h16', '#1d1f1f', 3, 0.7) + e('black', 50, 276, 6),
  'weapon.kitchen_knife': () => p('steel', 'M42 126V22Q62 40 64 92V126z') + shine('M46 118V44q6 10 6 74z') + r('black', 40, 124, 24, 68, 6) + '<circle cx="52" cy="142" r="3" fill="#c9c4b0"/><circle cx="52" cy="172" r="3" fill="#c9c4b0"/>',
  'weapon.cleaver': () => p('steel', 'M22 14H82V118H22z') + e('black', 34, 28, 5) + shine('M70 20h6v92h-6z') + r('wood', 38, 116, 24, 76, 6), 'weapon.hammer': () => haft('wood', 40, 190) + p('steel', 'M14 22H76Q92 22 94 44L74 50H14z') + r('steel', 8, 18, 16, 36, 3), 'weapon.bat': () => p('woodC', 'M32 26Q50-2 68 26L60 220V282H40V220z') + r('black', 38, 218, 24, 62, 4) + e('wood', 50, 286, 17, 9) + f('M36 60l28-8v12l-28 8zM38 86l26-8v8l-26 8z', '#cfc9b4', 0.75),
  'weapon.spear': () => haft('wood', 90, 392, 14) + p('steel', 'M50 4L68 70 56 100H44L32 70z') + l('M42 96h16M42 104h16M42 112h16', '#d2c49a', 5, 0.9), 'weapon.baton': () => haft('black', 8, 192, 24) + l('M38 130h24M38 140h24M38 150h24M38 160h24', '#77797a', 3, 0.5) + r('black', 30, 118, 40, 10, 3), 'weapon.box_cutter': () => at('rotate(40 50 50)', r('orange', 38, 30, 24, 66, 6) + p('steel', 'M42 32V8L58 20V32z') + r('black', 46, 46, 8, 22, 3)),
  'weapon.frying_pan': () => at('rotate(45 100 100)', r('black', 90, 128, 20, 96, 8)) + e('iron', 84, 84, 68) + e('black', 84, 84, 54) + shine('M50 60q20-26 46-24-28 12-40 34z'), 'weapon.extinguisher': () => l('M124 52C176 60 172 130 158 200', '#17181a', 12, 1) + r('redC', 48, 68, 92, 220, 26) + f('M58 134h72v72H58z', '#ece3c5', 0.85) + t(94, 178, 24, 'CO2') + r('black', 74, 38, 40, 34, 4) + p('steel', 'M60 20H132L146 32 72 40z') + r('black', 148, 192, 22, 70, 6),
  'weapon.nail_gun': () => r('yellow', 18, 34, 128, 56, 12) + r('black', 140, 46, 42, 34, 4) + p('yellow', 'M34 86H82L74 154H28z') + r('black', 22, 150, 64, 32, 5) + p('iron', 'M96 88H150L138 160H112z') + l('M106 100l34 2M110 116l26 2M112 132l24 2', '#c9cbc7', 3, 0.5) + r('black', 80, 94, 9, 26, 4), 'weapon.pistol': () => p('iron', 'M14 16H176Q184 16 184 24V44H14z') + p('black', 'M22 44H138V56H92L74 60 62 98H20L36 58z') + l('M20 20v20M27 20v20M34 20v20M41 20v20', '#111', 3, 0.7) + l('M84 56Q86 76 102 74 112 72 110 56', '#1a1b1c', 6, 1) + f('M96 18h30v9H96z', '#0d0e0e', 0.7) + l('M34 68l28 4M31 78l28 4', '#777', 2, 0.4),
  'weapon.kalthoff': () => at('translate(8 0)', r('ironC', 84, 6, 22, 262, 6) + r('steelC', 98, 14, 8, 232, 4) + p('wood', 'M76 120H112L118 300Q150 380 144 488H74Q86 400 76 300z') + p('brass', 'M74 262H122V330Q98 344 76 326z') + r('steel', 112, 256, 28, 22, 4) + l('M118 340Q144 352 124 374', '#a07f3b', 7, 1) + r('brass', 76, 478, 68, 14, 3) + r('brass', 78, 158, 34, 9, 2)),
  'weapon.pool_pole': () => haft('blue', 60, 394, 12) + l('M44 160h12M44 280h12', '#dcdcd0', 6, 0.8) + p('steel', 'M24 64V26Q50-6 76 26V64H64V32Q50 14 36 32V64z'),
  'tool.flashlight': () => p('blackC', 'M20 14H80V52L66 74V186Q50 194 34 186V74L20 52z') + e('glass', 50, 15, 30, 10) + e('white', 50, 15, 15, 5) + l('M36 110h28M36 120h28M36 130h28M36 140h28M36 150h28', '#8b8d8b', 2.5, 0.4) + r('orange', 43, 84, 14, 16, 4), 'tool.lantern': () => l('M22 48Q50-22 78 48', '#7d8080', 5, 1) + p('olive', 'M26 32H74L82 52H18z') + r('amberC', 26, 52, 48, 84, 4) + f('M44 66h12v56H44z', '#fff3c4', 0.9) + l('M26 52v84M74 52v84M26 94h48', '#22231a', 5, 0.9) + r('olive', 16, 134, 68, 54, 7) + e('black', 50, 162, 10),
  'tool.camera': () => r('black', 12, 24, 176, 68, 8) + p('steel', 'M12 34Q12 22 24 22H66L76 8H124L134 22H176Q188 22 188 34V42H12z') + e('black', 100, 58, 33) + e('iron', 100, 58, 27) + e('navy', 100, 58, 17) + shine('M90 48q8-7 16-5l-12 12z') + r('white', 146, 26, 28, 12, 2) + e('red', 32, 18, 8, 5), 'tool.video_camera': () => r('black', 40, 56, 110, 82, 10) + r('iron', 6, 70, 42, 54, 8) + e('navy', 16, 97, 11, 20) + r('grey', 64, 66, 72, 46, 4) + t(100, 95, 18, 'VHS') + p('black', 'M58 56V34H128V56H112V46H76V56z') + r('black', 144, 40, 44, 24, 5) + r('leather', 60, 134, 78, 14, 5) + '<circle cx="144" cy="126" r="4" fill="#d8432f"/>',
  'tool.scanner': () => r('yellow', 18, 34, 64, 156, 12) + r('black', 26, 48, 48, 52, 4) + l('M30 82l10-14 8 18 9-26 7 16h8', '#9ddc8b', 3, 0.95) + e('black', 36, 122, 8) + e('black', 64, 122, 8) + r('black', 28, 140, 44, 38, 5) + r('black', 40, 8, 20, 30, 4), 'tool.repair_kit': () => r('red', 10, 30, 180, 62, 6) + l('M10 52h180', '#2a0d08', 4, 0.8) + l('M72 30V14H128V30', '#26282a', 9, 1) + r('steel', 44, 46, 18, 18, 2) + r('steel', 138, 46, 18, 18, 2) + t(100, 80, 20, 'TOOLS', '#eadfbd'), 'tool.film': () => r('blackC', 18, 22, 46, 68, 5) + r('yellow', 18, 38, 46, 36, 0) + r('steel', 32, 10, 18, 14, 3) + p('leather', 'M64 34H94V82H64z') + l('M70 40v3M78 40v3M86 40v3M70 76v3M78 76v3M86 76v3', '#efe4c4', 4, 0.8),
  'power.battery': () => at('rotate(20 50 50)', r('blackC', 30, 18, 40, 74, 5) + r('brassC', 30, 18, 40, 24, 5) + r('steel', 42, 9, 16, 11, 3) + t(50, 74, 24, '+', '#e8dcb4')), 'power.fuel_can': () => p('red', 'M24 60Q24 48 36 48H128L160 78V176Q160 188 148 188H36Q24 188 24 176z') + l('M44 74L140 170M140 74L44 170', '#42130c', 7, 0.5) + l('M44 48V26H112V48', '#7c2a1d', 13, 1) + p('black', 'M136 52L166 14 184 26 156 74z'),
  'food.crackers': () => p('yellow', 'M16 20L64 12V84L16 92z') + p('orange', 'M64 12L86 22V80L64 84z') + t(40, 50, 13, 'SALT', '#33260c', -9) + r('bone', 22, 58, 26, 24, 3), 'food.bread': () => p('wood', 'M14 48Q8 20 44 18H150Q194 20 186 50V84Q184 92 174 92H26Q14 92 14 82z') + f('M22 46Q18 28 46 26 74 28 68 48V86H24z', '#e6cf9d', 0.9) + l('M92 24l14 14M120 24l14 14M148 26l12 12', '#4d3115', 5, 0.5), 'food.apple': () => p('red', 'M50 28C66 14 92 24 88 54 84 82 66 94 50 88 34 94 16 82 12 54 8 24 34 14 50 28z') + l('M50 30Q48 14 58 6', '#3b2a17', 5, 1) + p('green', 'M56 16Q70 4 82 12 74 24 58 20z'),
  'food.mre': () => p('bone', 'M12 14H88V26L84 30V170L88 176V190H12V176L16 170V30L12 26z') + l('M12 24h76M12 178h76', '#5a4f36', 3, 0.6) + t(50, 86, 20, 'MENU') + t(50, 112, 26, '14') + t(50, 140, 13, 'M.E.G.'), 'food.chips': () => p('orange', 'M18 10H82L78 22Q88 54 78 80L82 92H18L22 80Q12 54 22 22z') + e('yellow', 50, 54, 22, 16) + t(50, 59, 14, 'CHIP'), 'food.candy_bar': () => at('rotate(-24 50 50)', p('red', 'M6 34L16 38H84L94 34V68L84 64H16L6 68z') + t(50, 57, 15, 'CARA', '#f0dca6')),
  'medical.bandage': () => e('white', 46, 56, 34, 36) + e('cloth', 46, 56, 23, 25) + e('white', 46, 56, 14, 16) + e('black', 46, 56, 5, 6) + p('white', 'M52 88Q82 92 94 74L96 86Q82 100 50 92z') + l('M20 42Q30 30 44 28', '#8c8877', 2, 0.6), 'medical.first_aid': () => r('white', 12, 24, 176, 70, 10) + l('M12 50h176', '#5e5b50', 4, 0.6) + l('M78 24V12H122V24', '#8b877a', 8, 1) + e('green', 100, 60, 25) + f('M94 44h12v10h10v12h-10v10H94V66H84V54h10z', '#efe9d8'), 'medical.adrenaline': () => at('rotate(45 50 50)', r('yellowC', 40, 16, 20, 62, 5) + r('black', 42, 2, 16, 18, 4) + r('white', 41, 36, 18, 22, 1) + p('steel', 'M47 78H53L50 98z')),
  'component.scrap': () => p('steel', 'M10 60L30 22 62 32 48 78 20 84z') + p('iron', 'M44 34L84 14 92 48 62 62z') + p('orange', 'M38 66L82 52 90 78 52 92z') + e('black', 30, 50, 5) + e('black', 74, 34, 5), 'component.tape': () => e('grey', 50, 52, 38, 36) + e('black', 50, 52, 21, 19) + e('bone', 50, 52, 19, 17) + e('black', 50, 53, 15, 13) + p('grey', 'M76 74L96 84 92 94 66 86z'), 'component.wood': () => at('rotate(6 50 100)', r('wood', 16, 10, 28, 180, 2) + r('wood', 52, 16, 30, 172, 2)) + l('M22 40v120M34 24v90M66 40v110', '#3a2817', 2, 0.5), 'component.filter': () => GEAR['filter']!(),
  'component.cloth': () => p('cloth', 'M12 30Q50 14 88 30V48Q50 34 12 48z') + p('blue', 'M10 48Q50 32 90 48V68Q50 52 10 68z') + p('cloth', 'M12 68Q50 52 88 68V86Q50 74 12 86z'), 'component.electronics': () => p('green', 'M12 24L84 14 90 78 18 88z') + r('black', 28, 34, 24, 22, 2) + r('black', 60, 30, 16, 12, 2) + l('M28 66l18-3 8 8 26-4M56 48l20-3', '#d9b850', 3, 0.8) + e('steel', 70, 58, 7), 'component.wiring': () => ['amber', 'red', 'amber'].map((m, i) => `<ellipse cx="50" cy="${40 + i * 10}" rx="${38 - i * 5}" ry="${24 - i * 3}" fill="none" stroke="url(#${m})" stroke-width="8" filter="url(#v)"/>`).join('') + l('M82 62q10 14 4 30', '#b07b2c', 6, 1), 'component.fasteners': () => r('grey', 14, 34, 72, 54, 6) + e('black', 50, 38, 32, 10) + at('rotate(24 40 34)', r('steel', 34, 12, 9, 34, 2) + r('steel', 29, 8, 19, 9, 2)) + at('rotate(-20 64 32)', r('brass', 58, 14, 8, 30, 2) + r('brass', 53, 10, 18, 8, 2)),
};
/** Several items can share a drawing with another label or colour. */
const LIKE: [RegExp, () => string][] = [
  [/canned_beans/, () => can('red', 'BEANS')], [/canned_soup/, () => can('orange', 'SOUP')], [/canned_peaches/, () => can('amber', 'PEACH')], [/canned_corn/, () => can('yellow', 'CORN')], [/canned_tuna/, () => can('blue', 'TUNA', 38)], [/canned_meat/, () => can('navy', 'HAM', 26)], [/food\.soda/, () => can('blue', 'BLUE')], [/energy_drink/, () => can('black', 'VOLT')], [/royal_ration/, () => can('brass', 'R', 30)],
  [/clean_bottle/, () => bottle('blue', 34)], [/dirty_bottle/, () => bottle('leather', 40)], [/almond/, () => bottle('white', 34, 'ALM')], [/cashew/, () => bottle('white', 34, 'CSH')], [/empty_bottle/, () => bottle('glass', 90)], [/water\.juice/, () => bottle('orange', 34, 'OJ')], [/fuel_bottle/, () => at('scale(1 2)', bottle('amber', 40))],
  [/painkiller/, () => tubs('orange', 'PAIN')], [/antibiotic/, () => tubs('blue', 'ABX')], [/sedative/, () => tubs('navy', 'CALM')], [/vitamins/, () => tubs('amber', 'VIT D')], [/antacid|purification/, () => tubs('teal', 'TABS')], [/pool_hook|net_pole/, () => DRAW['weapon.pool_pole']!()], [/granola|jerky/, () => DRAW['food.candy_bar']!()],
];

const wrap = (w: number, hh: number, s: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}"><defs>${DEFS}</defs><g filter="url(#g)">${s}</g></svg>`)}`;
const drawn = new Map<string, string | null>();
function drawing(def: ItemDef): string | null {
  let u = drawn.get(def.id);
  if (u === undefined) {
    const k = def.id.replace(/^item\./, ''), g = /^gear\.(.*)/.exec(k)?.[1], s = (g && (MASKS[g] ?? GEAR[g] ?? (SUIT[g] ? () => garment(g) : undefined))) || DRAW[k] || LIKE.find(x => x[0].test(k))?.[1];
    const body = !!g && !!SUIT[g]; let { w, h: hh } = def.gridSize;
    if (body) { w = 3; hh = 4; } else if (g === 'mask_rebreather') { w = 2; hh = 3; }
    u = s ? wrap(w * 100, hh * 100, s()) : null; drawn.set(def.id, u);
  }
  return u;
}

// Pictures rendered from the models: art/icons/<item id>.webp. One quiet probe decides whether the folder is there at all.
const RENDERED = /^item\.(gear|pack)\./, base = './art/icons/', missing = new Set<string>();
let haveArt = false; const waiting: (() => void)[] = [];
/** Called once if rendered pictures turn out to be available, so open panels can redraw. */
export const onItemArt = (fn: () => void) => { waiting.push(fn); };
export function probeItemArt() { const i = new Image(); i.onload = () => { haveArt = true; for (const w of waiting) w(); }; i.src = `${base}item.gear.mask_half.webp`;
  void fetch('./art/item-pictures.json').then(r => (r.ok ? r.json() as Promise<Pictures> : null)).then(j => { if (j?.pics) { models = j; for (const w of waiting) w(); } }).catch(() => undefined);
}
/** Everything that is not worn and has no drawing: photographed from its model by tools/item-pictures.cjs, all in one file. */
interface Pictures { of: Record<string, number>; pics: string[] }
let models: Pictures | null = null;

/** The picture of an item, sized by its container. */
export function itemArt(itemId: string, def: ItemDef | undefined): Element {
  if (!def) return lineIcon(itemId, def, 'ico pic');
  const n = models?.of[itemId], alt = drawing(def) ?? (n === undefined ? null : models!.pics[n]!), plain = () => (alt ? h('img', { class: 'pic', src: alt, alt: '', draggable: 'false' }) : lineIcon(itemId, def, 'ico pic'));
  if (!haveArt || !RENDERED.test(itemId) || missing.has(itemId)) return plain();
  const img = h('img', { class: 'pic', src: `${base}${itemId}.webp`, alt: '', draggable: 'false' });
  img.addEventListener('error', () => { missing.add(itemId); img.replaceWith(plain()); }, { once: true });
  return img;
}

/** Front view of the player in what they are wearing, for when the live preview is not available. 300 x 480. */
export function figure(wear: string[], skin: number, slim: boolean): string {
  const id = (re: RegExp) => wear.find(w => re.test(w))?.replace(/^item\.gear\./, ''), k = 1 - skin, tone = `rgb(${Math.round(70 + 165 * k)},${Math.round(44 + 138 * k)},${Math.round(30 + 116 * k)})`;
  const suit = wear.map(w => w.replace(/^item\.gear\./, '')).find(w => SUIT[w]) ?? 'jacket_field', mask = id(/mask_/) ?? 'mask_half', hat = id(/hardhat|helmet|beanie|trapper|headlamp/), glo = id(/gloves_/), boots = id(/boots_|sneakers/), covered = /hood|fur/.test(SUIT[suit]![2]), sealed = suit === 'hazmat_sealed';
  const head = `<ellipse cx="150" cy="62" rx="33" ry="42" fill="${tone}"/>` + (covered ? '' : f('M116 58C112 16 134 12 150 12S188 16 184 58C178 36 168 32 150 32S122 36 116 58z', '#2a211a'));
  const m = at(mask === 'mask_rebreather' ? 'translate(100 24) scale(.5)' : 'translate(105 26) scale(.45)', MASKS[mask]?.() ?? ''), pack = wear.some(w => /backpack/.test(w)), rig = wear.some(w => /pack\.rig/.test(w));
  const hand = (x: number, flip: number) => glo && GEAR[glo] ? at(`translate(${x} 292) rotate(180) scale(${0.46 * flip} .52)`, at('translate(-50 -92)', GEAR[glo]!())) : `<ellipse cx="${x}" cy="308" rx="12" ry="20" fill="${tone}"/>`;
  return wrap(300, 480, at(slim ? 'translate(12 0) scale(.92 1)' : '', (pack ? r('olive', 84, 118, 132, 160, 26) : '') + (sealed || covered ? '' : `<rect x="136" y="92" width="28" height="50" fill="${tone}"/>` + head) + hand(52, -1) + hand(248, 1) + (boots && GEAR[boots] ? at('translate(76 372) scale(.74 .6)', GEAR[boots]!()) : '') + (sealed ? at('translate(0 52)', garment(suit)) + at('translate(12 14) scale(.92)', m) : at('translate(0 52)', garment(suit)) + (covered ? `<ellipse cx="150" cy="104" rx="26" ry="32" fill="${tone}"/>` + at('translate(0 44)', m) : m))
    + (hat && GEAR[hat] ? at(hat === 'beanie' || hat === 'headlamp' ? 'translate(108 -6) scale(.84 .6)' : `translate(${covered ? 102 : 102} ${covered ? 14 : -10}) scale(.48)`, GEAR[hat]!()) : '') + (rig ? r('black', 104, 168, 92, 66, 6) + r('olive', 110, 182, 24, 42, 3) + r('olive', 138, 182, 24, 42, 3) + r('olive', 166, 182, 24, 42, 3) : '') + (pack ? l('M112 140Q106 190 104 226M188 140Q194 190 196 226', '#1b1c16', 10, 0.95) : '')));
}
