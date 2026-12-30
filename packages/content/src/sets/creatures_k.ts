/** Creatures and their archive entries for level set K. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_K: EntityDef[] = [
  {
    id: 'entity.late_arrival', name: 'The Late Arrival', threat: 1, hp: 9999, speed: { patrol: 0.6, hunt: 2.4 }, damage: 0, attackRange: 1, attackCooldown: 4, radius: 0.45, height: 2.2,
    senses: { sight: 40 }, behavior: 'observer', lightReaction: 'none', repelledBy: [], searchSeconds: 4,
    doc: doc('late_arrival', false, false, 0.4), look: { shape: 'tall', tint: 0x101114, scale: 1.12, like: 'entity.faceling' }, voice: 'silence', habitat: [],
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_K: ArchiveDef[] = [
  ent('late_arrival', 'The Late Arrival', 50, 'Somebody at the back, by the trees, with no umbrella. Everyone else in the picture is facing the other way.',
    'Of everybody at the funeral it is the only one that looks at you. It stands at the far edge of wherever you happen to be, dressed for the occasion, and turns its head to follow you about. It does nothing else. Meeting its eye for long is unpleasant in the way that remembering something at three in the morning is unpleasant. Walk up to it and there is nobody there, only a patch of dry grass the size of a pair of shoes. It has been seen at four separate crews\' funerals and appears in none of the guest books.',
    { threat: 1, weakness: 'Approach it. It leaves at about six paces.', found: 'Behind everybody.', drops: 'Nothing. It was never there to drop it.', variants: [
      { source: 'Expedition 53', claim: 'It is whoever you did not expect to come.', verdict: 'Three crew members named three different people. All three were surprised, and one of them was pleased.' } ] }),
];
