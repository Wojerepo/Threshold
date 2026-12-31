import type { SoundKey } from './protocol.ts';
/** Static content definitions. Everything is keyed by a stable string id; saves only ever store those ids. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'anomalous';
export type ItemCategory =
  | 'food' | 'water' | 'medical' | 'power' | 'tool' | 'weapon' | 'ammo' | 'pack'
  | 'gear' | 'furniture' | 'cable' | 'research' | 'key' | 'blueprint' | 'component' | 'junk' | 'tech';

export type SpecialUse =
  | 'beacon'        // place an anchor beacon in the current room
  | 'extender'      // carries the door's signal further in
  | 'glow'          // drop a lit glowstick
  | 'chalk'         // draw an arrow the way you face
  | 'rope'          // pay out a guide rope, or tie it off
  | 'relay'         // hub only: reopen a sealed threshold
  | 'spray'         // anti-entity spray: cone, repels and stuns
  | 'firesalt'      // thrown burst of light/heat at the feet: repels fire-fearing entities
  | 'greekfire'     // thrown burning patch
  | 'chlorine'      // thrown gas patch
  | 'noise'         // thrown decoy noise
  | 'cake'          // party cake decoy
  | 'purify'        // turns one carried dirty water into clean
  | 'repair'        // repairs the item in hand
  | 'battery'       // recharges the electronic device in hand
  | 'film'          // reloads the camera
  | 'read'          // document: teaches a blueprint / grants RP
  | 'filter'        // refills the worn respirator
  | 'outlet'        // hub only: installs another outlet
  | 'cutkey'        // turns a blank into the key of a level you have not opened
  | 'stove';        // cook the first carried raw food in the field

export interface UseDef {
  time: number;                 // seconds to use
  food?: number; water?: number; health?: number; sanity?: number; stamina?: number;
  /** 0..1 chance of the "sick" condition (faster water drain) */
  sick?: number;
  curesSick?: boolean; stopsBleed?: boolean;
  returns?: string;             // item id left behind (e.g. empty bottle)
  special?: SpecialUse;
  keep?: boolean;               // not consumed (loses durability by 1 if it has any)
}
export interface WeaponDef {
  kind: 'melee' | 'gun' | 'thrown';
  damage: number; reach: number;       // metres; for guns the effective range
  cooldown: number; stamina: number;
  noise: number;                       // metres of audible radius
  durability: number;                  // uses until broken
  ammo?: string; mag?: number; reload?: number;
  /** Guns: how it works, how far off a shot can land (radians), shot per shell, and whether rounds go in one by one. */
  action?: 'semi' | 'auto' | 'pump' | 'bolt' | 'lever' | 'break' | 'revolver'; spread?: number; pellets?: number; single?: boolean;
  /** Hand weapons: half the angle a swing covers, in radians. Wide ones can catch two things at once. */
  arc?: number;
  pry?: boolean;                       // opens locked containers/doors
  breach?: boolean;                    // breaks barricades
  /** Extra damage multiplier per entity id */
  bonus?: Record<string, number>;
  unstable?: boolean;                  // deep-zone weapon: random behaviour
}
export interface DeviceDef {
  kind: 'flashlight' | 'camera' | 'video' | 'scanner' | 'radio' | 'lantern' | 'purifier';
  /** seconds of use, or number of shots for the camera */
  charge: number;
  /** emits a signal that draws the Neighborhood Watch while on */
  signal: boolean;
}
/** Worn gear. `head` is the respirator and is never empty. */
export const WEAR_SLOTS = ['head', 'headwear', 'body', 'hands', 'feet', 'accessory1', 'accessory2'] as const;
export type WearSlot = (typeof WEAR_SLOTS)[number];
export interface WearDef {
  slot: 'head' | 'headwear' | 'body' | 'hands' | 'feet' | 'accessory';
  /** art model id: characters/<model>.glb */
  model: string;
  /** 0..1 reduction of physical damage */
  armor?: number;
  /** 0..1 protection from airborne hazards: gas, spores, steam. Needs a live filter when `filter` is set. */
  gas?: number;
  /** 0..1 protection from contact contamination (bad water, acid, sickness) */
  sealed?: number;
  cold?: number; heat?: number;        // 0..1 insulation from Level 7 water/cold floors, and from fire/heat
  air?: number;                        // seconds of own air supply under water
  filter?: number;                     // seconds of filter life in bad air; refilled by filter items
  thirst?: number;                     // water drain multiplier, 1 = none (sealed suits run hot)
  speed?: number;                      // movement multiplier
  noise?: number;                      // footstep/rustle radius multiplier
  sanity?: number;                     // sanity loss multiplier (fogged visor > 1, familiar comfort < 1)
  light?: boolean;                     // built-in lamp, uses the item's charge
  visor?: 'none' | 'half' | 'full' | 'round' | 'panoramic'; // first-person mask framing
  hood?: boolean;                      // suit hood is up: hides hair, incompatible with bulky headwear
  /** full-face or hooded pieces that cannot be combined with these slots */
  blocks?: ('headwear')[];
}
export interface StorageDef { w: number; h: number; kind: 'general' | 'shelf' | 'fridge' | 'freezer' }
export type Station = 'bench' | 'stove' | 'research' | 'bed' | 'watercooler' | 'vending' | 'hydroponics' | 'tv' | 'purifier' | 'compost' | 'radio' | 'seat' | 'shower' | 'gearstand' | 'map' | 'switch' | 'sensor' | 'starter' | 'shedder' | 'crank';
export interface FurnitureDef {
  footprint: { w: number; d: number; h: number };
  prop: PropKind;
  twoPlayer: boolean;                  // needs two carriers (solo: very slow drag)
  draw?: number;                       // units/min while on
  generation?: number;                 // units/min while fuelled
  fuelPerMin?: number;                 // fuel units burned per minute (generation needs it)
  fuelCap?: number;
  capacity?: number;                   // extra battery capacity
  storage?: StorageDef;
  light?: { color: number; intensity: number; range: number };
  sanity?: number;                     // passive hub sanity/min bonus when working
  station?: Station;
  effect: string;                      // one-line functional description
  /** hangs from the ceiling or wall: never blocks walking */
  hang?: boolean;
  /** part of the shelter's structure: snaps to the grid and may touch other structure */
  structure?: 'wall' | 'door' | 'floor' | 'pillar';
  /** can be put up in place from the build menu */
  build?: { group: 'structure' | 'power' | 'storage' | 'living' | 'work' | 'light'; cost: Record<string, number>; tier: number; blueprint?: string; time?: number };
  /** next step of this station; costs that item's build cost minus what this one is worth */
  upgrade?: string;
  anomalous?: boolean;
}
export interface RequisitionDef { rarityWeight: number; rcCost: number; stock: number; blueprint?: string; components?: Record<string, number> }
export interface ItemDef {
  id: string; name: string; category: ItemCategory;
  gridSize: { w: number; h: number };
  weight: number;                      // kg each
  stackable: boolean; maxStack: number; rotatable: boolean; carryItem: boolean;
  rarity: Rarity;
  /** Fraction of freshness lost per minute at the 1.0x carried rate. 0 = never spoils. */
  spoilageRate: number;
  sourceFloors: string[];
  description: string;
  value: number;                       // RC appraisal at the terminal; 0 = refused
  unique?: boolean;                    // terminal refuses, warns player
  salvage?: Record<string, number>;
  use?: UseDef; weapon?: WeaponDef; device?: DeviceDef; wear?: WearDef; furniture?: FurnitureDef;
  pack?: { slot: 'rig' | 'backpack'; w: number; h: number };
  key?: { floorId: string; rune: string; frequency: number };
  blueprint?: { recipes: string[] };
  fuel?: number;                       // fuel units when poured in a generator
  cable?: { length: number };          // metres
  requisition?: RequisitionDef;
  /** small valuables; the secure container itself takes anything that fits */
  secure?: boolean;
  cooked?: string;                     // item id produced by cooking this raw item
}
export interface RecipeDef {
  id: string; name: string;
  station: 'hand' | 'bench' | 'stove';
  inputs: Record<string, number>;
  output: { id: string; count: number };
  time: number; power?: number;
  /** null = known from the start */
  blueprint: string | null;
  /** archive ids that must be fully documented */
  requiresDocs?: string[];
}

