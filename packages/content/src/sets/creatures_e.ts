/** Creatures and their archive entries for level set E. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_E: EntityDef[] = [
  { // Level 14: lies down, mostly
    id: 'entity.paradise_guest', name: 'Guest', threat: 4, hp: 150, speed: { patrol: 1.5, hunt: 4.1 }, damage: 28, attackRange: 1.6, attackCooldown: 1.3, radius: 0.42, height: 1.85,
    senses: { sight: 18, sound: 14, smell: 6 }, behavior: 'skin_stealer', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 20,
    drops: [{ id: SAMPLE, chance: 0.7 }, { id: 'item.component.seeds', chance: 0.6, min: 1, max: 2 }, { id: 'item.junk.jewelry', chance: 0.25 }], doc: doc('paradise_guest', true, true, 0.5),
    look: { shape: 'humanoid', tint: 0xd8b0b4, scale: 1.02, like: 'entity.skin_stealer' }, voice: 'mimic', habitat: ['floor.level_14'],
  },
  { // Level 21: blind, and trying every handle
    id: 'entity.door_clicker', name: 'Door Clicker', threat: 3, hp: 125, speed: { patrol: 1.4, hunt: 4.0 }, damage: 24, attackRange: 1.8, attackCooldown: 1.3, radius: 0.42, height: 2.6,
    senses: { sound: 24, sight: 3 }, behavior: 'mangled', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 10,
    drops: [{ id: SAMPLE, chance: 0.5 }, { id: 'item.component.fasteners', chance: 0.7, min: 1, max: 3 }, { id: 'item.junk.keycard', chance: 0.3 }], doc: doc('door_clicker', false, false, 0.45),
    look: { shape: 'tall', tint: 0x8a7a64, scale: 1.08, like: 'entity.stalker' }, voice: 'click', habitat: ['floor.level_21'],
  },
  { // Level 26
    id: 'entity.biting_balloon', name: 'Carnivorous Balloon', threat: 3, hp: 24, speed: { patrol: 1.0, hunt: 3.4 }, damage: 16, attackRange: 1.3, attackCooldown: 0.9, radius: 0.35, height: 1.0,
    senses: { sight: 12, sound: 12 }, behavior: 'deathmoth_female', lightReaction: 'stall', repelledBy: ['spray', 'firesalt', 'greekfire', 'cake'], searchSeconds: 9,
    drops: [{ id: 'item.component.cloth', chance: 0.5 }, { id: SAMPLE, chance: 0.35 }], doc: doc('biting_balloon', false, true, 0.45),
    look: { shape: 'leviathan', tint: 0xff4a4a, scale: 0.21, like: 'entity.the_thing_on_level_7' }, voice: 'laugh', habitat: ['floor.level_26'],
  },
  { // Level 30
    id: 'entity.memory_lurker', name: 'Memory Lurker', threat: 3, hp: 70, speed: { patrol: 1.6, hunt: 3.8 }, damage: 14, attackRange: 1.6, attackCooldown: 1.6, radius: 0.4, height: 1.3,
    senses: { sight: 24, sound: 10 }, behavior: 'stalker', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire', 'chlorine'], searchSeconds: 18,
    drops: [{ id: SAMPLE, chance: 0.6 }, { id: 'item.component.jelly', chance: 0.6 }, { id: 'item.junk.toy', chance: 0.35 }], doc: doc('memory_lurker', false, true, 0.45),
    look: { shape: 'eye', tint: 0xc49aff, scale: 0.34, glow: 0.5, like: 'entity.neighborhood_watch' }, voice: 'wet', habitat: ['floor.level_30'],
  },
];
type X = Partial<Pick<ArchiveDef, 'weakness' | 'found' | 'drops' | 'threat' | 'variants'>>;
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: X): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_E: ArchiveDef[] = [
  ent('paradise_guest', 'Guest', 75, 'A person standing in long red grass with their arms a little open. The crew agreed at once on who it was. They each gave a different name.',
    'Somebody who came to Level 14 and stayed, which is the only way anybody comes to it. At rest it lies in the soil with the ribs showing and takes no notice of you. Up and about, it looks like a member of your crew, or like someone you have not seen for years, and it says how good it is that you could come. It will not raise its voice. It will not show an ID card either, and asking for one is the only polite way to end the conversation. Let it get within arm\'s reach and it stops being anyone. Count your crew out loud. Then ask who counted.',
    { threat: 4, weakness: 'Being asked for identification. Fire and spray after that.', found: 'Standing where the path goes, or lying beside it.', drops: 'Entity sample, seeds, sometimes a ring.', variants: [
      { source: 'Letter, Level 14', claim: 'They only want what is best for us.', verdict: 'The letter is in the handwriting of a man who was sitting opposite when it arrived.' },
      { source: 'Expedition 48', claim: 'The ones in the ground are dead.', verdict: 'One of them turned over.' } ] }),
  ent('door_clicker', 'Door Clicker', 60, 'Something black and very tall, bent down to put its ear against a door. Its hand is on the handle. It is on the handle in every frame.',
    'Goes along a corridor trying the handles, one after another, with a click for each. It is all but blind and does not need to be otherwise, because it has excellent hearing and you have boots. Standing still in plain sight is safe. Walking is not, and running brings it over a surprising distance in no time. When the clicking stops, it has heard something. It keeps out of the central square, which has a desk and a bell, and nobody has cared to ring the bell to see why. It does not open the doors. It seems only to want to know that they are shut.',
    { threat: 3, weakness: 'Silence. Crouch, or stop. A thrown noisemaker will keep one busy for a minute.', found: 'Level 21, in the halls and never in the square.', drops: 'Screws and hinge pins, entity sample.', variants: [
      { source: 'Field Medic Oduya', claim: 'You can hear two at once and tell them apart.', verdict: 'Yes. You can also hear two at once and be hearing one of them twice.' } ] }),
  ent('biting_balloon', 'Carnivorous Balloon', 55, 'A red foil balloon in the shape of a fish, on its own, in the corner of a cabin. In the second photograph it is in the other corner, and open.',
    'A novelty balloon, the foil kind, made to look like a fish and inflated by means we would rather not establish. It drifts at about waist height among ordinary balloons until something moves near it, and then the mouth, which looked printed, turns out not to be. The bite is bad. The animal behind it is not: one good blow and it bursts, loudly, which is the real harm, since the noise is taken by the other passengers as a sign that the party has started. A light held on it at close range pushes it back. String is not a reliable sign. They have learned about string.',
    { threat: 3, weakness: 'Anything sharp. A steady light.', found: 'Level 26, in the corners, near the harmless kind.', drops: 'Scraps, entity sample.', variants: [
      { source: 'Expedition 45', claim: 'The yellow ones are safe.', verdict: 'Expedition 45 met a yellow one that had eaten recently.' } ] }),
  ent('memory_lurker', 'Memory Lurker', 60, 'Against the sky, something the size of a lampshade that is mostly eye, with long jointed legs hanging off it. In the foreground, out of focus, the photographer\'s childhood bicycle.',
    'A flyer with a soft body, one eye and long jointed legs, which it folds round the head of whoever is nearest. The wound is small. What follows is a pleasant quarter of a minute in a place you know, and it uses the time to feed and to arrange more of the same around you, so that islands where these creatures nest are littered with bedrooms. It dislikes being looked at and keeps behind you until you are busy with something you remember. If you find an object here that used to be yours, turn round before you pick it up.',
    { threat: 3, weakness: 'Being watched. Spray, fire and chlorine all work.', found: 'Level 30, above and behind.', drops: 'Jelly, entity sample, sometimes one of your toys.', variants: [
      { source: 'Recovered note, Level 30', claim: 'There are no Lurkers. It is the island that does it.', verdict: 'Both reports are on file. They are in the same hand and dated the same afternoon.' } ] }),
];
