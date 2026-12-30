// Playing with other people: the lobby screen, the connection, and keeping one round the same on every device.
import { $ } from './util.js';
import { SKINS } from './actors.js';
import { KINDS, ORDER } from './kinds.js';

export const SITE = 'https://istoot-arcade.onrender.com', OK = /(^|\.)onrender\.com$|^localhost$|^127\./.test(location.hostname);
const MAPN = { forest: 'Forest', mine: 'Cave mine', school: 'School', street: 'Samewell' }, DIFFN = { easy: 'Easy', normal: 'Normal', night: 'Nightmare' }, WISH = ["Don't mind", 'Hide', 'Be the monster'], WHY = { none: 'No room with that code. Check the letters and try again.', full: 'That room is full.', busy: 'All rooms are taken right now. Try again in a few minutes.' };

export class Net {
  constructor(game, save, keep) { this.G = game; this.save = save; this.keep = keep; this.ws = null; this.room = null; this.id = 0; this.seat = -1; this.on = false; this.out = []; save.wish ??= 0; save.name ??= ''; this.ui(); }
  get host() { return this.on && this.hostId === this.id; }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }

  // ---- lobby -------------------------------------------------------------------------------------------
  ui() {
    $('goNet').onclick = () => { this.G.click(); if (!OK) { const l = document.createElement('a'); l.href = SITE + '/still'; l.target = '_blank'; l.rel = 'noopener'; document.body.append(l); l.click(); l.remove(); return; } this.show(); }; $('nName').value = this.save.name; $('nName').oninput = () => { this.save.name = $('nName').value.slice(0, 12); this.keep(); }; $('nMake').onclick = () => this.join({}); $('nQuick').onclick = () => this.join({ quick: 1 }); $('nJoin').onclick = () => { const c = $('nCode').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) return this.say('A room code has four letters.'); this.join({ room: c }); }; $('nCode').onkeydown = e => { if (e.key === 'Enter') $('nJoin').click(); }; $('nBack').onclick = () => { this.G.click(); this.leave(); $('net').hidden = true; }; $('nLeave').onclick = () => { this.G.click(); this.leave(); this.show(); }; $('nGo').onclick = () => { this.G.click(); this.send({ t: 'go' }); };
    $('nWish').innerHTML = WISH.map((w, i) => `<button role="radio" data-w="${i}">${w}</button>`).join(''); $('nWish').onclick = e => { const w = e.target.dataset.w; if (w === undefined) return; this.G.click(); this.save.wish = +w; this.keep(); this.set(); this.paint(); }; $('nMon').innerHTML = ORDER.map(k => `<button role="radio" data-k="${k}">${KINDS[k].name}</button>`).join(''); $('nMon').onclick = e => { const k = e.target.dataset.k; if (!k) return; this.save.mon = k; this.keep(); this.G.pickMon(k); this.set(); this.paint(); }; $('nMap').innerHTML = Object.entries(MAPN).map(([k, n]) => `<button role="radio" data-k="${k}">${n}</button>`).join(''); $('nDiff').innerHTML = Object.entries(DIFFN).map(([k, n]) => `<button role="radio" data-k="${k}">${n}</button>`).join(''); for (const [id, f] of [['nMap', 'map'], ['nDiff', 'diff']]) $(id).onclick = e => { const k = e.target.dataset.k; if (!k || !this.mine) return; this.G.click(); this.set({ [f]: k }); };
    $('nCopy').onclick = async () => { const u = `${SITE}/still?room=${this.room.code}`; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: 'Hold Still', text: 'Come and hide from the monster with me', url: u }); else { await navigator.clipboard.writeText(u); $('nCopy').textContent = 'Link copied'; setTimeout(() => { $('nCopy').textContent = 'Copy invite link'; }, 1800); } } catch (e) { if (e?.name !== 'AbortError') this.say(u); } };
    const c = new URLSearchParams(location.search).get('room'); if (OK && c && /^[a-z]{4}$/i.test(c)) this.invite = c.toUpperCase();
  }
  get mine() { return this.room && !this.room.quick && this.room.owner === this.id; }
  say(t) { $('nSay').textContent = t || ''; }
  show() { $('net').hidden = false; this.paint(); }
  skin() { return Math.max(0, SKINS.findIndex(s => s.id === this.G.skinId())); }
  set(o = {}) { this.send({ t: 'set', wish: this.save.wish, skin: this.skin(), mon: ORDER.indexOf(this.save.mon), ...o }); }
  join(o) {
    if (this.ws) return; this.say('Connecting. The first time can take up to a minute.'); const u = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws-still`; let ws; try { ws = this.ws = new WebSocket(u); } catch { this.ws = null; return this.say('Could not reach the room server.'); }
    ws.onopen = () => { this.say(''); this.send({ t: 'join', name: this.save.name || 'Player', wish: this.save.wish, skin: this.skin(), mon: ORDER.indexOf(this.save.mon), map: Object.keys(MAPN).indexOf(this.save.map), diff: Object.keys(DIFFN).indexOf(this.save.diff), ...o }); }; ws.onmessage = e => { if (this.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch { return; } this.hear(m); }; ws.onclose = () => { if (this.ws !== ws) return; const was = this.room, play = this.on; this.ws = null; this.room = null; this.on = false; if (play) this.G.lostNet(); if (was || play) { this.show(); this.say('The connection dropped. Join again with the same code.'); } else if ($('nSay').textContent.startsWith('Connecting')) this.say('Could not reach the room server. Try again in a moment.'); this.paint(); };
  }
  leave() { const w = this.ws; this.ws = null; this.room = null; this.on = false; this.seat = -1; this.say(''); try { w?.close(); } catch { /* already gone */ } this.paint(); }
  paint() {
    const r = this.room; $('nHome').hidden = !!r; $('nRoom').hidden = !r; if (!r) return; $('nTitle').textContent = r.code; $('nCopy').hidden = r.quick; $('nInvite').textContent = r.quick ? 'Quick match. Others can still join.' : 'Send friends this code or the link.'; $('nList').innerHTML = ''; for (let i = 0; i < 6; i++) { const p = r.players[i], li = document.createElement('li'); if (p) { const b = document.createElement('b'); b.textContent = p.name + (p.id === this.id ? ' (you)' : ''); const s = document.createElement('span'); s.textContent = r.busy && p.in ? 'playing' : ['', 'wants to hide', 'wants to be ' + (KINDS[ORDER[p.mon]] || KINDS.pip).name][p.wish]; li.append(b, s); } else { li.className = 'free'; li.textContent = 'computer'; } $('nList').append(li); }
    for (const b of $('nWish').children) b.setAttribute('aria-checked', +b.dataset.w === this.save.wish); for (const b of $('nMon').children) b.setAttribute('aria-checked', b.dataset.k === this.save.mon); $('nMonT').textContent = this.save.wish === 1 ? (this.mine ? 'If the computer is the monster' : 'Your monster') : 'If you are the monster'; $('nMonBox').hidden = this.save.wish === 1 && !this.mine; $('nOwn').hidden = r.quick; $('nOwn').classList.toggle('locked', !this.mine); for (const b of $('nMap').children) { b.setAttribute('aria-checked', b.dataset.k === r.map); b.disabled = !this.mine; } for (const b of $('nDiff').children) { b.setAttribute('aria-checked', b.dataset.k === r.diff); b.disabled = !this.mine; } const go = $('nGo'); go.hidden = r.busy || !(r.quick || this.mine); go.textContent = r.quick ? `Start now (${r.cd})` : 'Start the round'; $('nWait').textContent = r.busy ? 'A round is being played. You are in the next one.' : r.quick ? '' : this.mine ? (r.players.length < 2 ? 'You can start alone, or wait for friends.' : '') : `Waiting for ${r.players.find(p => p.id === r.owner)?.name || 'the owner'} to start.`;
  }

  // ---- a round ---------------------------------------------------------------------------------------------
  hear(m) {
    const G = this.G, s = this.on ? G.sim : null; switch (m.t) {
      case 'hi': this.id = m.id; break; case 'err': this.leave(); this.say(WHY[m.why] || 'That did not work.'); break; case 'lobby': this.room = m; this.paint(); break;
      case 'go': { const a = m.seats.find(q => q.id === this.id); if (!a) break; this.on = true; this.running = false; this.seat = a.seat; this.hostId = m.host; this.seats = m.seats; this.out = []; this.buf = []; this.sent = this.wT = this.fT = 0; this.told = false; $('net').hidden = true; G.netRound({ ...m, kind: ORDER[m.mon] || 'pip' }, a.seat).then(ok => { if (ok && this.on) { for (const q of this.buf.splice(0)) this.hear(q); this.ready = true; this.send({ t: 'ready' }); } }); break; }
      case 'run': this.hostId = m.host; this.running = true; if (s) { s.lead1(this.host); G.hold = false; } break; case 'end': this.on = false; if (G.state === 'play') G.netOver(); break;
      case 'host': this.hostId = m.id; if (s) s.lead1(this.host); break;
      case 'bot': { const n = this.nameAt(m.seat); if (s) { s.letGo(m.seat); if (m.seat !== this.seat && m.gone) G.hud.say(n + ' left. The computer takes over.'); } break; } case 'man': if (s) s.handBack(m.seat); break;
      case 'p': if (s) for (const a of m.l) { const e = a[0] === 5 ? s.pip : s.humans[a[0]]; if (e && e.man && a[0] !== this.seat) s.feed(e, a[1], a.slice(2)); } break;
      case 'w': if (s && !this.host && m.w) { s.hearOthers(m.ts, m.w); if (m.w.f) s.adopt(m.w.f); } break; case 'x': if (s && !this.host) for (const q of m.l || []) if (Array.isArray(q) && q[0] !== this.seat) s.apply(q[1]); break; case 'q': if (s && this.host) s.request(m.seat, m.e); break;
    }
  }
  nameAt(seat) { return this.seats?.find(q => q.seat === seat)?.name; }
  // called every frame while a round is on
  tick(dt) {
    const s = this.G.sim; if (!this.on || !s || !this.running) return; const now = Math.round(performance.now()); if (this.out.length) { if (this.host) this.send({ t: 'x', l: this.out.splice(0, 40) }); else this.out.length = 0; }
    if ((this.sent -= dt) < 0) { this.sent = .062; this.send({ t: 's', ts: now, a: s.self() }); } if (this.host && (this.wT -= dt) < 0) { this.wT = .095; const w = s.others(); if ((this.fT -= .095) < 0) { this.fT = 1.4; w.f = s.whole(); } this.send({ t: 'w', ts: now, w }); }
    if (this.host && s.over && !this.told) { this.told = true; this.send({ t: 'w', ts: now, w: { ...s.others(), f: s.whole() } }); setTimeout(() => this.send({ t: 'over' }), 900); }
  }
}
