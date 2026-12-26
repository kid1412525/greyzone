// ============================================================
// GREYZONE — a room of up to 4 players: who is there, and messages between them.
// 1. The meeting place is a channel of Supabase Realtime named after the room code (tests: BroadcastChannel, tabs of one browser).
// 2. Every pair then opens a direct connection (WebRTC): 'fast' for positions and shots (may get lost), 'sure' for hits and scores (in order).
// 3. When no direct connection comes up within 9 s (strict networks) the pair keeps talking through the channel, with fewer position messages.
// Link: send(msg, to?) · fast(msg) · on.msg(from, msg) · on.peers(list) · on.lost(text) · close()
// ============================================================
import { ONLINE } from './config.js';

export const MAX_PEERS = 4;
const conf = () => (typeof window !== 'undefined' && window.gzOnlineTest) || ONLINE;
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => LETTERS[b % LETTERS.length]).join('');
export const cleanCode = (s) => { s = String(s || '').normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 6 ? s : null; };
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Meeting place: { send(o), onmsg, onopen, onclose, close() } */
function channel(code) {
  const C = conf(), ch = { onmsg: null, onopen: null, onclose: null };
  if (C.local) { const b = new BroadcastChannel(`gz-${code}`); b.onmessage = (e) => ch.onmsg?.(e.data); ch.send = (o) => b.postMessage(o); ch.close = () => b.close(); setTimeout(() => ch.onopen?.(), 0); return ch; }
  const topic = `realtime:gz-${code}`; let ws = null, ref = 0, beat = 0, shut = false, tries = 0, joined = '';
  const put = (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ ref: String(++ref), ...o })); };
  const open = () => {
    ws = new WebSocket(`${C.url.replace(/^http/, 'ws').replace(/\/+$/, '')}/realtime/v1/websocket?apikey=${encodeURIComponent(C.key)}&vsn=1.0.0`);
    ws.onopen = () => { joined = String(ref + 1); put({ topic, event: 'phx_join', join_ref: joined, payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } } }); clearInterval(beat); beat = setInterval(() => put({ topic: 'phoenix', event: 'heartbeat', payload: {} }), 25000); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.topic !== topic) return;
      if (m.event === 'broadcast' && m.payload?.event === 'gz') ch.onmsg?.(m.payload.payload);
      else if (m.event === 'phx_reply' && m.ref === joined) { if (m.payload?.status === 'ok') { tries = 0; ch.onopen?.(); } else { shut = true; ws.close(); ch.onclose?.('部屋に入れない（サーバーの設定を確かめる）'); } } };
    ws.onclose = () => { clearInterval(beat); if (shut) return; if (++tries > 5) ch.onclose?.('サーバーとの接続が切れた'); else setTimeout(() => { if (!shut) open(); }, 700 * tries); };
  };
  ch.send = (o) => put({ topic, event: 'broadcast', join_ref: joined, payload: { type: 'broadcast', event: 'gz', payload: o } });
  ch.close = () => { shut = true; clearInterval(beat); put({ topic, event: 'phx_leave', payload: {} }); ws?.close(); };
  open(); return ch;
}

