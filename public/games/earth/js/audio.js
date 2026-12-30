/* Eat The Earth - sound
   Every sound is made by code: munches, gulps, burps, footsteps and the music. */
const Sound = (function () {
'use strict';
let ac = null, master, sfx, music, noiseBuf, on = { sfx: .9, music: .55 }, playing = false, nextT = 0, step = 0, stage = 0, rush = 0, timer = 0, lastMunch = 0;
const now = () => ac.currentTime, rnd = (a, b) => a + Math.random() * (b - a);

function start() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  try { build(new C()); if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch (e) { ac = null; }
}
function build(ctx) {
  ac = ctx; const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = .85; master.connect(comp); sfx = ac.createGain(); sfx.gain.value = on.sfx * 2.7; sfx.connect(master); music = ac.createGain(); music.gain.value = on.music * 1.15; music.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // small room for the music
  const conv = ac.createConvolver(), len = ac.sampleRate * 1.1 | 0, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < len; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); } conv.buffer = ir; const wet = ac.createGain(); wet.gain.value = .16; music.connect(conv); conv.connect(wet); wet.connect(master);
}
function env(g, t, a, peak, d, end = .0001) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
function tone(type, f0, f1, t, a, d, peak, dest = sfx, q) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + a + d); env(g, t, a, peak, d); o.connect(g); let out = g; if (q) { const f = ac.createBiquadFilter(); f.type = q[0]; f.frequency.value = q[1]; f.Q.value = q[2] || 1; g.connect(f); out = f; } out.connect(dest); o.start(t); o.stop(t + a + d + .03); return o; }
function hiss(t, a, d, peak, type, f0, f1, Q = 1, dest = sfx) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + a + d); f.Q.value = Q; const g = ac.createGain(); env(g, t, a, peak, d); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + a + d + .03); }
const deep = () => Math.pow(.90, stage);   // bigger you = deeper sounds

