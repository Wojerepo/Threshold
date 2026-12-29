/** Hand-drawn 24x24 line icons. Stroke inherits currentColor. */
import type { ItemDef } from '@threshold/shared';
import { svg } from './dom.ts';

const G: Record<string, string> = {
  // food and water
  can: '<path d="M6 6v12c0 1.5 2.7 2.5 6 2.5s6-1 6-2.5V6"/><ellipse cx="12" cy="6" rx="6" ry="2.4"/><path d="M6 10c0 1.4 2.7 2.4 6 2.4s6-1 6-2.4M6 15c0 1.4 2.7 2.4 6 2.4s6-1 6-2.4"/>',
  crackers: '<rect x="4" y="8" width="11" height="11" rx="1"/><path d="M8 8V5h12v11h-5"/><path d="M7.5 11.5h.1M11.5 11.5h.1M7.5 15.5h.1M11.5 15.5h.1M9.5 13.5h.1" stroke-width="2"/>',
  bread: '<path d="M4 11c-2-4 2-6 8-6s10 2 8 6v7H4z"/><path d="M8 9l2 2M12 8l2 2M16 9l1.5 1.5"/>',
  meat: '<path d="M14 5c4-1 7 2 6 6s-5 6-9 6c-3 0-5-2-4-5s4-6 7-7z"/><circle cx="15" cy="9.5" r="1.8"/><path d="M7.5 15l-3 3m0 0l-1.5-.5m1.5.5l.5 1.5"/>',
  fruit: '<path d="M12 8c-3-2-7 0-7 5s4 8 7 7c3 1 7-2 7-7s-4-7-7-5z"/><path d="M12 8c0-2 .5-4 3-5"/>',
  bar: '<path d="M4 9l2-1.5L4 6h16l-2 1.5L20 9v9l-2-1.5L16 18H4l2-1.5L4 15z"/><path d="M8 11h8M8 13.5h5"/>',
  mushroom: '<path d="M3 12c0-5 4-8 9-8s9 3 9 8z"/><path d="M9.5 12l-1 8h7l-1-8"/><circle cx="9" cy="8.500" r="1"/><circle cx="14.5" cy="7.5" r="1.2"/>',
  mush: '<path d="M4 17c0-4 2-4 3-6s4-1 5-3 4 1 4 3 4 2 4 6z"/><path d="M3 19h18"/><path d="M8 5c0-1 1-1 1-2M14 5c0-1 1-1 1-2"/>',
  bowl: '<path d="M3 11h18c0 5-3 8-6 8.500H9C6 19 3 16 3 11z"/><path d="M8 8c0-2 1.5-2 1.5-4M13 8c0-2 1.5-2 1.5-4"/>',
  bottle: '<path d="M10 3h4v3l2 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3z"/><path d="M8 12h8M10 5h4"/>',
  bottle_dirty: '<path d="M10 3h4v3l2 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3z"/><path d="M8 12h8M10.5 15h.1M13.5 14.5h.1M12 18h.1" stroke-width="1.8"/>',
  bottle_empty: '<path d="M10 3h4v3l2 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3z"/><path d="M10 5h4M10.5 11v6"/>',
  almond: '<path d="M8 3h8v3l2 2v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8l2-2z"/><path d="M12 10c2.5 2 2.5 5 0 7-2.5-2-2.5-5 0-7z"/>',
  soda: '<path d="M8 4h8l1 2v12l-1 2H8l-1-2V6z"/><path d="M11 6h2.5M7 14l10-5"/>',
  tablets: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><circle cx="9" cy="10" r="1.6"/><circle cx="15" cy="10" r="1.6"/><circle cx="9" cy="15" r="1.6"/><circle cx="15" cy="15" r="1.6"/>',
  mug: '<path d="M5 7h11v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM16 10c4-1 4 6 0 5"/>',
  // medical
  bandage: '<ellipse cx="9" cy="13" rx="5.5" ry="6.5"/><ellipse cx="9" cy="13" rx="1.8" ry="2.3"/><path d="M9 6.5h8c2 0 4 3 4 6v5h-7M17 11v3M15.5 12.5h3"/>',
  firstaid: '<rect x="3" y="7" width="18" height="13" rx="1.5"/><path d="M9 7V4h6v3M12 10.5v6M9 13.5h6"/>',
  pills: '<path d="M8 3h8v4H8zM7 7h10v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/><path d="M7 11h10v5H7"/>',
  syringe: '<path d="M3 21l4-4M7 13l4 4 8-8-4-4zM17 3l4 4M19 5l-2 2M10 13l1.5 1.5M12.5 10.5L14 12"/>',
  // power
  battery: '<rect x="3" y="7" width="16" height="10" rx="1.5"/><path d="M21.5 10.5v3M7 10v4M10.5 10v4M14 10v4"/>',
  fuelcan: '<path d="M5 8h9l3-3 2 2-2 3v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><path d="M6.5 8V5h5v3M7 12l7 6M14 12l-7 6"/>',
  fuelcell: '<rect x="7" y="4" width="10" height="16" rx="2"/><path d="M9.5 4V2.5h5V4M13 8l-3 4.500h4L11 17"/>',
  gear: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200"/>',
  // tools
  flashlight: '<path d="M3 10h9l4-3h2v10h-2l-4-3H3z"/><path d="M7 10v4M20.5 9l1.5-1M21 12h1.5M20.5 15l1.5 1"/>',
  lantern: '<path d="M8 8h8l1 10H7zM9 8V5h6v3M7 21h10M9 5c0-3 6-3 6 0"/><path d="M12 11c1.5 2 1.5 4 0 4s-1.500-2 0-4z"/>',
  crowbar: '<path d="M4 21L15 8c1.500-2 .5-3.500-1-4.500 3-1.500 6 .5 6 3.500 0 1.500-1 2.500-2 3.500L7 22.500z"/>',
  kit: '<path d="M3 10h18v10H3zM8 10V6h8v4M3 14h7M14 14h7M10 12.500h4v3h-4z"/>',
  camera: '<path d="M3 7h5l1.500-2.500h5L16 7h5v12H3z"/><circle cx="12" cy="13" r="3.8"/><path d="M18 10h.6"/>',
  camcorder: '<rect x="3" y="8" width="12" height="9" rx="1"/><path d="M15 11l6-3v9l-6-3M6 8V5.500h6V8M6 11.5h2"/>',
  scanner: '<path d="M6 3h12v11H6zM9 14l-1 7h8l-1-7"/><path d="M8 9h2l1.200-3 1.7 5 1-2H16"/>',
  film: '<rect x="4" y="6" width="9" height="13" rx="1"/><path d="M7 6V4h3v2M13 9h8v8h-8M15.500 9v8M18.500 9v8"/>',
  beacon: '<path d="M12 9l5 12H7zM9 16h6"/><circle cx="12" cy="7" r="2"/><path d="M7.500 10c-2-2-2-4.500 0-6.500M16.500 10c2-2 2-4.500 0-6.500"/>',
  burner: '<path d="M5 14h14l1 6H4zM7 14l-1-2M17 14l1-2"/><path d="M12 3c2 2.500 3.500 4 2 7.500h-4C8.500 7 10.500 6 12 3z"/>',
  filter: '<path d="M6 3h12v5l-4 5v3h-4v-3L6 8zM8 6h8"/><path d="M12 18c1 1.3 1 3 0 3s-1-1.7 0-3z"/>',
  // weapons
  knife: '<path d="M3 21l6-6M9 16.500L7.500 13.500 19 3c1.500 4-3 9-10 13.500z"/>',
  cutter: '<path d="M4 20l9-9 3 3-9 7zM13 11l4-7 2 6-3 4M8 17.500l1.500 1"/>',
  extinguisher: '<path d="M7 9h8v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1zM8 9c0-2 1-3 3-3s3 1 3 3M11 6V3.500M8 3.500h7M7 13h8M7 16.500h8M15 5c3 1 4 4 4 9"/>',
  wrench: '<path d="M14 4c3-2 6 0 6.500 1.500L17 8l1 2 3.500-.5c.5 3-3 5.500-6 4L7 21.500 3.500 18 12 10c-1-2.500 0-5 2-6z"/>',
  nailgun: '<path d="M4 5h13v6h-3v2h-4l1 8H6l-1-8H4zM17 7h4v2h-4M14 13v3h-3"/>',
  axe: '<path d="M5 21L15 7M7 22L16.500 9M12 5c3-3 6-2 9 0-1 4-2 6-5 7z"/>',
  cleaver: '<path d="M3 5h13v9H7l-4-3zM16 6h5.500v3H16"/><path d="M5.500 7.500h.1" stroke-width="2"/>',
  pan: '<circle cx="9" cy="14" r="6"/><circle cx="9" cy="14" r="4"/><path d="M13.500 10L21 3"/>',
  pole: '<path d="M4 21L17 6c-1.500-3 1-4.500 3-3s1 4-1 4"/>',
  spear: '<path d="M4 21L16 8M14 6l7-4-3 7.500zM12.500 9.500l3 2.500"/>',
  net: '<path d="M4 21l8-8"/><path d="M11 9c0-4 4-7 7-6s4 5 2 8-6 4-9-2zM13 5l6 7M17 3l3 6M11.5 9l7-5M14 12l6-5"/>',
  chain: '<rect x="3" y="14" width="8" height="5" rx="2.5" transform="rotate(-45 7 16.500)"/><rect x="8" y="9.500" width="8" height="5" rx="2.5" transform="rotate(-45 12 12)"/><rect x="13" y="5" width="8" height="5" rx="2.5" transform="rotate(-45 17 7.500)"/>',
  baton: '<path d="M4 20L18 4l2 2L7 21.500zM10 11l4 3.500M8 14l3.500 3"/>',
  pistol: '<path d="M3 6h18v5h-8l-1.500 3H9l-1 6H4l1.500-9H3zM5 8.500h6"/>',
  rifle: '<path d="M2 14l4-4h16v2h-7v2h-4l-1 3H8l.5-3H6l-3 3zM13 10V8h4"/>',
  opener: '<path d="M3 21l5-5M7 13l4 4 10-14z"/>',
  stapler: '<path d="M3 17h18v3H3zM4 17l1-7 14 3v4M7 10.500l1-2 12 3v2"/>',
  torch: '<path d="M4 10h5v11H4zM5 10V7l9-1v3l-5 .5M14 7.500h2M17 5c2 1 4 1.500 5 2.500-1 1-3 1.500-5 2.500"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.500 14h9"/>',
  glitch: '<path d="M4 20l5-5M10 17l2-5M11 10l4 1M14 8l6-5M17 8l3-1M7 14l-2-2"/>',
  // ammunition
  ammo: '<path d="M5 21V10c0-3 1-5 2-6 1 1 2 3 2 6v11zM5 17h4M14 21V10c0-3 1-5 2-6 1 1 2 3 2 6v11zM14 17h4"/>',
  nails: '<path d="M5 4h4M7 4v16M15 4h4M17 4v16M10.500 7h3M12 7v13"/>',
  // M.E.G. and special
  spray: '<path d="M7 9h8v12H7zM8.500 9V6h5v3M10 6V4h3M7 13h8"/><path d="M16.500 4h.1M19 3h.1M19 6h.1M21.500 4.500h.1" stroke-width="2"/>',
  salt: '<path d="M7 8h10l1 11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM8 8l1-4h6l1 4M12 11c2 2.500 2 5.500 0 6-2-.5-2-3.500 0-6z"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2.500-7 1 .5 2 1.500 2 3C12 8 12.500 5.500 12 3z"/>',
  radio: '<rect x="7" y="8" width="10" height="13" rx="1.5"/><path d="M9 8V2.500M10 11.5h4M10 14h4M10 17.500h.1M14 17.500h.1"/>',
  relay: '<path d="M6 21V5h12v16M3 21h18M12.500 8l-2.500 5h4l-2.500 5"/>',
  cake: '<path d="M4 13h16v7H4zM4 16c2 1.500 3 0 4 0s2 1.500 4 0 2 1.500 4 0 2 1.500 4 0M8 13V9M12 13V9M16 13V9M8 6v.5M12 6v.5M16 6v.5"/>',
  noise: '<circle cx="12" cy="13" r="6.5"/><path d="M12 9.500V13l2.500 1.500M5 5L3 7M19 5l2 2M8 19l-1.500 2M16 19l1.500 2"/>',
  // components
  scrap: '<path d="M3 17l3-8 6 2 2 7-5 3zM12 11l4-7 5 4-3 8-4 2M6 9l4-4"/>',
  wiring: '<path d="M3 7c5 0 4 10 9 10s4-10 9-10M3 12c4 0 4 7 9 7M12 5c5 0 5 7 9 7"/>',
  cloth: '<path d="M4 6c3-2 5 2 8 0s5-1 8 0v12c-3-1-5 2-8 0s-5 2-8 0zM8 7v11M16 6v12"/>',
  glass: '<path d="M5 20L4 9l6-5 3 7zM13 20l-1-6 8-6-2 12z"/>',
  chip: '<rect x="7" y="7" width="10" height="10"/><path d="M9.500 3.500V7M14.500 3.500V7M9.500 17v3.500M14.500 17v3.500M3.500 9.500H7M3.500 14.500H7M17 9.500h3.500M17 14.500h3.500M10 10h4v4h-4z"/>',
  jelly: '<path d="M5 15c-1-6 3-10 7-10s8 4 7 10c0 4-3 4-4 2s-2 3-3 3-2-5-3-3-4 2-4-2z"/><circle cx="9.5" cy="11" r="1"/><circle cx="14" cy="9.5" r="1.3"/>',
  // cables
  cable: '<path d="M4 8v5c0 3 3.500 5 8 5s8-2 8-5V8"/><ellipse cx="12" cy="8" rx="8" ry="4.500"/><ellipse cx="12" cy="8" rx="3" ry="1.500"/><path d="M17 17l3.500 3.500M18.500 21.500l3-3"/>',
  strip: '<rect x="2.5" y="8" width="16" height="8" rx="1.5"/><circle cx="6.5" cy="12" r="1.4"/><circle cx="10.5" cy="12" r="1.4"/><circle cx="14.5" cy="12" r="1.4"/><path d="M18.500 12c4 0 3 6 0 7"/>',
  // packs
  rig: '<path d="M6 3l3 3h6l3-3 1 6-1 12H6L5 9zM12 6v15M7.500 12h3v5h-3zM13.500 12h3v5h-3z"/>',
  backpack: '<path d="M6 10c0-4 2-5.500 6-5.500s6 1.500 6 5.500v11H6zM9.500 4.500V2.500h5v2M8.500 14h7v5h-7zM6 12H4v7h2M18 12h2v7h-2M9 9.500h6"/>',
  // research
  page: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 14h7M9 17h4"/>',
  sample: '<path d="M8 3h8M9 3v15a3 3 0 0 0 6 0V3M9 11h6"/><circle cx="12" cy="15" r="1"/>',
  drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14a3 3 0 0 0 3 3"/>',
  key: '<circle cx="7.5" cy="8" r="4.5"/><circle cx="7.5" cy="8" r="1.5"/><path d="M11 11l9 9M17 17l2.500-2.500M14 14l2-2"/>',
  blueprint: '<path d="M4 5h14v14H4zM18 5c2.500 0 2.500 3 0 3M7 15V9h4v6zM11 12h4v3M7 17h8"/>',
  phone: '<path d="M4 8c3-4 13-4 16 0v3h-5V9H9v2H4zM6 14h12l2 6H4z"/><circle cx="12" cy="17" r="1.5"/>',
  tape: '<rect x="3" y="6" width="18" height="12" rx="1"/><circle cx="8.5" cy="12" r="2"/><circle cx="15.5" cy="12" r="2"/><path d="M8.500 14h7"/>',
  box: '<path d="M3 8l9-4 9 4v9l-9 4-9-4zM3 8l9 4 9-4M12 12v9"/>',
  // furniture
  desk: '<path d="M2.500 8h19v2.500h-19zM4 10.500V19M20 10.500V19M12 10.500v6h8M12 13.500h8"/>',
  officechair: '<path d="M7 3h10v8H7zM6 13h12v2H6zM12 15v4M7 21l5-2 5 2"/>',
  cabinet: '<path d="M6 3h12v18H6zM6 9h12M6 15h12M10.500 6h3M10.500 12h3M10.500 18h3"/>',
  cooler: '<path d="M8 3h8v6H8zM7 9h10v12H7zM10 12h1M13 12h1M9.500 15h5"/>',
  vending: '<path d="M4 2.500h16v19H4zM6.500 5h8v11h-8zM17 6v1M17 9v1M17 12v1M6.500 8.700h8M6.500 12.300h8M7 18.500h7"/>',
  plant: '<path d="M8 15h8l-1 6H9zM12 15V8M12 11C8 11 6 9 6 5c4 0 6 2 6 6zM12 9c0-4 2-6 6-6 0 4-2 6-6 6z"/>',
  shelf: '<path d="M4 3v18M20 3v18M4 6h16M4 12h16M4 18h16M7 9h3v3M13 8h4v4M8 15h6v3"/>',
  locker: '<path d="M6 2.500h12v18H6zM9 6h6M9 8h6M9 10h6M15 13v3M7 20.500V22M17 20.500V22"/>',
  generator: '<path d="M3 8h18v10H3zM5 18v2.500M19 18v2.500M6 8V5h7v3M13 11h5M13 13h5M13 15h5"/><circle cx="8" cy="13" r="2.5"/>',
  workbench: '<path d="M2 9h20v3H2zM4 12v9M20 12v9M4 17h16M6 9V6h5v3M15 9l2-4"/>',
  table: '<path d="M2 8h20v2.500H2zM5 10.500L8 20M19 10.500L16 20"/>',
  bed: '<path d="M3 5v15M3 16h18M21 20v-6c0-1.500-1-2-2-2H3M6 12V9h5v3"/>',
  mattress: '<path d="M2.500 10l4-3h15l-3 3zM2.500 10h16v6h-16zM18.500 16l3-3V7M6 13h.1M10 13h.1M14 13h.1"/>',
  couch: '<path d="M5 11V8c0-1.500 1-2 2-2h10c1 0 2 .5 2 2v3M2.500 11h3v4h13v-4h3v8h-19zM12 6v9"/>',
  armchair: '<path d="M7 11V6c0-1.500 1-2 2-2h6c1 0 2 .5 2 2v5M4 11h3v4h10v-4h3v8H4zM6 19v2M18 19v2"/>',
  chair: '<path d="M7 3v18M7 13h10v8M7 5h8v5H7M15 10v3"/>',
  floorlamp: '<path d="M8 3h8l2 6H6zM12 9v12M8 21h8"/>',
  desklamp: '<path d="M5 21h9M9.500 21L7 13l5-5M11 4l7 5-5 3.500-3.500-5.500zM17 14l1.500 2M14.500 15l.5 2"/>',
  rug: '<path d="M4 7h16v10H4zM7 10h10v4H7zM2.500 8H4M2.500 12H4M2.500 16H4M20 8h1.500M20 12h1.500M20 16h1.500"/>',
  tv: '<path d="M3 7h18v13H3zM5.500 9.500h10v8h-10zM18 11h.6M18 14h.6M8 3l4 4 4-4"/>',
  fridge: '<path d="M6 2.500h12v18.500H6zM6 9h12M8.500 5v2.500M8.500 11.5v4"/>',
  freezer: '<path d="M2.500 9h19v10h-19zM2.500 9L4 5h16l1.500 4M10 11.5h4M5 19v2M19 19v2"/>',
  stove: '<path d="M4 4h16v17H4zM4 8.500h16M7 6.200h1M10.500 6.200h1M14 6.200h1M7 11.5h10v6H7z"/>',
  hydro: '<path d="M3 15h18v5H3zM7 15v-3M12 15V9M17 15v-3M7 12c-2 0-2.500-1.500-2.500-3 2 0 2.500 1.500 2.500 3zM12 9c0-3 1.500-4 3.500-4 0 3-1.500 4-3.500 4zM17 12c0-1.500.5-3 2.500-3 0 1.500-.5 3-2.500 3zM5 3h14"/>',
  tabletopradio: '<path d="M3 8h18v12H3zM6 8l11-5M14 11.5h4.500M14 14.500h1M17.500 14.500h1M14 17h4.500"/><circle cx="8.5" cy="14" r="3"/>',
  batterybank: '<path d="M3 6h18v14H3zM6 6V4h3v2M15 6V4h3v2M7 10v3M5.500 11.5h3M15.500 11.5h3M12 10l-1.500 4h3L12 18"/>',
  purifier: '<path d="M7 3h10v18H7zM7 8h10M7 16h10M10 5.500h4M12 10c1.3 1.800 1.3 3.500 0 3.500s-1.3-1.7 0-3.500z"/>',
  unknown: '<path d="M8.500 9c0-5 7-5 7 0 0 3-3.500 3-3.500 6M12 18.500h.1" stroke-width="2"/><path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4"/>',
  // interface
  mask: '<path d="M12 4c5 0 7 3 7 7 0 3-1 5-3 6l-2 2h-4l-2-2c-2-1-3-3-3-6 0-4 2-7 7-7z"/><circle cx="9" cy="10" r="1.7"/><circle cx="15" cy="10" r="1.7"/><circle cx="12" cy="15.500" r="2"/>',
  wind: '<path d="M3 8h10c4 0 4-5 1-5M3 12h15c4 0 4 6 0 5M3 16h8c4 0 3 5 0 5"/>',
  hammer: '<path d="M4 20l9-10M9 5l4-2 6 6-3 3zM11 8l4 4"/>',
  wall: '<path d="M3 5h18v14H3zM3 9.700h18M3 14.300h18M9 5v4.700M15 9.700v4.600M9 14.300V19"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-9 12-9 12 0M16 5.500c3 0 3 5 0 5M18 13c2 1 3 4 3 7"/>',
  heart: '<path d="M12 20S4 15 4 9.500C4 5 10 4 12 8c2-4 8-3 8 1.500C20 15 12 20 12 20z"/>',
  fork: '<path d="M7 3v6c0 2 4 2 4 0V3M9 3v18M17 21V3c-3 1-4 5-3.500 9H17"/>',
  run: '<circle cx="14.5" cy="4.5" r="1.8"/><path d="M6 9l5-2 3 3 4 1M11 7l-1.500 6 4 3v5M9.500 13L8 17l-4 1"/>',
  weight: '<path d="M6 9h12l2.500 12h-17z"/><circle cx="12" cy="6" r="2.5"/>',
  sick: '<circle cx="12" cy="12" r="8.5"/><path d="M8 9l2 1.500M16 9l-2 1.500M8 16c1-2 2.500 0 4-1s3 1 4 0"/>',
  lung: '<path d="M12 3v7M12 8c-3 1-8 5-8 11 0 2 6 1 6-2v-5M12 8c3 1 8 5 8 11 0 2-6 1-6-2v-5"/>',
  hide: '<path d="M3 12c3-5 15-5 18 0-3 5-15 5-18 0zM4 20L20 4"/>',
  lock: '<path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2"/>',
  skull: '<path d="M5 11a7 7 0 0 1 14 0c0 3-1.500 4-2.500 5v4h-9v-4C6.500 15 5 14 5 11z"/><circle cx="9.5" cy="11.5" r="1.3"/><circle cx="14.5" cy="11.5" r="1.3"/><path d="M11 20v-2M13 20v-2"/>',
  down: '<path d="M12 4v13M6 12l6 6 6-6"/>',
  check: '<path d="M4 13l5 5L20 6"/>',
  cross: '<path d="M5 5l14 14M19 5L5 19"/>',
  warn: '<path d="M12 3l10 18H2zM12 10v5M12 18h.1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500h.1"/>',
  eye: '<path d="M3 12c3-5 15-5 18 0-3 5-15 5-18 0z"/><circle cx="12" cy="12" r="2.5"/>',
  bolt: '<path d="M13 2L5 14h6l-1 8 9-13h-6z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  antenna: '<rect x="6" y="13" width="12" height="8" rx="1"/><path d="M12 13V5M8.5 8a4.5 4.5 0 0 1 0-6M15.5 8a4.5 4.5 0 0 0 0-6M9 17h2"/>',
  coil: '<ellipse cx="12" cy="8" rx="7" ry="3"/><path d="M5 8v7c0 1.7 3.1 3 7 3s7-1.3 7-3V8M5 11.5c0 1.7 3.1 3 7 3s7-1.3 7-3M19 15l2 6"/>',
  arrow: '<path d="M12 4v16M6 10l6-6 6 6"/>',
  pin: '<path d="M12 21C7 15 6 12 6 9a6 6 0 0 1 12 0c0 3-1 6-6 12z"/><circle cx="12" cy="9" r="2"/>',
  plug: '<path d="M8 3v5M16 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
  rotate: '<path d="M19 8a8 8 0 1 0 1 5M20 3v5h-5"/>',
};
export const glyph = (name: string, c = 'ico') => svg(G[name] ?? G['unknown']!, '0 0 24 24', c);
/** Inner markup of a glyph, for embedding in a larger drawing. */
export const glyphMarkup = (name: string) => G[name] ?? G['unknown']!;

