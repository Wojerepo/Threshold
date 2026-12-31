import { SET_ARCHIVE } from './sets/index.ts';
import type { ArchiveDef, EntityDef, FloorDef, ItemDef, PropKind, RoomModuleDef } from '@threshold/shared';
import { PROPS } from '@threshold/shared';

type X = Partial<Pick<ArchiveDef, 'weakness' | 'found' | 'drops' | 'threat' | 'variants'>>;
const ent = (slug: string, title: string, subject: string, rp: number, partial: string, full: string, x: X): ArchiveDef =>
  ({ id: `archive.entity.${slug}`, category: 'entity', title, subject: `entity.${subject}`, rp, partial, full, ...x });

export const ENTITY_ARCHIVE: ArchiveDef[] = [
  ent('smiler', 'Smiler', 'smiler', 60, 'Two eyes and a row of teeth at head height, lit from nowhere. The rest of the frame is black. The exposure is fine.',
    'Lives in darkness and is only ever seen as a grin. It will not hold its ground in strong light: put a beam on the teeth and it backs off and looks for another way round. It knows what lights are for, and breaks fixtures when it is given time, so a lit room is a delay and not a shelter. It is nearly as fast as a sprint. Do not run into the dark to get away from it. Hold the beam on it for a few seconds and it gives up and goes elsewhere. Carry a spare battery. One grin usually means someone is not checking behind them.',
    { threat: 4, weakness: 'Bright light, spray, and any kind of fire. A welding torch hurts it badly.', found: 'Wherever the lights have failed.', drops: 'Entity sample, sometimes.', variants: [
      { source: 'Expedition 12', claim: 'Smilers cannot enter a lit room.', verdict: 'False. They will not enter the light. They are quite able to remove it.' },
      { source: 'Graffiti, Level 6', claim: 'If you smile back it lets you go.', verdict: 'Unverified. The author signed only the first half of a name.' } ] }),
  ent('deathmoth', 'Deathmoth', 'deathmoth_male', 50, 'A moth the size of a dog, or a dog-sized gap in the wallpaper with wings. Two sizes have been reported. The reports disagree about manners.',
    'Two animals to one name. Males are small, drab and harmless unless struck; they drift towards lamps and will happily circle yours for the length of a corridor. Females are twice the size and hunt. She keeps to the dark, motionless, and comes off the wall when something moves within earshot. Hold a light on her at close range and she backs away from it. A male around your flashlight costs nothing. A male around your flashlight that suddenly leaves means she is close. Both carry jelly, and she carries more.',
    { threat: 3, weakness: 'Weighted nets, fire and chlorine for both. Females will not cross into strong light.', found: 'High on walls and pipework.', drops: 'Moth jelly, entity sample.', variants: [
      { source: 'Trader, name withheld', claim: 'Only females have jelly.', verdict: 'Our crews have recovered it from males. In smaller amounts, and with some guilt.' },
      { source: 'Field Medic Oduya', claim: 'Turn off your light and she loses you.', verdict: 'Dangerous. The dark is where she is confident.' } ] }),
  ent('mortisdoptera', 'Mortisdoptera', 'mortisdoptera', 50, 'The cave ceiling moved. The flash went off, and then the ceiling moved a great deal.',
    'Cave moths, individually small, never individual. The swarm is close to blind and navigates by light, and in a cave the brightest thing is you. It can pick up a flashlight across a large cavern. Each bite is minor, they come quickly, and the venom slows you into the next one. Switch off, step sideways, and let it investigate where you were. A lit lantern left on a rock will hold a swarm for as long as the fuel does. Unlike most things in this book, darkness is the safe option.',
    { threat: 3, weakness: 'Darkness. Also nets, chlorine and fire.', found: 'Roosting in recesses in the rock.', drops: 'Entity sample.', variants: [
      { source: 'Expedition 30', claim: 'Flares drive them off.', verdict: 'Half right. Standing in the fire keeps them away. Throwing it far keeps you away, which is better.' } ] }),
  ent('troglosidae', 'Troglosidae', 'troglosidae', 60, 'Webbing across a passage. Eight long lines in the photograph that are not webbing.',
    'An ambush spider as wide as a car door. It waits by its web and feels for you through the ground, so it does not care about your light and barely uses its eyes. Running nearby wakes it. Crossing a web wakes it at once. Crouch and go slowly, keep off the silk, and you can pass within a few metres. If it commits it is fast for a short way, then loses interest and goes home. The venom thickens the blood. Fight it only with reach, and only if you want the legs.',
    { threat: 4, weakness: 'Fire. Reach weapons and cleavers. It gives up a chase early.', found: 'Narrow places with web.', drops: 'Legs (edible when cooked), cave silk, entity sample.' }),
  ent('clump', 'Clump', 'clump', 50, 'A vent cover on the floor, bent outwards. Several hands, none of them a pair.',
    'A knot of arms and legs that has worked out ventilation. It sits inside ducts and grabs whatever walks past within about two metres, then drags. An intact vent cover is safe for now; a missing one is a mouth. Being careful does not help much if you walk past the hole, so cross vented rooms down the middle. It will not come out after you. Three steps back and you are out of reach, which is a good distance from which to throw things.',
    { threat: 3, weakness: 'Blades and flame. It does not leave its vent.', found: 'Ducts and pipe spaces.', drops: 'Entity sample, cloth, now and then a ring.' }),
  ent('duller', 'Duller', 'duller', 45, 'A grey person with the detail left out. Two of the crew could see it. One could not, and was in a very good mood.',
    'Dullers come for people who are already fading. They gather around anyone whose nerve has gone and drift closer at walking pace, doing some harm by the blow and more by standing close, which wears you down further. Walls do not stop them. A steady flashlight beam slows them to a crawl. The real defence is upstream: almond water, a hot meal, company, light. If your crewmate keeps pointing at an empty corner, do not argue. Give them something to drink and walk them out.',
    { threat: 2, weakness: 'A held flashlight beam, and good morale.', found: 'Near the exhausted.', drops: 'Entity sample.', variants: [
      { source: 'Patient interview 4', claim: 'They are what we become.', verdict: 'No evidence either way. We have asked the patient to stop saying it at dinner.' } ] }),
  ent('hound', 'Hound', 'hound', 60, 'Four limbs, too much hair, running on what are clearly hands. The frame is blurred because the photographer was leaving.',
    'Hunts by ear and hears a dropped tin two rooms off. Light also draws it. It outruns a sprint, so distance is not a plan. Two things work. The first is silence: crouch, stay still, and throw something noisy the other way. The second is nerve. Face it, look straight at it, and it stops dead. Hold that for about seven seconds and it loses interest and wanders off. Look away early and it comes. If it is close enough to touch you it will bite anyway, so start the staring sooner.',
    { threat: 4, weakness: 'Eye contact. Noise thrown elsewhere. Fire salt at its feet.', found: 'Anywhere with corridors long enough to enjoy.', drops: 'Entity sample, meat of a sort.', variants: [
      { source: 'Expedition 7', claim: 'Playing dead works.', verdict: 'Holding still and quiet works. It can still smell you up close, so do not do it at its feet.' },
      { source: 'Expedition 9', claim: 'Eye contact provokes it.', verdict: 'Reported by a crew who looked, then ran. The second part is what provoked it.' } ] }),
  ent('faceling', 'Faceling', 'faceling', 45, 'A figure in ordinary clothes, facing the camera. It should have been a good portrait.',
    'People-shaped, without faces, going about errands that never finish. Most are neutral. They will share a corridor with you and expect the same courtesy. A minority are not: those tend to be bloodied, stand apart from the others, and hold something sharp. The hostile kind responds to attention. A glance is fine. Look for two seconds, or fire a flash, and it takes that as an invitation. It is slower than your sprint. Neutral ones turn hostile if struck, and they do not get over it.',
    { threat: 3, weakness: 'Ordinary weapons. Look away from the hostile ones and they often lose the thread.', found: 'Places built for people.', drops: 'Cloth, entity sample, sometimes the knife.', variants: [
      { source: 'Outpost gossip', claim: 'They cannot see you. No eyes.', verdict: 'They see about as well as we do. Nobody can explain it and they have declined to.' } ] }),
  ent('skin_stealer', 'Skin-Stealer', 'skin_stealer', 80, 'A photograph of your own crew. Count them.',
    'Wears people. It approaches in the shape of somebody who belongs there, calling to you in short friendly phrases, and moves closer whenever you are not looking. At arm\'s length it strikes and takes something you were carrying. The disguise is good and the paperwork is not: show your ID and ask for its own, and it has none. That exposes it, and leaves it off balance for about a second. Use the second. Hitting it also settles the question, but be sure. Count heads after every door.',
    { threat: 4, weakness: 'Being counted. Batons, spray and fire once it is in the open.', found: 'Wherever crews get separated.', drops: 'Entity sample, cloth, someone\'s notes.', variants: [
      { source: 'Expedition 21', claim: 'It cannot use a radio.', verdict: 'It can. It has nothing to say, but it will press the button.' },
      { source: 'Expedition 22', claim: 'It cannot talk.', verdict: 'Expedition 22 returned with one more member than it left with. We no longer cite Expedition 22.' } ] }),
  ent('partygoer', 'Partygoer', 'partygoer', 90, 'Yellow, tall, delighted. A balloon string leads out of frame. =)',
    'Partygoers hunt in groups and are extremely pleased to see you. They hear nearly as well as hounds, run faster than you do and call one another over, so the first is never the problem. Balloons, bunting and laughter in an empty room mean turn around now. They cannot resist a party in progress: set down a lit cake and every one within range will gather for it. That buys about twenty-five seconds. Use it to leave, quietly. Do not accept anything they are holding.',
    { threat: 5, weakness: 'Party cake. Greek fire when they bunch around it.', found: 'Anywhere decorated.', drops: 'Party cake, entity sample.', variants: [
      { source: 'Note, unsigned', claim: 'They are friendly if you join in! =)', verdict: 'Discard any document containing that symbol.' } ] }),
  ent('neighborhood_watch', 'Neighborhood Watch', 'neighborhood_watch', 100, 'A streetlight, then a second streetlight that was not on the map. The second one bent down.',
    'Several metres of thin dark figure, patrolling the outskirts of the suburbs. Nothing we carry has hurt it. It is drawn to signals: camcorders, scanners, and radios left on. It feels them from streets away and walks towards them. Switch everything off before the houses thin out, use a stills camera if you must, and it also notices anyone walking upright in the open, so crouch or stand still until it has passed. With no signal and no movement it looks straight past you.',
    { threat: 5, weakness: 'None. Go dark, crouch, keep still.', found: 'The edges of the map.' }),
  ent('the_thing_on_level_7', 'The Thing on Level 7', 'the_thing_on_level_7', 120, 'Forty seconds of dark water. Something passes. It takes all forty.',
    'Nobody has seen either end of it. It lives in the flooded levels and passes under, beside and sometimes above, since gravity there is negotiable. It only concerns itself with people standing in the water. You get one warning: a dim light, approaching slowly. You have a few seconds from then. Get out of anything deeper than your shins, onto dry floor, and it loses track of you. It cannot be fought, stunned or outswum. It is not angry with you. It is only very large and going where the sound was. Scraps of it wash up, and keep badly.',
    { threat: 5, weakness: 'Dry floor. It cannot follow you there.', found: 'Open water.', variants: [
      { source: 'Galley notes', claim: 'Cook the flesh thoroughly.', verdict: 'Do not. Heat wakes the parasites. Raw and fresh is unpleasant and correct.' } ] }),
  ent('mangled', 'The Mangled', 'mangled', 70, 'A person assembled from memory by someone in a hurry. It was walking. It should not have been.',
    'Broken in several places and untroubled by it. The Mangled walks slowly, hears well, and takes an extraordinary amount of punishment. It hits harder than anything else its size. It is also the slowest hunter of the large ones, and a sprint will open real distance. Shut doors, change direction out of sight, and stay quiet until it finishes searching, which takes a while. A noisemaker thrown early will hold it. Do not be cornered. Spray barely slows it. Fire works, as it usually does.',
    { threat: 4, weakness: 'Slow. Fire salt and greek fire; spray has little effect.', found: 'Houses and buildings with the doors left open.', drops: 'Entity samples, scrap metal it had not noticed.' }),
  ent('observer', 'Observer', 'observer', 45, 'An upstairs window with an eye in it. Not looking out of it. In it.',
    'It watches. It has excellent range and very little interest in violence. The harm is in looking back: your nerve drains for as long as you meet its eye, and stops when you turn away. Take one good picture and face the other way. It cannot be killed. Walk up to it and it is simply no longer there. If it is watching somewhere you are not, consider what is standing there.',
    { threat: 2, weakness: 'Being ignored, or being approached.', found: 'High places with a view.' }),
  ent('window', 'Window', 'window', 50, 'A window with daylight behind it. The wall it is set in is four metres underground.',
    'A window where no window could be, showing whatever you miss most: weather, a street, someone waving. It never moves. It works by being approached, and even gazing at it from nearby eats at your nerve. Within arm\'s reach the glass stops being glass. The view is the tell, because it is always slightly too good, and it follows you as you pass. Film it from across the room. If a crewmate drifts towards one, take their arm. A thrown object or a pole will break it safely, and it is worth breaking.',
    { threat: 3, weakness: 'Distance. Fragile once you stop admiring it.', found: 'Interior walls, and houses that already had enough windows.', drops: 'Glass, entity sample.' }),
  ent('false_puddle', 'False Puddle', 'false_puddle', 60, 'A puddle under a pipe that is not dripping.',
    'A pit with a skin of water over it and teeth under that. It cannot move and does not need to: concrete floors with puddles are not where people look down. Tells: no ripples when something drips nearby, no reflection of the light above, and it is always on the shortest line between two doors. Walk around every puddle you cannot explain. If it catches you it takes the breath out of you along with the blood, so do not expect to sprint away. Step back out of reach first, then hit it with something long.',
    { threat: 3, weakness: 'It cannot follow you. Fire and chlorine clear it.', found: 'On the direct route.', drops: 'Entity sample, and the metal parts of earlier visitors.' }),
  ent('stalker', 'Stalker', 'stalker', 70, 'The same dark shape at the end of the corridor in nine photographs of nine corridors.',
    'It picks a crew and keeps to the edge of what they can see. While somebody is looking at it, it does not move. While your light is on it only follows, a few metres back. When the light goes out, or you let it get within reach, it stops following and hunts. Its patience also runs out after two or three minutes, light or no light, so do not adopt it. Keep a lamp lit, have the last person walk backwards, and leave the area. It searches longer than anything else on file.',
    { threat: 4, weakness: 'Being watched. A light that stays on.', found: 'Corridors with a long view.', drops: 'Entity sample, copper wire.' }),
];