export type Wall = 'n' | 'e' | 's' | 'w';
export type LootContainerKind =
  | 'desk' | 'cabinet' | 'locker' | 'crate' | 'vending' | 'fridge' | 'toolbox' | 'medkit' | 'suitcase'
  | 'barrel' | 'corpse' | 'nest' | 'car' | 'meg' | 'dresser' | 'kitchen' | 'poolbin' | 'mailbox' | 'floor' | 'armory' | 'kit';

/** Every prop the renderer knows how to draw. Footprints live in props.ts. */
export type PropKind = keyof typeof import('./props.ts').PROPS;

export interface PropPlacement {
  kind: PropKind; x: number; z: number;
  rot?: number;                        // quarter turns: 0..3 (0 = front faces +Z / south)
  y?: number;                          // height offset, for stacked/hung props
  chance?: number;                     // 0..1, default 1
  haul?: string;                       // furniture item id if it can be carried home (overrides PROPS default)
  noHaul?: boolean;
  subject?: string;                    // archive id documented by filming this prop
}
export interface LightPlacement { x: number; z: number; y?: number; kind?: 'panel' | 'bulb' | 'sodium' | 'chandelier' | 'street' | 'pool' | 'glow'; color?: number; intensity?: number; range?: number; flicker?: number }
export interface RoomFeatures {
  /** Standing water covering the room (or rect). depth in metres: <0.6 wade, >1.3 swim/drown. */
  water?: { depth: number; dark?: boolean; current?: { x: number; z: number }; rect?: { x: number; z: number; w: number; d: number } };
  steam?: boolean; fog?: number;       // extra fog 0..1
  dark?: boolean;                      // no working lights
  outdoor?: boolean;                   // no ceiling: draw sky
  vents?: { x: number; z: number }[];  // ambush points for clumps
  webs?: { x: number; z: number; r: number }[];
  boundary?: boolean;                  // "edge" room: Neighborhood Watch territory
  narrow?: boolean;
  /** how heavy everybody is in here, 1 = as usual */
  gravity?: number;
  /** Growth covering open ground. Purely something to look at: nobody can hide in it and nothing trips on it. */
  cover?: 'grass' | 'steppe' | 'dune';
}
export interface RoomModuleDef {
  id: string; name: string;
  w: number; d: number; h: number;     // interior size, centred on origin
  /** Door openings. `at` is metres along the wall from its centre (+x for n/s walls, +z for e/w walls). 2..4 doors. */
  doors: { wall: Wall; at: number }[];
  /** Interior partitions, axis-aligned thin walls (0.2 thick), full height unless h given. */
  walls?: { x1: number; z1: number; x2: number; z2: number; h?: number }[];
  props: PropPlacement[];
  lights: LightPlacement[];
  features?: RoomFeatures;
  minDepth?: number; maxDepth?: number;
  weight?: number;                     // relative frequency, default 1
  role?: 'normal' | 'threshold' | 'cache' | 'arms' | 'outpost' | 'anomaly' | 'deep';
  subject?: string;                    // archive id documented by filming the room
}
export interface LootEntry { id: string; weight: number; min?: number; max?: number; minDepth?: number }
export interface SpawnRule {
  entity: string; weight: number; minDepth: number; max: number;
  /** when the rule is active */
  when?: 'always' | 'dark' | 'lowSanity' | 'boundary' | 'water' | 'vents' | 'late';
}
export type FloorQuirk =
  | 'isolation'          // Phenomenon 15: players are separated, radio is static
  | 'no_live_shift'      // rooms never rearrange (Level 2)
  | 'fast_shift'         // rearranges aggressively
  | 'heat' | 'cold'
  | 'contaminated_water' | 'contaminated_food'
  | 'electronics_dead' | 'lights_out'
  | 'signal_hazard'      // electronics draw the Neighborhood Watch
  | 'light_attracts'
  | 'sanity_drain'
  | 'drowning' | 'hallucinations' | 'safe'
  | 'blackouts';         // lights fail floor-wide for a while
