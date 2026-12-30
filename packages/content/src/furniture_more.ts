/** Furniture for people who mean to stay. Props are in shared/props_x.ts, models in render/places_x.ts. */
import type { FurnitureDef, ItemDef, PropKind, RequisitionDef, RoomModuleDef } from '@threshold/shared';
import { propDef } from '@threshold/shared';
import { PROP_HAULS } from './archive.ts';
import { furn } from './furniture.ts';

const C = 'item.component.', SCRAP = `${C}scrap`, WIRE = `${C}wiring`, WOOD = `${C}wood`, CLOTH = `${C}cloth`, ELEC = `${C}electronics`, BOLT = `${C}fasteners`, GLASS = `${C}glass`, MOTOR = `${C}motor`, LEATHER = `${C}leather`, VALVE = `${C}valve`, SPRING = `${C}springs`;
const req = (rarityWeight: number, rcCost: number, components?: Record<string, number>): RequisitionDef => ({ rarityWeight, rcCost, stock: 1, ...(components ? { components } : {}) });
type Group = NonNullable<FurnitureDef['build']>['group'];
const make = (group: Group, tier: number, cost: Record<string, number>): NonNullable<FurnitureDef['build']> => ({ group, tier, cost });

export const FURNITURE_MORE: ItemDef[] = [
  // seats and beds
  furn('chair.rocking', 'Rocking Chair', 'home_rocker', 11, 40, 'uncommon', 'A good seat by a stove. Solid passive comfort.', 'It keeps going for a while after you get up. Longer than you would like, but at the right speed.', { station: 'seat', sanity: 0.6, salvage: { [WOOD]: 3 }, floors: '5 9', req: req(14, 160, { [WOOD]: 2 }) }),
  furn('bench.pew', 'Chapel Pew', 'home_pew', 34, 36, 'uncommon', 'Seats three, upright. A quiet sort of comfort.', 'Oak, worn into three shallow places. There is a hymn number carved in the end, and no such hymn.', { twoPlayer: true, station: 'seat', sanity: 0.5, salvage: { [WOOD]: 5 }, floors: '9 11', build: make('living', 0, { [WOOD]: 5, [BOLT]: 2 }) }),
  furn('bed.iron', 'Iron Bedstead', 'home_bed_iron', 38, 52, 'uncommon', 'Proper sleep in a narrow space.', 'Brass knobs, patchwork, and springs that say your name if you turn over slowly.', { twoPlayer: true, station: 'bed', sanity: 0.7, salvage: { [SCRAP]: 4, [CLOTH]: 3 }, floors: '5 9', req: req(10, 230, { [CLOTH]: 3 }) }),
  furn('bed.hammock', 'Standing Hammock', 'home_hammock', 20, 34, 'common', 'Somewhere to sleep. Sways.', 'Canvas on a timber frame. It rocks you off to sleep, and then goes on to somebody else.', { station: 'bed', sanity: 0.6, salvage: { [WOOD]: 3, [CLOTH]: 2 }, floors: '', build: make('living', 0, { [WOOD]: 4, [CLOTH]: 4, [BOLT]: 1 }) }),
  // tables
  furn('table.farmhouse', 'Farmhouse Table', 'home_table_farm', 36, 48, 'uncommon', 'A broad top to stand things on, with a 4x1 drawer.', 'Scrubbed pine, knife-marked, laid for six. You are not six.', { twoPlayer: true, storage: { w: 4, h: 1, kind: 'general' }, sanity: 0.4, salvage: { [WOOD]: 5, [BOLT]: 1 }, floors: '5 9 11', req: req(12, 175, { [WOOD]: 3 }) }),
  furn('table.side', 'Three-Legged Table', 'home_table_side', 5, 16, 'common', 'Just big enough for a lamp.', 'Three legs never wobble, they say. This one manages.', { sanity: 0.15, salvage: { [WOOD]: 1 }, floors: '5 9', build: make('living', 0, { [WOOD]: 2 }), req: req(22, 55) }),
  // storage, large to small
  furn('cabinet.kitchen', 'Kitchen Cabinet', 'home_kitchen_cabinet', 52, 78, 'uncommon', '7x5 dry storage behind painted doors. Food keeps better here.', 'Pale green, with a pull-out board and a flour drawer. There is still flour in it. There is still a hand print in the flour.', { twoPlayer: true, storage: { w: 7, h: 5, kind: 'shelf' }, sanity: 0.3, salvage: { [WOOD]: 5, [GLASS]: 1, [BOLT]: 2 }, floors: '4 5 9 11', req: req(9, 270, { [WOOD]: 4 }) }),
  furn('sideboard.oak', 'Oak Sideboard', 'home_sideboard', 44, 64, 'uncommon', '6x4 storage with a flat top.', 'Three drawers and two doors. The left-hand door opens a moment before you touch it, to save you the trouble.', { twoPlayer: true, storage: { w: 6, h: 4, kind: 'general' }, sanity: 0.3, salvage: { [WOOD]: 5, [BOLT]: 1 }, floors: '4 5 9 11', req: req(10, 225, { [WOOD]: 3 }) }),
  furn('trunk.steamer', 'Steamer Trunk', 'home_trunk', 19, 46, 'uncommon', '6x4 storage for things you are not ready to unpack.', 'Labels from eleven hotels, all of them this one.', { storage: { w: 6, h: 4, kind: 'general' }, salvage: { [WOOD]: 2, [LEATHER]: 2, [BOLT]: 1 }, floors: '1 5 9 11 20', req: req(14, 165, { [LEATHER]: 2 }) }),
  furn('crate.bottles', 'Bottle Crate', 'home_bottle_crate', 3, 14, 'common', '4x2 storage. Small enough to stand on a table.', 'Twelve places for bottles. There are always eleven bottles.', { storage: { w: 4, h: 2, kind: 'shelf' }, salvage: { [WOOD]: 1 }, floors: '1 4 5 9 11', build: make('storage', 0, { [WOOD]: 1, [BOLT]: 1 }) }),
  furn('stand.coat', 'Coat Stand', 'home_coat_stand', 8, 26, 'common', '4x4 storage for coats, hats and masks.', 'Bentwood, eight hooks. In the dark it is a person, and it is always the same person.', { storage: { w: 4, h: 4, kind: 'general' }, sanity: 0.2, salvage: { [WOOD]: 2 }, floors: '4 5 11', req: req(20, 90) }),
  // on the wall and the floor
  furn('board.notice', 'Noticeboard', 'home_noticeboard', 6, 20, 'common', 'Rotas, lists, a photograph. A little comfort for everyone.', 'LOST: one glove. FOUND: one glove. They are not the same glove, and nobody wrote either card.', { hang: true, sanity: 0.35, salvage: { [WOOD]: 1 }, floors: '0 1 4', build: make('living', 0, { [WOOD]: 1, [CLOTH]: 1, [BOLT]: 1 }) }),
  furn('hanging.wool', 'Woven Wall Hanging', 'home_tapestry', 4, 38, 'uncommon', 'Softens an echo. Passive comfort.', 'A house, a hill, a sun. If you count the windows there is one more lit each night, and it is lovely really.', { hang: true, sanity: 0.45, salvage: { [CLOTH]: 4 }, floors: '5 9', req: req(14, 130, { [CLOTH]: 3 }) }),
  furn('rug.rag', 'Round Rag Rug', 'home_rug_rag', 6, 24, 'common', 'Warm underfoot. Passive comfort.', 'Plaited out of old clothes. You recognise the shirt in the middle.', { sanity: 0.35, salvage: { [CLOTH]: 4 }, floors: '5 9', build: make('living', 0, { [CLOTH]: 5 }) }),
  furn('screen.folding', 'Folding Screen', 'home_screen', 12, 34, 'uncommon', 'Splits a room without splitting the crew. A little comfort.', 'Three panels of painted reeds and long-legged birds. One of the birds is always facing the other way.', { sanity: 0.35, salvage: { [WOOD]: 2, [CLOTH]: 2 }, floors: '', build: make('living', 0, { [WOOD]: 3, [CLOTH]: 3, [BOLT]: 1 }), req: req(16, 125) }),
  // company
  furn('clock.standing', 'Standing Clock', 'home_clock_tall', 40, 92, 'rare', 'Keeps time, of a kind. Strong passive comfort.', 'It strikes thirteen, quietly, as though hoping to get away with it.', { twoPlayer: true, sanity: 0.7, salvage: { [WOOD]: 4, [SPRING]: 2, [GLASS]: 1 }, floors: '4 5 9', req: req(6, 320, { [SPRING]: 2, [WOOD]: 2 }) }),
  furn('player.record', 'Record Player', 'home_record_player', 9, 62, 'uncommon', 'Slow waltzes while powered. Strong comfort.', 'It came with one record. Both sides are the first side.', { draw: 0.5, sanity: 0.8, light: { color: 0xffb468, intensity: 0.2, range: 2 }, salvage: { [VALVE]: 1, [WOOD]: 1, [MOTOR]: 1 }, floors: '5 9 11', req: req(10, 240, { [VALVE]: 1, [WIRE]: 1 }) }),
  furn('tank.fish', 'Fish Tank', 'home_fish_tank', 42, 88, 'rare', 'Bubbles and blue light while powered. The best company in the base.', 'Four fish. You bought no fish. They all turn round when the lamp goes on, and seem pleased.', { twoPlayer: true, draw: 0.6, sanity: 1.0, light: { color: 0x7fd0e8, intensity: 0.6, range: 4.5 }, salvage: { [GLASS]: 4, [SCRAP]: 2, [MOTOR]: 1 }, floors: '5 9', req: req(6, 340, { [GLASS]: 3, [MOTOR]: 1 }) }),
  furn('table.pinball', 'Pin Table', 'home_pinball', 78, 118, 'rare', 'Lights, bells and an argument about whose turn it is. Strong comfort while powered.', 'MOON HOTEL, three balls a play. The high score is yours, from before you got here.', { twoPlayer: true, draw: 1.5, sanity: 1.1, light: { color: 0xff9a5a, intensity: 0.6, range: 4 }, salvage: { [ELEC]: 2, [WIRE]: 3, [GLASS]: 1, [SCRAP]: 3 }, floors: '', req: req(5, 420, { [ELEC]: 2, [WIRE]: 2 }) }),
  furn('heater.bar', 'Bar Heater', 'home_heater', 7, 30, 'common', 'Two red bars and a lot of comfort for the size of it. Hungry.', 'It ticks as it warms, and ticks as it cools, and ticks.', { draw: 2, sanity: 0.6, light: { color: 0xff5a28, intensity: 0.55, range: 3 }, salvage: { [SCRAP]: 1, [WIRE]: 2 }, floors: '', req: req(18, 120, { [WIRE]: 2 }) }),
  // light, each its own colour
  furn('lamp.green', 'Green Glass Lamp', 'home_lamp_bank', 3, 32, 'uncommon', 'A steady pool of light for reading. Very little power.', 'Brass stem, pull chain. Everything you read under it seems to have been signed off already.', { draw: 0.3, sanity: 0.35, light: { color: 0xc8f0a8, intensity: 0.75, range: 4.5 }, salvage: { [GLASS]: 1, [SCRAP]: 1 }, floors: '4 11', req: req(18, 115, { [GLASS]: 1 }) }),
  furn('lamp.wax', 'Wax Lamp', 'home_lamp_wax', 2, 26, 'uncommon', 'Weak red light that will not keep still. Good for the nerves.', 'The shapes go up, think about it, and come down as something else.', { draw: 0.3, sanity: 0.6, light: { color: 0xff6a3a, intensity: 0.5, range: 3.5 }, salvage: { [GLASS]: 1, [WIRE]: 1 }, floors: '5 9', req: req(16, 105) }),
  furn('lamp.paper', 'Paper Lantern Lamp', 'home_lamp_paper', 3, 22, 'common', 'Soft white light all round, and no hard shadows.', 'Ribbed paper on a wire frame. Now and then something small lands on the inside.', { draw: 0.6, sanity: 0.4, light: { color: 0xffe8c8, intensity: 0.95, range: 7.5 }, salvage: { [WIRE]: 1, [CLOTH]: 1 }, floors: '', build: make('light', 0, { [WOOD]: 1, [CLOTH]: 1, [WIRE]: 1 }) }),
  furn('lamp.work', 'Tripod Work Light', 'home_lamp_tripod', 8, 36, 'common', 'Hard white light over most of a room. No comfort at all.', 'For seeing exactly what you are doing, which is not always a kindness.', { draw: 1.8, light: { color: 0xf4f8ff, intensity: 1.6, range: 10 }, salvage: { [SCRAP]: 2, [WIRE]: 1, [GLASS]: 1 }, floors: '', build: make('light', 1, { [SCRAP]: 3, [WIRE]: 2, [GLASS]: 1 }), req: req(16, 130) }),
  furn('lamp.candles', 'Dish of Candles', 'home_lamp_candles', 1, 10, 'common', 'A little warm light and no power at all.', 'Five candles in an enamel dish. They have burned down exactly as far as this for weeks.', { sanity: 0.3, light: { color: 0xffa850, intensity: 0.4, range: 3 }, salvage: { [SCRAP]: 1 }, floors: '', build: make('light', 0, { [CLOTH]: 1, [SCRAP]: 1 }) }),
];