const anom = (slug: string, title: string, rp: number, partial: string, full: string, x: X = {}): ArchiveDef =>
  ({ id: `archive.anomaly.${slug}`, category: 'anomaly', title, subject: `phenomenon.${slug}`, rp, partial, full, ...x });
export const ANOMALY_ARCHIVE: ArchiveDef[] = [
  anom('asymmetric_door', 'The Asymmetric Door', 35, 'The corridor behind this door is longer than the building it is in.', 'A doorway whose two sides do not agree about how far apart they are. It leads back where you came from, every time, but the distance is not conserved and neither is direction. Four left turns need not be a square. Mark each door on both faces, and trust the marks over your memory of the corridor.'),
  anom('rearrangement', 'Rearrangement', 35, 'The corridor was on the left. It has been on the right for some time, apparently.', 'Each time the threshold opens, the rooms behind it have been dealt again. While it stands open they hold still, so a trail laid on the way in is good on the way out. Close the door and every map you drew is a drawing of somewhere else. If the door goes with you inside, nothing holds them at all.'),
  anom('threshold', 'The Threshold', 40, 'A door frame with your base on the other side of it. It ticks.', 'Every expedition gets one door. Come and go through it as you like; the console at home closes it. Leave it open too long and it seals by itself. The lights change first, then the sound, then whatever lives on the floor is told where you are. Nothing left on the wrong side comes back by itself. The frame can be made to honour a sealed agreement once, using a relay, and the people who worked out how left us eleven pages and no address.'),
  anom('phenomenon_15', 'Phenomenon 15', 40, 'You entered together. You are certain that you entered together.', 'On Level 0 crews are separated without anyone taking a wrong turn. Each person sees an empty floor. Radios carry only static, and footsteps nearby may well be your friend, one version of the room over. Shouting does not help. Walk to the threshold and wait there, because the door is the one place everybody shares.', { variants: [{ source: 'Expedition 3', claim: 'Holding hands prevents it.', verdict: 'Expedition 3 reports that it was still holding a hand. We advise against this method.' }] }),
  anom('dead_light', 'Dead Light', 25, 'A lit fixture. The floor beneath it is dark.', 'A lamp that is plainly on and illuminates nothing. The dark below behaves as ordinary darkness, and creatures that prefer darkness treat it accordingly. Test a lit room with your hand: if it casts no shadow, you are not in the light.'),
  anom('looping_hall', 'Looping Hall', 30, 'The same stain on the carpet, eleven times.', 'A corridor whose far end is its near end. Walking on will not get you out, though people have kept at it admirably. Turn round and go back through the door you came in by. If you leave an object on the floor and then see it ahead of you, that is your answer, and also your object.'),
  anom('stairs_nowhere', 'Stairs to Nowhere', 25, 'Fourteen steps up to a ceiling.', 'A complete staircase, well built, with a worn handrail and no destination. Nothing happens at the top. The wear suggests that a great many people have gone up to check.'),
  anom('static_tear', 'Static Tear', 35, 'A vertical strip of television snow with no television.', 'A rip in the room, about door height, showing noise. Electronics misbehave close by, and people feel it in their teeth. Things pushed through do not come back and are not heard to land. Photograph it from a few metres off. It is brighter in the pictures.'),
  anom('wrong_clock', 'The Wrong Clock', 25, 'A clock running backwards. Yours agrees with it for a moment.', 'Clocks here keep somebody else\'s time. Some run backwards, some skip an hour each time you look. None affects how long your threshold stays open, which is measured by the door and by nothing else. Do not plan a return by a wall clock. This has been learned individually, several times.'),
  anom('orb', 'The Orb', 35, 'A ball of light at chest height, perfectly still. It is in a different place in the second photograph.', 'A hovering light, silent, neither warm nor cold. It does not react to voices, tools or gifts. Watchers report calm, then the sense of having been counted. It has never harmed anyone. Everyone who has filmed it for longer than a minute has asked to go back.'),
  anom('door_nowhere', 'Freestanding Door', 25, 'A door and its frame in the middle of the floor. Both sides are the front.', 'It opens onto the rest of the same room. The handle is warm, as though someone let go of it just before you arrived. Walk round it instead of through it. No harm has been recorded, but one crew that used it for a joke now disagrees about who went first.'),
  anom('ringing_booth', 'The Ringing Booth', 30, 'A telephone box with no cable. The phone had just stopped ringing.', 'It rings when it is passed, never when it is watched. Answered, it gives breathing, then a room you recognise, then your own voice asking who is there. The conversation will take place eventually from the other end. Keep your side of it short.'),
  anom('false_shore', 'View From the Porthole', 30, 'A porthole. Behind it, open water, and a light a long way down.', 'Portholes on the flooded levels look out on more ocean than the building has room for. The light beneath is steady and does not get closer. Now and then it goes out for a while, from left to right, as though something wide were passing in front.'),
];

