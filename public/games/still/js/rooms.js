// Walls with doors, windows and crawl gaps cut into them, plus floors and ceilings.
// Large surfaces are split into ~60 cm pieces so lamp light can fade across them.
import { clamp } from './util.js';

const cut = d => Math.max(1, Math.ceil(d / .62));

// Wall from (ax,az) to (bx,bz). o.open: [{ at, w, y0, y1, kind }] with at = metres from the start to the centre.
//   kind 'door' (frame, optional swinging leaf), 'window' (glass), 'gap' (70 cm crawl hole), 'arch' (plain opening), 'hatch'
export function wall(S, ax, az, bx, bz, h, o = {}) {
  const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), t = o.t || .2, y = o.y || 0, q = S.loc(ax, az, ry), open = (o.open || []).slice().sort((a, b) => a.at - b.at), F = { l: 'block', c: 0xffffff, ...(o.front || {}) }, B = { ...F, ...(o.back || {}) };
  const low = o.low; // painted band along the bottom: { h, c, l }
  const piece = (u0, u1, v0, v1) => {
    if (u1 - u0 < .01 || v1 - v0 < .01) return; const parts = low && v0 < low.h && v1 > low.h ? [[v0, low.h, 1], [low.h, v1, 0]] : [[v0, v1, low && v1 <= low.h + .01 ? 1 : 0]];
    for (const [a, b, d] of parts) { const L = u1 - u0, H = b - a, nu = cut(L * (S.coarse || 1)), nv = cut(H * (S.coarse || 1)), f = d ? { ...F, ...low } : F, g = d ? { ...B, ...low, ...(o.backLow || {}) } : B; S.k.at(ax, y, az, ry, k => { if (!o.noFront) k.panel([u0, a, t / 2], [L, 0, 0], [0, H, 0], nu, nv, { ...f, u0, v0: a }); if (!o.noBack) k.panel([u1, a, -t / 2], [-L, 0, 0], [0, H, 0], nu, nv, { ...g, u0: len - u1, v0: a }); }); }
    S.solid(q, (u0 + u1) / 2, 0, (u1 - u0) / 2, t / 2, ry, y + v0 - (v0 ? 0 : .5), y + v1);
    // a sheet in the middle of the wall that only the moon's shadow sees, so no light seeps in along the edges
    { const [xa, za] = q(u0 - (u0 < .01 ? t / 2 : 0), 0), [xb, zb] = q(u1 + (u1 > len - .01 ? t / 2 : 0), 0), a = y + v0 - (v0 ? 0 : .35), b = y + v1 + (v1 > h - .01 ? .24 : 0); (S.blind = S.blind || []).push(xa, a, za, xb, a, zb, xb, b, zb, xa, a, za, xb, b, zb, xa, b, za); }
  };
  let u = 0; for (const w of open) {
    const a = w.at - w.w / 2, b = w.at + w.w / 2, y0 = w.y0 ?? 0, y1 = w.y1 ?? 2.12; piece(u, a, 0, h); if (y0 > 0) piece(a, b, 0, y0); if (y1 < h) piece(a, b, y1, h); u = b;
    const tr = w.trim || o.trim || { l: 'wood', c: 0x9c7a52 }, T = t / 2 + .02; S.k.at(ax, y, az, ry, k => {
      if (w.kind === 'dog') { const d = .06, r = { l: 'plain', c: 0x3f8574, b: .01 }; for (const s of [a + d / 2, b - d / 2]) k.at(s, 0, 0, 0, () => k.box(d, y1, t + .06, r)); k.at(w.at, y1 - d, 0, 0, () => k.box(w.w, d, t + .06, r)); k.at(w.at, y1 - d, 0, { rx: .16 }, () => k.at(0, -(y1 - d) + .03, 0, 0, () => k.box(w.w - d * 2 - .02, y1 - d - .04, .015, { l: 'plain', c: 0x2a3430, b: .004 }))); }
      else if (w.kind === 'gap') { const r = { l: 'rust', c: 0xb8bcb8, b: .006 }; for (const s of [a - .02, b + .02]) k.at(s, 0, 0, 0, () => k.box(.05, y1 + .04, t + .05, r)); k.at(w.at, y1, 0, 0, () => k.box(w.w + .09, .05, t + .05, r)); if (w.flap !== 0) for (let i = 0; i < 5; i++) k.at(a + .06 + i * (w.w - .12) / 4, y1 - .24, 0, { rx: i % 2 ? .25 : -.3 }, () => k.box((w.w - .16) / 5, .24, .012, { l: 'plain', c: 0x15171a, b: 0 })); }
      else if (w.kind !== 'none') { const d = .055; for (const s of [a + d / 2, b - d / 2]) k.at(s, y0, 0, 0, () => k.box(d, y1 - y0, T * 2, { ...tr, turn: 1, b: .008 })); k.at(w.at, y1 - d, 0, 0, () => k.box(w.w, d, T * 2, { ...tr, b: .008 })); if (y0 > 0) k.at(w.at, y0 - .01, 0, 0, () => k.box(w.w + .08, .045, T * 2 + (w.kind === 'window' ? .10 : .04), { ...tr, b: .01 })); }
      if (w.kind === 'window') { const n = w.bars || Math.max(1, Math.round(w.w / .8)); for (let i = 1; i < n; i++) k.at(a + i * w.w / n, y0, 0, 0, () => k.box(.035, y1 - y0, .05, { ...tr, turn: 1, b: .006 })); k.at(w.at, y0 + (y1 - y0) * .62, 0, 0, () => k.box(w.w, .035, .05, { ...tr, b: .006 })); }
    });
    if (w.kind === 'window') { S.glass.at(ax, y, az, ry, k => k.panel([a, y0, 0], [w.w, 0, 0], [0, y1 - y0, 0], 1, 1, {})); S.solid(q, w.at, 0, w.w / 2, .04, ry, y + y0, y + y1, { thin: 1 }); }
    if (w.kind === 'hatch') S.solid(q, w.at, 0, w.w / 2, .04, ry, y + y0, y + y1, { thin: 1, quiet: 1 });
    if (w.leaf) { // door that swings when somebody goes through
      const W = w.w - .12, two = w.w > 1.6, n = two ? 2 : 1, dc = w.c ?? 0x7a9a94; for (let i = 0; i < n; i++) { const s = i ? -1 : 1, hw = W / n, [hx, hz] = q(i ? b - .06 : a + .06, 0); S.mover('door' + (S.doorN = (S.doorN || 0) + 1), k => { k.at(s * hw / 2, .01, 0, 0, () => { k.box(hw - .015, y1 - .08, .045, { l: w.leaf === 'planks' ? 'planks' : 'paint', c: dc, b: .008, turn: w.leaf === 'planks' }); if (w.leaf !== 'planks') { k.at(0, 1.3, 0, 0, () => k.box(hw * .5, .5, .05, { l: 'plain', c: 0x0b1114, b: .006 })); k.at(0, .10, 0, 0, () => k.box(hw - .06, .26, .052, { l: 'rust', c: 0xd8dcd8, b: .003 })); } for (const f of [-1, 1]) k.at(s * hw * .40, .98, f * .04, 0, () => k.box(.10, .02, .03, { l: 'plain', c: 0xc9ccc8, b: .006 })); }); }, hx, y, hz, ry, { door: 1, side: s }); const m = S.movers[S.movers.length - 1]; Object.assign(m, { base: ry, cx: q(w.at, 0)[0], cz: q(w.at, 0)[1], nx: Math.sin(ry), nz: Math.cos(ry), wide: w.w, ang: w.rest ?? 0, rest: w.rest ?? 0, vel: 0, dside: s }); (S.doors = S.doors || []).push(m); }
    }
  } piece(u, len, 0, h); return { q, ry, len };
}
export function floor(S, x0, z0, x1, z1, y, o = {}) { const w = x1 - x0, d = z1 - z0; S.k.panel([x0, y, z1], [w, 0, 0], [0, 0, -d], cut(w * (S.coarse || 1)), cut(d * (S.coarse || 1)), { u0: x0, v0: -z1, ...o }); }
export function ceiling(S, x0, z0, x1, z1, y, o = {}) { const w = x1 - x0, d = z1 - z0; S.k.panel([x0, y, z0], [w, 0, 0], [0, 0, d], cut(w * (S.coarse || 1)), cut(d * (S.coarse || 1)), { u0: x0, v0: z0, ...o }); }
export const inRect = (x, z, r, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
export { clamp };
