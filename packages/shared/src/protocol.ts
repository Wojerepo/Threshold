import type { Container, ItemStack, Shot } from './grid.ts';
import type { WearSlot } from './content-types.ts';
import type { RoomInst } from './geometry.ts';
import type { InputCmd } from './movement.ts';
import type { EmoteView } from './emotes.ts';
import type { Finish, Zone } from './finishes.ts';
import type { FurnitureSave, OutletSave, ArchiveSave, CatalogSlot, Difficulty, LegacyBucket, Look } from './save.ts';
export const PROTOCOL = 10;
export const MAX_PLAYERS = 6;
export const TICK_HZ = 20;

/** Where an item can live. 'c:<id>' = a hub container (stash or furniture storage uid); 'loot:<propId>' = an opened level container. */
export type ContainerRef = 'pockets' | 'rig' | 'backpack' | 'secure' | `c:${string}` | `loot:${string}`;
export type TargetKind = 'door' | 'prop' | 'ground' | 'furniture' | 'outlet' | 'player' | 'entity';
export interface Target { kind: TargetKind; id: string }

/** client -> host */
export type Command =
  | { t: 'input'; i: InputCmd[] }
  | { t: 'interact'; target: Target; alt?: boolean }        // alt (hold/alternate): haul furniture instead of looting it, toggle power on hub furniture
  | { t: 'cancel' }                                          // stop the current timed action / close container
  | { t: 'move'; from: ContainerRef | 'hands'; uid: string; to: ContainerRef; x?: number; y?: number; rot?: 0 | 1; count?: number } // no x/y = auto place
  | { t: 'equip'; uid: string } | { t: 'unequip' }          // hands (weapon/tool) or rig/backpack swap, decided by item category
  | { t: 'use'; uid: string }                                // eat, drink, heal, deploy, read
  | { t: 'drop'; uid: string; count?: number }
  | { t: 'hotbar'; slot: number; uid: string | null } | { t: 'slot'; slot: number; hold?: boolean } // assign / activate 0..5; hold only brings it to hand, never uses it
  | { t: 'giveup' }                                          // stop waiting for help
  | { t: 'salvage'; uids: string[] }                         // take things apart at a workbench
  | { t: 'aim'; on: boolean }
  | { t: 'attack' } | { t: 'reload' }
  | { t: 'light'; on: boolean }                              // toggle carried flashlight
  | { t: 'camera'; raised: boolean } | { t: 'capture'; on: boolean } // photo/scan fires on on:true; video records while on
  | { t: 'putdown'; x?: number; z?: number; rot?: number }   // release carried furniture; position used in the hub
  | { t: 'furniture'; uid: string; op: 'pickup' | 'toggle' | 'repair' | 'scrap' | 'unplug' | 'upgrade' }
  | { t: 'build'; itemId: string; x: number; z: number; rot: number }   // put up a buildable piece in place
  | { t: 'cord'; target: Target | null; next?: number }             // click an end of the held cord into a machine or an outlet, pull one out, or (next: 1 or -1) change to another carried cord
  | { t: 'nudge'; uid: string; x: number; z: number; rot: number } // re-place installed furniture
  | { t: 'plug'; uid: string; outlet: string; cable: string }      // cable = itemId of a cord they carry, or the one already on that machine
  | { t: 'terminal'; op: 'submit'; uids: string[] } | { t: 'terminal'; op: 'buy'; slot: number; n?: number } | { t: 'terminal'; op: 'refresh' }
  | { t: 'craft'; recipe: string }
  | { t: 'finish'; zone: 'core' | 'dug'; surface: 'wall' | 'ceiling' | 'floor'; id: string | null } // null strips it back to bare
  | { t: 'raise' }                                         // lift the base ceiling one step
  | { t: 'dig'; i: number; j: number }                       // clear one section of ground next to the base
  | { t: 'reinforce' }                                       // expand the hub one tier
  | { t: 'develop' }                                         // analyse all footage carried or stashed
  | { t: 'unlock'; floorId: string }
  | { t: 'resolve'; archiveId: string }                      // spend RP to resolve variant reports
  | { t: 'route'; op: 'digit' | 'jack' | 'fade' | 'carrier'; i: number; v: number } | { t: 'open' } | { t: 'power'; id: string; on: boolean } | { t: 'zoom'; v: number } | { t: 'seal' } // threshold console
  | { t: 'emote'; id: string | null }                       // a gesture or dance; null stops it
  | { t: 'showid' } | { t: 'ping'; target?: Target } | { t: 'chat'; text: string } | { t: 'console'; text: string }
  | { t: 'takeoff'; slot: WearSlot | 'rig' | 'backpack' }     // equip puts gear on; the respirator can only be swapped
  | { t: 'look'; look: Look }                                // hub only: wardrobe
  | { t: 'sort'; ref: ContainerRef }
  | { t: 'difficulty'; d: Difficulty }                       // host only, hub only
  | { t: 'voice'; to: string; data: unknown }                // WebRTC signalling relay
  | { t: 'talking'; level: number }                          // mic loudness 0..1: entities hear it
  | { t: 'respawn' };