/** Resource dossiers: what the scanner adds to a common find. rp stays small, it is meant to add up. */
const res = (itemId: string, rp: number, partial: string, full: string, found?: string): [string, number, string, string, string?] => [itemId, rp, partial, full, found];
const RESOURCES = [
  res('item.food.canned_beans', 4, 'Tinned food. Factory address illegible.', 'Safe. Batch numbers count downwards from tin to tin, and nobody has yet found number one. Barely ages in any storage.', 'Kitchens, crates, lockers.'),
  res('item.food.crackers', 4, 'Dry biscuit. Reads as biscuit.', 'Never spoils and weighs almost nothing. Costs a little water to eat, so count it against your bottle.', 'Vending machines, desks.'),
  res('item.food.mre', 6, 'Military-style ration, unlisted supplier.', 'Most of a day\'s food in one pouch. M.E.G. packs them for return trips, and so should you.', 'M.E.G. crates.'),
  res('item.food.mushroom', 5, 'Fungus. Light source unclear.', 'Mildly hallucinogenic raw. Heat destroys the compound completely and leaves a decent side dish.', 'Level 8.'),
  res('item.food.thing_flesh', 6, 'Muscle tissue. The sample is too large to have a direction.', 'Rich in protein and in dormant parasites that wake at cooking temperature. Raw is the safer choice. Freeze it at once or lose it.', 'Level 7.'),
  res('item.food.spider_leg', 5, 'Arthropod limb. Scale assumed to be an error; it was not.', 'Edible once steamed through. The venom breaks down in heat. Sweet, dense, hard to discuss.', 'Troglosidae, Level 8.'),
  res('item.food.window_pie', 6, 'Baked good. Core temperature constant.', 'Does not cool, spoil or run out of steam. Filling but unsettling. The missing slice has never been located.', 'Level 9.'),
  res('item.food.royal_ration', 6, 'Preserved meal, crest unidentified.', 'Better than anything else in a tin. The crest matches no house on record. Restores a little of everything.', 'Hotel dressers, deep caches.'),
  res('item.water.clean_bottle', 4, 'Water. Only water.', 'Sealed, sterile, and more useful than money. A run uses most of two bottles per person.', 'Everywhere, never enough.'),
  res('item.water.dirty_bottle', 4, 'Water, and passengers.', 'About a coin toss on making you ill. Boiling, tablets and pumps all fix it. Illness mostly costs you more water, which is the joke.', 'Pipes, pools, sinks.'),
  res('item.water.almond', 6, 'Sweetened water with an unknown active fraction.', 'Restores nerve as well as thirst, and keeps dullers uninterested. The best single thing to have on the way back.', 'Vending machines, outposts.'),
  res('item.water.cashew', 6, 'Nearly identical to almond water. Nearly.', 'Severely toxic. The bottles are the same and only the label differs. Read labels aloud, in pairs.', 'Mixed in with the good ones.'),
  res('item.component.jelly', 6, 'Insect secretion. Pleasant smell.', 'Edible, calming, and good on wounds. Can be worked into a salve that outperforms anything in a first aid kit.', 'Deathmoths and their nests.'),
  res('item.component.silk', 5, 'Protein fibre, extremely strong.', 'Makes excellent dressings. Also one of the few materials that survives a threshold relay firing.', 'Web nests, Level 8.'),
  res('item.component.electronics', 4, 'Circuit boards. No manufacturer.', 'Functional, and compatible with parts they should not be compatible with. Base of most advanced crafting.', 'Offices, dead radios.'),
  res('item.component.salt', 4, 'Sodium chloride. Mostly.', 'Needed for fire salt and spray. Lines of it are sometimes found across doorways, always scuffed from inside.', 'Kitchens, barrels.'),
  res('item.power.fuel_can', 4, 'Hydrocarbon fuel. Octane varies by observer.', 'Ten units, which is ten minutes of generator. Heavy enough to plan a trip around.', 'Garages, tool stores.'),
  res('item.power.fuel_cell', 6, 'Sealed cylinder, M.E.G. markings.', 'Twenty units for less weight than half a can. Two of them are needed for a relay. Think before you pour.', 'M.E.G. crates.'),
  res('item.tech.fire_salt', 5, 'Crystalline. Warm.', 'Ignites on impact with a sheet of light and heat. Turns back almost everything with a body, for a few seconds. Use them to leave.', 'M.E.G. crates, or your own bench.'),
  res('item.tech.greek_fire', 6, 'Sealed pot. Do not scan again.', 'Burns on any surface, including water, for long enough to close a corridor. It has no friends, so check who is behind you.', 'Rare, deep.'),
  res('item.tech.party_cake', 6, 'Sponge, icing, wax. The candles do not consume oxygen.', 'Partygoers gather round it and forget you. Edible in theory. No volunteer has come back with a second opinion.', 'Decorated rooms.'),
  res('item.weapon.kalthoff', 6, 'Repeating flintlock, seventeenth-century pattern, recent wear.', 'Stops nearly anything and tells the whole floor. Ammunition cannot be made or bought. Every shot is one fewer in the world.', 'Hotel and city, very rarely.'),
  res('item.weapon.glitched_pipe', 6, 'Steel pipe. Length returns two values.', 'Occupies slightly more than one place. Hits hard and unpredictably. Do not store it next to anything you like.', 'Deep zones.'),
  res('item.weapon.null_blade', 6, 'No object detected.', 'A blade by outline only. It makes no sound in use. The scanner lists its material as "no".', 'Deep zones, unlit.'),
  res('item.research.anomalous_shard', 6, 'Fragment. Shadow does not match.', 'Broken off a place that had been changed. Two will hold a relay steady. More than two in one bag start to agree with each other.', 'Deep zones.'),
  res('item.research.water_sample', 5, 'Water, layered.', 'Layers separate by where the water has been, not by weight. Useful to the lab, not to drink.', 'Flooded floors.'),
  res('item.tool.beacon', 5, 'Emitter. Purpose: insistence.', 'Carries the signal of the threshold six rooms beyond where it stands, provided the signal reaches it at all. A chain of them, or of the smaller extenders, will take a compass as deep as you dare.', 'M.E.G. crates, or your own bench.'),
];

