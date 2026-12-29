/** Creatures and their archive entries for level set D. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
import { floorIds } from '../items.ts';

const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_D: EntityDef[] = [
  {
    id: 'entity.shop_assistant', name: 'Shop Assistant', threat: 1, hp: 100, speed: { patrol: 1.5, hunt: 2.9 }, damage: 10, attackRange: 1.4, attackCooldown: 1.6, radius: 0.4, height: 1.8,
    senses: { sight: 16, sound: 10 }, behavior: 'faceling', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 6,
    drops: [{ id: 'item.junk.pool_toy', chance: 1, min: 1, max: 2 }, { id: 'item.component.cloth', chance: 0.4 }], doc: doc('shop_assistant', false, false, 0.45),
    look: { shape: 'humanoid', tint: 0xffd24a, scale: 1.02, like: 'entity.faceling' }, voice: 'silence', habitat: floorIds('333'),
  },
  {
    id: 'entity.kitchen_moth', name: 'Kitchen Moth', threat: 1, hp: 400, speed: { patrol: 1.7, hunt: 2.6 }, damage: 8, attackRange: 2.4, attackCooldown: 2, radius: 1.2, height: 4,
    senses: { sight: 14, light: 34 }, behavior: 'deathmoth_male', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire', 'chlorine', 'spray'], searchSeconds: 4,
    drops: [{ id: 'item.component.jelly', chance: 1, min: 2, max: 4 }, { id: SAMPLE, chance: 0.4 }], doc: doc('kitchen_moth', false, false, 0.4),
    look: { shape: 'moth', tint: 0xf0dcb4, scale: 6, like: 'entity.deathmoth_male' }, voice: 'flutter', habitat: floorIds('304'),
  },
  {
    id: 'entity.mouse', name: 'The Mouse', threat: 4, hp: 320, speed: { patrol: 2.0, hunt: 4.9 }, damage: 34, attackRange: 2.3, attackCooldown: 1.5, radius: 0.7, height: 2.1,
    senses: { sound: 24, sight: 12, smell: 14 }, behavior: 'hound', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 14,
    drops: [{ id: 'item.food.cheese', chance: 0.8 }, { id: 'item.food.raw_meat', chance: 1, min: 1, max: 3 }, { id: SAMPLE, chance: 0.6 }], doc: doc('mouse', false, true, 0.45),
    look: { shape: 'quadruped', tint: 0xc9b8a8, scale: 1.9, like: 'entity.hound' }, voice: 'chitter', habitat: floorIds('304'),
  },
  {
    id: 'entity.other_gnome', name: 'The Other Gnome', threat: 3, hp: 70, speed: { patrol: 1.6, hunt: 3.7 }, damage: 15, attackRange: 1.2, attackCooldown: 1.2, radius: 0.28, height: 0.85,
    senses: { sight: 24, sound: 14 }, behavior: 'stalker', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 25,
    drops: [{ id: 'item.component.seeds', chance: 0.6 }, { id: 'item.component.glass', chance: 0.5 }, { id: SAMPLE, chance: 0.3 }], doc: doc('other_gnome', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0xd8483a, scale: 0.46, like: 'entity.faceling' }, voice: 'silence', habitat: floorIds('377'),
  },
];

type X = Partial<Pick<ArchiveDef, 'weakness' | 'found' | 'drops' | 'threat' | 'variants'>>;
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: X): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_D: ArchiveDef[] = [
  ent('shop_assistant', 'Shop Assistant', 45, 'A figure in a yellow tabard, very close to the camera. The photographer had said they were only looking.',
    'Built like a Faceling and employed. It walks the aisles, straightens what is already straight, and attaches itself to anyone who slows down. It will follow at four paces for as long as you browse. It does not block the door, does not object to anything you take, and has never been seen to go on a break. Strike it and the manner changes completely, and nobody has yet been able to apologise well enough to change it back. Keep moving, or accept the company.',
    { threat: 1, weakness: 'Ordinary weapons. There is no reason to need them.', found: 'Near whichever shelf you have stopped at.', drops: 'Always one of what it sells.', variants: [
      { source: 'Expedition 41', claim: 'If you ask for something else, it goes to check in the back.', verdict: 'Confirmed. It was gone for eleven minutes and returned with a duck.' } ] }),
  ent('kitchen_moth', 'Kitchen Moth', 45, 'The frame is entirely wing. There is a chair leg at the edge for scale, which has not helped.',
    'A pantry moth of the usual size, in a kitchen of the usual size. The crew is the part that changed. The span is about that of a small aircraft and the draught when it passes puts lanterns out. It has no interest in people. It has every interest in flashlights, and will settle over one for as long as it is lit, which leaves the owner standing under a roof of dusty fur. Switch off and wait. Do not swat it. Someone did, and it noticed.',
    { threat: 1, weakness: 'Fire, chlorine, or turning the flashlight off.', found: 'High up, then very suddenly not.', drops: 'A great deal of jelly.' }),
  ent('mouse', 'The Mouse', 65, 'A wet nose, two metres off the floor. The whiskers go out of both sides of the picture.',
    'The kitchen has a mouse. It is spoken of in the singular because no crew has seen two and stayed to count. It moves along the skirting, hears a dropped tin across the whole floor, and comes to see whether you are food by the usual method. It is faster than a sprint. What works is what works on a Hound: turn, face it, hold its eye, and it sits up and hesitates for several seconds, washing its hands. It has hands. All mice have hands. It is only the size that upsets people.',
    { threat: 4, weakness: 'Being stared at. Noise thrown elsewhere. Fire.', found: 'Along the bottoms of the cupboards.', drops: 'Meat, a sample, and usually cheese.', variants: [
      { source: 'Outpost Matchbox', claim: 'It can be bought off with cheese.', verdict: 'It takes the cheese. The remainder of the claim is unsupported.' },
      { source: 'Field Medic Oduya', claim: 'It is more afraid of us than we are of it.', verdict: 'Measured. It is not.' } ] }),
  ent('other_gnome', 'The Other Gnome', 55, 'Four hundred garden gnomes facing the same way. The caption says "count the ones that are not".',
    'One of them is not a gnome. It is the right height and wears the right colour, and it stands still for precisely as long as somebody is looking at it. When nobody is, it is nearer. It weighs very little and hits a good deal harder than its size suggests, always at the knee. The method is to walk backwards with a light on it while a friend steers. Two people watching in opposite directions are perfectly safe and make slow progress. It has been found standing on the outpost\'s own table.',
    { threat: 3, weakness: 'Being watched. It is also only knee high, and can be hit with nearly anything.', found: 'In a crowd, one row closer than before.', drops: 'Seeds, broken glaze.', variants: [
      { source: 'Expedition 38', claim: 'It joins the back of any line you walk in.', verdict: 'Confirmed by the photograph. The crew had five members and there are six heads, one of them low down.' } ] }),
];
