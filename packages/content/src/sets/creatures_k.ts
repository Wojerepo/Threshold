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
  {
    id: 'entity.intended', name: 'The Intended', threat: 4, hp: 170, speed: { patrol: 1.7, hunt: 3.9 }, damage: 30, attackRange: 1.6, attackCooldown: 1.5, radius: 0.42, height: 1.85,
    senses: { sight: 24, sound: 12 }, behavior: 'stalker', lightReaction: 'stall', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 9,
    drops: [{ id: 'item.junk.jewelry', chance: 0.7 }, { id: 'item.component.cloth', chance: 0.6, min: 1, max: 2 }, { id: SAMPLE, chance: 0.6 }], doc: doc('intended', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0xd8b8b4, scale: 1.02, like: 'entity.faceling' }, voice: 'mimic', habitat: [],
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_K: ArchiveDef[] = [
  ent('late_arrival', 'The Late Arrival', 50, 'Somebody at the back, by the trees, with no umbrella. Everyone else in the picture is facing the other way.',
    'Of everybody at the funeral it is the only one that looks at you. It stands at the far edge of wherever you happen to be, dressed for the occasion, and turns its head to follow you about. It does nothing else. Meeting its eye for long is unpleasant in the way that remembering something at three in the morning is unpleasant. Walk up to it and there is nobody there, only a patch of dry grass the size of a pair of shoes. It has been seen at four separate crews\' funerals and appears in none of the guest books.',
    { threat: 1, weakness: 'Approach it. It leaves at about six paces.', found: 'Behind everybody.', drops: 'Nothing. It was never there to drop it.', variants: [
      { source: 'Expedition 53', claim: 'It is whoever you did not expect to come.', verdict: 'Three crew members named three different people. All three were surprised, and one of them was pleased.' } ] }),
  ent('intended', 'The Intended', 70, 'Someone standing in the water with both arms out. You nearly recognise them.',
    'It waits up to its knees in the channel, wearing roughly the shape of a person each witness used to know. It never comes closer while it is being looked at, and it is extremely patient about being looked at. What it wants is for you to turn round, or for your lamp to go out, or for you to come and take its hand of your own accord. Its hands are very hot. The burns it leaves are the size and shape of a hand held for slightly too long. In a crew of two or more, one watches and one walks. This is, technically, what the ride is for.',
    { threat: 4, weakness: 'Keep a light on it and keep looking. Take turns. It dislikes fire, of the two of you.', found: 'Downstream, facing you.', drops: 'Rings. Several sizes.', variants: [
      { source: 'Recovered diary', claim: 'He looked exactly as he did.', verdict: 'Three pages later the same diary says he did not blink once. The remaining pages are wet.' },
      { source: 'Expedition 54', claim: 'It will take a decoy.', verdict: 'It danced with a hat stand for eleven minutes. Then it looked up.' } ] }),
];
