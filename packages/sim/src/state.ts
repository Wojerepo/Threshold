import type { HazardState, JobState } from './jobs.ts';
import type {
  EmoteView,
  SelfView,
  ContainerRef, EntityDef, EntityView, FurnitureSave, GameEvent, InputCmd, ItemStack, MoveState, PatchView, PlayerSave, PlayerView, Container, FloorDef, Look, Target, GroundView,
} from '@threshold/shared';
import type { Rooms } from './worldgen.ts';
import type { Field } from './nav.ts';

export interface Action { label: string; kind: string; start: number; dur: number; x: number; z: number; done: () => void; held?: string; item?: string; /** can be done on the move */ walk?: boolean }
export interface Player {
  id: string; key: string; name: string; hue: number; isHost: boolean; online: boolean;
  m: MoveState; ack: number; queue: InputCmd[]; budget: number;
  state: 'alive' | 'downed' | 'dead'; bleedout: number; deadAt: number; downCause: string;
  g: PlayerSave;                        // vitals and gear, exactly what is saved
  stamina: number; breath: number;
  light: boolean; camera: boolean; zoom: number; recording: { subject: string; t: number; q: number; total: number } | null;
  frame: SelfView['frame'];
  action: Action | null; open: ContainerRef | null; station: string | null;
  hiding: string | null;
  carrying: { itemId: string; condition: number; fuel?: number; stock?: number; contents?: Container } | null; helper: string | null; helping: string | null;
  inRun: boolean; enteredAt: number;    // -1 = has not entered this run
  checkpoint: PlayerSave | null;
  /** a gesture or dance, and when its next sound is due */
  emote: (EmoteView & { heard: number }) | null;
  cooldown: number; swing: number; idShown: number; talking: number; stepAcc: number; moving: 0 | 1 | 2;
  events: GameEvent[]; sent: Map<string, number>; sentInv: number; sentBase: number; sentCat: number; invRev: number;
  field: Field | null; fieldAt: number;
  prox: number; waterTime: number; lastHurt: number; unsealed: boolean;
  rope: { chain: string; seq: number; uid: string; x: number; z: number } | null;
  /** what kind of thing each hotbar slot holds, so it can move to the next stack */
  bar: (string | null)[];
  /** seconds spent trying to walk out of a hiding place */
  leaving: number;
  /** gun raised to the eye */
  aim: boolean;
  /** set from the host's console, never saved */
  god: boolean; unseen: boolean; boost: number;
  cord: { uid: string; cable: string; length: number } | null;
  bad: number;                          // 0..1 how foul the air here is
  phantoms: { until: number; players: PlayerView[]; entities: EntityView[]; ground: GroundView[] };
}
export interface Entity {
  id: string; def: EntityDef; room: string; x: number; z: number; yaw: number;
  state: EntityView['state']; hp: number; heat: number; phase: number;
  target: string | null; known: { room: string; x: number; z: number } | null; goal: { room: string; x: number; z: number } | null;
  timer: number; cd: number; stun: number; age: number; seenBy: number;
  disguise?: { name: string; hue: number; wear: string[]; look: Look }; hyper?: boolean; hub?: boolean; ttl?: number; mem: Record<string, number>;
}
export interface LootBox { id: string; room: string; x: number; z: number; title: string; c: Container; user: string | null; userUntil: number; cache?: string; cacheId?: string }
export interface Ground { id: string; room: string; x: number; z: number; item: ItemStack; held?: string; heldUntil?: number }
export interface Patch extends PatchView { owner: string }
export interface Run {
  floor: FloorDef; seed: number; rooms: Rooms; start: string;
  phase: 'open' | 'sealing' | 'sealed'; blind: boolean; t: number; total: number;
  blackoutUntil: number; nextBlackout: number; nextSpawn: number; nextShift: number; sealedFor: number;
  entities: Entity[]; ground: Ground[]; boxes: Map<string, LootBox>; patches: Patch[];
  lastSeen: Map<string, number>; shifted: Map<string, number>; visited: Set<string>;
  extracted: Set<string>; lost: Set<string>; jobs: JobState[]; hazard: HazardState | null; hazardAt: number[]; docs: number; anyEntered: boolean; reopened: boolean; cover: Map<string, number> | null; visits: number;
}
export type { Target, FurnitureSave };
