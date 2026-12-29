import { afterEach, describe, expect, it } from 'vitest';
import { createSocket, type Socket } from 'node:dgram';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { isPrivate, openPort, publicAddress } from '../packages/server/src/nat.ts';
import { makeInvite, readInvite } from '@threshold/shared';

const done: (() => void)[] = []; afterEach(() => { for (const f of done.splice(0)) f(); });
const udp = (on: (m: Buffer, r: { port: number; address: string }, s: Socket) => void) => new Promise<number>(ok => { const s = createSocket('udp4'); s.on('message', (m, r) => on(m, r, s)); s.bind(0, '127.0.0.1', () => ok((s.address() as AddressInfo).port)); done.push(() => s.close()); });
/** A router that answers like a real one, quirks included. */
async function router(o: { ip?: string; permanentOnly?: boolean; taken?: number[]; deny?: boolean } = {}) {
  const maps = new Map<number, { client: string; port: number; lease: number }>(), log: string[] = [];
  const web = http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => {
    if (q.url === '/desc.xml') { r.end('<root><device><serviceList><service><serviceType>urn:schemas-upnp-org:service:Layer3Forwarding:1</serviceType><controlURL>/l3</controlURL></service></serviceList><deviceList><device><serviceList><service><serviceType>urn:schemas-upnp-org:service:WANIPConnection:1</serviceType><serviceId>x</serviceId><controlURL>/ctl/IPConn</controlURL></service></serviceList></device></deviceList></device></root>'); return; }
    const act = /#(\w+)"/.exec(String(q.headers.soapaction))?.[1] ?? '', v = (k: string) => new RegExp(`<${k}>([^<]*)`).exec(b)?.[1] ?? '', fail = (c: number) => { r.statusCode = 500; r.end(`<s:Envelope><UPnPError><errorCode>${c}</errorCode><errorDescription>no</errorDescription></UPnPError></s:Envelope>`); }; log.push(act);
    if (act === 'GetExternalIPAddress') r.end(`<u:R><NewExternalIPAddress>${o.ip ?? '203.0.113.7'}</NewExternalIPAddress></u:R>`);
    else if (act === 'AddPortMapping') { const e = Number(v('NewExternalPort')), l = Number(v('NewLeaseDuration')); if (o.deny) return fail(606); if (o.taken?.includes(e)) return fail(718); if (o.permanentOnly && l) return fail(725); maps.set(e, { client: v('NewInternalClient'), port: Number(v('NewInternalPort')), lease: l }); r.end('<ok/>'); }
    else { maps.delete(Number(v('NewExternalPort'))); r.end('<ok/>'); } }); });
  await new Promise<void>(ok => web.listen(0, '127.0.0.1', ok)); done.push(() => web.close()); const wp = (web.address() as AddressInfo).port;
  const ssdp = { host: '127.0.0.1', port: await udp((m, r, s) => { if (/M-SEARCH/.test(String(m))) s.send(`HTTP/1.1 200 OK\r\nCACHE-CONTROL: max-age=100\r\nLOCATION: http://127.0.0.1:${wp}/desc.xml\r\nST: x\r\n\r\n`, r.port, r.address); }) };
  return { ssdp, maps, log };
}
const stun = (ip = '203.0.113.7') => udp((m, r, s) => { const a = ip.split('.').map(Number), k = [0x21, 0x12, 0xa4, 0x42]; s.send(Buffer.concat([Buffer.from([1, 1, 0, 12, ...k]), m.subarray(8, 20), Buffer.from([0, 0x20, 0, 8, 0, 1, 0, 0, ...a.map((v, i) => v ^ k[i]!)])]), r.port, r.address); });
const base = { port: 2567, lan: ['127.0.0.1'], gateways: [], wait: 250 };

