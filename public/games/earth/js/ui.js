/* Eat The Earth - everything written on top of the game */
const UI = (function () {
'use strict';
const $ = id => document.getElementById(id), icons = []; let isTouch = false, lastNom = 0, hintQ = [], hintNow = null, hintP = 0, bannerT = 0, tickN = 0, map = null, gctx, gimg, base = null, pctShown = '', tallShown = '', confirmT = 0;
let partyT = 0; const NOMS = ['Nom', 'Yum', 'Munch', 'Chomp', 'Mmm', 'Nom nom', 'Tasty', 'Gulp'];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function init() {
  isTouch = Game.touch; document.body.classList.toggle('touch', isTouch); Input.init();
  const tap = (id, f) => $(id).addEventListener('click', e => { Sound.start(); Sound.play('tap'); f(e); });
  tap('play', () => { if (Game.save && !confirmT) { confirmT = 1; $('play').textContent = 'Really start over?'; setTimeout(() => { confirmT = 0; $('play').textContent = 'Start eating'; }, 3500); return; } confirmT = 0; Game.clearSave(); Game.begin(null); }); tap('cont', () => Game.begin(Game.save));
  tap('look', () => { Game.set.look = (Game.set.look + 1) % Hero.LOOKS.length; Game.hero.setLook(Game.set.look); Game.hero.bump(3); Game.storeSet(); }); tap('opt', () => pause()); tap('fullB', full); $('fullB').hidden = !fsOK(); tap('pauseBtn', () => pause()); tap('resume', resume);
  tap('again', () => sure('again', 'New Earth', () => { Game.clearSave(); closeSheet(); Game.G.paused = false; Game.restart(); })); tap('quit', () => { Game.saveGame(); closeSheet(); Game.G.paused = false; Game.toTitle(); }); tap('moon', () => Game.Ending.dessert()); tap('rebake', () => Game.restart());
  $('segQ').addEventListener('click', e => { const v = e.target.dataset.v; if (v) { Sound.play('tap'); Game.setQuality(v); syncSet(); } }); $('segV').addEventListener('click', e => { const v = e.target.dataset.v; if (v) { Sound.play('tap'); Game.set.view = v; Game.storeSet(); syncSet(); } });
  $('vS').addEventListener('input', e => { Game.set.sfx = +e.target.value; Sound.volume('sfx', Game.set.sfx); Game.storeSet(); }); $('vS').addEventListener('change', () => Sound.play('munch', 0)); $('vM').addEventListener('input', e => { Game.set.music = +e.target.value; Sound.volume('music', Game.set.music); Game.storeSet(); }); $('vL').addEventListener('input', e => { Game.set.sense = +e.target.value; Game.storeSet(); });
  $('spy').addEventListener('change', e => { Game.G.spy = e.target.checked; Sound.play('tap'); });
  Sound.volume('sfx', Game.set.sfx); Sound.volume('music', Game.set.music); gctx = $('globe').getContext('2d'); $('globe').width = $('globe').height = 72; gimg = gctx.createImageData(72, 72);
}
const sureT = {}; function sure(id, label, f) { if (sureT[id]) { clearTimeout(sureT[id]); sureT[id] = 0; $(id).textContent = label; f(); return; } $(id).textContent = 'Sure? Tap again'; sureT[id] = setTimeout(() => { sureT[id] = 0; $(id).textContent = label; }, 3000); }
function progress(p, text) { $('loadfill').style.width = Math.round(p * 100) + '%'; if (text) $('loadtext').textContent = text; }
function show(id) { for (const s of ['title', 'hud', 'pause', 'final']) $(s).hidden = s !== id; if (id === 'title') { $('loading').hidden = true; $('menu').hidden = false; const s = Game.save, b = Game.best; $('cont').hidden = !s; $('play').classList.toggle('soft', !!s); $('play').textContent = s ? 'Start over' : 'Start eating'; const m = $('menu'); s ? m.prepend($('cont')) : m.prepend($('play')); $('best').hidden = !b; if (b) $('best').textContent = 'Fastest Earth: ' + clock(b.time); } if (id !== 'hud') Input.unlock(); $('banner').hidden = true; }
function hideAll() { for (const s of ['title', 'hud', 'pause', 'final', 'banner']) $(s).hidden = true; }
const clock = t => { t = Math.round(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const fade = on => $('fade').classList.toggle('on', on);
async function makeIcons(f) { for (let i = 0; i < Tools.LIST.length; i++) { try { icons[i] = f(i, 144); } catch (e) { icons[i] = ''; } if (i % 3 === 2) await new Promise(r => setTimeout(r, 0)); } }
function tool(i) { const n = Math.min(i + 1, Tools.LIST.length - 1); $('icNow').src = $('eatIc').src = icons[i] || ''; $('icNext').src = icons[n] || ''; $('icNext').parentNode.style.visibility = i < Tools.LIST.length - 1 ? '' : 'hidden'; $('toolname').textContent = Tools.LIST[i].name; }
function hud(G) { hintQ = []; hintNow = null; $('toasts').textContent = ''; $('noms').textContent = ''; $('spy').checked = G.spy; }

/* ---- first steps ---- */
function intro() {
  const t = isTouch; if (Game.G.bites > 5) return;
  hintQ = [['walk', t ? 'Slide your left thumb to walk' : 'Walk with W A S D or the arrow keys'], ['look', t ? 'Slide your right thumb to look around' : 'Move the mouse to look around'], ['eat', t ? 'Hold Eat. Everything here is cake!' : 'Hold the mouse button or E to eat. Everything here is cake!']]; nextHint();
}
function nextHint() { hintNow = hintQ.shift() || null; hintP = 0; const h = $('hint'); if (!hintNow) { h.classList.remove('on'); return; } h.classList.remove('on'); setTimeout(() => { if (hintNow) { h.textContent = hintNow[1]; h.classList.add('on'); } }, 260); }
function did(k, amt = 1) { if (!hintNow) return; if (k === hintNow[0]) { hintP += k === 'look' ? amt / 60 : amt; if (hintP >= .6) nextHint(); } else hintQ = hintQ.filter(h => !(h[0] === k && k === 'eat' && amt === 1)); }

/* ---- little words ---- */
function nom(g) { const t = performance.now(); if (t - lastNom < 520 || Math.random() < .35) return; lastNom = t; const b = document.createElement('b'); b.textContent = NOMS[Math.floor(Math.random() * NOMS.length)] + (g > 1 ? '!' : ''); b.style.left = 50 + (Math.random() - .5) * 34 + '%'; b.style.top = 34 + Math.random() * 16 + '%'; b.style.setProperty('--r', (Math.random() - .5) * 24 + 'deg'); $('noms').append(b); setTimeout(() => b.remove(), 760); }
function pushToast(html, cls, ms) { const p = document.createElement('p'); if (cls) p.className = cls; p.innerHTML = html; const box = $('toasts'); box.prepend(p); while (box.children.length > 3) box.lastChild.remove(); setTimeout(() => { p.classList.add('go'); setTimeout(() => p.remove(), 320); }, ms); }
function taste(name, color, big) { pushToast(`<i style="background:${color || '#8fd86a'}"></i><span>${big && Object.values(Snacks.LM).some(l => l.name === name) ? 'You ate ' + (/^Mount/.test(name) ? '' : 'the ') + esc(name.replace(/^The /, '')) + '!' : 'New taste: ' + esc(name)}</span>`, big ? 'lm' : '', big ? 3400 : 2100); }
const toast = t => pushToast(`<i style="background:#ffd23f"></i><span>${esc(t)}</span>`, 'lm', 2200);
function banner(name, i, tall) { const b = $('banner'); b.hidden = true; void b.offsetWidth; $('bannerName').textContent = name; $('bannerTall').textContent = 'You are ' + tall + ' tall' + like(); b.hidden = false; $('hint').classList.remove('on'); clearTimeout(bannerT); bannerT = setTimeout(() => { b.hidden = true; }, 2100); }
const LIKE = [[1.2, ''], [2.6, ', as tall as a door'], [8, ', as tall as a giraffe'], [30, ', as tall as a house'], [90, ', as tall as a clock tower'], [260, ', as tall as a skyscraper'], [900, ', taller than any building'], [3e3, ', as tall as a mountain'], [9.5e3, ', as tall as Everest'], [4e4, ', taller than any plane flies'], [1.2e5, ', and your head is in space'], [5e5, ', and you can bump satellites'], [3e6, ', almost as big as the Moon'], [1e9, ', bigger than the Moon']];
function like() { const m = .6 * Math.pow(1.2742e7, Math.log(Game.sizeOf()) / Math.log(Math.pow(1.6, 14))); return LIKE.find(l => m < l[0])[1] + '!'; }

/* ---- every frame ---- */
function percent(p) { p *= 100; if (p <= 0) return '0%'; if (p >= 10) return p.toFixed(1) + '%'; if (p >= .1) return p.toFixed(2) + '%'; const d = Math.min(10, Math.ceil(-Math.log10(p)) + 1); return p.toFixed(d) + '%'; }
function tick(dt, G) {
  if ($('hud').hidden) return; tickN++; $('growfill').style.width = (6 + 94 * Math.min(1, Math.max(0, G.prog))).toFixed(1) + '%'; const r = $('rush'), on = G.rush > 0; if (r.hidden === on) r.hidden = !on; if (on) r.firstElementChild.style.width = Math.min(100, G.rush / 9 * 100) + '%';
  if (tickN % 6 === 0) { const t = Game.tallText(); if (t !== tallShown) $('tall').textContent = tallShown = t; const e = eatenFrac(), p = percent(e); if (p !== pctShown) $('pct').textContent = pctShown = p; }
  if (tickN % 14 === 0) globe(); const sb = $('spybar'); if (sb.hidden === G.spy) sb.hidden = !G.spy; if (G.spy && tickN % 8 === 0) $('spytext').textContent = drawnText(); if (hintNow && G.bites > 6 && hintNow[0] === 'eat') nextHint();
}
const VOL = 4 / 3 * Math.PI * 600 ** 3 * 1.012;
function eatenFrac() { const a = Game.G.eatenVol / VOL, b = Planet.eaten, k = Math.min(1, Math.max(0, (Game.G.h - 30) / 60)); const e = Math.max(eatenFrac.m || 0, a * (1 - k) + b * k); if (Game.G.bites < 1) { eatenFrac.m = 0; return 0; } eatenFrac.m = e; return e; }
const drawnText = () => `Drawing ${Planet.stats.drawn} cake blocks and ${Field.stats.drawn} snacks. ${Planet.stats.asleep + Field.stats.asleep} are asleep.`;

/* ---- the little Earth in the corner ---- */
function globeInit(m) { map = m; base = new Uint8Array(m.w / 8 * m.h / 8 * 3); const W = m.w / 8, H = m.h / 8, C = { sea: [42, 127, 214], deep: [28, 82, 180], lush: [96, 170, 84], dry: [240, 190, 110], ice: [250, 250, 246], mt: [130, 84, 56] }; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * 8 + 4) * m.w + x * 8 + 4, n = m.w * m.h, sd = m.bytes[i] - 128, el = m.bytes[n + i], dr = m.bytes[2 * n + i], ic = m.bytes[3 * n + i]; const c = ic > 128 ? C.ice : sd < 0 ? (sd < -60 ? C.deep : C.sea) : el > 105 ? C.mt : dr > 150 ? C.dry : C.lush; base.set(c, (y * W + x) * 3); } }
function globe() {
  if (!base) return; const S = 72, d = gimg.data, W = map.w / 8, H = map.h / 8, G = Game, v = new THREE.Vector3(), qi = G.Q.clone().invert(), c = Math.cos(G.camYaw), s = Math.sin(G.camYaw), g = Planet.solidGrid, big = G.G.h > 6, ly = GFX.LAYERS;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4, a = (x + .5) / S * 2 - 1, b = 1 - (y + .5) / S * 2, r2 = a * a + b * b; if (r2 > 1) { d[o + 3] = 0; continue; } const z = Math.sqrt(1 - r2);
    // looking straight down at you, screen-up = the way you look
    v.set(a * c - b * s, z, -a * s - b * c).applyQuaternion(qi); const u = Math.floor((Math.atan2(-v.z, v.x) / 6.28318 + .5) * W) % W, w = Math.min(H - 1, Math.floor((.5 - Math.asin(Math.max(-1, Math.min(1, v.y))) / Math.PI) * H)), i = (w * W + u) * 3; let R = base[i], Gc = base[i + 1], B = base[i + 2], sh = .55 + .5 * z;
    let r = 590, hit = true; if (big) { hit = false; for (; r > 12; r -= 15) { const q = k => Math.floor((k * r + 680) / g.GS); if (g.solid[(q(v.z) * g.G + q(v.y)) * g.G + q(v.x)]) { hit = true; break; } } }
    if (!hit) { R = 12; Gc = 10; B = 34; } else if (r < 580) { let k = 1; const dep = 602 - r; while (k < ly.length - 1 && dep > ly[k][1]) k++; const h = parseInt(ly[k][2].slice(1), 16); R = h >> 16; Gc = h >> 8 & 255; B = h & 255; sh *= .7; }
    const f = Planet.inSight(v.x * r, v.y * r, v.z * r, 8) ? 1.08 : .62; d[o] = R * sh * f; d[o + 1] = Gc * sh * f; d[o + 2] = B * sh * f; d[o + 3] = 255;
  }
  gctx.putImageData(gimg, 0, 0); gctx.fillStyle = '#fff'; gctx.strokeStyle = '#4a2416'; gctx.lineWidth = 2; gctx.beginPath(); gctx.moveTo(36, 28); gctx.lineTo(42, 42); gctx.lineTo(36, 38.500); gctx.lineTo(30, 42); gctx.closePath(); gctx.stroke(); gctx.fill();
}

/* ---- snack break ---- */
function syncSet() { const s = Game.set; for (const b of $('segQ').children) b.setAttribute('aria-pressed', b.dataset.v === s.quality); for (const b of $('segV').children) b.setAttribute('aria-pressed', b.dataset.v === s.view); $('vS').value = s.sfx; $('vM').value = s.music; $('vL').value = s.sense; $('spy').checked = Game.G.spy; }
function book() {
  const t = Game.G.tastes, all = []; GFX.LAYERS.forEach((l, i) => { if (!all.some(a => a[1] === l[0])) all.push(['layer' + l[0], l[0]]); }); for (const k in Field.TY) all.push([Field.TY[k][0], Field.TY[k][0]]); all.push(['Cotton candy cloud', 'Cotton candy cloud']); for (const k in Snacks.LM) all.push(['lm' + k, Snacks.LM[k].name]);
  const n = all.filter(a => t[a[0]]).length; $('bookN').textContent = n + ' of ' + all.length; $('bookL').innerHTML = all.map(a => t[a[0]] ? `<li>${esc(a[1])}</li>` : '<li class="q">?</li>').join(''); return [n, all.length];
}
function pause() { const g = Game.G, inGame = g.mode === 'play'; if (inGame) { g.paused = true; Game.saveGame(); } Input.unlock(); syncSet(); book(); $('pTitle').textContent = inGame ? 'Snack break' : 'Settings'; $('resume').textContent = inGame ? 'Keep eating' : 'Done'; $('spyRow').hidden = $('book').hidden = $('quitRow').hidden = !inGame; $('drawn').textContent = drawnText(); $('pause').hidden = false; Sound.music(false); $('resume').focus({ preventScroll: true }); }
function closeSheet() { $('pause').hidden = true; }
function resume() { closeSheet(); const g = Game.G; if (g.mode === 'play') { g.paused = false; Sound.music(true); if (!isTouch && !Input.free) Input.lock(); } }
function finale(G) { Input.unlock(); const [n, all] = book(); $('fTitle').textContent = 'You ate the Earth!'; const b = Game.best; $('stats').innerHTML = [['Time', clock(G.time)], ['Mouthfuls', G.bites.toLocaleString('en')], ['Snacks', G.snacks.toLocaleString('en')], ['Tastes', n + ' of ' + all], ['Height', Game.tallText()]].concat(b && b.time < G.time ? [['Fastest Earth', clock(b.time)]] : []).map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join(''); $('moon').hidden = false; $('final').hidden = false; }
function dessertDone() { Input.unlock(); $('fTitle').textContent = 'And the Moon, too!'; $('moon').hidden = true; $('final').hidden = false; }
function crash(e) { const o = $('oops'); o.hidden = false; const gl = /webgl|context/i.test(String(e && e.message)); o.textContent = gl ? 'This game needs 3D graphics (WebGL 2), and this browser has them switched off. Try another browser or device.' : 'Something went wrong: ' + String(e && e.message || e) + '. Reload the page to try again.'; }

function lost() { const o = $('oops'); o.hidden = false; o.innerHTML = '<p>The picture went to sleep. Your Earth is saved.</p><button class="big">Wake it up</button>'; o.querySelector('button').onclick = () => location.reload(); }
const fsOK = () => document.fullscreenEnabled || document.webkitFullscreenEnabled;
function full() { const d = document, e = d.documentElement; try { if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const p = (e.requestFullscreen || e.webkitRequestFullscreen).call(e); if (p && p.catch) p.catch(() => { $('fullB').hidden = true; }); } } catch (x) { $('fullB').hidden = true; } }