export const resourceArchive = (items: ItemDef[]): ArchiveDef[] => {
  const names = new Map(items.map(i => [i.id, i.name]));
  return RESOURCES.map(([itemId, rp, partial, full, found]) => ({
    id: `archive.resource.${itemId.replace(/^item\./, '')}`, category: 'resource', title: names.get(itemId) ?? itemId, subject: itemId, rp, partial, full, ...(found ? { found } : {}),
  }));
};

/** Room entries written by hand win over generated ones. Keyed by archive id. */
export const ROOM_ARCHIVE_OVERRIDES: Record<string, Partial<Pick<ArchiveDef, 'title' | 'partial' | 'full' | 'rp'>>> = {
  'archive.room.arms_cage': { title: 'Rifle Store', partial: 'A locked cage of rifles in a place that has never had a war.', full: 'Every rifle is signed for in the same hand, one line each, dated the same day. The number of names is one more than the number of rifles. No unit, no flag, no country.', rp: 16 },
  'archive.room.quartermaster': { title: 'Quartermaster', partial: 'Uniforms, folded, on shelves.', full: 'Every size there is, and two there are not. The counter has a bell. The ledger ends halfway down a page with the words "issued to myself".', rp: 16 },
  'archive.room.checkpoint': { title: 'Checkpoint', partial: 'Sandbags and wire across a room with one way in and one way out.', full: 'Whoever held this was facing both ways. The log lists everything that asked to pass. Most of the entries are the same person.', rp: 17 },
  'archive.room.billet': { title: 'Billet', partial: 'Army cots, made up and never slept in.', full: 'The blankets are squared off and the stove is laid. A duty roster gives four names for tonight. It has given the same four for as long as anyone has been filming.', rp: 16 },
  'archive.room.dump': { title: 'Ammunition Point', partial: 'Boxes of cartridges under a net, indoors.', full: 'The net is to hide it from above. There is nothing above but the ceiling, and somebody has drawn an eye on the ceiling.', rp: 17 },
};

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const pick = <T>(xs: readonly T[], seed: string): T => xs[hash(seed) % xs.length]!;
const list = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
const CONTAINER_WORDS: Record<string, string> = {
  desk: 'desks', cabinet: 'cabinets', locker: 'lockers', crate: 'crates', vending: 'a vending machine', fridge: 'a refrigerator', toolbox: 'toolboxes', medkit: 'medical supplies',
  suitcase: 'abandoned luggage', barrel: 'barrels', corpse: 'somebody who no longer needs their things', nest: 'a nest', car: 'parked cars', meg: 'a M.E.G. crate', dresser: 'dressers', kitchen: 'kitchen counters',
  poolbin: 'pool bins', mailbox: 'mailboxes',
};
const LANDMARKS: Partial<Record<PropKind, string>> = {
  piano: 'a piano', boiler: 'a boiler', forklift: 'a forklift', pool_slide: 'a slide', reception_desk: 'a reception desk', bus_stop: 'a bus stop', phone_booth: 'a phone booth', stairs_nowhere: 'stairs that lead nowhere',
  door_nowhere: 'a freestanding door', anomaly_orb: 'a floating light', anomaly_tear: 'a strip of static in the air', anomaly_clock: 'a clock that disagrees with yours', bulkhead: 'a bulkhead', crystal: 'crystals',
  mushroom_glow: 'glowing mushrooms', meg_banner: 'a M.E.G. banner', campfire: 'a burnt-out campfire', party_table: 'a table laid for a party', balloons: 'balloons', car: 'parked cars', copier: 'a photocopier',
  machine_block: 'a block of machinery', tile_column: 'tiled columns', dead_tree: 'a dead tree', house_front: 'a house front', water_cooler: 'a water cooler', electrical_panel: 'a live electrical panel',
};

