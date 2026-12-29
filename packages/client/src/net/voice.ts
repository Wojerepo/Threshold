/**
 * Proximity voice: a WebRTC mesh signalled through the host. The host never carries audio.
 * For each pair the player with the lower id is "impolite": it opens the audio transceiver and wins offer collisions.
 * Every message carries the sender's session nonce `s`, so a peer that reloaded its page is recognised and re-dialled.
 */
import type { GameEvent, Settings } from '@threshold/shared';
import type { GameView, IAudio, Session } from '../contracts.ts';

export const DEFAULT_ICE: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
export interface VoiceOptions { iceServers?: RTCIceServer[] }
type Signal = { s: string; hello?: true; description?: { type: RTCSdpType; sdp: string }; candidate?: RTCIceCandidateInit | null };
interface Peer {
  id: string; pc: RTCPeerConnection; polite: boolean; nonce: string | null;
  makingOffer: boolean; ignoreOffer: boolean; tx: RTCRtpTransceiver | null; pending: RTCIceCandidateInit[];
  bornAt: number; failures: number; missing: number; chain: Promise<void>;
}
const GATE_OPEN = 0.012, GATE_HOLD_MS = 350, SEND_MS = 200;

export class VoiceChat {
  /** Shown to the player when the microphone cannot be used. */
  onError: ((text: string) => void) | null = null;
  /** Own microphone loudness 0..1 while transmitting, for a HUD meter. */
  level = 0;
  private peers = new Map<string, Peer>();
  private failures = new Map<string, number>();
  private nonce = Math.random().toString(36).slice(2, 10);
  private talking = false; private disposed = false; private transmitting = false;
  private mic: { stream: MediaStream; track: MediaStreamTrack; probe: MediaStreamTrack; ctx: AudioContext; an: AnalyserNode; buf: Float32Array<ArrayBuffer> } | null = null;
  private micWanted = 0; private micBusy = false; private gateUntil = 0; private sentAt = 0; private sentLevel = 0;
  private timer: ReturnType<typeof setInterval>;
  private ice: RTCIceServer[];

  constructor(private session: Session, private audio: IAudio, private settings: Settings, opts: VoiceOptions = {}) {
    this.ice = opts.iceServers ?? DEFAULT_ICE;
    this.timer = setInterval(() => this.pump(), 40);
    if (settings.micEnabled) void this.openMic();
  }
  static get supported() { return typeof RTCPeerConnection !== 'undefined'; }

  applySettings(s: Settings) {
    this.settings = s;
    if (s.micEnabled) void this.openMic(); else this.closeMic();
  }
  /** Push-to-talk key state. */
  setTalking(on: boolean) { this.talking = on; if (on && this.settings.micEnabled) void this.openMic(); }

  /** Call every frame (or at least a few times a second): keeps one connection per player present. */
  update(view: GameView) {
    if (this.disposed || !VoiceChat.supported || !this.session.playerId) return;
    const now = performance.now(), here = new Set<string>();
    for (const p of view.players) {
      if (p.id.startsWith('ph')) continue;         // hallucinated by the simulation: nobody to call
      here.add(p.id);
      const peer = this.peers.get(p.id);
      if (!peer) this.dial(p.id, true);
      else if (peer.pc.connectionState !== 'connected' && now - peer.bornAt > 12_000 + 6_000 * Math.min(peer.failures, 8)) this.redial(peer);
      else peer.missing = 0;
    }
    for (const peer of [...this.peers.values()]) if (!here.has(peer.id)) {
      if (!peer.missing) peer.missing = now; else if (now - peer.missing > 4000) this.drop(peer);
    }
  }

