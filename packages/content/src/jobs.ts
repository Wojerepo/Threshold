/** Things to get done, and things to watch out for, on the older floors. Newer level sets carry their own. */
import type { HazardDef, JobDef, LootEntry } from '@threshold/shared';
import { ARMORY } from './arms.ts';

const L = (...e: [string, number, number?, number?][]): LootEntry[] => e.map(([id, weight, min = 1, max = min]) => ({ id: `item.${id}`, weight, min, max }));
const TOOLS = L(['component.scrap', 9, 2, 5], ['component.wiring', 9, 2, 4], ['component.electronics', 6, 1, 3], ['component.motor', 4], ['component.fasteners', 6, 2, 5], ['power.fuel_can', 5], ['power.battery', 6, 1, 3], ['tool.repair_kit', 4], ['tool.crowbar', 2], ['weapon.nail_gun', 1.5], ['ammo.nails', 4, 8, 20]);
const MED = L(['medical.bandage', 8, 1, 3], ['medical.first_aid', 6], ['medical.antibiotics', 5], ['medical.sedatives', 5, 1, 2], ['water.almond', 5, 1, 3], ['component.filter', 4, 1, 2]);
const PANTRY = L(['food.canned_beans', 8, 1, 3], ['food.mre', 6, 1, 2], ['water.clean_bottle', 8, 1, 3], ['water.almond', 5, 1, 2], ['food.canned_soup', 6, 1, 2], ['food.chips', 4, 1, 2]);
const FINDS = L(['research.document_page', 8, 1, 3], ['research.entity_sample', 5, 1, 2], ['tool.film', 5, 1, 2], ['junk.gold_watch', 4], ['junk.jewelry', 4], ['component.lens', 4], ['tool.video_camera', 1.5]);
const breakers = (prize: JobDef['prize'], done: string, count = 3): JobDef => ({ id: 'breakers', title: 'Breakers', hint: `There are ${count === 3 ? 'three' : count} of these panels on this level, and something is wired to all of them.`, prop: 'breaker_panel', count, verb: 'Throwing the breaker', seconds: 2.5, noise: 14, sound: 'power_up', then: ['lights'], done, rp: 20, ...(prize ? { prize } : {}) });
const valves = (prize: JobDef['prize'], done: string, ordered = false): JobDef => ({ id: 'valves', title: 'Valves', hint: ordered ? 'Three valves, stamped with numerals. It matters which goes first.' : 'Three valves hold the pressure on this line. Close them all.', prop: 'valve_wheel', count: 3, verb: 'Turning the valve', seconds: 4, noise: 16, sound: 'clank', ordered, done, rp: 25, ...(prize ? { prize } : {}) });
const radios = (prize: JobDef['prize'], done: string, then: JobDef['then'] = ['hold']): JobDef => ({ id: 'radios', title: 'Radio sets', hint: 'Two sets, each waiting to hear the other. Switch both on.', prop: 'field_radio', count: 2, verb: 'Warming up the set', seconds: 5, noise: 12, sound: 'record', then, done, rp: 25, ...(prize ? { prize } : {}) });
const levers = (prize: JobDef['prize'], done: string, count = 4): JobDef => ({ id: 'levers', title: 'Signal levers', hint: `Levers, numbered. ${count === 4 ? 'Four' : count} of them, and they want to be pulled in order.`, prop: 'signal_lever', count, verb: 'Pulling the lever', seconds: 1.5, noise: 12, sound: 'clank', ordered: true, done, rp: 30, ...(prize ? { prize } : {}) });
const safe = (name: string, loot: LootEntry[], rolls: [number, number] = [4, 6]): JobDef['prize'] => ({ prop: 'gun_safe', name, loot, rolls });

