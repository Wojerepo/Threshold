/** Creatures and their archive entries for level set G. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_G: EntityDef[] = [
  {
    id: 'entity.tall_tenant', name: 'The Tall Tenant', threat: 2, hp: 420, speed: { patrol: 1.0, hunt: 3.1 }, damage: 24, attackRange: 2.4, attackCooldown: 2.0, radius: 0.5, height: 3.2,
    senses: { sight: 18, sound: 12 }, behavior: 'faceling', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 6,
    drops: [{ id: 'item.food.candy_bar', chance: 1, min: 2, max: 4 }, { id: 'item.component.cloth', chance: 0.8, min: 1, max: 3 }, { id: SAMPLE, chance: 0.7 }], doc: doc('tall_tenant', false, false, 0.45),
    look: { shape: 'tall', tint: 0x17131a, scale: 1.75, like: 'entity.faceling' }, voice: 'silence', habitat: [],
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_G: ArchiveDef[] = [
  ent('tall_tenant', 'The Tall Tenant', 50, 'A pink doorway, and in it a black shape from the waist up. The waist is level with the handle.',
    'Three metres and a little, matt black, with nothing where the face goes. It lives in the pink house and it has guests. It comes to the door of whatever room you are in, ducks, and follows along behind with its arms folded up out of the way of the ornaments. It has never been seen to start anything. It does object to being struck, and it objects to that for some time. Crews report the fridge being fuller after it has left the kitchen. Eat, say thank you in case it can hear, and do not break the plates.',
    { threat: 2, weakness: 'It gives up quickly. It is also in its own home, so consider leaving.', found: 'One room behind you.', drops: 'Sweets, cloth, a sample.', variants: [
      { source: 'Expedition 47', claim: 'It likes to be given things.', verdict: 'It accepted a plush rabbit and stood with it for forty minutes. The crew slept very well and woke up closer to the door.' },
      { source: 'Field Medic Oduya', claim: 'It has no hands.', verdict: 'Correct. The buttons on the cooker are therefore a separate question.' } ] }),
];