/** First match on the item id wins; category glyph as the fallback. */
const RULES: [RegExp, string][] = [
  [/gear\.(harness|tool_belt|kneepads)/, 'rig'], [/gear\.scarf/, 'cloth'], [/gear\.lanyard/, 'page'], [/gear\.dosimeter/, 'scanner'], [/gear\.(glow|chest_lamp)/, 'flashlight'],
  [/desk\.office/, 'desk'], [/chair\.office/, 'officechair'], [/cabinet/, 'cabinet'], [/cooler/, 'cooler'], [/vending/, 'vending'], [/plant\./, 'plant'],
  [/shelf/, 'shelf'], [/locker/, 'locker'], [/furniture\.generator/, 'generator'], [/workbench/, 'workbench'], [/\.table\./, 'table'], [/bed\./, 'bed'], [/mattress/, 'mattress'],
  [/couch|sofa/, 'couch'], [/armchair/, 'armchair'], [/chair/, 'chair'], [/lamp\.desk/, 'desklamp'], [/furniture\.lamp/, 'floorlamp'], [/furniture\.rug/, 'rug'], [/\.tv\b/, 'tv'], [/fridge/, 'fridge'],
  [/freezer/, 'freezer'], [/stove\.electric/, 'stove'], [/hydroponics/, 'hydro'], [/furniture\.radio/, 'tabletopradio'], [/battery\.bank/, 'batterybank'], [/furniture\.purifier/, 'purifier'],
  [/almond/, 'almond'], [/dirty|murky/, 'bottle_dirty'], [/empty_bottle/, 'bottle_empty'], [/purification|tablet/, 'tablets'], [/soda|cola|juice|energy_drink/, 'soda'],
  [/spoiled|mush$/, 'mush'], [/mushroom|fung/, 'mushroom'], [/cracker|biscuit|cookie/, 'crackers'], [/bread|loaf|sandwich|bun$/, 'bread'], [/canned/, 'can'], [/meat|steak|jerky|fish|ham$|sausage|haunch/, 'meat'],
  [/fruit|apple|orange|berr|potato|veg|carrot|kelp|algae/, 'fruit'], [/bar$|candy|chocolate|ration/, 'bar'], [/soup|stew|noodle|cooked|rice|cereal|porridge/, 'bowl'], [/coffee|tea$|mug/, 'mug'],
  [/bandage|gauze|splint/, 'bandage'], [/first_aid|medkit/, 'firstaid'], [/sedative|antibiotic|pill|painkiller|aspirin|vitamin/, 'pills'], [/adrenal|syringe|stim|epi/, 'syringe'],
  [/fuel_can|jerry/, 'fuelcan'], [/fuel_cell/, 'fuelcell'], [/generator_part/, 'gear'], [/battery/, 'battery'],
  [/flashlight|headlamp/, 'flashlight'], [/lantern|glow/, 'lantern'], [/crowbar/, 'crowbar'], [/repair|toolkit/, 'kit'], [/video/, 'camcorder'], [/camera/, 'camera'], [/scanner|meter$/, 'scanner'], [/film/, 'film'],
  [/glowstick/, 'lantern'], [/extender/, 'antenna'], [/tool\.rope/, 'coil'], [/chalk/, 'arrow'], [/beacon/, 'beacon'], [/portable_stove/, 'burner'], [/purifier|filter/, 'filter'],
  [/box_cutter/, 'cutter'], [/extinguisher/, 'extinguisher'], [/wrench/, 'wrench'], [/nail_gun/, 'nailgun'], [/axe/, 'axe'], [/cleaver/, 'cleaver'], [/knife/, 'knife'], [/pan$/, 'pan'],
  [/\.net/, 'net'], [/pole|hook/, 'pole'], [/chain/, 'chain'], [/baton/, 'baton'], [/ammo\.nails/, 'nails'], [/\.ammo\./, 'ammo'], [/pistol/, 'pistol'], [/kalthoff/, 'rifle'], [/opener/, 'opener'], [/stapler/, 'stapler'], [/torch/, 'torch'],
  [/spear/, 'spear'], [/chlorine/, 'flask'], [/glitched|null_blade/, 'glitch'],
  [/spray/, 'spray'], [/fire_salt/, 'salt'], [/greek_fire/, 'flame'], [/radio/, 'radio'], [/relay/, 'relay'], [/cake/, 'cake'], [/noise/, 'noise'],
  [/scrap|metal/, 'scrap'], [/wiring|wire|copper/, 'wiring'], [/cloth|fabric|rope/, 'cloth'], [/glass|lens/, 'glass'], [/electronic|circuit|chip/, 'chip'], [/jelly|silk|gland/, 'jelly'], [/gear|spring|bearing/, 'gear'],
  [/outlet_strip/, 'strip'], [/cable/, 'cable'], [/pack\.rig/, 'rig'], [/backpack/, 'backpack'], [/water_sample/, 'drop'], [/sample/, 'sample'], [/document|page|note|report|letter|map$/, 'page'], [/phone/, 'phone'], [/tape|vhs|cassette/, 'tape'],
];
const BY_CAT: Record<string, string> = {
  food: 'can', water: 'bottle', medical: 'firstaid', power: 'battery', tool: 'kit', weapon: 'knife', ammo: 'ammo', pack: 'backpack', furniture: 'box', cable: 'cable',
  research: 'page', key: 'key', blueprint: 'blueprint', component: 'gear', junk: 'box', tech: 'chip',
};
const memo = new Map<string, string>();
export function glyphFor(itemId: string, def: ItemDef | undefined): string {
  if (!def) return 'unknown';
  let g = memo.get(itemId);
  if (!g) {
    g = def.category === 'key' ? 'key' : def.category === 'blueprint' ? 'blueprint' : RULES.find(r => r[0].test(itemId))?.[1] ?? BY_CAT[def.category] ?? 'box';
    memo.set(itemId, g);
  }
  return g;
}
export const itemIcon = (itemId: string, def: ItemDef | undefined, c = 'ico') => glyph(glyphFor(itemId, def), c);

