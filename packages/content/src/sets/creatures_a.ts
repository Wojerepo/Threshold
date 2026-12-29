/** Creatures and their archive entries for level set A. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const SAMPLE = 'item.research.entity_sample';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
export const ENTITIES_A: EntityDef[] = [
  {
    id: 'entity.moon_mite', name: 'Moon Mite', threat: 1, hp: 35, speed: { patrol: 1.1, hunt: 2.2 }, damage: 5, attackRange: 1.1, attackCooldown: 1.6, radius: 0.45, height: 0.6,
    senses: { sight: 8, light: 16 }, behavior: 'deathmoth_male', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire', 'chlorine', 'spray'], searchSeconds: 4,
    drops: [{ id: SAMPLE, chance: 0.4 }, { id: 'item.component.jelly', chance: 0.25 }], doc: doc('moon_mite', false, false, 0.4),
    look: { shape: 'spider', tint: 0xf0ece4, scale: 0.42, like: 'entity.troglosidae' }, voice: 'click', habitat: [],
  },
  {
    id: 'entity.blue_knight', name: 'The Blue Knight', threat: 2, hp: 320, speed: { patrol: 1.4, hunt: 3.6 }, damage: 34, attackRange: 2.2, attackCooldown: 1.6, radius: 0.5, height: 2.1,
    senses: { sight: 18, sound: 12 }, behavior: 'faceling', lightReaction: 'none', repelledBy: ['greekfire'], searchSeconds: 20,
    drops: [{ id: 'item.component.scrap', chance: 1, min: 2, max: 4 }, { id: SAMPLE, chance: 0.6 }], doc: doc('blue_knight', false, false, 0.45),
    look: { shape: 'tall', tint: 0x9cb8ea, scale: 0.86, glow: 0.3, like: 'entity.observer' }, voice: 'silence', habitat: [],
  },
  {
    id: 'entity.collagen_leviathan', name: 'Collagen Leviathan', threat: 5, hp: 9999, speed: { patrol: 2.8, hunt: 5.0 }, damage: 48, attackRange: 3.0, attackCooldown: 4.0, radius: 1.5, height: 2.2,
    senses: { sound: 24, light: 8 }, behavior: 'the_thing', lightReaction: 'none', repelledBy: [], searchSeconds: 12,
    doc: doc('collagen_leviathan', true, false, 0.3),
    look: { shape: 'leviathan', tint: 0xf4e8cc, scale: 0.8, like: 'entity.the_thing_on_level_7' }, voice: 'boom', habitat: [],
  },
  {
    id: 'entity.trenchcleaner', name: 'Trenchcleaner', threat: 5, hp: 380, speed: { patrol: 1.2, hunt: 2.7 }, damage: 9, attackRange: 8.5, attackCooldown: 0.65, radius: 0.6, height: 2.6,
    senses: { sound: 20, sight: 16, light: 14 }, behavior: 'mangled', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire'], searchSeconds: 20,
    drops: [{ id: 'item.component.scrap', chance: 1, min: 2, max: 5 }, { id: 'item.component.motor', chance: 0.5 }, { id: SAMPLE, chance: 0.5 }], doc: doc('trenchcleaner', false, true, 0.4),
    look: { shape: 'humanoid', tint: 0xc4c6a4, scale: 1.35, like: 'entity.mangled' }, voice: 'growl', habitat: [],
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_A: ArchiveDef[] = [
  ent('moon_mite', 'Moon Mite', 45, 'Eight legs and no malice, against a grey that goes on for some way. The lens cap is in shot for scale.',
    'A dust mite that has had room to grow. It lives on what comes off people, and since very few people come here it is usually hungry and always polite. It keeps its distance, drifts after a lamp in the way a moth does, and leaves when it has had a look. Struck, it will nip. The miners swept them out of the huts with brooms and later stopped, because the huts were cleaner with them in. If a mite is running, and not from you, find out what the weather is doing.',
    { threat: 1, weakness: 'Almost anything. Please do not.', found: 'Crater floors, huts, the inside of a boot.', drops: 'Entity sample, a little jelly.', variants: [
      { source: 'Shift log, lower gallery', claim: 'They come in before a dust storm.', verdict: 'Correct eleven times in twelve. On the twelfth the hut had been left open.' } ] }),
  ent('blue_knight', 'The Blue Knight', 80, 'Armour, standing, under a cloth that was once a better blue. The visor was open, and the picture shows the back of the helmet from the inside.',
    'A full suit of plate in a long blue shroud, with nobody in it, keeping a castle that nobody holds. It is courteous, it does not speak, and it follows visitors at walking pace because it would rather they stayed. That is the hazard. It knows where the ways out are and will stand in front of one, quite gently, until asked twice. It will not strike first. If you do, the sword is real and so is the arm. The black tar on the hills gives way where that sword has touched it, so walk near the Knight when the ground is dark.',
    { threat: 2, weakness: 'Being left alone. It is slower than a run, and it stops at the edge of the grass.', found: 'The keep, and the standing stones after rain.', drops: 'Plate, if it comes to that.', variants: [
      { source: 'Expedition 33', claim: 'It guards the exits.', verdict: 'It looks after the guests. From the guest\'s side the difference is small.' } ] }),
  ent('collagen_leviathan', 'Collagen Leviathan', 110, 'A rib cage the length of a bus, leaving the tar. The next frame is only tar.',
    'An eel that died in the lake a long time ago and was preserved so well that it did not stop. What is left is bone, gristle and appetite. It cannot see and does not need to: it feels anything that disturbs the surface, takes a few seconds to turn round, then comes up under it. You are safe on sand and on the pier. You are not safe in the shallows, however shallow. If the surface domes and there is no bubble, step back. It pulls down whatever it takes, and what it lets go of comes up on a different shore.',
    { threat: 5, weakness: 'None on record. Keep out of the tar.', found: 'Anywhere the lake is deeper than your boot.', variants: [
      { source: 'Chalk on the pier', claim: 'There is only one.', verdict: 'Two were filmed at once. The chalk has since been corrected, by somebody, to "at least".' } ] }),
  ent('trenchcleaner', 'Trenchcleaner', 100, 'A tall shape filling the trench from side to side. The bright line across the picture is not a scratch.',
    'Somebody bolted a gun carriage to something that was still walking. It goes up and down the line clearing it, and it does not ask what of. It fires in short bursts as far as the next bend, so the bends are the only cover worth the name. It finds people by warmth and by noise: lamps, fires and engines all bring it. It is slow to turn and slow to walk. Put two corners behind you, put the light out, sit in the wettest place you can find, and let it go by. Nobody has found the crew. There are seats for three.',
    { threat: 5, weakness: 'Corners. It cannot keep up with a run, and fire at its feet confuses it for a while.', found: 'The main line, in fog.', drops: 'Scrap, a motor, a sample from the part that is not metal.', variants: [
      { source: 'Field Medic Oduya', claim: 'Stand still and it takes you for a post.', verdict: 'It shoots posts. We have a great many photographs of posts.' } ] }),
];
