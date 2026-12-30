/** Creatures and their archive entries for level set J. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample', at = (...n: number[]) => n.map(k => `floor.level_${k}`);
export const ENTITIES_J: EntityDef[] = [
  {
    id: 'entity.relief', name: 'The Relief', threat: 4, hp: 260, speed: { patrol: 1.3, hunt: 4.0 }, damage: 26, attackRange: 1.8, attackCooldown: 1.5, radius: 0.45, height: 2.0,
    senses: { signal: 24, sight: 19, sound: 9 }, behavior: 'neighborhood_watch', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 9,
    drops: [{ id: 'item.component.cloth', chance: 0.7, min: 1, max: 2 }, { id: 'item.ammo.pistol', chance: 0.5, min: 4, max: 9 }, { id: 'item.weapon.trench_knife', chance: 0.18 }, { id: SAMPLE, chance: 0.35 }], doc: doc('relief', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0x7c8462, scale: 1.1, like: 'entity.faceling' }, voice: 'silence', habitat: at(113, 129, 170, 180, 184, 607, 682, 688),
  },
  {
    id: 'entity.countersign', name: 'Countersign', threat: 4, hp: 190, speed: { patrol: 1.8, hunt: 4.4 }, damage: 34, attackRange: 1.6, attackCooldown: 1.2, radius: 0.45, height: 1.9,
    senses: { sight: 18, sound: 18, signal: 20 }, behavior: 'skin_stealer', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 16,
    drops: [{ id: 'item.component.electronics', chance: 0.7, min: 1, max: 2 }, { id: SAMPLE, chance: 0.6 }, { id: 'item.tech.radio', chance: 0.25 }], doc: doc('countersign', true, true, 0.5),
    look: { shape: 'humanoid', tint: 0xa8b0a0, scale: 1.06, like: 'entity.skin_stealer' }, voice: 'mimic', habitat: at(113, 129, 170, 180, 607, 682),
  },
  {
    id: 'entity.entanglement', name: 'Entanglement', threat: 3, hp: 150, speed: { patrol: 0, hunt: 0.6 }, damage: 19, attackRange: 2.8, attackCooldown: 1.7, radius: 0.7, height: 1.3,
    senses: { sound: 6, sight: 5 }, behavior: 'clump', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 4,
    drops: [{ id: 'item.component.scrap', chance: 1, min: 2, max: 4 }, { id: 'item.component.wiring', chance: 0.8, min: 1, max: 3 }, { id: SAMPLE, chance: 0.35 }], doc: doc('entanglement', false, false, 0.4),
    look: { shape: 'spider', tint: 0x8a5e44, scale: 0.92, like: 'entity.troglosidae' }, voice: 'chitter', habitat: at(607, 682),
  },
  {
    id: 'entity.steel_beast', name: 'Steel Beast', threat: 5, hp: 950, speed: { patrol: 1.5, hunt: 3.7 }, damage: 52, attackRange: 2.7, attackCooldown: 2.2, radius: 0.9, height: 2.4,
    senses: { light: 42, sound: 16, sight: 9 }, behavior: 'mangled', lightReaction: 'attract', repelledBy: ['greekfire'], searchSeconds: 7,
    drops: [{ id: 'item.component.scrap', chance: 1, min: 4, max: 8 }, { id: 'item.component.motor', chance: 0.9, min: 1, max: 2 }, { id: 'item.component.electronics', chance: 0.6, min: 1, max: 3 }, { id: SAMPLE, chance: 0.6 }], doc: doc('steel_beast', true, true, 0.4),
    look: { shape: 'spider', tint: 0xc4d0d8, scale: 2.5, like: 'entity.troglosidae' }, voice: 'boom', habitat: at(113, 184, 682),
  },
  {
    id: 'entity.ground_unit', name: 'Ground Unit', threat: 4, hp: 210, speed: { patrol: 1.4, hunt: 3.9 }, damage: 23, attackRange: 1.8, attackCooldown: 1.2, radius: 0.45, height: 2.1,
    senses: { sight: 20, sound: 14 }, behavior: 'partygoer', lightReaction: 'none', repelledBy: ['greekfire', 'spray'], searchSeconds: 14,
    drops: [{ id: 'item.component.electronics', chance: 0.8, min: 1, max: 2 }, { id: 'item.component.scrap', chance: 0.9, min: 1, max: 3 }, { id: 'item.ammo.carbine', chance: 0.4, min: 5, max: 12 }], doc: doc('ground_unit', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0xdfe8ee, scale: 1.0, like: 'entity.stalker' }, voice: 'click', habitat: at(113),
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_J: ArchiveDef[] = [
  ent('relief', 'The Relief', 70, 'Somebody in a dark uniform jacket, walking a line that is not marked. The buttons have come out. The face has not.',
    'It has come to take over the watch. Nobody told it that the watch is finished, so it walks the length of whatever it was given and challenges what it finds there. It challenges two things. The first is movement: anyone upright and walking in front of it. The second is a signal, and a radio, a scanner or a running camera will bring it from three rooms away. It does not challenge anything that keeps still, or that goes past on its knees. Stop when you see it, let it look, and it marches on. Crouch if you must move. It takes about twice as many rounds as a person ought to, and it does not seem to regard them as unfriendly.',
    { threat: 4, weakness: 'Standing still. Crouching. Switching everything off before you turn the corner.', found: 'Walking a beat, wherever there was once a guard.', drops: 'Pistol rounds, cloth, sometimes the knife.', variants: [
      { source: 'Expedition 52', claim: 'Salute it.', verdict: 'Raising an arm is a movement. Expedition 52 was issued a new cook.' },
      { source: 'Watch log, Level 688', claim: 'Relieved at 0400. All quiet.', verdict: 'The same line is written for every night in the book, in the same hand, for sixty-one years.' } ] }),
  ent('countersign', 'Countersign', 85, 'One of your own at the barrier, holding a radio. Everyone in your crew remembers being somewhere else.',
    'It learns voices from the radio and faces from whoever was last at the gate, then walks up in both and says something friendly. It is very good at the first half of any exchange. It has nothing for the second. Show it your ID and keep it there: it will look, and look for its own, and after a second or two it stops pretending. That leaves it off balance, briefly, and briefly is enough if somebody is standing ready. If it gets within arm\'s length unchallenged it will strike and leave with whatever was on your belt. Agree a rule before you go in. Everybody shows papers, every time, including the person who made the rule.',
    { threat: 4, weakness: 'Being asked for papers. Shotguns, immediately afterwards.', found: 'Coming back from a patrol that is still out.', drops: 'Electronics, now and then a working radio.', variants: [
      { source: 'Expedition 48', claim: 'A password works.', verdict: 'Once. After that it is their password.' },
      { source: 'Pass desk, Level 607', claim: 'All persons on this list are accounted for.', verdict: 'There are more ticks than names.' } ] }),
  ent('entanglement', 'Entanglement', 50, 'A coil of old wire beside a post. On the second exposure it is beside a different part of the post.',
    'Something has moved into the wire, or the wire has been left out so long that it has started. It looks like any other rusted heap until you come within three metres, then it unfolds a number of long barbed legs, takes hold and pulls. It cannot chase you. It hardly moves at all. Every injury we have recorded happened to somebody taking the short way. Walk wide, count the coils before you cross a gap, and be suspicious of a tangle with nothing strung to it. If it has hold of you, step back and keep stepping back. It can be shot from a comfortable distance and has no answer to that.',
    { threat: 3, weakness: 'Distance. Three clear metres, or anything that throws lead further than that.', found: 'In the wire.', drops: 'Scrap and wire, naturally.', variants: [
      { source: 'Sapper\'s notebook, Level 682', claim: 'Cut the wire and it dies.', verdict: 'Which wire is not stated. The notebook was found in it.' } ] }),
  ent('steel_beast', 'Steel Beast', 120, 'A white shape, much too hot for the film, on too many legs and the size of a lorry. The searchlight in the corner of the picture is ours.',
    'The garrisons on Level 682 have been shelling this for years, which has not improved it. It is plated like a vehicle and goes about on eight legs like something else, and it comes to light: a hand lamp brings it across a wood, a searchlight brings it across a front. It is slower than a sprint and a good deal slower than its own noise. Put your light out, walk off to one side, and it will arrive where you were and stand there grinding. Its eyes are poor. Killing one is possible with rifles, several people and a great deal of ammunition, and should be written up afterwards as a poor decision that worked.',
    { threat: 5, weakness: 'Darkness, and moving sideways. Rifle rounds, in quantity. It dislikes being on fire.', found: 'Wherever somebody has switched on something bright.', drops: 'Motors, electronics, a lot of scrap.', variants: [
      { source: 'Base Echo', claim: 'There are dozens.', verdict: 'Every sighting has been from Base Echo, of the same one, while firing at it.' },
      { source: 'Base Lighthouse', claim: 'There are none. It is the dark you want to worry about.', verdict: 'Base Lighthouse has the searchlights. This may be connected.' } ] }),
  ent('ground_unit', 'Ground Unit', 80, 'A black metal frame the height of a man, stooping, with its hands ready. It has turned to face the flash and so have the others.',
    'The standard infantry of the Machinarum: humanoid, courteous and networked. On charge they wear pale plates and the mask of a long-beaked bird. On duty the plates come off, and what walks about is the frame. One is a manageable problem. The difficulty is that there is no such thing as one, because whatever a unit sees they have all seen, and every other unit on the floor sets off for the same place at the same moment. They go by eye, so break the line of sight and stay out of it: the message goes stale in about a quarter of a minute. Pass them behind cover, crouched, or take the first one down before it has finished turning its head. The racks along the walls hold more of them. Those are charging, and as a rule they stay that way.',
    { threat: 4, weakness: 'Not being seen at all. Failing that, doors, and a rifle for the first one.', found: 'On duty, or on charge.', drops: 'Electronics, scrap, carbine rounds.', variants: [
      { source: 'Ceasefire agreement, copy', claim: 'Units will not fire first.', verdict: 'They do not fire at all. The agreement says nothing about hitting people.' },
      { source: 'Expedition 57', claim: 'The ones in the racks count as unarmed.', verdict: 'They were counted. The number was right on the way in.' } ] }),
];
