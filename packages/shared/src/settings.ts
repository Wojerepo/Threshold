export interface Settings {
  seenWarning: boolean;
  playerName: string; playerKey: string;
  // accessibility
  glitch: number;                      // 0..1 master intensity
  warp: boolean; aberration: boolean; scanlines: boolean; flicker: boolean; grain: boolean;
  headBob: boolean; maskFrame: boolean; cameraSway: number; // 0..1
  fov: number;                         // 60..110
  /** Off until somebody turns it on. `captionsAsked` marks a choice made since it stopped being on for everyone. */
  subtitles: boolean; captionsAsked: boolean; subtitleSize: 1 | 2 | 3;
  colorMode: 'default' | 'deuteranopia' | 'protanopia' | 'tritanopia' | 'highContrast';
  uiScale: number;                     // 0.8..1.4
  brightness: number;                  // 0.6..1.8
  // controls
  sensitivity: number; invertY: boolean; holdCrouch: boolean;
  keys: Record<string, string>;        // action -> KeyboardEvent.code
  // audio
  master: number; ambience: number; effects: number; voice: number; music: number;
  pushToTalk: boolean; micEnabled: boolean;
  // video
  quality: 'low' | 'medium' | 'high'; portalDepth: 1 | 2;
}
export const DEFAULT_KEYS: Record<string, string> = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', crouch: 'ControlLeft', jump: 'Space',
  interact: 'KeyE', alt: 'KeyF', inventory: 'Tab', light: 'KeyL', reload: 'KeyR', camera: 'KeyC', drop: 'KeyG', rotate: 'KeyR',
  showId: 'KeyI', talk: 'KeyV', chat: 'KeyT', ping: 'KeyQ', archive: 'KeyJ', build: 'KeyB', cord: 'KeyX', console: 'Backquote', emotes: 'KeyZ',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5', slot6: 'Digit6',
};
export const defaultSettings = (): Settings => ({
  seenWarning: false, playerName: 'Wanderer', playerKey: '',
  glitch: 1, warp: true, aberration: true, scanlines: true, flicker: true, grain: true, headBob: true, maskFrame: true, cameraSway: 1, fov: 75,
  subtitles: false, captionsAsked: false, subtitleSize: 2, colorMode: 'default', uiScale: 1, brightness: 1,
  sensitivity: 1, invertY: false, holdCrouch: true, keys: { ...DEFAULT_KEYS },
  master: 0.8, ambience: 0.8, effects: 0.9, voice: 1, music: 0.6, pushToTalk: true, micEnabled: false,
  quality: 'high', portalDepth: 2,
});