return { lost, init, progress, show, hideAll, fade, icons: makeIcons, tool, hud, intro, did, nom, taste, toast, banner, party(ms) { document.body.classList.add('party'); clearTimeout(partyT); partyT = setTimeout(() => document.body.classList.remove('party'), ms + 500); }, tick, globeInit, pause, resume, finale, dessertDone, crash, touch(on) { if (on !== isTouch) { isTouch = on; document.body.classList.toggle('touch', on); } }, lazyCam: () => Input.lookedBy !== 'mouse' || isTouch, toggleView() { Game.set.view = Game.set.view === 'eyes' ? 'behind' : 'eyes'; Game.storeSet(); }, toggleSpy() { Game.G.spy = !Game.G.spy; }, mute() { const on = Game.set.sfx > 0 || Game.set.music > 0; if (on) { mute.s = [Game.set.sfx, Game.set.music]; Game.set.sfx = Game.set.music = 0; } else { [Game.set.sfx, Game.set.music] = mute.s || [.9, .55]; } Sound.volume('sfx', Game.set.sfx); Sound.volume('music', Game.set.music); }, padGo() { const o = ['pause', 'final', 'title'].find(i => !$(i).hidden); if (o === 'pause') resume(); else if (o === 'title' && !$('menu').hidden) ($('cont').hidden ? $('play') : $('cont')).click(); else if (o === 'final') ($('moon').hidden ? $('rebake') : $('moon')).click(); }, eatenFrac, resetEaten() { eatenFrac.m = 0; } };
function mute() {}
})();
