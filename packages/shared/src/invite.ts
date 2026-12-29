/** One code that says where a lobby is and which one it is. Letters that look alike are left out. */
const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 of them
export interface Invite { hosts: string[]; room: string }
const bytes = (host: string): number[] | null => { const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+):(\d+)$/.exec(host); if (!m) return null; const n = m.slice(1).map(Number); return n.slice(0, 4).some(v => v > 255) || n[4]! > 65535 ? null : [...n.slice(0, 4), n[4]! >> 8, n[4]! & 255]; };
/** `hosts` are ip:port, most likely first; one or two of them. */
export function makeInvite(hosts: string[], room: string): string {
  const b = hosts.map(bytes).filter((x): x is number[] => !!x).slice(0, 2).flat(); if (!b.length) return room;
  const sum = [...b, ...[...room].map(c => c.charCodeAt(0))].reduce((a, v) => (a * 31 + v) & 0xff, 7), all = [...b, sum]; let out = '', acc = 0, n = 0; for (const v of all) { acc = (acc << 8) | v; n += 8; while (n >= 5) { n -= 5; out += A[(acc >> n) & 31]; } } if (n) out += A[(acc << (5 - n)) & 31];
  return `${out.match(/.{4}(?=.{4})|.+$/g)!.join('-')}-${room}`;
}
/** null when the text is not an invite (it may still be a plain five-letter room code). */
export function readInvite(text: string): Invite | null {
  const s = text.toUpperCase().replace(/[^A-Z0-9]/g, ''), room = s.slice(-5), body = s.slice(0, -5), len = body.length === 12 ? 7 : body.length === 21 ? 13 : 0; if (!len) return null;
  const out: number[] = []; let acc = 0, n = 0; for (const c of body) { const v = A.indexOf(c); if (v < 0) return null; acc = ((acc << 5) | v) & 0xffff; n += 5; if (n >= 8) { n -= 8; out.push((acc >> n) & 255); } }
  const b = out.slice(0, len - 1), sum = [...b, ...[...room].map(c => c.charCodeAt(0))].reduce((a, v) => (a * 31 + v) & 0xff, 7); if (sum !== out[len - 1]) return null;
  const hosts: string[] = []; for (let i = 0; i < b.length; i += 6) hosts.push(`${b.slice(i, i + 4).join('.')}:${(b[i + 4]! << 8) | b[i + 5]!}`); return { hosts, room };
}
