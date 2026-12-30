/** Creatures and their archive entries for level set F. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_F: EntityDef[] = [
  {
    id: 'entity.skeleton_queen', name: 'The Skeleton Queen', threat: 5, hp: 9999, speed: { patrol: 1.5, hunt: 4.3 }, damage: 48, attackRange: 2.2, attackCooldown: 1.9, radius: 0.55, height: 3.1,
    senses: { sight: 30, sound: 22 }, behavior: 'stalker', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire'], searchSeconds: 28,
    doc: doc('skeleton_queen', true, true, 0.5), look: { shape: 'tall', tint: 0xffffff, scale: 1.5, glow: 0.12, like: 'entity.stalker' }, voice: 'silence', habitat: [],
  },
  {
    id: 'entity.curabitur_bird', name: 'Curabitur Bird', threat: 1, hp: 24, speed: { patrol: 1.9, hunt: 3.0 }, damage: 3, attackRange: 1.1, attackCooldown: 1.8, radius: 0.3, height: 0.6,
    senses: { sight: 9, light: 22 }, behavior: 'deathmoth_male', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire', 'chlorine', 'spray'], searchSeconds: 4,
    drops: [{ id: 'item.component.silk', chance: 0.35 }, { id: SAMPLE, chance: 0.25 }], doc: doc('curabitur_bird', false, false, 0.4),
    look: { shape: 'moth', tint: 0xffe04a, scale: 0.55, glow: 1.2, like: 'entity.deathmoth_male' }, voice: 'flutter', habitat: [],
  },
  {
    id: 'entity.black_shuck', name: 'Black Shuck', threat: 4, hp: 190, speed: { patrol: 2.1, hunt: 4.9 }, damage: 30, attackRange: 1.9, attackCooldown: 1.4, radius: 0.6, height: 1.35,
    senses: { smell: 20, sound: 20, sight: 14 }, behavior: 'stalker', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 34,
    drops: [{ id: SAMPLE, chance: 0.6 }, { id: 'item.food.raw_meat', chance: 0.5, min: 1, max: 2 }], doc: doc('black_shuck', false, true, 0.45),
    look: { shape: 'quadruped', tint: 0x4a4650, scale: 1.45, like: 'entity.hound' }, voice: 'growl', habitat: [],
  },
  {
    id: 'entity.pawn', name: 'Pawn', threat: 2, hp: 85, speed: { patrol: 1.0, hunt: 3.0 }, damage: 13, attackRange: 1.4, attackCooldown: 1.5, radius: 0.4, height: 1.75,
    senses: { sight: 15, sound: 8 }, behavior: 'faceling_hostile', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 7,
    drops: [{ id: 'item.component.wood', chance: 0.4 }, { id: 'item.junk.toy', chance: 0.4 }, { id: SAMPLE, chance: 0.2 }], doc: doc('pawn', false, false, 0.45),
    look: { shape: 'humanoid', tint: 0xfff4dc, scale: 0.98, like: 'entity.duller' }, voice: 'silence', habitat: [],
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_F: ArchiveDef[] = [
  ent('skeleton_queen', 'The Skeleton Queen', 95, 'Trees, and between two of them something thinner and blacker than the trees. It is a good deal taller than the photographer had allowed for.',
    'She is the reason for the forest, or the forest is the reason for her. The dead in the trees turn on their ropes to face the way she is coming, which is the only warning issued. She expects to be looked at. While somebody holds her eye she stands where she is, and has been known to stand there for some time. Turning your back is taken as rudeness. Running is taken as an answer. Crews who got out did it together, facing her, walking backwards, and saying nothing clever. Nothing we carry has hurt her. Fire makes her wait.',
    { threat: 5, weakness: 'Manners. Being faced. Burning salt, for a few seconds.', found: 'Wherever the bones have stopped swinging.', drops: 'Nothing. She collects.', variants: [
      { source: 'Expedition 29', claim: 'A pale woman in an orange dress led them to her.', verdict: 'Consistent across four reports. We believe it is the same person before she has taken an interest.' },
      { source: 'Carving, Level 32', claim: 'Everyone hanging there asked to be.', verdict: 'They do talk when the wind is up. This is not something any of them has said.' } ] }),
  ent('curabitur_bird', 'Curabitur Bird', 40, 'A yellow smear against black. The next frame has two hundred of them and is in focus.',
    'From a window they are the stars, and the first survey of Level 45 plotted forty of them before one landed on the sill. Up close it is a dry, warm, moth-winged thing lit yellow from inside, with no eyes that we could find. They eat Deathmoths, which is why the middle of the level is habitable. They come to a flashlight, sit on it, and nip whoever tries to take it back. The nip is nothing. Dropping the flashlight off a fire escape because of it is the usual injury.',
    { threat: 1, weakness: 'Nearly anything. Switching off the light is kinder.', found: 'Outside the glass, and then inside it.', drops: 'Silk.', variants: [
      { source: 'Research Consortium memo', claim: 'The flock spells something.', verdict: 'It has been photographed nightly for a year. It spells something different in each of the languages people have looked for.' } ] }),
  ent('black_shuck', 'Black Shuck', 70, 'Fog, a tree, and a patch behind the tree with no fog in it.',
    'A black dog about the size of a pony. It picks up a trail and keeps to it for an hour or more without closing, always one tree further back than the last place you were sure of. Where it was is not a reliable guide to where it is: in this wood things stop being definite when nobody looks at them, and it has learned to use that. Watched, it stays put. Lose sight of it and it is nearer than it could have walked. Keep one person facing backwards. Do not split up to look for it, because it will be the thing you find.',
    { threat: 4, weakness: 'Being seen. Fire, spray, and a crew that walks backwards.', found: 'Behind you on the trail.', drops: 'Meat, entity sample.', variants: [
      { source: 'Expedition 33', claim: 'It is an ordinary Hound.', verdict: 'A Hound runs at you. This one waited until they had finished eating.' },
      { source: 'Order pamphlet, Level 47', claim: 'It only follows the guilty.', verdict: 'It has followed every crew we have sent. No comment from the crews.' } ] }),
  ent('pawn', 'Pawn', 45, 'A dark figure on a white square, robed to the floor, not quite upright. It has just arrived there.',
    'A person as described by somebody who had only ever seen the piece. From a distance it wears a long robe. Closer to, the robe is a hard, slightly warm plastic and goes all the way through, and there is no mouth, although it will speak perfectly civilly if you are standing in its own kingdom. Anywhere else it is obliged to remove you. It moves one square at a time and does not go backwards if it can help it, so being behind one is an excellent place to be. A Pawn that reaches the far edge of the board does not come back as a Pawn, and we have asked crews to stop helping them.',
    { threat: 2, weakness: 'Anything blunt. It is hollow.', found: 'In front of something more important.', drops: 'Wood, small toys.', variants: [
      { source: 'Expedition 40', claim: 'It cannot attack straight ahead.', verdict: 'Several people have tested this. It turns.' } ] }),
];