export interface PlayerView {
  id: string; name: string; hue: number;
  room: string; x: number; z: number; yaw: number; pitch: number; crouch: boolean; /** feet above the floor, when not on it */ y?: number;
  state: 'alive' | 'downed' | 'dead';
  hands: string | null; light: boolean; radio: boolean; camera: boolean;
  carrying: string | null;             // furniture item id
  cord?: string;                       // the machine or outlet the far end of their cord is in
  carryHelper: boolean;
  wear: string[];                      // worn item ids, respirator always present
  look: Look;
  /** current upper-body action for animation, one of 'search' 'revive' 'drink' 'eat' 'read' 'bandage' 'reload' 'pickup' 'pry' 'rest' 'use' 'film' 'build' 'craft' */
  act: string | null; /** the item that action is about, if it is one */ using?: string;
  hiding: boolean; /** what they are hiding in */ spot?: string;
  moving: 0 | 1 | 2;                   // still / walk / sprint
  swing: number;                       // world time of last attack, for animation
  idShown: number;                     // world time until which "show ID" is up
  talking: number;
  emote?: EmoteView;
}
export interface EntityView {
  id: string; def: string; room: string; x: number; z: number; yaw: number;
  state: 'idle' | 'alerted' | 'hunting' | 'lost' | 'stunned' | 'dead';
  /** set when a Skin-Stealer is wearing a face: render as a player with this look (moves subtly wrong) */
  disguise?: { name: string; hue: number; wear: string[]; look: Look };
  /** 0..1 how committed it is; drives glitch intensity on the model */
  heat: number;
  phase: number;                       // free-running animation seed
}
export interface GroundView { id: string; room: string; x: number; z: number; itemId: string; count: number; cache?: string; held?: string } // cache = death cache owner; held = player id with reservation
export interface PatchView { id: string; kind: 'fire' | 'gas' | 'salt' | 'cake' | 'noise' | 'beacon' | 'extender' | 'glow' | 'arrow' | 'rope'; room: string; x: number; z: number; r: number; until: number; yaw?: number; hue?: number; /** extender: in touch with the door */ on?: boolean; /** rope: x,z pairs from the home end */ pts?: number[]; chain?: string; seq?: number }
/** 0..1 inputs of the corruption stack. There is deliberately no sanity readout anywhere in the UI. */
export interface Corruption { sanity: number; stability: number; proximity: number; health: number; base: number }
/** The console as the host sees it. Only sent to people standing at it. */
export interface RouteView {
  digits: number[]; drift: number;     // tenths of a hertz; the wheels must read route + drift
  jack: number; fade: number[]; on: boolean; // -1 is unplugged; faders 0..1
  lock: number; held: number;          // 0..1 towards catching, then seconds until it slips
  ghost: number[] | null; crossed: boolean; slack: number; // where the signal is, if one answers; wrong jack; tolerance
}
export type FrameFault = 'far' | 'off' | 'dark' | 'moving';
export interface SelfView {
  route?: RouteView;
  id: string; ack: number;
  room: string; x: number; z: number; yaw: number; pitch: number; vx: number; vz: number; crouch: boolean; y: number; vy: number; canJump: boolean;
  state: 'alive' | 'downed' | 'dead'; bleedout: number; // seconds left when downed
  health: number; food: number; water: number; stamina: number; // 0..100
  weight: number; cap: number; speed: number; canSprint: boolean;
  sick: boolean; breath: number;       // 0..1 air left when submerged
  corruption: Corruption;
  /** compass: bearing (yaw in room space) of the next door toward the threshold; strength 0..1; jitter 0..1. null in the hub. */
  signal: { yaw: number; strength: number; jitter: number; rope?: boolean } | null;
  action: { label: string; start: number; dur: number; /** what is being eaten, drunk, applied or worked with */ item?: string } | null;
  /** laying a cord: the machine or outlet its first end is in, which cord, and how long that is */
  cord: { uid: string; cable: string; length: number } | null;
  hands: ItemStack | null; carrying: { itemId: string; condition: number } | null;
  light: boolean; camera: boolean; recording: number; // seconds of current take
  /** live framing feedback while the camera is up */
  /** what the viewfinder has, how well, and what is holding it back */
  frame: { subject: string; title: string; q: number; why?: FrameFault; dead?: boolean; /** a still will only ever be partial */ film?: boolean } | null;
  open: ContainerRef | null;           // container currently open
  station: string | null;              // hub fixture/furniture UI to show: 'selector' | 'terminal' | 'archive' | 'stash' | 'bench' | 'stove'
  hiding: boolean; emote?: EmoteView;
  isHost: boolean;
  wear: string[]; look: Look;
  /** respirator: 0..1 filter left, and whether the air here is bad right now */
  filter: number; badAir: boolean;
}
export interface InvView {
  rev: number;
  pockets: Container; rig: Container | null; backpack: Container | null; secure: Container;
  rigItem: string | null; packItem: string | null;
  hotbar: (string | null)[];
  wear: Record<WearSlot, ItemStack | null>;
  openContainer: { ref: ContainerRef; title: string; c: Container } | null;
}
export interface RunView {
  floorId: string; phase: 'open' | 'sealing' | 'sealed';
  blind: boolean;                      // nobody aimed it and nobody has been through yet
  t: number; total: number;            // elapsed / total seconds
  blackout: boolean;
  /** jobs somebody has found, and what the level is doing just now */
  jobs: { id: string; title: string; done: number; total: number }[]; hazard: { id: string; on: boolean; look: string | null } | null;
  inside: string[];                    // player ids still beyond the threshold
}
export interface BaseView {
  rev: number; tier: number; name: string; dug: string[]; finish: Partial<Record<Zone, Finish>>; lift: number;
  furniture: (FurnitureSave & { powered: boolean; volt: number })[]; // volt 0..1 after voltage drop
  outlets: OutletSave[];
  containers: Record<string, Container>; // 'stash' and furniture uids
  power: { stored: number; capacity: number; generation: number; draw: number; state: 'ok' | 'brownout' | 'blackout'; /** fuel burned a minute right now */ burn: number; /** the auto-start relay is resting the generators; the load shedder has cut the comforts */ held: boolean; shed: boolean };
  breakers: string[]; boxOpen: boolean;
  rc: number; /** left out when it has not changed since the last base sent */ catalog: CatalogSlot[]; refreshIn: number;
  rp: number; archive: Record<string, ArchiveSave>; blueprints: string[]; unlocked: string[]; milestones: string[];
  undeveloped: number;
  selected: string | null;             // the level the console has caught, for as long as it holds
  caches: { floorId: string; owner: string; count: number }[];
  legacy: LegacyBucket;
  difficulty: Difficulty;
  stats: Record<string, number>;
  submitted: Record<string, number>;   // recent terminal submissions per item id, for appraise()
  reinforce: { cost: Record<string, number>; label: string } | null;
}
export type Tone = 'info' | 'good' | 'warn' | 'bad' | 'eerie';
export type GameEvent =
  | { e: 'toast'; text: string; tone: Tone }
  | { e: 'sound'; key: SoundKey; room?: string; x?: number; z?: number; vol?: number }
  | { e: 'caption'; text: string }     // subtitles for a sound; also emitted by the audio engine for ambience
  | { e: 'transit' }                   // passed a door: flash the corrupted frame
  | { e: 'shift' }                     // a nearby room rearranged
  /** something was struck. `mine`: by you. stop = it did nothing to it. fx, fz: where the blow came from */
  | { e: 'blow'; kind: 'hit' | 'kill' | 'stop' | 'wall' | 'door'; room: string; x: number; z: number; power: number; id?: string; /** how high up */ y?: number; fx?: number; fz?: number; same?: boolean; mine: boolean }
  | { e: 'hurt'; amount: number; from?: string }
  | { e: 'died'; text: string } | { e: 'respawned' }
  | { e: 'runStart'; floorId: string } | { e: 'runEnd'; summary: RunSummary }
  | { e: 'doc'; archiveId: string; level: 1 | 2; rp: number; title: string }
  | { e: 'shot'; shot: Shot; title: string }
  | { e: 'chat'; from: string; name: string; text: string; radio?: boolean }
  | { e: 'voice'; from: string; data: unknown }
  | { e: 'ping'; from: string; room: string; x: number; z: number }
  | { e: 'milestone'; text: string } | { e: 'console'; lines: string[]; bad?: boolean }
  | { e: 'kick'; reason: string };