/** Compose a room dossier from its floor and module data. */
export function describeRoom(floor: FloorDef, m: RoomModuleDef): Pick<ArchiveDef, 'title' | 'partial' | 'full'> {
  const f = m.features ?? {}, area = m.w * m.d;
  const size = f.narrow || Math.min(m.w, m.d) < 4 ? 'narrow' : area > 220 ? 'very large' : area > 110 ? 'large' : area > 45 ? 'mid-sized' : 'small';
  const kinds = [...new Set(m.props.map(p => p.kind))];
  const landmarks = [...new Set(kinds.flatMap(k => LANDMARKS[k] ?? []))].slice(0, 3);
  const loot = [...new Set(kinds.flatMap(k => CONTAINER_WORDS[(PROPS[k] as { loot?: string }).loot ?? ''] ?? []))].slice(0, 3);
  const hides = kinds.some(k => (PROPS[k] as { hide?: boolean }).hide);
  const hazards = [
    f.water && (f.water.depth > 1.3 ? 'the water is deep enough to drown in' : 'standing water makes every step audible'),
    f.water?.current && 'there is a current',
    f.vents?.length && 'the vents are large enough for something to use',
    f.webs?.length && 'there is webbing across part of it',
    f.dark && 'none of the lights work',
    f.steam && 'steam hides the far side',
    (f.fog ?? 0) > 0.4 && 'fog shortens every sightline',
    f.boundary && 'it borders the edge of the floor, where electronics are best left off',
  ].filter((x): x is string => typeof x === 'string').slice(0, 3);
  const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
  const partial = pick([
    `Partial frame, ${floor.name}. A ${size} space, ${m.doors.length} ways out. Get more of it in shot.`,
    `One corner of a ${size} room on ${floor.name}. The rest is thumb.`,
    `${floor.name}, a ${size} room. Out of focus, though in fairness so was the room.`,
  ], m.id);
  const parts = [`A ${size} ${f.outdoor ? 'open area' : 'room'} on ${floor.name}, roughly ${Math.round(m.w)} by ${Math.round(m.d)} metres, with ${list([`${m.doors.length} exits`, ...landmarks])}.`];
  parts.push(loot.length ? `${cap(pick(['worth searching', 'look through', 'crews report finds in'], m.id + 'l'))}: ${list(loot)}.` : pick(['Nothing here to carry. It is useful mainly as a place to recognise.', 'No containers. Pass through.'], m.id + 'n'));
  parts.push(hazards.length ? `Caution: ${list(hazards)}.` : pick(['No standing hazards, which is not a promise.', 'Quiet on every visit so far.'], m.id + 'h'));
  if (hides) parts.push('There is somewhere to hide a whole person, briefly.');
  if ((m.minDepth ?? 0) >= 4) parts.push('Only ever reported a long way from the threshold. Start back early.');
  return { title: m.name, partial, full: parts.join(' ') };
}

