/** Creatures and their archive entries for level set B. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';

const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';

export const ENTITIES_B: EntityDef[] = [
  { // Level 97: many, slow, and one is enough
    id: 'entity.ghoul', name: 'Ghoul', threat: 3, hp: 85, speed: { patrol: 0.7, hunt: 2.1 }, damage: 26, attackRange: 1.5, attackCooldown: 1.9, radius: 0.42, height: 1.75,
    senses: { sight: 14, sound: 16 }, behavior: 'mangled', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 12,
    drops: [{ id: SAMPLE, chance: 0.4 }, { id: 'item.component.cloth', chance: 0.5, min: 1, max: 2 }, { id: 'item.component.salt', chance: 0.4 }], doc: doc('ghoul', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0x8fa090, scale: 0.92, like: 'entity.mangled' }, voice: 'wet', habitat: ['floor.level_97'],
  },
  { // Level 94: moves twelve times a second
    id: 'entity.animation', name: 'Animation', threat: 4, hp: 140, speed: { patrol: 1.5, hunt: 4.0 }, damage: 27, attackRange: 1.7, attackCooldown: 1.4, radius: 0.5, height: 1.9,
    senses: { sight: 17, sound: 8 }, behavior: 'partygoer', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 7,
    drops: [{ id: SAMPLE, chance: 0.5 }, { id: 'item.component.scrap', chance: 0.4, min: 1, max: 2 }, { id: 'item.junk.toy', chance: 0.3 }], doc: doc('animation', true, true, 0.45),
    look: { shape: 'humanoid', tint: 0xd8cbb4, scale: 1.05, like: 'entity.partygoer' }, voice: 'chitter', habitat: ['floor.level_94'],
  },
  { // Level 151
    id: 'entity.doll', name: 'Doll', threat: 4, hp: 95, speed: { patrol: 1.6, hunt: 3.9 }, damage: 34, attackRange: 1.4, attackCooldown: 1.8, radius: 0.4, height: 1.7,
    senses: { sight: 20, sound: 14 }, behavior: 'stalker', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 20,
    drops: [{ id: SAMPLE, chance: 0.5 }, { id: 'item.component.cloth', chance: 0.7, min: 1, max: 3 }, { id: 'item.junk.toy', chance: 0.35 }], doc: doc('doll', false, false, 0.5),
    look: { shape: 'humanoid', tint: 0xf4e2d8, scale: 0.94, like: 'entity.faceling' }, voice: 'laugh', habitat: ['floor.level_151'],
  },
  { // Level 144: what the towers on the horizon are
    id: 'entity.effulgentine', name: 'Effulgentine', threat: 5, hp: 9999, speed: { patrol: 1.6, hunt: 4.3 }, damage: 55, attackRange: 3.6, attackCooldown: 2.6, radius: 1.1, height: 11,
    senses: { signal: 45, sight: 34, light: 30 }, behavior: 'neighborhood_watch', lightReaction: 'none', repelledBy: [], searchSeconds: 25,
    doc: doc('effulgentine', false, true, 0.3),
    look: { shape: 'tall', tint: 0x5c5f94, scale: 2.6, glow: 1, like: 'entity.neighborhood_watch' }, voice: 'boom', habitat: ['floor.level_144'],
  },
];

const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_B: ArchiveDef[] = [
  ent('ghoul', 'Ghoul', 55, 'A figure standing in long grass at night, very thin, facing the camera. There is a second one behind it. There is a third one, nearer, that the photographer did not mention.',
    'They were people, some time ago, and the weather has been at them since. A ghoul walks toward whoever it can see or hear and does not hurry. You can outwalk it. The trouble is that there are never fewer than several, the island is small, and they arrive from the side you were backing into. They want to take hold of you more than they want to hurt you. Keep the open ground behind you, never the water, and keep turning round. Somebody lays flowers on the graves every day. We have watched for whoever does it, and we have stopped asking the obvious question.',
    { threat: 3, weakness: 'Slow. Any fire. A blunt weapon and room to step back.', found: 'Among the graves, in numbers.', drops: 'Entity sample, cloth, salt.', variants: [
      { source: 'Morse intercept, looping', claim: 'Save them.', verdict: 'It does not say whom. Two crews have now assumed they knew.' },
      { source: 'Expedition 44', claim: 'There are sixteen of them.', verdict: 'There were seventeen graves on our last count. Expedition 44 was one person short on theirs.' } ] }),
  ent('animation', 'Animation', 75, 'A round, cheerful figure with its arms up. In the next frame it is a metre closer and the arms have not moved.',
    'Clay, wood or tin, and no two alike. They move in jerks, about twelve positions to the second, with nothing in between: you see where one is and where it is next. While the loudspeakers play they keep out of sight. Once the light starts to go they come out between the houses, and when one finds you it calls the rest. They attack whatever does not look as though it was made the way they were, and they are far stronger than their size. They are not clever. Break the line of sight, get behind a door, and in a few seconds most of them have forgotten what they were doing. Get in something and stay in it.',
    { threat: 4, weakness: 'Short memory. Hide, or shut a door and wait. Fire, for the clay ones.', found: 'Between the houses, toward evening.', drops: 'Entity sample, scrap, small toys.', variants: [
      { source: 'Expedition 38', claim: 'They cannot see you if you move in steps.', verdict: 'Two of the crew tried it. It looks undignified and it bought them about four seconds.' } ] }),
  ent('doll', 'Doll', 75, 'A life-sized doll at the end of a passage, hands folded, in a good jacket. In the second photograph the passage is empty. Nobody remembers taking a second photograph.',
    'The china ones with the curls sit at table and have so far all been furniture. The ones that get up are dressed for outdoors, and their faces have been handled until there is nothing left on them. A Doll that somebody is looking at stays exactly as it is, up to the last few metres. When nobody is looking it comes closer, quietly, and stops with its hands folded. It keeps its distance while you carry a light, so do not let that go out, and do not suppose the arrangement is permanent: after two or three minutes it has had enough. Its grip closes and does not open. What it catches it puts away tidily. Walk backwards, share out the looking, and do not lift the lid of a toy chest that is already latched.',
    { threat: 4, weakness: 'Being watched. A lamp that stays lit. Heavy things, at a distance.', found: 'Wherever you looked a moment ago.', drops: 'Cloth, entity sample, sometimes a smaller doll.', variants: [
      { source: 'This entry, revision 6', claim: 'They are very happy for you to stay.', verdict: 'Nobody here wrote revision 6. We have changed the password and put the tablet in a drawer.' } ] }),
  ent('effulgentine', 'Effulgentine', 120, 'A lighthouse on a plain with no sea. The beam comes round. The lighthouse has shifted its weight.',
    'Taller than a house, narrow, scaled in dark blue, with flat feet that do not sink. Where a face belongs there is a hollow bowl with a light in it. It can stand still for days, sweeping the plain and calling to the others in a note you feel in your ribs. Then something moves on the road, or something is transmitting, and it comes, faster than anything that size should. We have never harmed one. We have waited them out: radios, scanners and camcorders off, get low, keep still, and the beam goes over you like weather. It loses interest once it has had two or three of a party, which is not a method. Sit in a ruin if you can. It will not knock the walls down. It has all week.',
    { threat: 5, weakness: 'None found. Switch everything off, crouch, stay still until the beam has passed.', found: 'Standing off the causeways, where you took it for a tower.', variants: [
      { source: 'Outpost log, last page', claim: 'It has gone. We are going to make a run for the next one.', verdict: 'It was found standing outside, light out, facing the door.' } ] }),
];
