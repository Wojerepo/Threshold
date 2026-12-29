/** Dedicated server. threshold-server [--port 2567] [--host 0.0.0.0] [--data ./data] */
import { parseArgs } from 'node:util';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { openPort, startServer, VERSION } from './lib.ts';

const { values: a } = parseArgs({ options: { port: { type: 'string' }, host: { type: 'string' }, data: { type: 'string' }, 'open-port': { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
if (a.help) {
  console.log(`THRESHOLD dedicated server ${VERSION}
  --port <n>    default 2567          (env THRESHOLD_PORT)
  --host <ip>   default 0.0.0.0       (env THRESHOLD_HOST)
  --data <dir>  default ./data        (env THRESHOLD_DATA)
  --open-port   ask the home router to let friends in (UPnP or NAT-PMP)
  THRESHOLD_ADMIN_TOKEN  allows remote save management with "Authorization: Bearer <token>"`);
  process.exit(0);
}
const port = Number(a.port ?? process.env.THRESHOLD_PORT ?? 2567);
if (!Number.isInteger(port) || port < 0 || port > 65535) { console.error('Invalid port'); process.exit(2); }
const host = a.host ?? process.env.THRESHOLD_HOST ?? '0.0.0.0', dataDir = resolve(a.data ?? process.env.THRESHOLD_DATA ?? 'data');
try {
  const s = await startServer({ port, host, dataDir, log: m => console.log(new Date().toISOString(), m) });
  console.log(`THRESHOLD ${VERSION} listening on http://${host}:${s.port} (data: ${dataDir})`);
  if (host === '0.0.0.0') for (const n of Object.values(networkInterfaces()).flat()) if (n && n.family === 'IPv4' && !n.internal) console.log(`  LAN: http://${n.address}:${s.port}`);
  const lan = Object.values(networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal).map(n => n!.address);
  const opened = a['open-port'] ? await openPort({ port: s.port, lan }) : null;
  if (opened) console.log(opened.reach === 'open' ? `  Internet: http://${opened.publicIp}:${opened.port}` : `  The router did not open the port (${opened.reach}). Forward TCP ${s.port} to this machine by hand.`);
  let stopping = false;
  const stop = async (code: number) => {
    if (stopping) return; stopping = true;
    setTimeout(() => process.exit(code || 1), 8000).unref(); // saves are already on disk by then
    try { await opened?.close(); await s.close(); } finally { process.exit(code); }
  };
  process.on('SIGTERM', () => void stop(0)); process.on('SIGINT', () => void stop(0));
  process.on('uncaughtException', e => { console.error('Fatal:', e); try { s.flush(); } catch { /* nothing left to do */ } void stop(1); });
  process.on('unhandledRejection', e => console.error('Unhandled rejection:', e));
} catch (e) {
  console.error((e as NodeJS.ErrnoException).code === 'EADDRINUSE' ? `Port ${port} is already in use. Try --port ${port + 1}.` : e);
  process.exit(1);
}