/** One entry per `archive.room.*` subject used by any floor, on a module or on a prop inside it. */
export function roomArchive(floors: FloorDef[]): ArchiveDef[] {
  const out = new Map<string, ArchiveDef>();
  for (const floor of floors) for (const m of floor.modules) {
    const ids = [m.subject, ...m.props.map(p => p.subject)].filter((s): s is string => !!s?.startsWith('archive.room.'));
    for (const id of ids) if (!out.has(id)) {
      const deep = (m.minDepth ?? 0) >= 3 || m.role === 'deep' || m.role === 'anomaly';
      out.set(id, { id, category: 'room', subject: m.id, rp: Math.min(15, 10 + floor.danger + (deep ? 2 : 0)), found: floor.name, ...describeRoom(floor, m), ...ROOM_ARCHIVE_OVERRIDES[id] });
    }
  }
  return [...out.values()];
}

/** Props that document an anomaly even when the room author did not say so. */
export const PROP_SUBJECTS: Partial<Record<PropKind, string>> = {
  anomaly_clock: 'archive.anomaly.wrong_clock', anomaly_tear: 'archive.anomaly.static_tear', anomaly_orb: 'archive.anomaly.orb', stairs_nowhere: 'archive.anomaly.stairs_nowhere',
  door_nowhere: 'archive.anomaly.door_nowhere', phone_booth: 'archive.anomaly.ringing_booth', porthole: 'archive.anomaly.false_shore',
};