describe('opening the way in', () => {
  it('asks a UPnP router, reports the public address, and cleans up after itself', async () => {
    const r = await router(), o = await openPort({ ...base, ssdp: r.ssdp, stun: { host: '127.0.0.1', port: await stun() } }); expect(o).toMatchObject({ reach: 'open', how: 'upnp', publicIp: '203.0.113.7', port: 2567 });
    expect(r.maps.get(2567)).toEqual({ client: '127.0.0.1', port: 2567, lease: 7200 }); await o.close(); expect(r.maps.size).toBe(0); await o.close();
  });
  it('copes with routers that only do permanent openings, and with a port somebody else has', async () => {
    const r = await router({ permanentOnly: true, taken: [2567] }), o = await openPort({ ...base, ssdp: r.ssdp, stun: null }); expect(o.reach).toBe('open'); expect(o.port).not.toBe(2567); expect(r.maps.get(o.port)).toMatchObject({ port: 2567, lease: 0 });
  });
  it('says so when the provider shares one address between customers', async () => {
    for (const ip of ['100.72.4.9', '192.168.1.2']) { const r = await router({ ip }), o = await openPort({ ...base, ssdp: r.ssdp, stun: { host: '127.0.0.1', port: await stun('198.51.100.3') } }); expect(o).toMatchObject({ reach: 'cgnat', publicIp: '198.51.100.3' }); }
  });
  it('tells a router that refuses from no router at all', async () => {
    const r = await router({ deny: true }); expect((await openPort({ ...base, ssdp: r.ssdp, stun: null })).reach).toBe('refused');
    const silent = await udp(() => {}); expect(await openPort({ ...base, ssdp: { host: '127.0.0.1', port: silent }, stun: { host: '127.0.0.1', port: await stun() } })).toMatchObject({ reach: 'norouter', publicIp: '203.0.113.7' });
  });
  it('falls back to NAT-PMP', async () => {
    const got: number[] = [], silent = await udp(() => {}), pmp = await udp((m, r, s) => { if (m[1] === 0) s.send(Buffer.from([0, 128, 0, 0, 0, 0, 0, 1, 203, 0, 113, 7]), r.port, r.address); else { got.push(m.readUInt32BE(8)); const b = Buffer.alloc(16); b[1] = 130; m.copy(b, 8, 4, 6); b.writeUInt16BE(31000, 10); s.send(b, r.port, r.address); } });
    const o = await openPort({ ...base, ssdp: { host: '127.0.0.1', port: silent }, gateways: ['127.0.0.1'], pmpPort: pmp, stun: null }); expect(o).toMatchObject({ reach: 'open', how: 'natpmp', publicIp: '203.0.113.7', port: 31000 }); await o.close(); expect(got).toEqual([7200, 0]);
  });
  it('knows private addresses', () => { for (const a of ['10.0.0.1', '192.168.0.4', '172.20.1.1', '100.100.1.1', '169.254.3.3']) expect(isPrivate(a), a).toBe(true); for (const a of ['8.8.8.8', '172.32.0.1', '100.128.0.1', '203.0.113.7']) expect(isPrivate(a), a).toBe(false); void publicAddress; });
});
describe('invite codes', () => {
  it('carry both addresses and the room, and survive being pasted badly', () => {
    const c = makeInvite(['203.0.113.7:2567', '192.168.1.20:2567'], 'DHJXY'); expect(readInvite(c)).toEqual({ hosts: ['203.0.113.7:2567', '192.168.1.20:2567'], room: 'DHJXY' }); expect(readInvite(` ${c.toLowerCase().replace(/-/g, ' ')}\n`)).toEqual(readInvite(c)); console.log(c);
    expect(readInvite(makeInvite(['198.51.100.3:41234'], 'ABCDE'))).toEqual({ hosts: ['198.51.100.3:41234'], room: 'ABCDE' });
  });
  it('notice a typing mistake, and leave plain room codes alone', () => { const c = makeInvite(['203.0.113.7:2567'], 'DHJXY'), bad = (c[0] === '2' ? '3' : '2') + c.slice(1); expect(readInvite(bad)).toBeNull(); expect(readInvite('DHJXY')).toBeNull(); expect(makeInvite([], 'DHJXY')).toBe('DHJXY'); expect(readInvite('')).toBeNull(); });
});
