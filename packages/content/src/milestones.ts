import type { MilestoneDef } from '@threshold/shared';

const m = (slug: string, category: MilestoneDef['category'], count: number, rp: number, text: string, reward?: string): MilestoneDef =>
  ({ id: `milestone.${slug}`, category, count, rp, text, ...(reward ? { reward } : {}) });

/** `count` = fully documented entries in the category. `reward` = item id delivered to the stash, so never furniture. */
export const BASE_MILESTONES: MilestoneDef[] = [
  m('first_light', 'any', 1, 15, 'First entry filed. Somebody has written "keep going" on the inside cover.', 'item.tool.film'),
  m('pattern_recognition', 'any', 10, 40, 'Ten entries. The binder no longer closes flat.', 'item.water.almond'),
  m('field_researcher', 'any', 25, 90, 'Twenty-five entries. An outpost has asked for copies.', 'item.tool.scanner'),
  m('curator', 'any', 45, 160, 'Forty-five entries. You own more shelf than wall.', 'item.power.fuel_cell'),
  m('archivist', 'any', 70, 300, 'Seventy entries. New arrivals are told to read yours first.', 'item.pack.backpack_meg'),
  m('it_looked_back', 'entity', 1, 30, 'One entity documented by someone who came home.', 'item.tech.fire_salt'),
  m('bestiary', 'entity', 5, 80, 'Five entities. You have started recognising them by footstep.', 'item.tech.spray'),
  m('know_thy_neighbour', 'entity', 9, 150, 'Nine entities. M.E.G. would like to know how you got the last one.', 'item.pack.rig_meg'),
  m('nothing_new_in_the_dark', 'entity', 14, 320, 'Fourteen entities. You sleep fine, which worries the others.', 'item.weapon.kalthoff'),
  m('floor_plan', 'room', 5, 40, 'Five rooms. They were all there when you photographed them.', 'item.tool.beacon'),
  m('surveyor', 'room', 15, 100, 'Fifteen rooms. The map is accurate and useless.', 'item.pack.backpack_hiker'),
  m('cartographer', 'room', 30, 220, 'Thirty rooms. You have begun to notice which ones are missing.', 'item.tool.video_camera'),
  m('not_supposed_to', 'anomaly', 3, 50, 'Three anomalies. You have stopped saying "that\'s odd".', 'item.component.electronics'),
  m('house_rules', 'anomaly', 8, 180, 'Eight anomalies. There are rules here, and you know most of them.', 'item.research.anomalous_shard'),
  m('stock_take', 'resource', 8, 40, 'Eight resources tested. Nobody has been poisoned twice.', 'item.water.purification_tabs'),
  m('quartermaster', 'resource', 20, 120, 'Twenty resources. You read labels to people whether they ask or not.', 'item.power.generator_part'),
];