export interface FloorPalette {
  wall: number; wall2: number; floor: number; ceiling: number; trim: number; accent: number;
  light: number; fog: number;
  fogDensity: number;                  // 0.01 (clear) .. 0.2 (thick)
  ambient: number;                     // 0..1
  /** colour grade: tint multiplies, sat 0..1.5, contrast 0.8..1.3 */
  grade: { tint: number; sat: number; contrast: number };
  wallTex: 'wallpaper' | 'concrete' | 'metal' | 'panel' | 'tile' | 'rock' | 'brick' | 'hotel' | 'siding' | 'void' | 'field';
  floorTex: 'carpet' | 'concrete' | 'tile' | 'wood' | 'rock' | 'asphalt' | 'hotelcarpet' | 'grate' | 'snow' | 'water';
  ceilTex: 'droptile' | 'concrete' | 'metal' | 'plaster' | 'rock' | 'sky' | 'tile';
  /** Spotless: no stains, sockets, notices or hanging wires, and light that comes out of the ceiling. */
  pristine?: boolean;
  /** Daylight for open country. `az` and `el` are the sun's bearing and height in degrees; without a sun the light comes from everywhere. */
  sky?: { top: number; low: number; stars?: number; far: 'plain' | 'mountains' | 'dunes' | 'pillars'; sun?: { az: number; el: number; color: number; k: number } };
}
export interface AmbienceDef {
  hum: number; hvac: number; drip: number; wind: number; machinery: number; water: number; // 0..1 layer gains
  tone: number;                        // Hz of the base drone
  reverb: number;                      // 0..1
  footstep: 'carpet' | 'concrete' | 'metal' | 'tile' | 'wood' | 'rock' | 'snow' | 'water' | 'asphalt';
  oneshots: ('knock' | 'creak' | 'distant_steps' | 'pipe' | 'splash' | 'moan' | 'phone' | 'tv' | 'whisper' | 'dog' | 'siren' | 'flutter' | 'elevator')[];
}
export interface FloorDef {
  id: string; number: number; name: string; subtitle: string;
  status: 'active' | 'pending';
  summary: string;                     // selector card text, player-facing
  danger: 0 | 1 | 2 | 3 | 4 | 5;
  techEra: string;
  palette: FloorPalette; ambience: AmbienceDef;
  quirks: FloorQuirk[];
  rooms: { min: number; max: number };
  runSeconds: number;                  // 900..1500
  powerCost: number;                   // power units to open the threshold
  modules: RoomModuleDef[];
  loot: Partial<Record<LootContainerKind, LootEntry[]>>;
  spawns: SpawnRule[];
  unlock: { key: string | null; docs: number; hint: string }; // docs = archive entries (any) needed on ANY floor
  killEvent: { id: string; text: string };
  /** things to get done here, and what the place does by itself */
  jobs?: JobDef[]; events?: HazardDef[];
  radio: 'clear' | 'distorted' | 'blocked';
  megCache: number;                    // chance per run that a M.E.G. cache room exists
  outpost: number;
  /** chance per run that soldiers left a room behind here. Unset: a little more likely the worse the level is. */
  armsCache?: number;
  /** 0 = generous, 1 = everything already taken */
  scarcity: number;
  canonNote: string;                   // short, own-words note of what the wiki establishes
  wikiUrl: string;
}