/** Which ordinary prop a new piece may stand in for when it is to be found on a floor. It has to fit in the same place. */
const STANDS_FOR: Record<string, PropKind[]> = {
  'chair.rocking': ['armchair'], 'bench.pew': ['bench'], 'bed.iron': ['bed'], 'table.farmhouse': ['table'], 'table.side': ['nightstand'], 'sideboard.oak': ['kitchen_counter', 'dresser'], 'cabinet.kitchen': ['kitchen_counter'], 'trunk.steamer': ['crate', 'cardboard_boxes'],
  'crate.bottles': ['suitcase', 'toolbox'], 'stand.coat': ['plant'], 'board.notice': ['corkboard'], 'hanging.wool': ['painting'], 'rug.rag': ['rug'], 'clock.standing': ['bookshelf'], 'player.record': ['tv'], 'tank.fish': ['dresser'], 'lamp.green': ['desk_lamp'], 'lamp.wax': ['desk_lamp'],
};
/**
 * New pieces turn up among the furniture that is already there: one on each floor an item names, in the deepest room with a prop it can replace.
 * Works on the finished copies, never on the authored floors.
 */
export function placeFinds(floorId: string, modules: RoomModuleDef[]) {
  for (const it of FURNITURE_MORE) {
    if (!it.sourceFloors.includes(floorId)) continue;
    const kind = it.furniture!.prop, d = propDef(kind), twins = STANDS_FOR[it.id.replace('furniture.', '')] ?? [];
    const spots = twins.flatMap(k => { const t = propDef(k); return d.w > t.w + 0.41 || d.d > t.d + 0.05 || (d.solid && !t.solid) ? [] : modules.filter(m => m.role !== 'threshold').flatMap(m => m.props.flatMap((p, i) => (p.kind === k && !p.subject && (!p.haul || p.haul === PROP_HAULS[k]) && !p.noHaul ? [{ m, i }] : []))); });
    const s = spots.sort((a, b) => (b.m.minDepth ?? 0) - (a.m.minDepth ?? 0))[0];
    if (s) { const { haul: _, ...was } = s.m.props[s.i]!; s.m.props[s.i] = { ...was, kind }; }
  }
}
