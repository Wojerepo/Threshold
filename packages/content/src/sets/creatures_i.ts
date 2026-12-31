/** Creatures and their archive entries for level set I. */
import type { ArchiveDef, EntityDef } from '@threshold/shared';
const doc = (slug: string, needsVideo: boolean, alertsOnFlash: boolean, minQuality: number) => ({ archive: `archive.entity.${slug}`, needsVideo, alertsOnFlash, minQuality });
const SAMPLE = 'item.research.entity_sample';
export const ENTITIES_I: EntityDef[] = [
  { // 508: closes in from behind and waits out of the light. Stopped by being looked at
    id: 'entity.row_walker', name: 'Row Walker', threat: 3, hp: 110, speed: { patrol: 1.7, hunt: 3.9 }, damage: 22, attackRange: 1.8, attackCooldown: 1.5, radius: 0.4, height: 2.5,
    senses: { sight: 18, sound: 20 }, behavior: 'stalker', lightReaction: 'none', repelledBy: ['firesalt', 'greekfire', 'spray'], searchSeconds: 18,
    drops: [{ id: 'item.component.cloth', chance: 0.6, min: 1, max: 2 }, { id: 'item.component.seeds', chance: 0.8, min: 1, max: 4 }, { id: SAMPLE, chance: 0.4 }], doc: doc('row_walker', false, true, 0.45),
    look: { shape: 'humanoid', tint: 0x8a6c3c, scale: 1.28, like: 'entity.duller' }, voice: 'wind', habitat: ['floor.level_508'],
  },
  { // 532: goes to whoever is showing a light, through anything. In the dark it has nobody to belong to
    id: 'entity.courtyard_shadow', name: 'Courtyard Shadow', threat: 3, hp: 9999, speed: { patrol: 1.0, hunt: 2.7 }, damage: 18, attackRange: 1.3, attackCooldown: 2.4, radius: 0.4, height: 2.2,
    senses: { light: 22, sight: 3 }, behavior: 'mortisdoptera', lightReaction: 'attract', repelledBy: ['firesalt', 'greekfire'], searchSeconds: 6,
    doc: doc('courtyard_shadow', true, false, 0.4),
    look: { shape: 'wraith', tint: 0x0a0b0d, scale: 1.12, like: 'entity.duller' }, voice: 'silence', habitat: ['floor.level_532'],
  },
];
const ent = (slug: string, title: string, rp: number, partial: string, full: string, x: Partial<ArchiveDef>): ArchiveDef => ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${slug}`, rp, partial, full, ...x });
export const ARCHIVE_I: ArchiveDef[] = [
  ent('row_walker', 'Row Walker', 60, 'A gap in the corn, and in the gap a sack coat, straw-coloured, taller than the corn. The next frame is only the gap.',
    'It keeps one row over and walks when you walk, so that for the first ten minutes you will take it for an echo. It does not come through while you are facing it and it does not come close to a lamp that is lit. It has patience, though, and the corn has only two sides: turn your back, or let the battery die, and it steps through behind you. Look round often and look round together. If it is standing in the track ahead, keep your eyes on it and walk it backwards. It does give way. After two or three minutes of that it stops giving way, so know which direction the door is before you begin.',
    { threat: 3, weakness: 'Eyes on it. A lit lamp. Fire, in a place made of dry corn, with everything that implies.', found: 'One row over.', drops: 'Sacking, seed corn, a sample.', variants: [
      { source: 'Expedition 53', claim: 'It is an echo.', verdict: 'Echoes do not start first.' },
      { source: 'Note in a barn, Level 508', claim: 'Leave the lanterns burning and it stays where it is.', verdict: 'Confirmed by the crews who found the note. All four lanterns were out when they did.' } ] }),
  ent('courtyard_shadow', 'Courtyard Shadow', 70, 'A person-shaped patch of black on a black wall. It was photographed by torchlight. There was nobody between the torch and the wall.',
    'There are eleven of them and they come out when the sky does not. A Courtyard Shadow is not a body and cannot be hurt, and stone does not stop it. It drifts at a stroll until somebody in the court shows a light, and then it goes to that light, slower than a run and in a straight line, through pots, walls and people. Being passed through is cold and does harm, and lying down afterwards is how most of the pots were filled. Put your torch out and it loses you in a few seconds, because without a light there is nothing for it to be the shadow of. Then move, quietly, somewhere else. If two of you carry lamps, the nearer lamp has the trouble. The great pots keep them off nothing. Thrown fire salt does.',
    { threat: 3, weakness: 'Your own torch, switched off. Fire salt.', found: 'Wherever there is a light and a wall.', variants: [
      { source: 'Expedition 54', claim: 'You can outrun one.', verdict: 'Yes. You can outrun one.' },
      { source: 'Scratched on a pot, Level 532', claim: 'There are only ever eleven.', verdict: 'Consistent with every count so far. The crew that scratched it had ten people in it when it arrived.' } ] }),
];
