/** Creatures and their archive entries for level set G. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_G: EntityDef[] = [
  {
    id: 'entity.tall_tenant', name: 'The Tall Tenant', threat: 2, hp: 420, speed: { patrol: 1.0, hunt: 3.1 }, damage: 24, attackRange: 2.4, attackCooldown: 2.0, radius: 0.5, height: 3.2,
    senses: { sight: 18, sound: 12 }, behavior: 'faceling', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 6,
    drops: [{ id: 'item.food.candy_bar', chance: 1, min: 2, max: 4 }, { id: 'item.component.cloth', chance: 0.8, min: 1, max: 3 }, { id: SAMPLE, chance: 0.7 }], doc: doc('tall_tenant', false, false, 0.45),
    look: { shape: 'tall', tint: 0x17131a, scale: 1.75, like: 'entity.faceling' }, voice: 'silence', habitat: [],
  },
  {
    id: 'entity.outline', name: 'Outline', threat: 1, hp: 60, speed: { patrol: 1.4, hunt: 3.4 }, damage: 14, attackRange: 1.4, attackCooldown: 1.3, radius: 0.4, height: 1.8,
    senses: { sight: 16, sound: 8 }, behavior: 'faceling', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 5,
    drops: [{ id: 'item.component.electronics', chance: 0.6 }, { id: 'item.component.glass', chance: 0.6, min: 1, max: 2 }, { id: SAMPLE, chance: 0.2 }], doc: doc('outline', false, false, 0.45),
    look: { shape: 'humanoid', tint: 0x2ff0ff, scale: 1.02, glow: 0.7, lit: { k: 1, hollow: 0.8 }, like: 'entity.faceling' }, voice: 'click', habitat: [],
  },
  {
    id: 'entity.usher', name: 'Usher', threat: 3, hp: 130, speed: { patrol: 1.3, hunt: 3.7 }, damage: 24, attackRange: 1.7, attackCooldown: 1.5, radius: 0.45, height: 2.05,
    senses: { sound: 20, sight: 6 }, behavior: 'mangled', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 10,
    drops: [{ id: 'item.tool.flashlight', chance: 0.5 }, { id: 'item.component.cloth', chance: 0.6, min: 1, max: 2 }, { id: SAMPLE, chance: 0.4 }], doc: doc('usher', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0xb8202e, scale: 1.12, glow: 0.35, like: 'entity.faceling' }, voice: 'wind', habitat: [],
  },
  {
    id: 'entity.roof_runner', name: 'Runner', threat: 4, hp: 75, speed: { patrol: 2.4, hunt: 4.9 }, damage: 16, attackRange: 1.6, attackCooldown: 1.0, radius: 0.4, height: 1.9,
    senses: { sight: 26, sound: 18 }, behavior: 'faceling_hostile', lightReaction: 'none', repelledBy: ['spray', 'firesalt', 'greekfire'], searchSeconds: 14,
    drops: [{ id: 'item.component.cloth', chance: 0.5 }, { id: 'item.power.fuel_bottle', chance: 0.25 }, { id: SAMPLE, chance: 0.45 }], doc: doc('roof_runner', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0x0c0c10, scale: 1.05, like: 'entity.skin_stealer' }, voice: 'click', habitat: [],
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_G: ArchiveDef[] = [
  ent('tall_tenant', 'The Tall Tenant', 50, 'A pink doorway, and in it a black shape from the waist up. The waist is level with the handle.',
    'Three metres and a little, matt black, with nothing where the face goes. It lives in the pink house and it has guests. It comes to the door of whatever room you are in, ducks, and follows along behind with its arms folded up out of the way of the ornaments. It has never been seen to start anything. It does object to being struck, and it objects to that for some time. Crews report the fridge being fuller after it has left the kitchen. Eat, say thank you in case it can hear, and do not break the plates.',
    { threat: 2, weakness: 'It gives up quickly. It is also in its own home, so consider leaving.', found: 'One room behind you.', drops: 'Sweets, cloth, a sample.', variants: [
      { source: 'Expedition 47', claim: 'It likes to be given things.', verdict: 'It accepted a plush rabbit and stood with it for forty minutes. The crew slept very well and woke up closer to the door.' },
      { source: 'Field Medic Oduya', claim: 'It has no hands.', verdict: 'Correct. The buttons on the cooker are therefore a separate question.' } ] }),
  ent('outline', 'Outline', 45, 'A person drawn in turquoise light. The background shows through wherever the drawing was not finished.',
    'A figure made of the same bright lines as the ground it walks on, with very little inside. Outlines stroll the strip, stand in front of shop windows and look at the sun, which is what everybody does here. One may walk with you for a street or two. They cast light instead of blocking it, so a crew with an outline in tow can put its torches away. Struck, they come apart at the corners and take it personally first. It is not known who they are outlines of.',
    { threat: 1, weakness: 'Fragile. Any weapon will do, and none is needed.', found: 'Facing north.', drops: 'Electronics, glass.', variants: [
      { source: 'Expedition 49', claim: 'If you stand still long enough one will trace you.', verdict: 'There is a fifth outline in the group photograph. It has the camera strap.' } ] }),
  ent('usher', 'Usher', 65, 'A red jacket at the end of the row. A small light, held low, pointing at the photographer\'s shoes.',
    'Works the aisles of the multiplex in a red jacket and carries its own light, which it keeps on the floor. It does not mind torches and barely sees past the row in front. What it minds is noise. Talking, running, a dropped tin or a door will bring it from two screens away at a brisk professional walk, and it has one way of dealing with patrons. Crouch, keep still, let the film be louder than you are. It checks the last place it heard, waits ten seconds with great patience, and goes back to its post by the curtain.',
    { threat: 3, weakness: 'Silence. A noise thrown into the next auditorium. Fire, though you will miss the ending.', found: 'By the curtain on the left.', drops: 'A torch, a scrap of red cloth.', variants: [
      { source: 'Man living in Screen 9', claim: 'Show it a ticket and it leaves you alone.', verdict: 'It tore the ticket in half and gave half back. Then it looked at the other member of the crew.' },
      { source: 'Expedition 51', claim: 'It cannot follow during the film.', verdict: 'There is no point at which it is not during the film.' } ] }),
  ent('roof_runner', 'Runner', 70, 'Five of them on the next roof, black against the haze, all leaning the same way. The next frame is the inside of a coat.',
    'Matt black, shaped like a person and coated in something between oil and sweat that it leaves on everything it touches. Runners live on the roofs of one city and hunt in fives and sixes. Each is thin and goes down quickly. That is not how they work. One comes at the front, and while you deal with it the others arrive from the side that has the edge on it. They do not climb well and they do not like a doorway, so put your back against a stairhead and let them come one at a time. Black handprints mean a route. Do not camp on a route.',
    { threat: 4, weakness: 'Frail alone. Doorways, corners, and anything with a wide swing.', found: 'Between you and the stairs.', drops: 'Cloth, grease that burns, a sample.', variants: [
      { source: 'Expedition 52', claim: 'They are racing each other.', verdict: 'Possibly. We have been unable to establish where the finish is.' },
      { source: 'Graffiti, Level 208', claim: 'If you run with them they accept you.', verdict: 'For eleven roofs. The twelfth roof was the point of the exercise.' } ] }),
];
