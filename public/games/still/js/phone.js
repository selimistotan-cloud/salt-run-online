// Everything a phone needs that a computer does not: the whole screen, a screen that stays awake while you hold still,
// sound with the silent switch on, and a place on the Home Screen.
import { $ } from './util.js';

const D = document, R = D.documentElement;
export class Phone {
  constructor(o) {
    this.o = o; this.on = false; this.lock = null; this.want = false; let P = null; try { if (parent !== window && parent.document) P = parent.document.getElementById('player'); } catch { /* somebody else's page around us */ } this.shell = P;
    this.own = navigator.standalone === true || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches && !D.fullscreenElement; this.can = !!(R.requestFullscreen && D.fullscreenEnabled);
    D.addEventListener('visibilitychange', () => { if (!D.hidden && this.on) this.awake(); }); D.addEventListener('fullscreenchange', () => this.ui());
    // a round started by somebody else has no tap to go with it, so the next tap brings the full screen
    addEventListener('pointerup', () => { if (this.want) this.full(); }, true);
    $('bFull').onclick = () => { if (this.can) D.fullscreenElement ? D.exitFullscreen?.() : this.full(); else { $('homeOwn').hidden = !this.shell; $('home').hidden = false; } };
    $('homeOwn').onclick = () => { try { top.location.href = '/still'; } catch { /* not in the arcade */ } }; this.ui();
  }
  // iPhones have no full screen for web pages, only the Home Screen, and that needs the game's own address
  ui() { const site = /\/games\/still/.test(location.pathname), t = this.o.touch(); $('bFull').hidden = !t || this.own || !(this.can || site); $('bFull').textContent = this.can ? (D.fullscreenElement ? 'Leave full screen' : 'Full screen') : 'Full screen'; $('sFullRow').hidden = !(t && this.can && !this.own); }
  full() { this.want = false; if (!this.can || D.fullscreenElement) return; try { const p = R.requestFullscreen({ navigationUI: 'hide' }); p?.catch?.(() => { /* refused: the round goes on in the page */ }); } catch { /* same */ } }
  async awake() { try { if (this.lock && !this.lock.released) return; this.lock = await navigator.wakeLock?.request('screen'); if (!this.on) this.sleep(); } catch { /* battery saver says no */ } }
  sleep() { const l = this.lock; this.lock = null; l?.release?.().catch?.(() => 0); }
  start() { this.on = true; this.awake(); if (!this.o.touch()) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iPhone */ } this.shell?.classList.add('bare'); if (this.o.full() && !this.own) { this.want = true; if (navigator.userActivation?.isActive !== false) { this.want = true; this.full(); } } }
  stop() { this.on = this.want = false; this.sleep(); this.shell?.classList.remove('bare'); }
}
