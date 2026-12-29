/**
 * Opens one TCP port on the home router so friends can connect from anywhere, the way consoles and most games do it.
 * Speaks UPnP IGD first and NAT-PMP second, renews while the lobby is open and takes the opening away again afterwards.
 */
import { createSocket } from 'node:dgram';
import { randomBytes } from 'node:crypto';
import http from 'node:http';

export type Reach = 'open' | 'norouter' | 'refused' | 'cgnat' | 'offline';
export interface Opening { reach: Reach; how: 'upnp' | 'natpmp' | null; publicIp: string | null; port: number; close(): Promise<void> }
export interface NatOptions { port: number; lan: string[]; ssdp?: { host: string; port: number }; gateways?: string[]; pmpPort?: number; stun?: { host: string; port: number } | null; wait?: number }

const LEASE = 7200, NAME = 'THRESHOLD lobby';
/** Addresses that only mean something inside somebody's network, carrier-grade NAT included. */
export const isPrivate = (ip: string) => /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip);

function get(url: string, o: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<{ status: number; text: string }> {
  return new Promise((ok, bad) => {
    const q = http.request(url, { method: o.method ?? 'GET', headers: { ...o.headers, ...(o.body ? { 'content-length': Buffer.byteLength(o.body) } : {}) }, timeout: 4000 }, r => { let s = ''; r.setEncoding('utf8'); r.on('data', d => { if (s.length < 5e5) s += d; }); r.on('end', () => ok({ status: r.statusCode ?? 0, text: s })); });
    q.on('timeout', () => q.destroy(new Error('timed out'))); q.on('error', bad); q.end(o.body);
  });
}
const tag = (xml: string, name: string) => new RegExp(`<(?:\\w+:)?${name}[^>]*>\\s*([^<]*?)\\s*</`, 'i').exec(xml)?.[1] ?? '';

// ---- UPnP
interface Service { type: string; url: string; from: string }
/** Shout for routers on every network card, and keep whatever answers with a way to forward ports. */
async function findServices(o: NatOptions): Promise<Service[]> {
  const to = o.ssdp ?? { host: '239.255.255.250', port: 1900 }, seen = new Map<string, string>(), wait = o.wait ?? 2500;
  await Promise.all((o.lan.length ? o.lan : ['0.0.0.0']).map(ip => new Promise<void>(done => {
    const s = createSocket({ type: 'udp4', reuseAddr: true }), end = () => { try { s.close(); } catch { /* already closed */ } done(); };
    s.on('error', end); s.on('message', m => { const loc = /^location:\s*(http:\/\/\S+)/im.exec(m.toString())?.[1]; if (loc && !seen.has(loc)) seen.set(loc, ip); });
    s.bind(0, ip === '0.0.0.0' ? undefined : ip, () => {
      const ask = () => { for (const st of ['urn:schemas-upnp-org:device:InternetGatewayDevice:1', 'urn:schemas-upnp-org:device:InternetGatewayDevice:2', 'urn:schemas-upnp-org:service:WANIPConnection:1', 'upnp:rootdevice']) s.send(`M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`, to.port, to.host, () => {}); };
      ask(); setTimeout(ask, wait * 0.3); setTimeout(end, wait);
    });
  })));
  const out: Service[] = [];
  await Promise.all([...seen].map(async ([loc, from]) => {
    try {
      const xml = (await get(loc)).text, base = tag(xml, 'URLBase') || loc;
      for (const m of xml.matchAll(/<service>([\s\S]*?)<\/service>/gi)) { const type = tag(m[1]!, 'serviceType'), url = tag(m[1]!, 'controlURL'); if (/:(WANIPConnection|WANPPPConnection):\d/.test(type) && url) out.push({ type, url: new URL(url, base).href, from }); }
    } catch { /* a television or a printer, not a router */ }
  }));
  return out.sort((a, b) => Number(/PPP/.test(a.type)) - Number(/PPP/.test(b.type)));
}
async function soap(s: Service, action: string, args: Record<string, string | number> = {}): Promise<string> {
  const body = `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${action} xmlns:u="${s.type}">${Object.entries(args).map(([k, v]) => `<${k}>${v}</${k}>`).join('')}</u:${action}></s:Body></s:Envelope>`;
  const r = await get(s.url, { method: 'POST', headers: { 'content-type': 'text/xml; charset="utf-8"', soapaction: `"${s.type}#${action}"` }, body });
  if (r.status !== 200) throw Object.assign(new Error(tag(r.text, 'errorDescription') || `HTTP ${r.status}`), { code: Number(tag(r.text, 'errorCode')) || r.status });
  return r.text;
}
async function viaUpnp(o: NatOptions): Promise<{ ip: string; port: number; again(): Promise<unknown>; undo(): Promise<unknown> } | 'refused' | null> {
  const all = await findServices(o); let refused = false;
  for (const s of all) {
    const client = s.from === '0.0.0.0' ? o.lan[0] ?? '127.0.0.1' : s.from, args = (ext: number, lease: number) => ({ NewRemoteHost: '', NewExternalPort: ext, NewProtocol: 'TCP', NewInternalPort: o.port, NewInternalClient: client, NewEnabled: 1, NewPortMappingDescription: NAME, NewLeaseDuration: lease });
    for (const ext of [o.port, 20000 + (randomBytes(2).readUInt16BE() % 30000), 20000 + (randomBytes(2).readUInt16BE() % 30000)]) {
      let lease = LEASE; const add = () => soap(s, 'AddPortMapping', args(ext, lease));
      try { try { await add(); } catch (e) { if ((e as { code?: number }).code !== 725) throw e; lease = 0; await add(); } } // some routers only do permanent
      catch (e) { refused = true; if ((e as { code?: number }).code === 718) continue; break; } // taken by another machine: try another number
      const ip = tag(await soap(s, 'GetExternalIPAddress').catch(() => ''), 'NewExternalIPAddress');
      return { ip, port: ext, again: add, undo: () => soap(s, 'DeletePortMapping', { NewRemoteHost: '', NewExternalPort: ext, NewProtocol: 'TCP' }) };
    }
  }
  return refused ? 'refused' : null;
}

// ---- NAT-PMP
function udp(host: string, port: number, msg: Buffer, good: (m: Buffer) => boolean, tries = 3): Promise<Buffer | null> {
  return new Promise(done => {
    const s = createSocket('udp4'); let n = 0, h: NodeJS.Timeout; const end = (v: Buffer | null) => { clearTimeout(h); try { s.close(); } catch { /* closed */ } done(v); };
    s.on('error', () => end(null)); s.on('message', m => { if (good(m)) end(m); }); const go = () => { if (n++ >= tries) return end(null); s.send(msg, port, host, e => { if (e) end(null); }); h = setTimeout(go, 250 * n); }; go();
  });
}
async function viaPmp(o: NatOptions): Promise<{ ip: string; port: number; again(): Promise<unknown>; undo(): Promise<unknown> } | null> {
  const gws = o.gateways ?? [...new Set(o.lan.flatMap(a => { const p = a.split('.').slice(0, 3).join('.'); return [`${p}.1`, `${p}.254`]; }))], port = o.pmpPort ?? 5351;
  const found = await Promise.all(gws.map(async g => ({ g, m: await udp(g, port, Buffer.from([0, 0]), m => m.length >= 12 && m[1] === 128 && m.readUInt16BE(2) === 0) }))); const hit = found.find(f => f.m); if (!hit) return null;
  const map = (life: number) => { const b = Buffer.alloc(12); b[1] = 2; b.writeUInt16BE(o.port, 4); b.writeUInt16BE(life ? o.port : 0, 6); b.writeUInt32BE(life, 8); return udp(hit.g, port, b, m => m.length >= 16 && m[1] === 130); };
  const r = await map(LEASE); if (!r || r.readUInt16BE(2) !== 0) return null;
  return { ip: [...hit.m!.subarray(8, 12)].join('.'), port: r.readUInt16BE(10), again: () => map(LEASE), undo: () => map(0) };
}

/** What address the internet sees, by STUN. Needed even when the router will not talk to us. */
export async function publicAddress(o: { host: string; port: number }): Promise<string | null> {
  const id = randomBytes(12), q = Buffer.concat([Buffer.from([0, 1, 0, 0, 0x21, 0x12, 0xa4, 0x42]), id]);
  const m = await udp(o.host, o.port, q, r => r.length >= 20 && r.readUInt16BE(0) === 0x0101 && r.subarray(8, 20).equals(id)); if (!m) return null;
  for (let i = 20; i + 4 <= m.length;) { const t = m.readUInt16BE(i), n = m.readUInt16BE(i + 2); if ((t === 0x20 || t === 1) && m[i + 5] === 1) return [...m.subarray(i + 8, i + 12)].map((b, k) => t === 0x20 ? b ^ [0x21, 0x12, 0xa4, 0x42][k]! : b).join('.'); i += 4 + n + ((4 - (n % 4)) % 4); }
  return null;
}

export async function openPort(o: NatOptions): Promise<Opening> {
  const [up, seen] = await Promise.all([viaUpnp(o).catch(() => null), o.stun === null ? null : publicAddress(o.stun ?? { host: 'stun.l.google.com', port: 19302 })]);
  const m = up && up !== 'refused' ? up : await viaPmp(o).catch(() => null), none = { how: null, port: o.port, publicIp: seen, close: async () => {} } as const;
  if (!m) return { ...none, reach: up === 'refused' ? 'refused' : seen || o.lan.length ? 'norouter' : 'offline' };
  let timer: NodeJS.Timeout | null = setInterval(() => { void m.again().catch(() => {}); }, (LEASE / 2) * 1000); timer.unref?.();
  const close = async () => { if (!timer) return; clearInterval(timer); timer = null; await Promise.race([m.undo().catch(() => {}), new Promise(r => setTimeout(r, 1500))]); };
  // the router opened, but if its own outside address is private there is another router (or the provider) in front of it
  const how = up && up !== 'refused' ? 'upnp' as const : 'natpmp' as const, ip = m.ip && !isPrivate(m.ip) ? m.ip : seen;
  return { reach: (m.ip && isPrivate(m.ip)) || (m.ip && seen && m.ip !== seen) ? 'cgnat' : 'open', how, publicIp: ip ?? null, port: m.port, close };
}