/** Archive silhouettes, 100x80, drawn as if from a bad photograph. */
export const SILHOUETTE: Record<string, string> = {
  humanoid: '<path d="M50 14c5 0 8 4 8 9s-3 8-5 9c8 2 11 6 12 15l2 33H33l2-33c1-9 4-13 12-15-2-1-5-4-5-9s3-9 8-9z"/>',
  tall: '<path d="M50 4c4 0 6 3 6 7s-2 6-3 7c6 2 8 5 8 12l4 26-4 1-4-18v41H43V39l-4 18-4-1 4-26c0-7 2-10 8-12-1-1-3-3-3-7s2-7 6-7z"/>',
  grin: '<path d="M22 38c8 26 48 26 56 0-6 10-16 14-28 14s-22-4-28-14z" class="lit"/><circle cx="37" cy="26" r="4" class="lit"/><circle cx="63" cy="26" r="4" class="lit"/><path d="M31 47l2 8M40 51l1 7M50 52v7M60 51l-1 7M69 47l-2 8" class="cut"/>',
  moth: '<path d="M50 26c3 0 4 4 4 8 8-16 26-20 36-14 0 14-10 22-24 22 8 4 10 12 6 20-9 0-16-8-19-16l-3 14-3-14c-3 8-10 16-19 16-4-8-2-16 6-20-14 0-24-8-24-22 10-6 28-2 36 14 0-4 1-8 4-8z"/><path d="M48 26l-8-12M52 26l8-12" class="line"/>',
  swarm: '<circle cx="30" cy="30" r="3"/><circle cx="42" cy="22" r="2"/><circle cx="50" cy="38" r="4"/><circle cx="61" cy="27" r="3"/><circle cx="70" cy="41" r="2.5"/><circle cx="37" cy="47" r="3"/><circle cx="55" cy="53" r="3"/><circle cx="44" cy="61" r="2"/><circle cx="66" cy="57" r="3"/><circle cx="25" cy="43" r="2"/><circle cx="78" cy="30" r="2"/><circle cx="52" cy="16" r="2"/>',
  spider: '<ellipse cx="50" cy="44" rx="15" ry="12"/><circle cx="50" cy="29" r="7"/><path d="M38 38L20 22 12 40M37 44L16 40 8 62M39 50L24 56 20 74M62 38l18-16 8 18M63 44l21-4 8 22M61 50l15 6 4 18" class="line"/>',
  limbs: '<path d="M42 46c0-8 18-8 18 0s-2 12-9 12-9-4-9-12z"/><path d="M44 42L26 24l-12 6M46 40L40 16l-14-6M55 40l8-24 12-4M58 43l20-12 10 8M44 54L28 66l-14-4M50 58l-4 18M56 56l18 12 10-4" class="line thick"/>',
  wraith: '<path d="M50 8c10 0 14 10 14 20 0 8 6 14 8 26s-2 20-6 24c-2-6-4-8-6-2-2-8-5-8-7 0-2-6-5-8-7-1-3-5-5-5-8 3-6-6-10-14-8-24s8-18 8-26c0-10 3-20 12-20z"/><circle cx="46" cy="26" r="2" class="lit"/><circle cx="55" cy="26" r="2" class="lit"/>',
  quadruped: '<path d="M12 34c2-8 10-10 16-8l10 4h28c10 0 16 4 20 14l4 14-4 1-6-14-2 29h-5l-4-22H42l-6 22h-5l2-26c-8 0-18-2-21-14z"/><circle cx="20" cy="33" r="1.8" class="lit"/>',
  eye: '<path d="M12 40c16-26 60-26 76 0-16 26-60 26-76 0z"/><circle cx="50" cy="40" r="13" class="lit"/><circle cx="50" cy="40" r="5"/>',
  leviathan: '<path d="M0 60c12-26 32-36 54-34 20 2 34 14 46 34-10-6-18-8-26-7 4 6 4 12 0 16-6-8-14-14-24-15-18-2-36-2-50 6z"/><circle cx="66" cy="39" r="2.5" class="lit"/><path d="M0 70h100M10 75h70" class="line"/>',
  window: '<path d="M24 10h52v58H24z"/><path d="M30 16h18v21H30zM52 16h18v21H52zM30 41h18v21H30zM52 41h18v21H52z" class="lit"/><path d="M56 62c0-10 1-14 5-14s5 4 5 14z"/><path d="M20 70h60" class="line"/>',
  puddle: '<ellipse cx="50" cy="52" rx="36" ry="13"/><path d="M34 48c8-4 20-4 28 0M40 55c6 3 14 3 20 0" class="cut"/><path d="M50 38c-3-10-2-18 2-24" class="line"/>',
  room: '<path d="M0 0l28 18v38L0 80zM100 0L72 18v38l28 24zM28 18h44v38H28z" class="line"/><path d="M42 28h16v28H42z"/><path d="M34 6h32l-6 7H40z" class="lit"/>',
  anomaly: '<path d="M50 8c4 14-6 18 0 32s-6 18 0 32c10-8 14-20 14-32S60 16 50 8z" class="lit"/><path d="M50 8c-10 8-14 20-14 32s4 24 14 32M18 20c-4 12-4 28 0 40M82 20c4 12 4 28 0 40" class="line"/>',
};
