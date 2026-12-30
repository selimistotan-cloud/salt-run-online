/* Eat The Earth - controls
   Touch: left thumb walks (the stick appears where you touch), right side looks, big EAT button.
   Keyboard + mouse, and game controllers, work too. */
const Input = (function () {
'use strict';
const keys = {}, el = () => document.getElementById('view'), $ = id => document.getElementById(id);
let stickId = null, sx = 0, sy = 0, jx = 0, jy = 0, lookId = null, lx = 0, ly = 0, eatId = null, ex = 0, ey = 0, eatTouch = false, mouseEat = false, locked = false, free = false, mx = .5, touchUsed = false, padWas = {}, wantLock = false, refused = 0, lookedBy = 'mouse';
const inp = () => Game.input, playing = () => Game.G.mode === 'play' && !Game.G.paused;
const addLook = (dx, dy, k) => { inp().lookX += dx * k; inp().lookY += dy * k; };

function init() {
  const v = el();
  addEventListener('keydown', e => {
    if (e.repeat) { if (playing() && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); return; } keys[e.code] = true; if (/^(Arrow|Space)/.test(e.code) && playing()) e.preventDefault(); const g = Game.G;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (g.mode === 'play') g.paused ? UI.resume() : UI.pause(); return; }
    if (!playing()) return; UI.touch(false);
    if (e.code === 'Space') { inp().hop = true; UI.did('hop'); } if (e.code === 'KeyC') UI.toggleView(); if (e.code === 'KeyV') UI.toggleSpy(); if (e.code === 'KeyM') UI.mute();
  });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseEat = false; });
  // mouse
  v.addEventListener('mousedown', e => { if (touchUsed && performance.now() - touchUsed < 900) return; if (!playing()) return; UI.touch(false); if (!locked && refused < 4) lock(); if (e.button === 0) { mouseEat = true; UI.did('eat'); } });
  addEventListener('mouseup', e => { if (e.button === 0) mouseEat = false; });
  addEventListener('mousemove', e => { mx = e.clientX / innerWidth; if (!playing()) return; if (touchUsed && performance.now() - touchUsed < 900) return; if (locked || free) { addLook(clampM(e.movementX), clampM(e.movementY), .0026); lookedBy = 'mouse'; UI.did('look', Math.abs(e.movementX) * .3); } });
  v.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === v; if (locked) { free = false; refused = 0; if (Game.G.paused || !/play|dive/.test(Game.G.mode)) { unlock(); return; } } if (was && !locked && playing() && !wantLock) UI.pause(); wantLock = false; });
  document.addEventListener('pointerlockerror', () => { free = true; refused++; });
  v.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault(), { passive: false });   // no pinch zoom on iPads
  // touch
  v.addEventListener('touchstart', e => { e.preventDefault(); touchUsed = performance.now(); if (!playing()) return; UI.touch(true); for (const t of e.changedTouches) { if (t.clientX < innerWidth * .46 && stickId === null) { stickId = t.identifier; sx = t.clientX; sy = t.clientY; jx = jy = 0; stick(true); } else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; } } }, { passive: false });
  addEventListener('touchmove', e => {
    touchUsed = performance.now(); for (const t of e.changedTouches) {
      if (t.identifier === stickId) { let dx = t.clientX - sx, dy = t.clientY - sy; const d = Math.hypot(dx, dy), m = 58; if (d > m * 1.25) { const o = d - m * 1.25; sx += dx / d * o; sy += dy / d * o; dx = t.clientX - sx; dy = t.clientY - sy; } const k = Math.min(1, Math.hypot(dx, dy) / m), a = Math.atan2(dy, dx), q = k < .12 ? 0 : (k - .12) / .88; jx = Math.cos(a) * q; jy = -Math.sin(a) * q; stick(true, Math.cos(a) * k * m, Math.sin(a) * k * m); }
      else if (t.identifier === lookId) { look(t.clientX - lx, t.clientY - ly); lx = t.clientX; ly = t.clientY; }
      else if (t.identifier === eatId) { look(t.clientX - ex, t.clientY - ey); ex = t.clientX; ey = t.clientY; }
    } if (e.cancelable && playing()) e.preventDefault(); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === stickId) { stickId = null; jx = jy = 0; stick(false); } if (t.identifier === lookId) lookId = null; if (t.identifier === eatId) { eatId = null; eatTouch = false; $('eatBtn').classList.remove('on'); } } };
  addEventListener('touchend', end); addEventListener('touchcancel', end);
  const eb = $('eatBtn'); eb.addEventListener('touchstart', e => { e.preventDefault(); touchUsed = performance.now(); const t = e.changedTouches[0]; eatId = t.identifier; ex = t.clientX; ey = t.clientY; eatTouch = true; eb.classList.add('on'); UI.did('eat'); }, { passive: false });
  eb.addEventListener('mousedown', () => { mouseEat = true; UI.did('eat'); });
  $('hopBtn').addEventListener('touchstart', e => { e.preventDefault(); touchUsed = performance.now(); inp().hop = true; }, { passive: false }); $('hopBtn').addEventListener('click', () => { inp().hop = true; });
}
const clampM = v => Math.max(-160, Math.min(160, v || 0));
const look = (dx, dy) => { const k = 3.3 / Math.min(innerWidth, 1100); addLook(dx, dy, k); lookedBy = 'touch'; UI.did('look', Math.hypot(dx, dy) * .5); };
function stick(on, x = 0, y = 0) { const s = $('stick'); s.hidden = !on; if (on) { s.style.left = sx + 'px'; s.style.top = sy + 'px'; s.firstElementChild.style.transform = `translate(${x}px,${y}px)`; } }
function lock() { const v = el(); if (!v.requestPointerLock || Game.touch && !matchMedia('(pointer: fine)').matches) { free = true; return; } try { const p = v.requestPointerLock(); if (p && p.catch) p.catch(() => { free = true; }); } catch (e) { free = true; } }
function unlock() { if (locked) { wantLock = true; try { document.exitPointerLock(); } catch (e) {} } mouseEat = false; eatTouch = false; eatId = stickId = lookId = null; jx = jy = 0; stick(false); $('eatBtn').classList.remove('on'); }
function poll(dt, live) {
  const i = inp(); let x = 0, y = 0; if (keys.KeyA || keys.ArrowLeft) x--; if (keys.KeyD || keys.ArrowRight) x++; if (keys.KeyW || keys.ArrowUp) y++; if (keys.KeyS || keys.ArrowDown) y--;
  if (keys.KeyQ) i.lookX -= dt * 2.4; if (keys.KeyR) i.lookX += dt * 2.4; x += jx; y += jy; if (live && Math.hypot(x, y) > .2) UI.did('walk', dt * .9); let eat = mouseEat || eatTouch || !!(keys.KeyE || keys.KeyJ || keys.Enter); if (keys.KeyE || keys.KeyJ) UI.did('eat');
  if (free && live && !eatTouch && lookedBy === 'mouse' && matchMedia('(pointer: fine)').matches) { if (mx < .035) i.lookX -= dt * 2.2; if (mx > .965) i.lookX += dt * 2.2; }
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of pads) { if (!p || !p.connected) continue; const dz = v => Math.abs(v) < .16 ? 0 : (Math.abs(v) - .16) / .84 * Math.sign(v), b = n => p.buttons[n] && p.buttons[n].pressed, hit = n => { const k = p.index + '_' + n, w = padWas[k]; padWas[k] = b(n); return b(n) && !w; };
    const ax = dz(p.axes[0] || 0), ay = dz(p.axes[1] || 0), rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0); if (ax || ay || rx || ry || b(0) || b(7)) UI.touch(false); x += ax; y -= ay; i.lookX += rx * dt * 3; i.lookY += ry * dt * 2.1; if (ax || ay) UI.did('walk', dt * .9); if (rx || ry) { lookedBy = 'pad'; UI.did('look', dt * 40); } if (b(7) || b(2) || b(5) || b(0)) { eat = true; if (live) UI.did('eat'); } if (hit(1) || hit(6) || hit(4)) i.hop = true; if (hit(3)) UI.toggleView(); if (hit(9)) { if (Game.G.mode === 'play') Game.G.paused ? UI.resume() : UI.pause(); } if (!live && hit(0)) UI.padGo(); }
  if (auto) { const a = auto(dt); if (a) { x = a.x; y = a.y; eat = a.eat; if (a.hop) i.hop = true; } }
  i.x = x; i.y = y; i.eat = eat; if (!live) { i.lookX = i.lookY = 0; i.hop = false; }
}
let auto = null;
return { init, poll, unlock, lock, get lookedBy() { return lookedBy; }, get free() { return free; }, set auto(f) { auto = f; } };
})();