const FX = {
  scoop() { const t = now(), k = deep(); hiss(t, .015, .14, .40, 'bandpass', 900 * k + 200, 2400 * k + 200, .9); tone('sine', 210 * k, 90 * k, t, .005, .12, .22); },
  /* kind: 0 soft sponge, 1 creamy, 2 crunchy, 3 jelly */
  munch(kind = 0, power = 1) {
    const t = now(); if (t - lastMunch < .05) return; lastMunch = t; const k = deep();
    for (let i = 0; i < 3; i++) { const u = t + i * .085 + rnd(0, .012), p = (i === 0 ? 1 : .6) * power;
      if (kind === 2) { for (let j = 0; j < 4; j++) hiss(u + j * .013, .001, .034, .62 * p, 'bandpass', rnd(1800, 5200) * (k * .6 + .4), 900, 4); tone('square', 170 * k, 80 * k, u, .002, .035, .06 * p); }
      else if (kind === 1) { hiss(u, .008, .080, .30 * p, 'lowpass', 1500 * k + 300, 420, 2.5); tone('sine', 320 * k, 150 * k, u, .008, .08, .20 * p); }
      else if (kind === 3) { tone('sine', rnd(260, 340) * k, 620 * k, u, .006, .055, .20 * p); hiss(u, .004, .04, .10 * p, 'bandpass', 1300, 2600, 3); }
      else { hiss(u, .005, .085, .52 * p, 'bandpass', rnd(750, 1250) * (k * .7 + .3), 380, 1.1); tone('triangle', 200 * k, 90 * k, u, .004, .08, .24 * p); } }
  },
  gulp() { const t = now() + .02, k = deep(); tone('sine', 240 * k, 105 * k, t, .012, .10, .34); tone('sine', 130 * k, 330 * k, t + .10, .008, .06, .20); },
  pop(n = 0) { const t = now(), k = Math.pow(1.0595, Math.min(18, n)); tone('sine', 520 * k, 980 * k, t, .003, .09, .20); tone('triangle', 1040 * k, 1560 * k, t + .02, .002, .05, .05); },
  step() { const t = now(), k = deep(), big = Math.min(1, stage / 9); hiss(t, .008, .08 + big * .12, .30 + big * .10, 'lowpass', 700 * k + 60, 160 * k + 40, 1); if (big > .3) tone('sine', 70 * (1.2 - big * .5), 34, t, .004, .16 + big * .2, .16 + big * .24); },
  hop() { const t = now(), k = deep(); tone('sine', 260 * k, 560 * k, t, .008, .12, .17); },
  land() { const t = now(), k = deep(); hiss(t, .004, .10, .16, 'lowpass', 800 * k + 100, 150, 1); tone('sine', 120 * k, 50 * k, t, .003, .12, .26); },
  eek() { const t = now(), f = rnd(900, 1300); tone('square', f, f * 1.5, t, .01, .10, .045, sfx, ['bandpass', 1900, 2]); tone('square', f * 1.5, f * 1.1, t + .10, .01, .12, .04, sfx, ['bandpass', 1900, 2]); },
  grow() { const t = now(); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { const f = 330 * Math.pow(2, n / 12); tone('triangle', f, f, t + i * .062, .006, .28, .17); tone('sine', f * 2, f * 2, t + i * .062, .006, .20, .06); }); tone('sawtooth', 70, 260, t, .30, .30, .10, sfx, ['lowpass', 900, 2]); hiss(t + .30, .05, .7, .05, 'highpass', 5000, 9000, .7); [0, 4, 7, 12].forEach(n => { const f = 660 * Math.pow(2, n / 12); tone('triangle', f, f, t + .46, .01, .7, .08); }); },
  burp(big = 1) { const t = now() + .02, d = .42 + .45 * big, k = deep(), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), am = ac.createOscillator(), ag = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square'; const b = 98 * (k * .55 + .45);
    o.frequency.setValueAtTime(b * 1.15, t); o.frequency.linearRampToValueAtTime(b * 1.5, t + d * .22); o.frequency.exponentialRampToValueAtTime(b * .62, t + d); o2.frequency.setValueAtTime(b * .58, t); o2.frequency.linearRampToValueAtTime(b * .74, t + d * .22); o2.frequency.exponentialRampToValueAtTime(b * .30, t + d);
    f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(860, t + d * .3); f.frequency.linearRampToValueAtTime(300, t + d); f2.type = 'lowpass'; f2.frequency.value = 1500; am.type = 'sine'; am.frequency.setValueAtTime(34, t); am.frequency.linearRampToValueAtTime(17, t + d); ag.gain.value = .45;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.40, t + .03); g.gain.setValueAtTime(.36, t + d * .7); g.gain.exponentialRampToValueAtTime(.0001, t + d); const m = ac.createGain(); m.gain.value = .6; am.connect(ag); ag.connect(m.gain); o.connect(f); o2.connect(f); f.connect(f2); f2.connect(m); m.connect(g); g.connect(sfx); hiss(t, .03, d * .8, .06, 'bandpass', 700, 300, 1.2); [o, o2, am].forEach(x => { x.start(t); x.stop(t + d + .05); }); },
  star() { const t = now(); for (let i = 0; i < 9; i++) { const f = 700 * Math.pow(2, [0, 4, 7, 11, 12, 16, 19, 23, 24][i] / 12); tone('triangle', f, f, t + i * .040, .004, .24, .11); } hiss(t, .05, .5, .05, 'highpass', 6000, 10000, .8); },
  taste() { const t = now(); [0, 7, 12].forEach((n, i) => { const f = 587 * Math.pow(2, n / 12); tone('triangle', f, f, t + i * .075, .005, .30, .13); }); },
  tap() { const t = now(); tone('sine', 620, 880, t, .003, .05, .14); },
  whoosh() { const t = now(); hiss(t, .5, 1.3, .22, 'bandpass', 300, 1800, .8); tone('sine', 90, 340, t, .6, 1.0, .10); },
  boom() { const t = now(); tone('sine', 95, 26, t, .005, 1.3, .42); hiss(t, .01, .9, .20, 'lowpass', 900, 60, .8); },
  fanfare() { const t = now(); [[0, 0], [0, .16], [0, .32], [5, .48], [9, .80], [7, .96], [9, 1.12], [12, 1.34]].forEach(([n, u]) => { const f = 392 * Math.pow(2, n / 12); [1, 1.5, 2].forEach((m, i) => tone(i ? 'triangle' : 'sawtooth', f * m, f * m, t + u, .012, u > 1.3 ? 1.5 : .26, [.09, .07, .05][i], sfx, ['lowpass', 2600, .7])); }); }
};

