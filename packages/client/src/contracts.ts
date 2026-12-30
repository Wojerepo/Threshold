/** Interfaces between client subsystems. main.ts wires them together; subsystems never import each other. */
import type {
  BaseView, Command, EntityView, GameEvent, GroundView, InvView, PatchView, PlayerView, RoomInst, RunView, SelfView, Settings, Snapshot, Target,
} from '@threshold/shared';

/** Everything the client knows, merged from snapshots. `pose` is the locally predicted camera pose (use it, not self.x/z). */
export interface GameView {
  t: number;                           // host world time, advanced smoothly every frame
  dt: number;                          // seconds since last frame
  self: SelfView;
  pose: { room: string; x: number; z: number; yaw: number; pitch: number; eye: number; /** feet above the floor, and whether they are on anything */ y: number; air: boolean; /** lens of the raised camera, 1 to 3 */ zoom: number; speed: number; crouch: boolean; sprinting: boolean };
  players: PlayerView[];               // everyone else, already interpolated
  entities: EntityView[];              // interpolated
  ground: GroundView[]; patches: PatchView[];
  rooms: Map<string, RoomInst>;
  run: RunView | null;
  inv: InvView | null; base: BaseView | null;
  /** how long the let-go key has been held, 0 to 1, and whether a gun is up to the eye */ giving?: number; aim?: boolean;
  uiOpen: boolean;                     // a panel has the mouse
}
export interface Pick { target: Target; dist: number }

export interface IRenderer {
  readonly canvas: HTMLCanvasElement;
  applySettings(s: Settings): void;
  /** Draw one frame. */
  render(view: GameView): void;
  onEvent(ev: GameEvent, view: GameView): void;
  /** What is under the crosshair within `reach` metres (through open doors too). */
  pick(view: GameView, reach: number): Pick | null;
  /** Hub build mode: floor point under the crosshair in room space, or null. */
  floorPoint(view: GameView): { x: number; z: number } | null;
  /** Ghost furniture preview while carrying in the hub. */
  setGhost(g: { itemId: string; x: number; z: number; rot: number; valid: boolean; y?: number } | null): void;
  resize(): void;
  dispose(): void;
}
export interface IAudio {
  /** Must be called from a user gesture. */
  unlock(): void;
  applySettings(s: Settings): void;
  update(view: GameView): void;
  onEvent(ev: GameEvent, view: GameView): void;
  /** Routes a remote player's microphone stream through spatialisation, occlusion and radio filtering. */
  attachVoice(playerId: string, stream: MediaStream): void;
  detachVoice(playerId: string): void;
  /** Subtitle sink: (text, direction in radians relative to camera yaw or null, tone) */
  onCaption: ((text: string, dir: number | null) => void) | null;
}
export interface MenuHost {
  /** Start or continue a solo save. */
  playSolo(saveId: string | null, name: string): Promise<void>;
  hostLobby(saveId: string | null, name: string): Promise<void>;      // desktop app or same-origin server
  /** `code` is an invite, which says where the lobby is, or a room code to use with `address` */
  joinLobby(address: string, code: string): Promise<void>;
  listSaves(): Promise<{ id: string; name: string; updatedAt: string; tier: number; hours: number }[]>;
  deleteSave(id: string): Promise<void>;
  exportSave(id: string): Promise<void>;
  importSave(file: File): Promise<void>;
  leave(): Promise<void>;
  canHost: boolean;
  quit?: () => void;
}
export interface LobbyInfo { roomCode: string | null; address?: string; invite?: string; way?: 'opening' | 'open' | 'norouter' | 'refused' | 'cgnat' | 'offline'; forward?: string }
export interface IUI {
  applySettings(s: Settings): void;
  showMenu(error?: string): void;
  /** Enter the game HUD. */
  enterGame(info: LobbyInfo): void;
  /** More became known about how friends can get in */
  lobby(info: Partial<LobbyInfo>): void;
  update(view: GameView, pick: Pick | null): void;
  onEvent(ev: GameEvent, view: GameView): void;
  caption(text: string, dir: number | null): void;
  /** true while a panel needs the cursor */
  readonly open: boolean;
  /** The emote wheel: up without taking the mouse, so the page steers it. */
  readonly wheel: { readonly open: boolean; release(): void; steer(dx: number, dy: number): void; choose(): void; cancel(): void };
  /** Raw key press from the input layer (KeyboardEvent.code, already mapped to an action). Return true if consumed. */
  action(name: string, view: GameView): boolean;
  closePanels(): void;
  loading(text: string | null): void;
  fatal(text: string): void;
}
export interface UIDeps {
  /** Hub build mode: start placing a buildable piece (null stops). Placement, rotation (R / wheel) and the build command are handled by main. */
  startBuild(itemId: string | null): void;
  /** Live character preview for the equip screen; null until the art is available. */
  createPreview?: (canvas: HTMLCanvasElement) => { set(wear: string[], look: import('@threshold/shared').Look, hands: string | null): void; rotate(d: number): void; frame(dt: number): void; dispose(): void };
  root: HTMLElement;
  send(c: Command): void;
  settings: Settings;
  saveSettings(s: Settings): void;     // persists and re-applies everywhere
  menu: MenuHost;
  /** request pointer lock again (called on panel close / Resume) */
  resume(): void;
}
/** One interface for solo (in-page sim) and networked play. */
export interface Session {
  mode: 'solo' | 'host' | 'client';
  roomCode: string | null; address?: string;
  playerId: string;
  send(c: Command): void;
  onSnapshot: ((s: Snapshot) => void) | null;
  onClose: ((reason: string) => void) | null;
  close(): Promise<void>;
}
