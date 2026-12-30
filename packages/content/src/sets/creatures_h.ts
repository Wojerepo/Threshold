/** Creatures and their archive entries for level set H. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_H: EntityDef[] = [
  { // Level 64: deaf, and drawn to any light a person carries
    id: 'entity.lurker', name: 'Lurker', threat: 4, hp: 150, speed: { patrol: 1.5, hunt: 4.2 }, damage: 24, attackRange: 1.8, attackCooldown: 1.3, radius: 0.55, height: 1.4,
    senses: { light: 24, sight: 4 }, behavior: 'mortisdoptera', lightReaction: 'attract', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 6,
    drops: [{ id: SAMPLE, chance: 0.6 }, { id: 'item.component.silk', chance: 0.4 }], doc: doc('lurker', true, true, 0.45),
    look: { shape: 'spider', tint: 0x6e6252, scale: 1.15, like: 'entity.troglosidae' }, voice: 'click', habitat: [],
  },
  { // Level 72 and 405: whatever that was, against your leg
    id: 'entity.the_long_one', name: 'The Long One', threat: 5, hp: 9999, speed: { patrol: 2.2, hunt: 4.6 }, damage: 42, attackRange: 2.6, attackCooldown: 5, radius: 1.2, height: 1.4,
    senses: { sound: 20 }, behavior: 'the_thing', lightReaction: 'none', repelledBy: [], searchSeconds: 10,
    doc: doc('the_long_one', true, false, 0.3),
    look: { shape: 'leviathan', tint: 0x3a4640, scale: 0.6, like: 'entity.the_thing_on_level_7' }, voice: 'boom', habitat: [],
  },
  { // Level 88: comes to whatever is loudest
    id: 'entity.hush', name: 'The Hush', threat: 4, hp: 260, speed: { patrol: 1.0, hunt: 4.3 }, damage: 30, attackRange: 1.9, attackCooldown: 1.7, radius: 0.6, height: 1.6,
    senses: { sound: 30 }, behavior: 'mangled', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'chlorine'], searchSeconds: 12,
    drops: [{ id: SAMPLE, chance: 0.8 }, { id: 'item.component.jelly', chance: 0.7, min: 1, max: 2 }], doc: doc('hush', true, false, 0.45),
    look: { shape: 'limbs', tint: 0x1c1e20, scale: 1.75, like: 'entity.clump' }, voice: 'silence', habitat: [],
  },
  { // Level 448: does not care to be looked at
    id: 'entity.warder', name: 'Warder', threat: 4, hp: 220, speed: { patrol: 1.3, hunt: 3.9 }, damage: 30, attackRange: 1.8, attackCooldown: 1.6, radius: 0.45, height: 2.3,
    senses: { sight: 18, sound: 12 }, behavior: 'faceling_hostile', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 14,
    drops: [{ id: 'item.component.brass', chance: 1, min: 1, max: 3 }, { id: 'item.weapon.baton', chance: 0.3 }, { id: SAMPLE, chance: 0.5 }], doc: doc('warder', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0x4c525c, scale: 1.3, like: 'entity.faceling_hostile' }, voice: 'silence', habitat: [],
  },
  { // Level 456: one finds you, and then they all have
    id: 'entity.groand', name: 'Groand', threat: 3, hp: 90, speed: { patrol: 1.7, hunt: 4.4 }, damage: 15, attackRange: 1.4, attackCooldown: 1.2, radius: 0.42, height: 0.75,
    senses: { sight: 13, sound: 9, smell: 6 }, behavior: 'partygoer', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 9,
    drops: [{ id: 'item.food.raw_meat', chance: 0.6 }, { id: SAMPLE, chance: 0.35 }], doc: doc('groand', false, true, 0.45),
    look: { shape: 'quadruped', tint: 0xa4c8d4, scale: 0.78, like: 'entity.hound' }, voice: 'chitter', habitat: [],
  },
  { // Level 456: there is one, and it does not like a lamp in the eye
    id: 'entity.pruina', name: 'The Pruina', threat: 5, hp: 420, speed: { patrol: 2.2, hunt: 4.7 }, damage: 34, attackRange: 2.4, attackCooldown: 2, radius: 0.8, height: 3.2,
    senses: { sight: 26, sound: 18 }, behavior: 'deathmoth_female', lightReaction: 'stall', repelledBy: ['firesalt', 'greekfire'], searchSeconds: 18,
    drops: [{ id: SAMPLE, chance: 1, min: 1, max: 2 }, { id: 'item.component.silk', chance: 0.5 }], doc: doc('pruina', true, true, 0.4),
    look: { shape: 'moth', tint: 0x9cbcd0, scale: 2.1, like: 'entity.deathmoth_female' }, voice: 'wind', habitat: [],
  },
  { // Level 463: used to be crews
    id: 'entity.rotted', name: 'Rotted', threat: 4, hp: 190, speed: { patrol: 1.1, hunt: 4.1 }, damage: 20, attackRange: 1.7, attackCooldown: 1.2, radius: 0.45, height: 2.0,
    senses: { sight: 26 }, behavior: 'neighborhood_watch', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 12,
    drops: [{ id: SAMPLE, chance: 0.6 }, { id: 'item.component.cloth', chance: 0.6, min: 1, max: 2 }, { id: 'item.junk.wallet', chance: 0.3 }], doc: doc('rotted', false, false, 0.45),
    look: { shape: 'humanoid', tint: 0xb4b07c, scale: 1.12, like: 'entity.mangled' }, voice: 'growl', habitat: [],
  },
];
type X = Partial<Pick<ArchiveDef, 'weakness' | 'found' | 'drops' | 'threat' | 'variants'>>;
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: X): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_H: ArchiveDef[] = [
  ent('lurker', 'Lurker', 80, 'Part of a wallpapered corner, overexposed by the flash. Too many legs go up the wall and out of the picture, and the photographer had been told not to use the flash.',
    'Long, jointed and about as tall as a kitchen table, with five legs to a side. It cannot hear at all. You may talk, run or drop a tray. What it notices is light in a person\'s hand, from a very long way off, and it takes the shortest route to it regardless of furniture. Put the lamp out and it loses interest almost at once and goes back to walking the rooms, quite possibly the one you are in. So the method is short looks: light on, learn the room, light off, move from memory. Clock faces and embers do not attract it, and nobody has explained why it can tell.',
    { threat: 4, weakness: 'The dark. Switch off and step aside. Fire and spray if it is already on you.', found: 'Level 64, overhead as often as not.', drops: 'Entity sample, silk.', variants: [
      { source: 'Expedition 51', claim: 'A lamp left on a table will hold them while you leave.', verdict: 'It has to be in somebody\'s hand. Expedition 51 found this out from the other side of the room.' },
      { source: 'Pencil note, Level 64', claim: 'There is only one.', verdict: 'There is only one at a time that you know about.' } ] }),
  ent('the_long_one', 'The Long One', 110, 'Black water with a line in it. The line is moving from left to right. Eleven photographs later it is still moving from left to right.',
    'It is smooth, it is as thick as a barrel, and it has no end that anyone has seen. A small pale light goes along with it, at about the height a person would hold one. In still black water it goes past your legs once, slowly, which is a courtesy. The second time it stops. Wading buys you some seconds that swimming does not, and standing on anything dry ends the matter. Do not kick at it. It does not follow onto rock, and it does not hurry between pools, because as far as we can tell it is already in the next one.',
    { threat: 5, weakness: 'None. Get out of the water and count your crew.', found: 'Bogs, sumps and black shallows, on Levels 72 and 405.', variants: [
      { source: 'Survey, Level 72', claim: 'It can be measured by timing how long it takes to pass.', verdict: 'The surveyor stopped the watch at forty minutes.' } ] }),
  ent('hush', 'The Hush', 90, 'A shape at the edge of a lake, darker than the lake. There is one hand in it that belongs to something else. The microphone was running and recorded nothing whatever.',
    'A black, soft mass that comes up out of Level 88\'s water and goes wherever the noise is. It has no eyes and pays no attention to lamps. It hears a run at the far side of the trees, a dropped tin at half that, and a crouched step almost never. You will not hear it, and what you notice is that you have stopped hearing anything else. If the forest goes flat and your own breathing drops out, stand where you are. A thrown bottle or a noisemaker will send it the wrong way for long enough to matter.',
    { threat: 4, weakness: 'Quiet. Fire, salt and chlorine, all of which are loud.', found: 'Level 88, within earshot of the lake.', drops: 'Entity sample, jelly.', variants: [
      { source: 'Bell-ringer\'s book, Level 88', claim: 'It took the sound out of the bell and then it took the bell.', verdict: 'The frame is still there. The bells we have found were wrapped by people, very carefully.' },
      { source: 'Field Medic Oduya', claim: 'Survivors lose their voices.', verdict: 'For days or for months. They all describe it as a relief, in writing.' } ] }),
  ent('warder', 'Warder', 80, 'A tall back in the remains of a uniform, at the end of a row of cells. It is counting on its fingers. The photographer wrote that this was the last picture before it reached them.',
    'Walks the landings of Level 448 in what is left of a uniform issued to somebody smaller. It checks each cell and goes on to the next, and people have stood flat against the bars and been passed at arm\'s length. What it will not have is being looked at. A glance is allowed. After a second and a half it stops counting and turns round, and it does not go back to counting until the number is right again. Look at the floor, look at the wall, look at its shadow if you must know where it is. Mirrors and viewfinders count as looking.',
    { threat: 4, weakness: 'Lower your eyes and let it pass. Spray, fire, or a door, if it has already turned.', found: 'Level 448, on the landings.', drops: 'Brass, entity sample, now and then the baton.', variants: [
      { source: 'Scratched on a cell wall, Level 448', claim: 'He is short by one.', verdict: 'Every crew that has read this out loud has then counted itself.' } ] }),
  ent('groand', 'Groand', 55, 'Six low shapes on a slope of ice, all facing the camera. The ice under them has been chewed.',
    'A heavy, low animal about the size of a dog, thick in the hide and ragged along the spine, with bones so dense that it leaves prints in ice. They den in the shelters of Level 456 in packs of six or so. One alone is a nuisance. But they have a call, and when one of them sees you the others all know where, wherever they happened to be, so the first one matters a great deal more than the other five. Stay out of its line of sight, or make very sure of it before it opens its mouth.',
    { threat: 3, weakness: 'Fire of any sort. A doorway, so that they have to come singly.', found: 'Level 456, asleep in the bunk rooms.', drops: 'Meat that keeps, entity sample.', variants: [
      { source: 'Expedition 52', claim: 'They float.', verdict: 'Everything on Level 456 floats from time to time. They have simply had more practice at it.' } ] }),
  ent('pruina', 'The Pruina', 130, 'A gap in the stars, wider than the flash could reach. Along its lower edge, in focus, a row of hooks.',
    'There is one left. It stands about three and a half metres, flies without much sound, and has hooked, drilling claws that it uses to sink shafts in the ice. It hunts over the methane lakes in the dark and it sees extremely well, which is its difficulty: a lamp shone straight at it at close range is more than it can stand, and it will back away for as long as you hold the beam on it. So do not run. Turn round, find it, and keep the light in its face while the rest of the crew gets under a roof. Somebody has to be last, and that person should have the good battery.',
    { threat: 5, weakness: 'A steady beam, held on it. Fire. A roof.', found: 'Level 456, above the open ice.', drops: 'Entity sample, silk.', variants: [
      { source: 'Shelter logbook, Level 456', claim: 'There used to be many. They used to sing.', verdict: 'It still does, at long intervals, and then waits.' } ] }),
  ent('rotted', 'Rotted', 75, 'Someone standing on a concrete plain, a long way off, with their head on one side and too much elbow. They are wearing what is left of one of our jackets.',
    'What a week on Level 463 makes of a person, or of anything else. The skin goes yellow and hard, the limbs disagree about their length, and nothing remains except being hungry. It has good eyes and uses them for one thing, which is movement. Stand still or go down on your heels and it looks across you as if you were another piece of the ground. Walk, and it has you from a very long way off, and it is quick over a short distance. They do not work together. They simply all see the same thing move. Do not call out names from the jackets.',
    { threat: 4, weakness: 'Keep still, or crouch. Fire, spray and heavy rounds.', found: 'Level 463, wherever there is a view.', drops: 'Cloth, entity sample, sometimes a wallet.', variants: [
      { source: 'Radio traffic, 1160 kHz', claim: 'There is someone here who will show you the way out.', verdict: 'Confirmed by four crews. They wear a white mask, they do not speak, and they will not wait for anyone who has been there longer than a week.' } ] }),
];