export class Link {
  /** me: what the others are told about this player ({ name, … }). */
  constructor(code, me, on = {}) {
    this.code = code; this.id = rid(); this.me = me; this.on = on; this.peers = new Map(); this.t0 = Date.now(); this.closed = false; this.full = false;
    this.away = () => this.close(); window.addEventListener('pagehide', this.away);      // a closed tab says goodbye
    this.ch = channel(code); this.ch.onmsg = (o) => this.hear(o); this.ch.onclose = (t) => { if (!this.direct()) this.fail(t); };
    this.ch.onopen = () => { this.open = true; this.hello(); };
    this.tick = setInterval(() => this.pulse(), 1000);
  }
  /** Everybody has a direct line (then a lost server does not matter). */
  direct() { return this.peers.size > 0 && [...this.peers.values()].every((p) => p.ok); }
  fail(t) { if (this.closed) return; this.close(); this.on.lost?.(t); }
  hello(to) { this.ch.send({ k: 'hi', f: this.id, t: to, at: this.t0, me: this.me }); }
  list() { return [{ id: this.id, at: this.t0, me: this.me, self: true }, ...[...this.peers.values()].map((p) => ({ id: p.id, at: p.at, me: p.me, ok: p.ok, ping: p.ping }))].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)); }
  /** The one who has been here longest keeps the score. */
  get host() { return this.list()[0].id; }
  get isHost() { return this.host === this.id; }

  hear(o) {
    if (this.closed || !o || typeof o !== 'object' || o.f === this.id || (o.t && o.t !== this.id) || typeof o.f !== 'string' || o.f.length > 40) return;
    let p = this.peers.get(o.f);
    if (o.k === 'hi') {
      const first = !p;
      if (first) {
        if (this.peers.size >= MAX_PEERS - 1) { this.ch.send({ k: 'full', f: this.id, t: o.f }); return; }
        p = { id: o.f, me: o.me || {}, at: +o.at || Date.now(), seen: performance.now(), born: performance.now(), ok: false, ping: 0, ice: [] }; this.peers.set(p.id, p);
        this.hello(o.f); if (this.id < o.f) this.call(p);
      }
      p.me = o.me || p.me; p.seen = performance.now(); if (first) this.on.peers?.(this.list()); return;
    }
    if (o.k === 'full') { if (!this.peers.size) this.fail('部屋がいっぱい（4人まで）'); return; }
    if (!p) { this.hello(o.f); return; }
    p.seen = performance.now();
    if (o.k === 'bye') this.drop(p);
    else if (o.k === 'sig') this.sig(p, o.d).catch((e) => console.info('[link]', e.message));
    else if (o.k === 'm') this.take(p, o.d);
  }
  pc(p) {
    if (p.pc) return p.pc; const pc = p.pc = new RTCPeerConnection({ iceServers: conf().local ? [] : STUN });
    pc.onicecandidate = (e) => { if (e.candidate) this.ch.send({ k: 'sig', f: this.id, t: p.id, d: { c: e.candidate.toJSON() } }); };
    pc.ondatachannel = (e) => this.wire(p, e.channel);
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && p.ok) { p.ok = false; this.on.peers?.(this.list()); } };
    return pc;
  }
  wire(p, c) {
    p[c.label] = c;
    c.onmessage = (e) => { p.seen = performance.now(); try { this.take(p, JSON.parse(e.data)); } catch (err) { console.warn('[link]', err); } };
    c.onopen = () => { if (p.fast?.readyState === 'open' && p.sure?.readyState === 'open' && !p.ok) { p.ok = true; this.on.peers?.(this.list()); } };
    c.onclose = () => { p.ok = false; p.cut = true; };
  }
  async call(p) { const pc = this.pc(p); this.wire(p, pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 })); this.wire(p, pc.createDataChannel('sure')); await pc.setLocalDescription(await pc.createOffer()); this.ch.send({ k: 'sig', f: this.id, t: p.id, d: { s: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } } }); }
  async sig(p, d) {
    const pc = this.pc(p);
    if (d?.s) {
      await pc.setRemoteDescription(d.s); for (const c of p.ice.splice(0)) await pc.addIceCandidate(c);
      if (d.s.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); this.ch.send({ k: 'sig', f: this.id, t: p.id, d: { s: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } } }); }
    } else if (d?.c) { if (pc.remoteDescription) await pc.addIceCandidate(d.c); else p.ice.push(d.c); }
  }
  take(p, m) {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'ping') { this.to(p, { k: 'pong', t: m.t }); return; }
    if (m.k === 'pong') { p.ping = Math.round(performance.now() - m.t); return; }
    this.on.msg?.(p.id, m);
  }
  to(p, m) { if (p.ok && p.sure?.readyState === 'open') p.sure.send(JSON.stringify(m)); else this.ch.send({ k: 'm', f: this.id, t: p.id, d: m }); }
  /** Must arrive, in order. */
  send(m, id = null) { for (const p of this.peers.values()) if (!id || p.id === id) this.to(p, m); }
  /** Newest counts; may get lost. Through the server only every 4th one goes out (weight 0) — shots (weight 1) always do. */
  fast(m, weight = 0) {
    const s = JSON.stringify(m); let far = false; this.nth = (this.nth || 0) + (weight ? 0 : 1);
    for (const p of this.peers.values()) if (p.ok && p.fast?.readyState === 'open') { if (p.fast.bufferedAmount < 60000) p.fast.send(s); } else if (performance.now() - p.born > 9000) far = p;
    if (far && (weight || this.nth % 4 === 0)) for (const p of this.peers.values()) if (!p.ok) this.ch.send({ k: 'm', f: this.id, t: p.id, d: m });
  }
  pulse() {
    const now = performance.now(), slept = now - (this.pulsed || now); this.pulsed = now; this.beat = (this.beat || 0) + 1;
    if (slept > 2500) for (const p of this.peers.values()) p.seen = Math.max(p.seen, now - 2000);      // it was I who stood still (building a map): their messages are still waiting to be read
    for (const p of [...this.peers.values()]) { if (now - p.seen > (p.ok ? 45000 : p.cut ? 8000 : 20000)) this.drop(p); else if (this.beat % 2 === 0) this.to(p, { k: 'ping', t: now }); }
    if (this.open && this.beat % 5 === 0 && this.peers.size < MAX_PEERS - 1) this.hello();
  }
  drop(p) { if (!this.peers.delete(p.id)) return; try { p.pc?.close(); } catch (e) { /* */ } this.on.peers?.(this.list(), p.id); }
  close() { if (this.closed) return; this.closed = true; window.removeEventListener('pagehide', this.away); clearInterval(this.tick); try { this.ch.send({ k: 'bye', f: this.id }); } catch (e) { /* */ } for (const p of this.peers.values()) try { p.pc?.close(); } catch (e) { /* */ } this.peers.clear(); setTimeout(() => this.ch.close(), 60); }
}
