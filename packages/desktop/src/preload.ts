import { contextBridge, ipcRenderer } from 'electron';
declare const __VERSION__: string;
const api = {
  version: __VERSION__,
  /** Open the built-in server to the LAN (idempotent). */
  host: (): Promise<{ address: string; port: number }> => ipcRenderer.invoke('threshold:host'),
  /** Ask the router for a way in from the internet. */
  reach: (): Promise<{ reach: 'open' | 'norouter' | 'refused' | 'cgnat' | 'offline'; publicIp: string | null; port: number; address: string; localPort: number }> => ipcRenderer.invoke('threshold:reach'),
  /** Take that way in away again. */
  unreach: (): Promise<void> => ipcRenderer.invoke('threshold:unreach'),
  lanAddresses: (): Promise<string[]> => ipcRenderer.invoke('threshold:lan'),
  quit: (): Promise<void> => ipcRenderer.invoke('threshold:quit'),
};
export type ThresholdDesktop = typeof api;
contextBridge.exposeInMainWorld('thresholdDesktop', api);