export interface RunSummary { floorId: string; seconds: number; extracted: string[]; lost: string[]; rooms: number; docs: number; reason: string }
export const SOUND_KEYS = [
  'step', 'door', 'transit', 'pickup', 'drop', 'open_container', 'eat', 'drink', 'heal', 'craft', 'plug', 'power_down', 'power_up', 'generator',
  'swing', 'hit', 'clank', 'break', 'gun', 'dry', 'reload', 'spray', 'fire', 'glass', 'shutter', 'record', 'scan', 'beacon', 'hurt', 'down', 'die', 'revive',
  'threshold_open', 'threshold_pulse', 'threshold_seal', 'shift', 'terminal', 'reject', 'coin', 'page', 'unlock', 'light_break', 'blackout',
  'e_growl', 'e_chitter', 'e_wind', 'e_laugh', 'e_mimic', 'e_flutter', 'e_wet', 'e_boom', 'e_click', 'e_screech', 'e_steps', 'ping', 'noise', 'splash', 'click', 'siren', 'rumble', 'shotgun', 'rifle',
] as const;
export type SoundKey = (typeof SOUND_KEYS)[number];

/** host -> client, ~15 Hz. Optional fields are only present when they changed. */
export interface Snapshot {
  t: number;
  self: SelfView;
  players: PlayerView[]; entities: EntityView[]; ground: GroundView[]; patches: PatchView[];
  run: RunView | null;
  rooms?: RoomInst[];                  // new or changed rooms (match by id + rev)
  dropRooms?: string[];
  inv?: InvView; base?: BaseView;
  events: GameEvent[];
}
export interface HelloOk { playerId: string; roomCode: string; isHost: boolean; protocol: number }