/** Something to be done on a level: so many of a prop, each in a different room, worked by hand. */
export interface JobDef {
  id: string; title: string;           // short, shown as progress: "Breakers: 1 of 3."
  hint: string;                        // told the first time anyone touches a part of it
  prop: PropKind; count: number; minDepth?: number;
  verb: string; seconds: number;       // "Throwing the breaker"
  need?: string;                       // item used up at each one
  noise?: number; sound?: SoundKey;    // metres it carries
  ordered?: boolean;                   // must be worked in the order stamped on them
  /** a locked thing somewhere deep that opens when it is done */
  prize?: { prop: PropKind; name: string; loot: LootEntry[]; rolls: [number, number] };
  then?: ('lights' | 'dark' | 'calm' | 'alarm' | 'hold')[]; // lights back for good, 90 s of darkness, four quiet minutes, company, five more minutes
  done: string; rp?: number;
}
/** Something the level does on its own clock. A warning, then a while in which one thing is a bad idea. Hiding places are safe unless it says otherwise. */
export interface HazardDef {
  id: string; name: string;            // "the shelling": also the cause of death
  every: [number, number]; first?: number; lasts: [number, number]; // seconds
  warn: { text: string; seconds: number; sound?: SoundKey }; sound?: SoundKey;
  look?: 'dark' | 'red' | 'flash' | 'quake' | 'fog';
  unsafe?: 'moving' | 'still' | 'standing' | 'light' | 'dark' | 'outdoor' | 'indoor' | 'alone' | 'unhidden';
  hurt?: number; sanity?: number; hunt?: boolean; // per second; hunt: everything hears where you are
  /** belts run at this many times their speed while it lasts: -2 is backwards and fast */
  belts?: number;
  /** how heavy everybody is on the whole level while it lasts, 1 = as usual */
  gravity?: number;
  caught?: string; end?: string;
}
export type SenseKind = 'sound' | 'sight' | 'light' | 'signal' | 'sanity' | 'smell';
export interface EntityDef {
  id: string; name: string;
  threat: 0 | 1 | 2 | 3 | 4 | 5;
  hp: number;                          // Infinity-like 9999 = cannot be killed
  speed: { patrol: number; hunt: number };
  damage: number; attackRange: number; attackCooldown: number;
  radius: number; height: number;
  senses: Partial<Record<SenseKind, number>>; // metres (sanity: threshold 0..100)
  /** Selects the special-case logic in sim/ai */
  behavior: 'smiler' | 'deathmoth_male' | 'deathmoth_female' | 'mortisdoptera' | 'troglosidae' | 'clump' | 'duller' | 'hound'
    | 'faceling' | 'faceling_hostile' | 'skin_stealer' | 'partygoer' | 'neighborhood_watch' | 'the_thing' | 'mangled' | 'observer' | 'window' | 'false_puddle' | 'stalker';
  lightReaction: 'flee' | 'attract' | 'slow' | 'none' | 'stall';
  repelledBy: SpecialUse[];
  searchSeconds: number;
  drops?: { id: string; chance: number; min?: number; max?: number }[];
  /** documentation */
  doc: { archive: string; needsVideo: boolean; alertsOnFlash: boolean; minQuality: number };
  /** rendering + audio hints */
  look: { shape: 'humanoid' | 'tall' | 'grin' | 'moth' | 'swarm' | 'spider' | 'limbs' | 'wraith' | 'quadruped' | 'eye' | 'leviathan' | 'window' | 'puddle'; tint: number; scale: number; glow?: number; /** gives light of its own instead of only taking it: how bright, in the colour of `tint`, and how much of the inside is missing (0 solid, 1 only its lines) */ lit?: { k: number; hollow?: number }; /** borrow the animated model of another creature, coloured by `tint` and sized by `scale` */ like?: string };
  voice: 'growl' | 'chitter' | 'wind' | 'laugh' | 'mimic' | 'flutter' | 'wet' | 'silence' | 'boom' | 'click';
  habitat: string[];
}
export interface ArchiveDef {
  id: string; category: 'entity' | 'room' | 'anomaly' | 'resource';
  title: string; subject: string;      // entity id / module id / item id / phenomenon id
  rp: number;                          // RP for the first full documentation
  partial: string;                     // text after a partial capture
  full: string;                        // behaviour dossier
  weakness?: string; found?: string; drops?: string; threat?: number;
  variants?: { source: string; claim: string; verdict: string }[];
}
export interface MilestoneDef { id: string; category: ArchiveDef['category'] | 'any'; count: number; rp: number; text: string; reward?: string }
export interface ContentPack {
  version: string;
  items: ItemDef[]; recipes: RecipeDef[]; floors: FloorDef[]; entities: EntityDef[]; archive: ArchiveDef[]; milestones: MilestoneDef[];
}
