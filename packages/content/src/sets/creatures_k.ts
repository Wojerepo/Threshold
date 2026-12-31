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
  {
    id: 'entity.basilisk', name: 'The Basilisk', threat: 5, hp: 780, speed: { patrol: 1.3, hunt: 4.5 }, damage: 42, attackRange: 2.5, attackCooldown: 1.8, radius: 0.85, height: 1.6,
    senses: { signal: 16, sight: 20 }, behavior: 'neighborhood_watch', lightReaction: 'attract', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 8,
    drops: [{ id: SAMPLE, chance: 1, min: 1, max: 3 }, { id: 'item.component.leather', chance: 1, min: 2, max: 5 }, { id: 'item.food.raw_meat', chance: 0.8, min: 1, max: 3 }], doc: doc('basilisk', false, true, 0.45),
    look: { shape: 'quadruped', tint: 0x5c6a3a, scale: 1.85, like: 'entity.hound' }, voice: 'wet', habitat: [],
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
  ent('basilisk', 'The Basilisk', 95, 'Four metres of wet hide going round the corner. It takes some time to finish going round the corner.',
    'The reptile house was built round it. It is a lizard, very old, parts of it further gone than others, and it patrols the corridors with its chin nearly on the floor. Its eyes are poor and work on two things: lamps, and anything that moves. Put out your light and stand still, or go by on your haunches, and it will walk its whole length past you with its side touching your sleeve. It can also be outlived, by going where it is cold, since it slows down for nobody but itself. Do not run. Crews who ran are the reason the last room is so well furnished. It can be killed, in the way that a bus can be killed.',
    { threat: 5, weakness: 'Darkness and patience. It does not like fire near its face, and it will always choose a warm stone over a cold visitor.', found: 'Behind the tank that says OUT.', drops: 'Leather, meat, samples. Bring a bag.', variants: [
      { source: 'Research team, second visit', claim: 'Its look can kill.', verdict: 'Nobody has died of being looked at. Everybody who was looked at moved.' },
      { source: 'Keeper\'s daybook', claim: 'It answers to Margaret.', verdict: 'It turned its head. We are not going back to see whether that was a coincidence.' } ] }),
];
