/** Creatures and their archive entries for level set C. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_C: EntityDef[] = [
  {
    id: 'entity.toy_hound', name: 'Toy Hound', threat: 1, hp: 22, speed: { patrol: 2.0, hunt: 4.3 }, damage: 5, attackRange: 1.0, attackCooldown: 0.9, radius: 0.22, height: 0.4,
    senses: { sound: 16, sight: 9, smell: 5 }, behavior: 'hound', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 7,
    drops: [{ id: 'item.junk.toy', chance: 0.35 }, { id: SAMPLE, chance: 0.2 }], doc: doc('toy_hound', false, false, 0.45),
    look: { shape: 'quadruped', tint: 0xff9ecb, scale: 0.36, like: 'entity.hound' }, voice: 'growl', habitat: [],
  },
  {
    id: 'entity.guest_of_honour', name: 'Guest of Honour', threat: 1, hp: 320, speed: { patrol: 0.8, hunt: 2.4 }, damage: 26, attackRange: 2.1, attackCooldown: 2.2, radius: 0.6, height: 2.75,
    senses: { sight: 14, sound: 8 }, behavior: 'faceling', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire', 'cake'], searchSeconds: 5,
    drops: [{ id: 'item.tech.party_cake', chance: 0.6 }, { id: 'item.component.cloth', chance: 0.8, min: 2, max: 4 }], doc: doc('guest_of_honour', false, false, 0.45),
    look: { shape: 'humanoid', tint: 0xffb8ee, scale: 1.5, like: 'entity.faceling' }, voice: 'silence', habitat: [],
  },
  {
    id: 'entity.show_host', name: 'The Host', threat: 4, hp: 150, speed: { patrol: 1.8, hunt: 4.0 }, damage: 22, attackRange: 1.7, attackCooldown: 1.3, radius: 0.45, height: 2.2,
    senses: { sight: 24, sound: 16 }, behavior: 'stalker', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 24,
    drops: [{ id: SAMPLE, chance: 0.6 }, { id: 'item.component.electronics', chance: 0.5 }], doc: doc('show_host', true, true, 0.5),
    look: { shape: 'humanoid', tint: 0xffc94a, scale: 1.15, like: 'entity.skin_stealer' }, voice: 'laugh', habitat: [],
  },
  {
    id: 'entity.attendant', name: 'Gallery Attendant', threat: 1, hp: 140, speed: { patrol: 1.1, hunt: 3.0 }, damage: 12, attackRange: 1.5, attackCooldown: 1.6, radius: 0.4, height: 1.95,
    senses: { sight: 16, sound: 14 }, behavior: 'faceling', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 5,
    drops: [{ id: 'item.junk.cutlery', chance: 1 }, { id: SAMPLE, chance: 0.2 }], doc: doc('attendant', false, false, 0.5),
    look: { shape: 'humanoid', tint: 0xa4b6f4, scale: 1.08, like: 'entity.faceling' }, voice: 'silence', habitat: [],
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_C: ArchiveDef[] = [
  ent('toy_hound', 'Toy Hound', 35, 'Four limbs, too much hair, running on what are clearly hands. Taken from above. It is about the height of a shoebox.',
    'A hound in every respect except one. It hunts by ear, it is drawn to light, and it freezes if you hold its gaze, exactly like the full-sized animal. It comes up to the shin. The bite is a real bite and a small one, and three of them together will empty a leg pocket and then the leg. They cannot follow you onto anything you have to jump for, and they resent this audibly. Kicking one is effective. No crew has filed a report admitting to it.',
    { threat: 1, weakness: 'Any height at all. Eye contact, if you are willing to kneel.', found: 'Play areas and short grass.', drops: 'Toys, entity sample.', variants: [
      { source: 'Expedition 41', claim: 'They are juveniles.', verdict: 'No. One was followed for nine days and did not grow. It did acquire a hat.' },
      { source: 'Field Medic Oduya', claim: 'Can be kept.', verdict: 'Request denied. Second request denied.' } ] }),
  ent('guest_of_honour', 'Guest of Honour', 45, 'A portrait from the waist to the collar. Standing further back is recommended and there was no further back.',
    'A faceling nearly three metres tall, dressed for a birthday that is presumably its own. It walks from room to room, stops at each table, and waits. If it takes to you it will follow at about four metres and stand behind your chair. It means nothing by it. It has never been seen to start anything. It has been seen to finish something once, after a crew threw a plate, and it needed two blows. Partygoers do not share the arrangement, so do not mistake a gentle guest for a safe room.',
    { threat: 1, weakness: 'Slower than a walk until struck. Do not strike it.', found: 'Wherever a table is laid.', drops: 'Party cake, cloth.', variants: [
      { source: 'Expedition 44', claim: 'Singing to it helps.', verdict: 'It stood still for the whole song. It also stood still for the hour afterwards, in the doorway.' } ] }),
  ent('show_host', 'The Host', 80, 'Gold from the hair down, leaning in, both hands out as if to steady you. The face is turned to an audience that is not in the frame.',
    'Presents a programme with no beginning. The Host keeps its distance while anyone is watching and closes it when nobody is, always from the side with the better light. Keep eyes on it and it waits, smiling as far as that can be established. Turn your back to read a scoreboard and it is at your shoulder with the result. Work in pairs, one looking and one searching, and swap on a count. It loses patience in the end, so this is a way to cross a studio and not a way to stay in one.',
    { threat: 4, weakness: 'Being watched. Spray and fire when it stops waiting.', found: 'Between a door and a camera.', drops: 'Entity sample, electronics.', variants: [
      { source: 'Contestant card, Level 240', claim: 'Answering correctly makes it leave.', verdict: 'We have no record of a question.' },
      { source: 'Expedition 46', claim: 'It cannot cross a rope or a marked line.', verdict: 'It waits at the line for the applause. Then it crosses.' } ] }),
  ent('attendant', 'Gallery Attendant', 40, 'A navy blazer beside a doorway, hands folded. The lanyard has a photograph on it, also without a face.',
    'A faceling in a blazer that has found steady work. It stands in the corner of a gallery until somebody enters, then follows at a respectful distance through every room until they leave. It wants nothing except that nobody touch the spoon. We have watched one adjust the same rope for eleven hours. Struck, it defends itself with the confidence of someone who will have to fill in a form about it. Everything it drops is a spoon.',
    { threat: 1, weakness: 'Ordinary weapons, though there is no call for them.', found: 'One to a gallery.', drops: 'A spoon.', variants: [
      { source: 'Visitor book', claim: 'Will answer questions about the collection.', verdict: 'It pointed at the spoon.' } ] }),
];