/** Props that can be carried home although props.ts gives them no default furniture item. */
export const PROP_HAULS: Partial<Record<PropKind, string>> = {
  bookshelf: 'furniture.shelf.books', piano: 'furniture.piano.upright', painting: 'furniture.painting.framed', compost_bin: 'furniture.compost.bin', battery_bank: 'furniture.battery.bank', purifier_unit: 'furniture.purifier.unit',
};

/** Put the floors an entity really spawns on in front of its hand-written `found` line. */
export function locateEntities(entries: ArchiveDef[], entities: EntityDef[], floors: FloorDef[]): ArchiveDef[] {
  return entries.map(a => {
    const ids = new Set(entities.filter(e => e.doc.archive === a.id).map(e => e.id));
    const nums = floors.filter(f => f.spawns.some(s => ids.has(s.entity))).map(f => String(f.number));
    const where = nums.length ? `Level${nums.length > 1 ? 's' : ''} ${list(nums)}.` : '';
    return where ? { ...a, found: a.found ? `${where} ${a.found}` : where } : a;
  });
}
export const buildArchive = (items: ItemDef[], floors: FloorDef[], entities: EntityDef[]): ArchiveDef[] =>
  [...locateEntities([...ENTITY_ARCHIVE, ...SET_ARCHIVE], entities, floors), ...ANOMALY_ARCHIVE, ...resourceArchive(items), ...roomArchive(floors)];
