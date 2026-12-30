/** Gestures and dances. The host decides whether one may start and when it ends; the choreography lives with the renderer. */
export interface EmoteDef {
  id: string; name: string;
  /** seconds, or 0 to go on until something ends it */ dur: number;
  /** only the arms: carries on while walking */ walk?: boolean;
  /** a small sound others can hear: how far it carries, and how often */ noise?: { r: number; every: number };
}
export const EMOTES: readonly EmoteDef[] = [
  { id: 'wave', name: 'Wave', dur: 2.6, walk: true },
  { id: 'point', name: 'Point', dur: 2.2, walk: true },
  { id: 'thumbs', name: 'Thumbs up', dur: 2, walk: true },
  { id: 'beckon', name: 'Come here', dur: 2.4, walk: true },
  { id: 'halt', name: 'Stop', dur: 2.2, walk: true },
  { id: 'salute', name: 'Salute', dur: 2.1, walk: true },
  { id: 'shrug', name: 'Shrug', dur: 2.1 },
  { id: 'clap', name: 'Clap', dur: 0, noise: { r: 5, every: 0.76 } },
  { id: 'laugh', name: 'Laugh', dur: 3.4, noise: { r: 6, every: 1.2 } },
  { id: 'facepalm', name: 'Facepalm', dur: 3 },
  { id: 'sit', name: 'Sit down', dur: 0 },
  { id: 'sidestep', name: 'Side-step', dur: 0 },
  { id: 'bounce', name: 'Hands up', dur: 0 },
  { id: 'robot', name: 'Robot', dur: 0 },
];
export const emoteDef = (id: string | null | undefined): EmoteDef | undefined => EMOTES.find(e => e.id === id);
/** What somebody is doing with themselves. `yaw` is the way they were facing when it began: the body stays that way while they look around. */
export interface EmoteView { id: string; at: number; yaw: number }