  private send(to: string, m: Omit<Signal, 's'>) { this.session.send({ t: 'voice', to, data: { s: this.nonce, ...m } }); }
  private dial(id: string, announce: boolean): Peer {
    const pc = new RTCPeerConnection({ iceServers: this.ice, bundlePolicy: 'max-bundle' });
    const polite = this.session.playerId > id;
    const p: Peer = { id, pc, polite, nonce: null, makingOffer: false, ignoreOffer: false, tx: null, pending: [], bornAt: performance.now(), failures: this.failures.get(id) ?? 0, missing: 0, chain: Promise.resolve() };
    this.peers.set(id, p);
    pc.onnegotiationneeded = async () => {
      try {
        p.makingOffer = true;
        await pc.setLocalDescription();
        this.sendDescription(p);
      } catch (e) { if (pc.signalingState !== 'closed') console.warn('[voice] offer', e); }
      finally { p.makingOffer = false; }
    };
    pc.onicecandidate = e => { if (this.peers.get(id) === p) this.send(id, { candidate: e.candidate ? e.candidate.toJSON() : null }); };
    pc.oniceconnectionstatechange = () => { if (pc.iceConnectionState === 'failed') pc.restartIce(); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') { this.failures.delete(id); p.failures = 0; } };
    pc.ontrack = e => { if (this.peers.get(id) === p) this.audio.attachVoice(id, e.streams[0] ?? new MediaStream([e.track])); };
    if (!polite) this.adopt(p, pc.addTransceiver('audio', { direction: 'sendrecv' }));
    else if (announce) this.send(id, { hello: true });
    return p;
  }
  private sendDescription(p: Peer) { const d = p.pc.localDescription; if (d) this.send(p.id, { description: { type: d.type, sdp: d.sdp } }); }
  private adopt(p: Peer, tx: RTCRtpTransceiver) { p.tx = tx; tx.direction = 'sendrecv'; void tx.sender.replaceTrack(this.mic?.track ?? null).catch(() => {}); }
  private drop(p: Peer) {
    if (this.peers.get(p.id) === p) { this.peers.delete(p.id); this.audio.detachVoice(p.id); }
    p.pc.onicecandidate = p.pc.ontrack = p.pc.onnegotiationneeded = null;
    p.pc.close();
  }
  private redial(p: Peer) { this.failures.set(p.id, p.failures + 1); this.drop(p); this.dial(p.id, true); }

  handle(ev: Extract<GameEvent, { e: 'voice' }>) {
    if (this.disposed || !VoiceChat.supported) return;
    const m = ev.data as Signal | null;
    if (!m || typeof m !== 'object' || typeof m.s !== 'string') return;
    let p = this.peers.get(ev.from);
    if (p && ((p.nonce !== null && p.nonce !== m.s) || (m.hello && p.pc.connectionState !== 'new' && p.pc.connectionState !== 'connected'))) { this.drop(p); p = undefined; } // other side restarted
    const known = !!p;
    p ??= this.dial(ev.from, false);
    p.nonce = m.s;
    const peer = p;
    if (m.hello) { if (known && !peer.polite && peer.pc.signalingState === 'have-local-offer') this.sendDescription(peer); return; } // first offer may have been sent before they were listening
    peer.chain = peer.chain.then(() => this.signal(peer, m)).catch(e => { if (peer.pc.signalingState !== 'closed') console.warn('[voice] signal', e); });
  }
  private async signal(p: Peer, m: Signal) {
    const pc = p.pc;
    if (m.description) {
      const d = m.description;
      if (d.type === 'answer' && pc.signalingState !== 'have-local-offer') return;            // duplicate
      const collision = d.type === 'offer' && (p.makingOffer || pc.signalingState !== 'stable');
      p.ignoreOffer = !p.polite && collision;
      if (p.ignoreOffer) return;
      await pc.setRemoteDescription(d);
      for (const c of p.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      if (d.type === 'offer') {
        const tx = pc.getTransceivers()[0];
        if (tx && p.tx !== tx) this.adopt(p, tx);
        await pc.setLocalDescription();
        this.sendDescription(p);
      }
    } else if (m.candidate) {
      if (!pc.remoteDescription) { p.pending.push(m.candidate); return; }
      try { await pc.addIceCandidate(m.candidate); } catch (e) { if (!p.ignoreOffer) throw e; }
    }
  }

  private async openMic() {
    if (this.mic || this.micBusy || this.disposed || performance.now() < this.micWanted) return;
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!md?.getUserMedia) { this.micWanted = Infinity; this.onError?.('Your browser only allows the microphone on https pages or on this computer. The desktop app has no such limit.'); return; }
    this.micBusy = true;
    try {
      const stream = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const track = stream.getAudioTracks()[0]!;
      if (this.disposed || !this.settings.micEnabled) { track.stop(); return; }
      const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 1024;
      // measure a clone: the original is muted whenever the gate is closed
      const probe = track.clone();
      ctx.createMediaStreamSource(new MediaStream([probe])).connect(an);
      void ctx.resume();
      track.enabled = false;
      track.onended = () => { this.closeMic(); this.onError?.('The microphone was disconnected.'); };
      this.mic = { stream, track, probe, ctx, an, buf: new Float32Array(an.fftSize) };
      for (const p of this.peers.values()) void p.tx?.sender.replaceTrack(track).catch(() => {});
    } catch (e) {
      this.micWanted = performance.now() + 5000;
      const n = (e as Error).name;
      this.onError?.(n === 'NotAllowedError' ? 'Microphone access was denied, so nobody can hear you.' : n === 'NotFoundError' ? 'No microphone was found.' : 'The microphone could not be started.');
    } finally { this.micBusy = false; }
  }
  private closeMic() {
    const m = this.mic; this.mic = null;
    if (m) {
      m.track.onended = null; m.track.stop(); m.probe.stop(); void m.ctx.close();
      for (const p of this.peers.values()) void p.tx?.sender.replaceTrack(null).catch(() => {});
    }
    this.micWanted = 0; this.pump();
  }
  /** Gate, meter and the 5 Hz loudness report that lets entities hear the player. */
  private pump() {
    if (this.disposed) return;
    const now = performance.now(), m = this.mic;
    let rms = 0;
    if (m) { m.an.getFloatTimeDomainData(m.buf); for (const v of m.buf) rms += v * v; rms = Math.sqrt(rms / m.buf.length); }
    if (rms > GATE_OPEN) this.gateUntil = now + GATE_HOLD_MS;
    const on = !!m && this.settings.micEnabled && (this.settings.pushToTalk ? this.talking : now < this.gateUntil);
    this.transmitting = on;
    if (m && m.track.enabled !== on) m.track.enabled = on;
    this.level = on && now < this.gateUntil ? Math.min(1, rms * 7) : 0;
    if (now - this.sentAt >= SEND_MS && (this.level > 0 || this.sentLevel > 0)) {
      this.sentAt = now; this.sentLevel = Math.round(this.level * 100) / 100;
      this.session.send({ t: 'talking', level: this.sentLevel });
    }
  }
  get isTransmitting() { return this.transmitting; }
  /** player id -> WebRTC connection state */
  get states(): Record<string, RTCPeerConnectionState> { return Object.fromEntries([...this.peers].map(([k, p]) => [k, p.pc.connectionState])); }

  dispose() {
    if (this.disposed) return;
    this.closeMic();
    this.disposed = true;
    clearInterval(this.timer);
    for (const p of [...this.peers.values()]) this.drop(p);
  }
}