/* ---------- music: a bouncy kitchen tune that grows with you ---------- */
const CH = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [0, 4, 7], [4, 7, 11], [5, 9, 12], [7, 11, 17]];
const TUNE = [[7, , 9, 7, 4, , 0, , 4, , 7, , 9, , , ,], [12, , 11, 9, 7, , 4, , 9, , 7, , 4, , , ,], [5, , 9, 12, 14, , 12, 9, 5, , 9, , 12, , , ,], [11, , 14, , 12, 11, 9, 7, 2, , 7, , 11, , , ,], [7, , 9, 7, 12, , 7, , 4, , 7, , 16, , 14, 12], [11, , 7, , 4, , 7, 11, 12, , 11, , 7, , , ,], [9, , 12, , 17, , 16, 14, 12, , 9, , 5, , 9, ,], [14, , 11, , 7, , 11, 14, 17, , 16, 14, 12, , , ,]];
const hz = n => 261.63 * Math.pow(2, n / 12);
function pluck(f, t, v, len = .30, type = 'triangle') { tone(type, f, f, t, .004, len, v, music); tone('sine', f * 3.98, f * 3.98, t, .002, .05, v * .30, music); }
function schedule() {
  if (!playing || !ac) return; const bpm = 116 + rush * 26, s16 = 60 / bpm / 4; if (nextT < now() - .5) nextT = now() + .05;
  while (nextT < now() + .28) {
    const bar = Math.floor(step / 16) % 8, i = step % 16, sw = i % 2 ? s16 * .22 : 0, t = nextT + sw, c = CH[bar], sec = Math.floor(step / 128) % 3, low = stage >= 9 ? -12 : 0;
    const n = TUNE[bar][i]; if (n !== undefined && !(sec === 2 && bar < 4)) { pluck(hz(n + 12), t, .150, .26); if (stage >= 6) tone('sawtooth', hz(n + low), hz(n + low), t, .02, .24, .040, music, ['lowpass', 1200, 1]); }
    if (i % 4 === 2) c.forEach((q, j) => pluck(hz(q + (j === 0 ? 12 : 0)), t + j * .006, .052, .12));                    // little ukulele chops
    if (sec === 2 && i % 2 === 0) pluck(hz(c[(i / 2) % 3] + 24), t, .055, .18, 'sine');
    if (i === 0 || i === 8 || (i === 11 && bar % 2)) { const b = c[0] + (i === 8 ? 7 : 0) - 24 + (c[0] > 6 ? -12 : 0); tone('triangle', hz(b), hz(b), t, .006, .26, .26, music, ['lowpass', 500, 1]); if (stage >= 7) tone('sawtooth', hz(b - 12), hz(b - 12), t, .02, .30, .07, music, ['lowpass', 260, 1]); }
    if (i % 8 === 0) tone('sine', 130, 46, t, .002, .11, .30, music); if (i % 8 === 4) hiss(t, .002, .07, .085, 'bandpass', 1900, 1500, 1, music); if (i % 2 === 0) hiss(t, .001, .022, i % 4 === 2 ? .050 : .026, 'highpass', 8200, 8200, 1, music);
    if (rush > .5 && i % 2) hiss(t, .001, .03, .045, 'highpass', 6500, 9000, 1, music);
    if (bar === 7 && i > 11) hiss(t, .001, .05, .07, 'bandpass', 1500 + i * 60, 1500, 1.4, music);
    nextT += s16; step++;
  }
}
return {
  start, play(n, ...a) { if (!ac || ac.state !== 'running' || on.sfx <= 0) return; try { FX[n](...a); } catch (e) {} },
  music(v) { playing = v; if (v && ac) { nextT = now() + .08; clearInterval(timer); timer = setInterval(schedule, 90); schedule(); } else clearInterval(timer); },
  volume(k, v) { on[k] = v; if (!ac) return; if (k === 'sfx') sfx.gain.setTargetAtTime(v * 2.7, now(), .03); else music.gain.setTargetAtTime(v * 1.15, now(), .05); },
  set stage(v) { stage = v; }, set rush(v) { rush = v; }, get levels() { return on; }, get ready() { return !!ac; },
  pause() { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); }, resume() { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); },
  _test: { build, FX, schedule, get ac() { return ac; }, set(o) { if (o.stage !== undefined) stage = o.stage; if (o.playing !== undefined) playing = o.playing; if (o.nextT !== undefined) nextT = o.nextT; if (o.step !== undefined) step = o.step; lastMunch = -1; } }
};
})();
