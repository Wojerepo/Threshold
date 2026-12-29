import type { EntityDef } from '@threshold/shared';
import { floorIds } from './items.ts';

const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';

/** Tuning reference: players walk 2.5 m/s, sprint 4.6 m/s, have 100 HP. 9999 hp = cannot be killed. */
export const BASE_ENTITIES: EntityDef[] = [
  {
    id: 'entity.smiler', name: 'Smiler', threat: 4, hp: 120, speed: { patrol: 1.6, hunt: 4.4 }, damage: 26, attackRange: 1.6, attackCooldown: 1.3, radius: 0.45, height: 1.9,
    senses: { sight: 15, sound: 10, light: 18 }, behavior: 'smiler', lightReaction: 'flee', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 14,
    drops: [{ id: SAMPLE, chance: 0.5 }], doc: doc('smiler', false, true, 0.45),
    look: { shape: 'grin', tint: 0xf4f7ff, scale: 1, glow: 1.6 }, voice: 'laugh', habitat: floorIds('0 2 9 11'),
  },
  {
    id: 'entity.deathmoth_male', name: 'Deathmoth (Male)', threat: 1, hp: 45, speed: { patrol: 1.5, hunt: 2.8 }, damage: 8, attackRange: 1.2, attackCooldown: 1.4, radius: 0.4, height: 0.8,
    senses: { sight: 10, light: 20 }, behavior: 'deathmoth_male', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire', 'chlorine', 'spray'], searchSeconds: 4,
    drops: [{ id: 'item.component.jelly', chance: 0.55 }, { id: SAMPLE, chance: 0.25 }], doc: doc('deathmoth', false, false, 0.4),
    look: { shape: 'moth', tint: 0xb9a07c, scale: 0.7 }, voice: 'flutter', habitat: floorIds('1 2 3 11'),
  },
  {
    id: 'entity.deathmoth_female', name: 'Deathmoth (Female)', threat: 3, hp: 110, speed: { patrol: 1.8, hunt: 4.2 }, damage: 22, attackRange: 1.8, attackCooldown: 1.2, radius: 0.6, height: 1.4,
    senses: { sight: 14, sound: 12 }, behavior: 'deathmoth_female', lightReaction: 'stall', repelledBy: ['firesalt', 'greekfire', 'chlorine', 'spray'], searchSeconds: 12,
    drops: [{ id: 'item.component.jelly', chance: 0.9, min: 1, max: 2 }, { id: SAMPLE, chance: 0.4 }], doc: doc('deathmoth', false, true, 0.45),
    look: { shape: 'moth', tint: 0x5d4436, scale: 1.5 }, voice: 'flutter', habitat: floorIds('1 11'),
  },
  {
    id: 'entity.mortisdoptera', name: 'Mortisdoptera Swarm', threat: 3, hp: 60, speed: { patrol: 1.9, hunt: 4.0 }, damage: 12, attackRange: 1.5, attackCooldown: 0.7, radius: 0.8, height: 1.8,
    senses: { light: 26, sight: 6 }, behavior: 'mortisdoptera', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire', 'chlorine', 'spray'], searchSeconds: 6,
    drops: [{ id: SAMPLE, chance: 0.4 }], doc: doc('mortisdoptera', false, true, 0.4),
    look: { shape: 'swarm', tint: 0x2f2a33, scale: 1.2 }, voice: 'chitter', habitat: floorIds('8'),
  },
  {
    id: 'entity.troglosidae', name: 'Troglosidae', threat: 4, hp: 140, speed: { patrol: 0.9, hunt: 3.9 }, damage: 30, attackRange: 2.0, attackCooldown: 1.4, radius: 0.8, height: 1.2,
    senses: { sound: 9, sight: 5 }, behavior: 'troglosidae', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 8,
    drops: [{ id: 'item.food.spider_leg', chance: 0.8, min: 1, max: 2 }, { id: 'item.component.silk', chance: 0.7, min: 1, max: 2 }, { id: SAMPLE, chance: 0.4 }], doc: doc('troglosidae', false, true, 0.45),
    look: { shape: 'spider', tint: 0x8d8576, scale: 1.4 }, voice: 'click', habitat: floorIds('8'),
  },
  {
    id: 'entity.clump', name: 'Clump', threat: 3, hp: 90, speed: { patrol: 0.8, hunt: 3.0 }, damage: 20, attackRange: 2.4, attackCooldown: 1.5, radius: 0.6, height: 0.9,
    senses: { sound: 8, sight: 4 }, behavior: 'clump', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'chlorine', 'spray'], searchSeconds: 6,
    drops: [{ id: SAMPLE, chance: 0.5 }, { id: 'item.component.cloth', chance: 0.6, min: 1, max: 3 }, { id: 'item.junk.jewelry', chance: 0.12 }], doc: doc('clump', false, true, 0.4),
    look: { shape: 'limbs', tint: 0xb48a78, scale: 1 }, voice: 'wet', habitat: floorIds('1 2 9 11'),
  },
  {
    id: 'entity.duller', name: 'Duller', threat: 2, hp: 80, speed: { patrol: 1.0, hunt: 2.8 }, damage: 11, attackRange: 1.4, attackCooldown: 1.5, radius: 0.4, height: 2.0,
    senses: { sanity: 45, sight: 12 }, behavior: 'duller', lightReaction: 'slow', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 20,
    drops: [{ id: SAMPLE, chance: 0.4 }], doc: doc('duller', false, false, 0.4),
    look: { shape: 'wraith', tint: 0x6c6f73, scale: 1 }, voice: 'silence', habitat: floorIds('0 1 2 3 9 11'),
  },
  {
    id: 'entity.hound', name: 'Hound', threat: 4, hp: 130, speed: { patrol: 2.2, hunt: 5.2 }, damage: 28, attackRange: 1.7, attackCooldown: 1.2, radius: 0.55, height: 1.0,
    senses: { sound: 26, sight: 10, light: 16, smell: 8 }, behavior: 'hound', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 16,
    drops: [{ id: SAMPLE, chance: 0.6 }, { id: 'item.food.raw_meat', chance: 0.4 }], doc: doc('hound', false, true, 0.45),
    look: { shape: 'quadruped', tint: 0x2b2422, scale: 1.1 }, voice: 'growl', habitat: floorIds('1 2 3 9 11'),
  },
  {
    id: 'entity.faceling', name: 'Faceling', threat: 1, hp: 100, speed: { patrol: 1.2, hunt: 2.8 }, damage: 12, attackRange: 1.4, attackCooldown: 1.4, radius: 0.4, height: 1.8,
    senses: { sight: 12, sound: 8 }, behavior: 'faceling', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 5,
    drops: [{ id: 'item.component.cloth', chance: 0.6, min: 1, max: 2 }, { id: SAMPLE, chance: 0.2 }], doc: doc('faceling', false, false, 0.5),
    look: { shape: 'humanoid', tint: 0xc9b8a6, scale: 1 }, voice: 'silence', habitat: floorIds('0 1 3 9 11'),
  },
  {
    id: 'entity.faceling_hostile', name: 'Hostile Faceling', threat: 3, hp: 100, speed: { patrol: 1.3, hunt: 4.1 }, damage: 24, attackRange: 1.5, attackCooldown: 1.0, radius: 0.4, height: 1.8,
    senses: { sight: 14, sound: 10 }, behavior: 'faceling_hostile', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 12,
    drops: [{ id: 'item.weapon.kitchen_knife', chance: 0.3 }, { id: 'item.component.cloth', chance: 0.5, min: 1, max: 2 }, { id: SAMPLE, chance: 0.3 }], doc: doc('faceling', false, true, 0.5),
    look: { shape: 'humanoid', tint: 0x9d7d74, scale: 1 }, voice: 'silence', habitat: floorIds('3 9 11'),
  },
  {
    id: 'entity.skin_stealer', name: 'Skin-Stealer', threat: 4, hp: 160, speed: { patrol: 1.7, hunt: 4.3 }, damage: 32, attackRange: 1.6, attackCooldown: 1.2, radius: 0.45, height: 1.9,
    senses: { sight: 16, sound: 14, smell: 6 }, behavior: 'skin_stealer', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 18,
    drops: [{ id: SAMPLE, chance: 0.8 }, { id: 'item.component.cloth', chance: 0.6, min: 1, max: 3 }, { id: 'item.research.field_notes', chance: 0.2 }], doc: doc('skin_stealer', true, true, 0.5),
    look: { shape: 'humanoid', tint: 0xd8c3b0, scale: 1.05 }, voice: 'mimic', habitat: floorIds('3 9 11'),
  },
  {
    id: 'entity.partygoer', name: 'Partygoer', threat: 5, hp: 150, speed: { patrol: 1.9, hunt: 4.8 }, damage: 24, attackRange: 1.6, attackCooldown: 1.0, radius: 0.45, height: 2.0,
    senses: { sound: 24, sight: 18 }, behavior: 'partygoer', lightReaction: 'none', repelledBy: ['spray', 'greekfire', 'firesalt', 'cake'], searchSeconds: 22,
    drops: [{ id: 'item.tech.party_cake', chance: 0.45 }, { id: SAMPLE, chance: 0.5 }], doc: doc('partygoer', true, true, 0.5),
    look: { shape: 'humanoid', tint: 0xf2cf3b, scale: 1.1 }, voice: 'laugh', habitat: floorIds('11'),
  },
  {
    id: 'entity.neighborhood_watch', name: 'Neighborhood Watch', threat: 5, hp: 9999, speed: { patrol: 1.4, hunt: 4.6 }, damage: 45, attackRange: 2.6, attackCooldown: 1.8, radius: 0.7, height: 4.2,
    senses: { signal: 40, sight: 20 }, behavior: 'neighborhood_watch', lightReaction: 'none', repelledBy: [], searchSeconds: 25,
    doc: doc('neighborhood_watch', false, true, 0.35),
    look: { shape: 'tall', tint: 0x14161c, scale: 1.6, glow: 0.4 }, voice: 'boom', habitat: floorIds('9'),
  },
  {
    id: 'entity.the_thing_on_level_7', name: 'The Thing on Level 7', threat: 5, hp: 9999, speed: { patrol: 2.4, hunt: 3.6 }, damage: 60, attackRange: 4.0, attackCooldown: 4.0, radius: 2.5, height: 4.0,
    senses: { sound: 30, light: 14 }, behavior: 'the_thing', lightReaction: 'none', repelledBy: [], searchSeconds: 15,
    doc: doc('the_thing_on_level_7', true, false, 0.3),
    look: { shape: 'leviathan', tint: 0x1d2b30, scale: 6 }, voice: 'boom', habitat: floorIds('7'),
  },
  {
    id: 'entity.mangled', name: 'The Mangled', threat: 4, hp: 200, speed: { patrol: 1.1, hunt: 3.2 }, damage: 36, attackRange: 1.9, attackCooldown: 1.7, radius: 0.55, height: 2.1,
    senses: { sound: 14, sight: 9 }, behavior: 'mangled', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire'], searchSeconds: 18,
    drops: [{ id: SAMPLE, chance: 1, min: 1, max: 2 }, { id: 'item.component.scrap', chance: 0.6, min: 1, max: 3 }], doc: doc('mangled', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0x7a3f38, scale: 1.2 }, voice: 'growl', habitat: floorIds('9 11'),
  },
  {
    id: 'entity.observer', name: 'Observer', threat: 2, hp: 9999, speed: { patrol: 0.6, hunt: 2.8 }, damage: 6, attackRange: 3.0, attackCooldown: 3.0, radius: 0.6, height: 2.6,
    senses: { sight: 40 }, behavior: 'observer', lightReaction: 'none', repelledBy: ['spray'], searchSeconds: 6,
    doc: doc('observer', false, false, 0.35),
    look: { shape: 'eye', tint: 0xe8e2d4, scale: 1.2, glow: 0.6 }, voice: 'silence', habitat: floorIds('9 11'),
  },
  {
    id: 'entity.window', name: 'Window', threat: 3, hp: 60, speed: { patrol: 0, hunt: 0 }, damage: 20, attackRange: 1.8, attackCooldown: 1.6, radius: 0.6, height: 1.6,
    senses: { sight: 10 }, behavior: 'window', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 3,
    drops: [{ id: 'item.component.glass', chance: 1, min: 1, max: 3 }, { id: SAMPLE, chance: 0.4 }], doc: doc('window', true, false, 0.45),
    look: { shape: 'window', tint: 0x9fb7c9, scale: 1, glow: 0.5 }, voice: 'mimic', habitat: floorIds('9 11'),
  },
  {
    id: 'entity.false_puddle', name: 'False Puddle', threat: 3, hp: 70, speed: { patrol: 0, hunt: 0 }, damage: 35, attackRange: 1.3, attackCooldown: 1.6, radius: 0.8, height: 0.1,
    senses: { sound: 3 }, behavior: 'false_puddle', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'chlorine'], searchSeconds: 2,
    drops: [{ id: SAMPLE, chance: 0.7 }, { id: 'item.component.scrap', chance: 0.5, min: 1, max: 2 }], doc: doc('false_puddle', true, false, 0.4),
    look: { shape: 'puddle', tint: 0x39424a, scale: 1 }, voice: 'wet', habitat: floorIds('1'),
  },
  {
    id: 'entity.stalker', name: 'Stalker', threat: 4, hp: 150, speed: { patrol: 1.9, hunt: 4.0 }, damage: 28, attackRange: 1.7, attackCooldown: 1.2, radius: 0.45, height: 2.3,
    senses: { sight: 22, sound: 16 }, behavior: 'stalker', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 30,
    drops: [{ id: SAMPLE, chance: 0.6 }, { id: 'item.component.wiring', chance: 0.5, min: 1, max: 4 }], doc: doc('stalker', true, true, 0.5),
    look: { shape: 'tall', tint: 0x23262b, scale: 1.1 }, voice: 'silence', habitat: floorIds('3 11'),
  },
];
