/* Eat The Earth - cake textures
   Twelve tiling textures painted by code (no image files). Each pixel holds:
   R = height / colour shade, G+B = bump direction, A = gloss.  Used like Unity's
   albedo + normal + smoothness maps, stacked in one texture array. */
(function (root) {
'use strict';
const LAYERS = { sponge: 0, frost: 1, cream: 2, glaze: 3, choc: 4, comb: 5, cookie: 6, wafer: 7, sugar: 8, lava: 9, sprinkles: 10, soft: 11, rosette: 12, cloth: 13 };
const COUNT = 14;

let seed = 1;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const smooth = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

/* tiling gradient noise: p = period */
function makeNoise(sd) {
  seed = sd; const n = 64, g = new Float32Array(n * n * 2);
  for (let i = 0; i < n * n; i++) { const a = rnd() * 6.2832; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
  return function (x, y, p) {
    let xi = Math.floor(x), yi = Math.floor(y); const fx = x - xi, fy = y - yi;
    xi = ((xi % p) + p) % p; yi = ((yi % p) + p) % p; const xj = (xi + 1) % p, yj = (yi + 1) % p;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const G = (a, b, dx, dy) => { const k = (b * n + a) * 2; return g[k] * dx + g[k + 1] * dy; };
    const a = G(xi, yi, fx, fy), b = G(xj, yi, fx - 1, fy), c = G(xi, yj, fx, fy - 1), d = G(xj, yj, fx - 1, fy - 1);
    return 1.42 * (a + u * (b - a) + v * (c + u * (d - c) - a - u * (b - a)));
  };
}
/* tiling scattered points: returns nearest distances and which point */
function makeCells(sd, p, jitter) {
  seed = sd; const pts = new Float32Array(p * p * 4);
  for (let i = 0; i < p * p; i++) { pts[i * 4] = 0.5 + (rnd() - 0.5) * jitter; pts[i * 4 + 1] = 0.5 + (rnd() - 0.5) * jitter; pts[i * 4 + 2] = rnd(); pts[i * 4 + 3] = rnd(); }
  const o = { f1: 0, f2: 0, id: 0, a: 0, b: 0, dx: 0, dy: 0 };
  return function (u, v) {
    const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((((yi + j) % p) + p) % p * p + (((xi + i) % p) + p) % p) * 4;
      const dx = xi + i + pts[k] - x, dy = yi + j + pts[k + 1] - y, d = dx * dx + dy * dy;
      if (d < f1) { f2 = f1; f1 = d; o.id = k; o.a = pts[k + 2]; o.b = pts[k + 3]; o.dx = dx; o.dy = dy; } else if (d < f2) f2 = d;
    }
    o.f1 = Math.sqrt(f1); o.f2 = Math.sqrt(f2); return o;
  };
}

function make(S) {
  const out = new Uint8Array(S * S * 4 * COUNT), H = new Float32Array(S * S), A = new Float32Array(S * S);
  const n1 = makeNoise(11), n2 = makeNoise(77), n3 = makeNoise(501);
  const fbm = (n, u, v, p, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * n(u * p, v * p, p); p *= 2; a *= 0.5; } return s; };

  function layer(L, bump, fn, shade) {            // fn(u,v) -> height 0..1 and sets gloss
    const o = { g: 0.5 };
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { H[i] = fn((x + 0.5) / S, (y + 0.5) / S, o); A[i] = o.g; }
    const base = L * S * S * 4, k = bump * S / 256;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const xl = y * S + (x + S - 1) % S, xr = y * S + (x + 1) % S, yu = ((y + S - 1) % S) * S + x, yd = ((y + 1) % S) * S + x;
      let nx = (H[xl] - H[xr]) * k * 6, ny = (H[yu] - H[yd]) * k * 6; const l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const q = base + i * 4; out[q] = clamp(H[i], 0, 1) * 255; out[q + 1] = nx * l * 127 + 128; out[q + 2] = ny * l * 127 + 128; out[q + 3] = clamp(A[i], 0, 1) * 255;
    }
  }

  /* airy sponge: three sizes of torn bubbles */
  { const c1 = makeCells(3, 9, 0.95), c2 = makeCells(9, 19, 0.95), c3 = makeCells(21, 40, 0.95);
    layer(LAYERS.sponge, 1.15, (u, v, o) => {
      const wx = 0.018 * n1(u * 12, v * 12, 12), wy = 0.018 * n2(u * 12, v * 12, 12); let h = 0.74 + 0.16 * fbm(n3, u, v, 16, 2);
      let c = c1(u + wx, v + wy); if (c.a > 0.42) h -= 0.62 * (1 - smooth(0.10 + 0.13 * c.b, 0.24 + 0.2 * c.b, c.f1));
      c = c2(u + wx * 0.7, v + wy * 0.7); if (c.a > 0.3) h -= 0.42 * (1 - smooth(0.12, 0.2 + 0.26 * c.b, c.f1));
      c = c3(u, v); h -= 0.2 * (1 - smooth(0.05, 0.42, c.f1)) * c.a;
      o.g = 0.12; return clamp(h, 0.02, 1);
    }); }
  /* buttercream dragged with a palette knife */
  { const c1 = makeCells(31, 4, 0.8);
    layer(LAYERS.frost, 0.95, (u, v, o) => {
      const wx = 0.05 * n1(u * 5, v * 5, 5), wy = 0.05 * n2(u * 5, v * 5, 5), c = c1(u + wx, v + wy);
      const ang = c.a * 6.2832, along = c.dx * Math.cos(ang) + c.dy * Math.sin(ang), across = -c.dx * Math.sin(ang) + c.dy * Math.cos(ang);
      const bend = across + along * along * 0.8 * (c.b - 0.5);
      let h = 0.5 + 0.22 * Math.sin(bend * 21 + c.b * 9) * (0.6 + 0.4 * n3(u * 10, v * 10, 10)) + 0.16 * Math.sin(bend * 47 + 3) * 0.6;
      h += 0.26 * smooth(0.0, 0.16, c.f2 - c.f1) - 0.12; h += 0.10 * n3(u * 8, v * 8, 8);
      o.g = 0.62 + 0.2 * h; return h;
    }); }
  /* whipped cream: soft folded peaks */
  layer(LAYERS.cream, 0.9, (u, v, o) => {
    const wx = 0.10 * n1(u * 4, v * 4, 4), wy = 0.10 * n2(u * 4, v * 4, 4);
    const a = 1 - Math.abs(n3((u + wx) * 6, (v + wy) * 6, 6)), b = 1 - Math.abs(n1((u - wy) * 13, (v + wx) * 13, 13));
    o.g = 0.55; return 0.2 + 0.5 * a * a + 0.22 * b * b;
  });
  /* shiny glaze: slow swells and a few tiny bubbles */
  { const c = makeCells(91, 11, 0.9);
    layer(LAYERS.glaze, 0.8, (u, v, o) => {
      let h = 0.5 + 0.30 * n1(u * 5 + 0.3 * n2(u * 4, v * 4, 4), v * 5, 5) + 0.12 * n2(u * 11, v * 11, 11);
      const k = c(u, v); if (k.a > 0.72) h += 0.12 * (1 - smooth(0.02, 0.16, k.f1));
      o.g = 0.96; return h;
    }); }
  /* chocolate: poured waves with little chips */
  { const c = makeCells(47, 15, 0.9);
    layer(LAYERS.choc, 0.9, (u, v, o) => {
      const w = 0.12 * n1(u * 4, v * 4, 4);
      let h = 0.46 + 0.2 * Math.sin((v * 5 + w * 4) * 6.2832) * (0.5 + 0.5 * n2(u * 3, v * 3, 3)) + 0.12 * n3(u * 16, v * 16, 16);
      const k = c(u, v); if (k.a > 0.62) { const q = clamp(1 - k.f1 / (0.2 + 0.12 * k.b), 0, 1); h += 0.42 * Math.sqrt(q * (2 - q)); }
      o.g = 0.74; return h;
    }); }
  /* honeycomb toffee: big golden bubbles with bright walls */
  { const c = makeCells(63, 8, 0.85), d = makeCells(15, 17, 0.9);
    layer(LAYERS.comb, 1.25, (u, v, o) => {
      const k = c(u + 0.01 * n1(u * 16, v * 16, 16), v), w = smooth(0.02, 0.24, k.f2 - k.f1); const h2 = d(u, v); const q = smooth(0.02, 0.2, h2.f2 - h2.f1);
      o.g = 0.86; return 0.95 - 0.58 * w - 0.14 * q;
    }); }
  /* baked cookie: grains and cracks */
  { const c = makeCells(5, 6, 0.95), d = makeCells(75, 34, 0.95);
    layer(LAYERS.cookie, 0.95, (u, v, o) => {
      const wx = 0.05 * n1(u * 9, v * 9, 9), wy = 0.05 * n2(u * 9, v * 9, 9); const k = c(u + wx, v + wy);
      let h = 0.62 + 0.24 * fbm(n3, u, v, 14, 3); h -= 0.34 * (1 - smooth(0.0, 0.055, k.f2 - k.f1)) * smooth(0.35, 0.6, k.b + 0.25);
      const g = d(u, v); h += 0.10 * (1 - smooth(0.1, 0.4, g.f1)) * (g.a - 0.3); o.g = 0.2; return h;
    }); }
  /* wafer: pressed waffle squares */
  layer(LAYERS.wafer, 1.05, (u, v, o) => {
    const a = Math.abs(((u * 4) % 1) - 0.5) * 2, b = Math.abs(((v * 4) % 1) - 0.5) * 2, r = Math.max(smooth(0.74, 0.92, a), smooth(0.74, 0.92, b));
    o.g = 0.28; return 0.3 + 0.5 * r + 0.12 * fbm(n1, u, v, 20, 2);
  });
  /* sugar crystals: every grain tilts its own way, so it glitters */
  { const c = makeCells(8, 30, 0.95);
    layer(LAYERS.sugar, 1.5, (u, v, o) => { const k = c(u, v); o.g = 0.5 + 0.5 * k.b; return clamp(0.5 + (k.dx * (k.a - 0.5) + k.dy * (k.b - 0.5)) * 0.9 + 0.18 * (k.a - 0.5), 0, 1); }); }
  /* molten lava cake: glowing cracks */
  { const c = makeCells(29, 5, 0.9), d = makeCells(39, 11, 0.9);
    layer(LAYERS.lava, 1.0, (u, v, o) => {
      const wx = 0.06 * n1(u * 6, v * 6, 6), wy = 0.06 * n2(u * 6, v * 6, 6); const k = c(u + wx, v + wy), a = smooth(0.0, 0.20, k.f2 - k.f1);
      const q = d(u + wx, v + wy), b = smooth(0.0, 0.14, q.f2 - q.f1); o.g = 1 - Math.min(a, 0.35 + 0.65 * b); return 0.15 + 0.6 * a + 0.2 * b;
    }); }
  /* scattered sugar strands: R = which colour, A = mask */
  { const base = LAYERS.sprinkles * S * S * 4; seed = 4242; const list = [];
    for (let i = 0; i < 46; i++) { const a = rnd() * Math.PI; list.push([rnd(), rnd(), Math.cos(a), Math.sin(a), Math.floor(rnd() * 6)]); }
    const L = 0.026, W = 0.0105;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const u = (x + 0.5) / S, v = (y + 0.5) / S; let best = 9, nx = 0, ny = 0, col = 0;
      for (const s of list) {
        let dx = u - s[0], dy = v - s[1]; dx -= Math.round(dx); dy -= Math.round(dy); if (dx > 0.05 || dx < -0.05 || dy > 0.05 || dy < -0.05) continue;
        const t = clamp(dx * s[2] + dy * s[3], -L, L), qx = dx - t * s[2], qy = dy - t * s[3], d = Math.sqrt(qx * qx + qy * qy);
        if (d < best) { best = d; nx = qx / W; ny = qy / W; col = s[4]; }
      }
      const q = base + i * 4, m = 1 - smooth(W * 0.82, W * 1.12, best), sh = 1 - smooth(W, W * 2.6, best);
      out[q] = col * 40 + 20; out[q + 1] = clamp(nx, -0.8, 0.8) * 127 + 128; out[q + 2] = clamp(ny, -0.8, 0.8) * 127 + 128; out[q + 3] = m > 0 ? 128 + m * 127 : sh * 110;
    } }
  /* soft clouds of noise, four independent channels */
  { const base = LAYERS.soft * S * S * 4;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const u = (x + 0.5) / S, v = (y + 0.5) / S, q = base + i * 4;
      out[q] = clamp(0.5 + 0.8 * fbm(n1, u, v, 4, 4), 0, 1) * 255; out[q + 1] = clamp(0.5 + 0.8 * fbm(n2, u, v, 4, 4), 0, 1) * 255;
      out[q + 2] = clamp(0.5 + 0.8 * fbm(n3, u, v, 9, 3), 0, 1) * 255; out[q + 3] = clamp(0.5 + 0.8 * fbm(n1, u + 0.37, v + 0.11, 15, 2), 0, 1) * 255;
    } }
  /* piped rosettes */
  layer(LAYERS.rosette, 1.0, (u, v, o) => {
    const p = 3, y = v * p * 1, row = Math.floor(y), x = u * p + (row % 2) * 0.0, cx = (x % 1) - 0.5, cy = (y % 1) - 0.5;
    const r = Math.sqrt(cx * cx + cy * cy), t = Math.atan2(cy, cx) / 6.2832;
    const w = ((r * 5.2 - t) % 1 + 1) % 1, rib = Math.pow(Math.sin(w * Math.PI), 0.7);
    o.g = 0.6; const edge = 1 - smooth(0.40, 0.56, r); return clamp(0.12 + edge * (0.42 + 0.44 * rib + 0.3 * (0.5 - r)), 0, 1);
  });
  /* knitted cloth for the bib and nappy */
  layer(LAYERS.cloth, 0.8, (u, v, o) => {
    const a = Math.sin(u * 6.2832 * 32), b = Math.sin(v * 6.2832 * 32), c = ((Math.floor(u * 32) + Math.floor(v * 32)) & 1) ? Math.abs(a) : Math.abs(b);
    o.g = 0.08; return 0.45 + 0.35 * c + 0.12 * n1(u * 24, v * 24, 24);
  });
  return out;
}
root.CakeTextures = { LAYERS, COUNT, make };
})(typeof self !== 'undefined' ? self : globalThis);