export const FLOOR_JOBS: Record<number, JobDef[]> = {
  0: [breakers(safe('maintenance locker', TOOLS), 'The hum changes key. Somewhere further in, a locker lets go of its bolt.')],
  1: [breakers(safe('supply cage', [...PANTRY, ...TOOLS]), 'Every lamp on the floor comes up at once. A cage has opened.')],
  2: [valves(safe('fitter\'s cabinet', TOOLS, [5, 7]), 'The pipes stop knocking. In the quiet you hear a cabinet click.', true)],
  3: [{ ...breakers(safe('switchroom safe', TOOLS, [6, 8]), 'The whole station draws breath. The switchroom safe is open.', 4), need: 'item.component.wiring', hint: 'Four panels, each with a burnt lead. Bring wiring.' }],
  4: [levers(safe('manager\'s safe', FINDS, [4, 6]), 'A drawer slides out of a wall on another floor of the same floor. The safe is open.', 3)],
  5: [{ id: 'fuses', title: 'Dumbwaiter', hint: 'Room service wants three breakers thrown before it will send anything up.', prop: 'breaker_panel', count: 3, verb: 'Throwing the breaker', seconds: 3, noise: 18, sound: 'clank', then: ['alarm'], prize: safe('hotel strongroom', [...FINDS, ...MED], [6, 8]), done: 'A bell rings at reception. Something has been delivered, and something has been told where you are.', rp: 40 }],
  6: [{ id: 'dynamo', title: 'Dynamos', hint: 'Two hand-wound panels. If both turn, there would be light.', prop: 'breaker_panel', count: 2, verb: 'Winding it by hand', seconds: 7, noise: 24, sound: 'generator', then: ['lights', 'calm'], done: 'Light. Actual light. Nothing here has seen any in a long time, and it all goes elsewhere to think about it.', rp: 60 }],
  8: [radios(safe('expedition crate', [...MED, ...TOOLS], [5, 7]), 'A voice reads a list of names, thanks you, and stops. The crate by the last camp is unlocked.')],
  9: [radios(safe('garage gun cabinet', ARMORY, [2, 3]), 'Both sets agree on the time, which is wrong. In somebody\'s garage a cabinet opens.', ['alarm'])],
  11: [levers(safe('police locker', ARMORY, [3, 4]), 'Every traffic light in the district turns green. A locker opens in an empty station.')],
  16: [{ ...breakers(safe('dispensary', MED, [6, 9]), 'The ward doors unlock, one after another, coming this way. So does the dispensary.'), then: ['lights', 'alarm'] }],
  17: [valves(safe('ship\'s arms locker', ARMORY, [4, 6]), 'The deck stops leaning. The master-at-arms would like you to sign for it.', true)],
  20: [levers(safe('unit 0', [...TOOLS, ...FINDS], [6, 8]), 'One roller door in ten thousand goes up.')],
  34: [valves(safe('works locker', TOOLS, [5, 7]), 'The water goes down by a hand\'s width. There is a locker down there after all.')],
  36: [levers(safe('customs safe', FINDS, [5, 7]), 'The board changes. Your flight is boarding. Customs has released your effects.', 3)],
  37: [valves(undefined, 'The filters start. The water clears, and for a while nothing is in it but you.')].map(j => ({ ...j, then: ['calm', 'hold'] as JobDef['then'] })),
};
export const FLOOR_EVENTS: Record<number, HazardDef[]> = {
  2: [{ id: 'steam', name: 'the steam', every: [220, 380], lasts: [14, 22], warn: { text: 'The pipes begin to tick. Get low.', seconds: 9, sound: 'rumble' }, look: 'fog', unsafe: 'standing', hurt: 2.4, caught: 'Steam, at head height. Crouch.', end: 'The ticking stops.' }],
  7: [{ id: 'swell', name: 'the swell', every: [240, 420], lasts: [12, 20], warn: { text: 'The water goes flat. Something large has stopped moving.', seconds: 8, sound: 'e_boom' }, look: 'quake', unsafe: 'moving', sanity: 1.6, hunt: true, caught: 'It can feel you move. Stay still.', end: 'Small waves again.' }],
  17: [{ id: 'quarters', name: 'the call to quarters', every: [260, 420], lasts: [18, 28], warn: { text: 'A siren. Every hand is to be below, out of sight.', seconds: 12, sound: 'siren' }, look: 'red', unsafe: 'unhidden', sanity: 0.9, hunt: true, caught: 'You were seen on deck. Hide.', end: 'All clear. Nobody says who for.' }],
};
