import { contextBridge, ipcRenderer } from 'electron';
declare const __VERSION__: string;
const api = {
  version: __VERSION__,
  /** Open the built-in server to the LAN (idempotent). */
  host: (): Promise<{ address: string; port: number }> => ipcRenderer.invoke('threshold:host'),
  lanAddresses: (): Promise<string[]> => ipcRenderer.invoke('threshold:lan'),
  quit: (): Promise<void> => ipcRenderer.invoke('threshold:quit'),
};
export type ThresholdDesktop = typeof api;
contextBridge.exposeInMainWorld('thresholdDesktop', api);
