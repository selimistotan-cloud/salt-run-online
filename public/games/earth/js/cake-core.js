/* Eat The Earth - cake core
   The shape of the planet as one function: "how deep inside the cake is this point?"
   Loaded twice: by the page (for walking and biting) and by the baker workers (for building meshes).
   Units: the Earth is a ball of radius 600. The baby starts 1 unit tall. */
(function (root) {
'use strict';

const R = 600;                 // sea level radius
const HMIN = R - 5;            // lowest possible frosting
const HMAX = R + 78;           // highest mountain top

/* ---------- small fast gradient noise ---------- */
const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256), GZ = new Float32Array(256);
(function seed() {
  let s = 1234567;
  const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255];
  for (let i = 0; i < 256; i++) {
    const z = 1 - 2 * (i + 0.5) / 256, t = i * 2.39996323, q = Math.sqrt(1 - z * z);
    GX[i] = Math.cos(t) * q; GY[i] = Math.sin(t) * q; GZ[i] = z;
  }
})();
function noise(x, y, z) {
  const xf = Math.floor(x), yf = Math.floor(y), zf = Math.floor(z);
  const X = xf & 255, Y = yf & 255, Z = zf & 255;
  x -= xf; y -= yf; z -= zf;
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const A = P[X] + Y, B = P[X + 1] + Y;
  const aa = P[A & 511] + Z, ab = P[(A + 1) & 511] + Z, ba = P[B & 511] + Z, bb = P[(B + 1) & 511] + Z;
  const x1 = x - 1, y1 = y - 1, z1 = z - 1;
  let g = P[aa & 511]; const n000 = GX[g] * x + GY[g] * y + GZ[g] * z;
  g = P[ba & 511]; const n100 = GX[g] * x1 + GY[g] * y + GZ[g] * z;
  g = P[ab & 511]; const n010 = GX[g] * x + GY[g] * y1 + GZ[g] * z;
  g = P[bb & 511]; const n110 = GX[g] * x1 + GY[g] * y1 + GZ[g] * z;
  g = P[(aa + 1) & 511]; const n001 = GX[g] * x + GY[g] * y + GZ[g] * z1;
  g = P[(ba + 1) & 511]; const n101 = GX[g] * x1 + GY[g] * y + GZ[g] * z1;
  g = P[(ab + 1) & 511]; const n011 = GX[g] * x + GY[g] * y1 + GZ[g] * z1;
  g = P[(bb + 1) & 511]; const n111 = GX[g] * x1 + GY[g] * y1 + GZ[g] * z1;
  const a = n000 + u * (n100 - n000), b = n010 + u * (n110 - n010), c = n001 + u * (n101 - n001), d = n011 + u * (n111 - n011);
  const e = a + v * (b - a), f = c + v * (d - c);
  return 1.5 * (e + w * (f - e));          // about -1..1
}

/* ---------- the Earth map (coast distance, mountains, dryness, ice) ---------- */
let MW = 0, MH = 0, mSD = null, mEL = null, mDRY = null, mICE = null;
function setMap(w, h, bytes) {             // bytes: 4 stacked grey panels
  MW = w; MH = h; const n = w * h;
  mSD = new Float32Array(n); mEL = new Float32Array(n);
  mDRY = bytes.slice(2 * n, 3 * n); mICE = bytes.slice(3 * n, 4 * n);
  for (let i = 0; i < n; i++) {
    const e = (bytes[i] - 128) / 127; mSD[i] = Math.sign(e) * e * e * 160;
    mEL[i] = Math.pow(bytes[n + i] / 255, 1 / 0.6);
  }
}
const TAU = Math.PI * 2;
const _m = { sd: 0, el: 0, i00: 0, i10: 0, i01: 0, i11: 0, fx: 0, fy: 0 };
function mapAt(dx, dy, dz) {
  const u = (Math.atan2(-dz, dx) / TAU + 0.5) * MW - 0.5;
  const v = (0.5 - Math.asin(dy > 1 ? 1 : dy < -1 ? -1 : dy) / Math.PI) * MH - 0.5;
  let x0 = Math.floor(u), y0 = Math.floor(v);
  const fx = u - x0, fy = v - y0;
  let x1 = x0 + 1, y1 = y0 + 1;
  if (x0 < 0) x0 += MW; if (x1 >= MW) x1 -= MW;
  if (y0 < 0) y0 = 0; if (y1 >= MH) y1 = MH - 1; if (y0 >= MH) y0 = MH - 1;
  const a = y0 * MW + x0, b = y0 * MW + x1, c = y1 * MW + x0, d = y1 * MW + x1;
  _m.i00 = a; _m.i10 = b; _m.i01 = c; _m.i11 = d; _m.fx = fx; _m.fy = fy;
  const w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
  _m.sd = mSD[a] * w0 + mSD[b] * w1 + mSD[c] * w2 + mSD[d] * w3;
  _m.el = mEL[a] * w0 + mEL[b] * w1 + mEL[c] * w2 + mEL[d] * w3;
  return _m;
}
function biomeAt(dx, dy, dz) {             // full info, for props and colours
  const m = mapAt(dx, dy, dz), { i00: a, i10: b, i01: c, i11: d, fx, fy } = m;
  const w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
  return { sd: m.sd, el: m.el,
    dry: (mDRY[a] * w0 + mDRY[b] * w1 + mDRY[c] * w2 + mDRY[d] * w3) / 255,
    ice: (mICE[a] * w0 + mICE[b] * w1 + mICE[c] * w2 + mICE[d] * w3) / 255 };
}

/* ---------- frosting height above the centre, for a direction ---------- */
let lastCoast = 0, lastLand = 0;
function height(dx, dy, dz, s, coarse) {   // s = smallest detail worth adding; coarse = leave out the fine wrinkles
  const m = mapAt(dx, dy, dz), el = m.el;
  const x = dx * R, y = dy * R, z = dz * R;
  let c = m.sd;
  if (s < 4 && c > -14 && c < 14) { const f = c > 7 ? (14 - c) / 7 : c < -7 ? (14 + c) / 7 : 1; c += f * (1.7 * noise(x * 0.13 + 7, y * 0.13, z * 0.13) + (s < 1.2 ? 0.5 * noise(x * 0.47, y * 0.47 + 3, z * 0.47) : 0)); }
  lastCoast = c;
  let land = (c + 1.1) / 2.6; land = land <= 0 ? 0 : land >= 1 ? 1 : land * land * (3 - 2 * land);
  let h = R - 1.6 + 3.1 * land;
  if (c > -3 && c < 6) { const q = (c - 1.5) / 1.25; h += 1.05 * Math.exp(-q * q); }     // piped cream along the coast
  if (land > 0) {
    const inl = c > 22 ? 1 : c <= 0 ? 0 : c / 22;
    let hill = 0;
    if (s < 30) hill += 4.6 * noise(x * 0.0105 + 11, y * 0.0105, z * 0.0105 + 5);
    if (s < 12) hill += 2.5 * noise(x * 0.027, y * 0.027 + 9, z * 0.027);
    if (s < 5) hill += 1.05 * noise(x * 0.068 + 3, y * 0.068, z * 0.068);
    h += (hill + 1.2) * inl * land;
    if (el > 0.004) {
      const e = (Math.pow(el, 0.85) - 0.0092) * 52.5;
      let rg = 0;
      if (s < 9) rg += (0.55 - Math.abs(noise(x * 0.041, y * 0.041 + 21, z * 0.041))) * 1.1;
      if (s < 3) rg += (0.5 - Math.abs(noise(x * 0.112 + 31, y * 0.112, z * 0.112))) * 0.42;
      h += e * (1 + rg * 0.62) * land;
    }
  }
  if (s < 4 && land < 1) h += 0.32 * (1 - land) * noise(x * 0.085, y * 0.085 + 1, z * 0.085);
  lastLand = land; if (coarse) return h;
  if (s < 2.0) h += (0.3 * noise(x * 0.21, y * 0.21 + 13, z * 0.21)) * (0.45 + 0.55 * land);
  if (s < 0.7) h += (0.085 * noise(x * 0.62 + 17, y * 0.62, z * 0.62)) * (0.4 + 0.6 * land);
  return h;
}

/* ---------- bites: every scoop taken out of the planet ----------
   record: { t, x,y,z, b (bounding radius), i (inner radius), ax..az (right), bx..bz (up), cx..cz (forward), p,q,r,w (sizes) } */
let bites = [];
function sdBite(B, px, py, pz) {           // <0 inside the bite
  const X = px - B.x, Y = py - B.y, Z = pz - B.z;
  if (B.t === 0) return Math.sqrt(X * X + Y * Y + Z * Z) - B.p;
  let x = X * B.ax + Y * B.ay + Z * B.az, y = X * B.bx + Y * B.by + Z * B.bz, z = X * B.cx + Y * B.cy + Z * B.cz;
  switch (B.t) {
    case 1: case 6: {                      // ellipsoid (6: with whisked swirl)
      const u = x / B.p, v = y / B.q, w = z / B.r, k0 = Math.sqrt(u * u + v * v + w * w);
      const a = u / B.p, b = v / B.q, c = w / B.r, k1 = Math.sqrt(a * a + b * b + c * c);
      let d = k1 < 1e-9 ? -Math.min(B.p, B.q, B.r) : k0 * (k0 - 1) / k1;
      if (B.t === 6 && d < B.p * 0.4 && d > -B.p * 0.4) d += 0.045 * B.p * Math.sin(5 * Math.atan2(x, z) + 7 * k0 * Math.sqrt(u * u + w * w));
      return d;
    }
    case 2: { const a = B.p; x -= x < -a ? -a : x > a ? a : x; return Math.sqrt(x * x + y * y + z * z) - B.q; }   // sausage, along right
    case 3: {                              // soft box
      const a = Math.abs(x) - B.p + B.w, b = Math.abs(y) - B.q + B.w, c = Math.abs(z) - B.r + B.w;
      const o = Math.sqrt((a > 0 ? a * a : 0) + (b > 0 ? b * b : 0) + (c > 0 ? c * c : 0));
      const m = a > b ? (a > c ? a : c) : (b > c ? b : c);
      return o + (m < 0 ? m : 0) - B.w;
    }
    case 4: {                              // soft disc, flat along up
      const a = Math.sqrt(x * x + z * z) - B.p + B.w, b = Math.abs(y) - B.q + B.w;
      const m = a > b ? a : b;
      return Math.sqrt((a > 0 ? a * a : 0) + (b > 0 ? b * b : 0)) + (m < 0 ? m : 0) - B.w;
    }
    case 5: {                              // a proper slice of cake: point near you, wide end away
      const a = Math.abs(x) * B.wc - (z + B.r) * B.ws, b = z - B.r, c = Math.abs(y) - B.q;
      const m = a > b ? (a > c ? a : c) : (b > c ? b : c); return m;
    }
  }
  return 1e9;
}
function biteRough(B, d, px, py, pz) {     // torn crumb edges
  const f = 2.1 / B.b, a = 0.05 * B.b;
  if (d > a * 3 || d < -a * 3) return d;
  return d + a * (noise(px * f + B.x, py * f, pz * f) + 0.5 * noise(px * f * 2.3, py * f * 2.3 + B.y, pz * f * 2.3));
}

/* ---------- depth inside the cake: > 0 solid, < 0 air ---------- */
function density(px, py, pz, s, list, rough) {
  const r = Math.sqrt(px * px + py * py + pz * pz);
  let d = 1e9;
  for (let i = 0; i < list.length; i++) {
    const B = list[i], X = px - B.x, Y = py - B.y, Z = pz - B.z, q = X * X + Y * Y + Z * Z;
    const far = d + B.b;
    if (far > 0 && q > far * far) continue;
    let sd = sdBite(B, px, py, pz);
    if (rough) sd = biteRough(B, sd, px, py, pz);
    if (sd < d) d = sd;
  }
  if (HMIN - r >= d) return d;
  if (r > HMAX + 60) { const t = HMAX - r; return t < d ? t : d; }
  const t = heightAt(px, py, pz, r > 1e-6 ? r : 1e-6, s) - r;
  return t < d ? t : d;
}

/* ---------- small blocks: the slow part of the height is sampled on a lattice and blended.
   The lattice is the same for every block (so neighbours agree exactly), filled in only where needed,
   and any cell where blending is not accurate enough is worked out in full. ---------- */
const LN = 14, LQ = LN * LN, LL = LN * LQ, laH = new Float32Array(LL), laL = new Float32Array(LL), laC = new Float32Array(LL), laS = new Uint8Array(LL), laN = new Uint8Array(LL); let laOn = false, lx = 0, ly = 0, lz = 0, lst = 1, li = 1, lS = 1;
function lattice(ox, oy, oz, m, s) {
  laOn = true; lS = s; lst = 4 * s; li = 1 / lst; lx = Math.floor((ox - m) * li) * lst; ly = Math.floor((oy - m) * li) * lst; lz = Math.floor((oz - m) * li) * lst; laS.fill(0); laN.fill(0);
}
function laNode(a, b, c, q) { laN[q] = 1; const x = lx + a * lst, y = ly + b * lst, z = lz + c * lst, r = 1 / Math.sqrt(x * x + y * y + z * z); laH[q] = height(x * r, y * r, z * r, lS, true); laL[q] = lastLand; laC[q] = lastCoast; }
function laCell(a, b, c, q) {
  let h = 0; for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const n = q + i + j * LN + k * LQ; if (!laN[n]) laNode(a + i, b + j, c + k, n); h += laH[n]; }
  const x = lx + (a + .5) * lst, y = ly + (b + .5) * lst, z = lz + (c + .5) * lst, r = 1 / Math.sqrt(x * x + y * y + z * z), e = height(x * r, y * r, z * r, lS, true), k = lastCoast;
  return laS[q] = (Math.abs(e - h / 8) > lS * 0.16 || (k > -5 && k < 9)) ? 2 : 1;
}
function heightAt(px, py, pz, r, s) {      // frosting height straight above/below this point
  if (laOn) {
    const u = (px - lx) * li, v = (py - ly) * li, w = (pz - lz) * li;
    if (u >= 0 && v >= 0 && w >= 0 && u < LN - 1 && v < LN - 1 && w < LN - 1) {
      const a = u | 0, b = v | 0, c = w | 0, q = c * LQ + b * LN + a;
      if ((laS[q] || laCell(a, b, c, q)) === 1) {
        const fu = u - a, fv = v - b, fw = w - c, w0 = (1 - fu) * (1 - fv), w1 = fu * (1 - fv), w2 = (1 - fu) * fv, w3 = fu * fv, gw = 1 - fw, D = LQ;
        const h = (laH[q] * w0 + laH[q + 1] * w1 + laH[q + LN] * w2 + laH[q + LN + 1] * w3) * gw + (laH[q + D] * w0 + laH[q + D + 1] * w1 + laH[q + D + LN] * w2 + laH[q + D + LN + 1] * w3) * fw;
        const l = (laL[q] * w0 + laL[q + 1] * w1 + laL[q + LN] * w2 + laL[q + LN + 1] * w3) * gw + (laL[q + D] * w0 + laL[q + D + 1] * w1 + laL[q + D + LN] * w2 + laL[q + D + LN + 1] * w3) * fw;
        lastCoast = (laC[q] * w0 + laC[q + 1] * w1 + laC[q + LN] * w2 + laC[q + LN + 1] * w3) * gw + (laC[q + D] * w0 + laC[q + D + 1] * w1 + laC[q + D + LN] * w2 + laC[q + D + LN + 1] * w3) * fw;
        const k = R / r, x = px * k, y = py * k, z = pz * k; let o = h + 0.3 * noise(x * 0.21, y * 0.21 + 13, z * 0.21) * (0.45 + 0.55 * l); if (lS < 0.7) o += 0.085 * noise(x * 0.62 + 17, y * 0.62, z * 0.62) * (0.4 + 0.6 * l); return o;
      }
    }
  }
  const i = 1 / r; return height(px * i, py * i, pz * i, s);
}

/* ---------- mesh one block of cake (surface nets, snapped to the true surface) ---------- */
const N = 16, D = N + 3, C = N + 2;        // cells, samples per side, cells incl. one overlap ring
const den = new Float32Array(D * D * D), vid = new Int32Array(C * C * C);
const vPos = new Float32Array(C * C * C * 3), vNor = new Int8Array(C * C * C * 4), vAux = new Float32Array(C * C * C * 2);
const idx = new Uint16Array(C * C * C * 18);
const near = [];
function meshBlock(ox, oy, oz, s, aoD) {
  const half = N * s * 0.5, cx = ox + half, cy = oy + half, cz = oz + half, rad = (N * 0.5 + 1.6) * s * 1.7321;
  const rc = Math.sqrt(cx * cx + cy * cy + cz * cz);
  near.length = 0;
  for (let i = 0; i < bites.length; i++) {
    const B = bites[i]; if (B.b < 0.75 * s) continue;
    const X = cx - B.x, Y = cy - B.y, Z = cz - B.z, q = Math.sqrt(X * X + Y * Y + Z * Z);
    if (q > rad + B.b + 2 * s) continue;
    if (q + rad < B.i) return null;        // swallowed whole
    near.push(B);
  }
  if (rc - rad > HMAX + 1) return null;
  if (!near.length && rc + rad < HMIN - 1) return null;
  // sample
  const inv = 1 / rc, a1 = Math.max(aoD, s * 1.4), a2 = Math.max(aoD * 2.7, s * 3.2), Hc = height(cx * inv, cy * inv, cz * inv, s); let hiH = Hc, loH = Hc;
  if (rc + rad > HMIN - 2) {
    let shore = lastCoast > -9 && lastCoast < 12;
    if (s <= 0.5) {
      for (let k = 0; k < 27 && !shore; k++) { const x = ox + (k % 3) * half, y = oy + ((k / 3 | 0) % 3) * half, z = oz + (k / 9 | 0) * half, q = 1 / Math.sqrt(x * x + y * y + z * z), h = height(x * q, y * q, z * q, s); if (h > hiH) hiH = h; if (h < loH) loH = h; if (lastCoast > -9 && lastCoast < 12) shore = true; }
      lattice(ox, oy, oz, Math.max(s * 2.6, Math.min(a2, s * 9)), s);
    } else shore = true;
    const slack = shore ? rad * 1.7 + 3 : (hiH - loH) * 0.6 + 0.35 + s * 2; hiH += slack; loH -= slack;
  }
  const hiR = hiH + s * 2, loR = loH - s * 2, bare = !near.length;
  if (bare && (rc - rad > hiR || rc + rad < loR)) { laOn = false; return null; }
  let i = 0, anyIn = false, anyOut = false;
  for (let k = 0; k < D; k++) { const pz = oz + (k - 1) * s;
    for (let j = 0; j < D; j++) { const py = oy + (j - 1) * s;
      for (let a = 0; a < D; a++, i++) { const px = ox + (a - 1) * s;
        const r = Math.sqrt(px * px + py * py + pz * pz);
        let d;
        if (r > hiR) d = hiH - r;
        else if (bare && r < loR) d = loH - r;
        else d = density(px, py, pz, s, near, true);
        den[i] = d; if (d > 0) anyIn = true; else anyOut = true;
      } } }
  if (!anyIn || !anyOut) { laOn = false; return null; }
  // one vertex per crossed cell
  let nv = 0; vid.fill(-1);
  const e = s * 0.55;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let k = 0; k < C; k++) for (let j = 0; j < C; j++) for (let a = 0; a < C; a++) {
    const b = (k * D + j) * D + a;
    const d0 = den[b], d1 = den[b + 1], d2 = den[b + D], d3 = den[b + D + 1];
    const d4 = den[b + D * D], d5 = den[b + D * D + 1], d6 = den[b + D * D + D], d7 = den[b + D * D + D + 1];
    const m = (d0 > 0 ? 1 : 0) + (d1 > 0 ? 1 : 0) + (d2 > 0 ? 1 : 0) + (d3 > 0 ? 1 : 0) + (d4 > 0 ? 1 : 0) + (d5 > 0 ? 1 : 0) + (d6 > 0 ? 1 : 0) + (d7 > 0 ? 1 : 0);
    if (m === 0 || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0, t;
    if ((d0 > 0) !== (d1 > 0)) { t = d0 / (d0 - d1); sx += t; n++; }
    if ((d2 > 0) !== (d3 > 0)) { t = d2 / (d2 - d3); sx += t; sy += 1; n++; }
    if ((d4 > 0) !== (d5 > 0)) { t = d4 / (d4 - d5); sx += t; sz += 1; n++; }
    if ((d6 > 0) !== (d7 > 0)) { t = d6 / (d6 - d7); sx += t; sy += 1; sz += 1; n++; }
    if ((d0 > 0) !== (d2 > 0)) { t = d0 / (d0 - d2); sy += t; n++; }
    if ((d1 > 0) !== (d3 > 0)) { t = d1 / (d1 - d3); sy += t; sx += 1; n++; }
    if ((d4 > 0) !== (d6 > 0)) { t = d4 / (d4 - d6); sy += t; sz += 1; n++; }
    if ((d5 > 0) !== (d7 > 0)) { t = d5 / (d5 - d7); sy += t; sx += 1; sz += 1; n++; }
    if ((d0 > 0) !== (d4 > 0)) { t = d0 / (d0 - d4); sz += t; n++; }
    if ((d1 > 0) !== (d5 > 0)) { t = d1 / (d1 - d5); sz += t; sx += 1; n++; }
    if ((d2 > 0) !== (d6 > 0)) { t = d2 / (d2 - d6); sz += t; sy += 1; n++; }
    if ((d3 > 0) !== (d7 > 0)) { t = d3 / (d3 - d7); sz += t; sx += 1; sy += 1; n++; }
    n = 1 / n;
    let px = ox + (a - 1 + sx * n) * s, py = oy + (j - 1 + sy * n) * s, pz = oz + (k - 1 + sz * n) * s;
    // tetrahedral gradient + one step onto the real surface
    const g0 = density(px + e, py - e, pz - e, s, near, true), g1 = density(px - e, py - e, pz + e, s, near, true);
    const g2 = density(px - e, py + e, pz - e, s, near, true), g3 = density(px + e, py + e, pz + e, s, near, true);
    let nx = -(g0 - g1 - g2 + g3), ny = -(-g0 - g1 + g2 + g3), nz = -(-g0 + g1 - g2 + g3);
    const gl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1e-9; nx /= gl; ny /= gl; nz /= gl;
    const slope = Math.max(0.35, gl / (4 * e));
    let mv = (g0 + g1 + g2 + g3) * 0.25 / slope; const lim = 0.45 * s; mv = mv > lim ? lim : mv < -lim ? -lim : mv;
    px += nx * mv; py += ny * mv; pz += nz * mv;
    // soft shade in the creases
    const f1 = -density(px + nx * a1, py + ny * a1, pz + nz * a1, s, near, false), f2 = -density(px + nx * a2, py + ny * a2, pz + nz * a2, s, near, false);
    let o1 = 1 - f1 / a1, o2 = 1 - f2 / a2; o1 = o1 < 0 ? 0 : o1 > 1.4 ? 1.4 : o1; o2 = o2 < 0 ? 0 : o2 > 1.4 ? 1.4 : o2;
    let ao = (1 - 0.52 * o1) * (1 - 0.48 * o2); ao = ao < 0.08 ? 0.08 : ao;
    const rr = Math.sqrt(px * px + py * py + pz * pz), iv = 1 / rr;
    if (rr < HMIN - 90) { vAux[nv * 2] = HMIN + 6 - rr; vAux[nv * 2 + 1] = 0; }
    else { vAux[nv * 2] = heightAt(px, py, pz, rr, s) - rr; vAux[nv * 2 + 1] = lastCoast; }
    const o = nv * 3, X = px - ox, Y = py - oy, Z = pz - oz;
    vPos[o] = X; vPos[o + 1] = Y; vPos[o + 2] = Z;
    if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z;
    const w = nv * 4; vNor[w] = nx * 127; vNor[w + 1] = ny * 127; vNor[w + 2] = nz * 127; vNor[w + 3] = ao * 127;
    vid[(k * C + j) * C + a] = nv++;
  }
  // quads around every crossed edge
  let ni = 0; const DD = D * D, CC = C * C;
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) { idx[ni] = a; idx[ni + 1] = d; idx[ni + 2] = c; idx[ni + 3] = a; idx[ni + 4] = c; idx[ni + 5] = b; }
    else { idx[ni] = a; idx[ni + 1] = b; idx[ni + 2] = c; idx[ni + 3] = a; idx[ni + 4] = c; idx[ni + 5] = d; }
    ni += 6;
  };
  for (let k = 0; k < C; k++) for (let j = 0; j < C; j++) for (let a = 0; a < C; a++) {
    const b = (k * D + j) * D + a, v = den[b] > 0, c = (k * C + j) * C + a;
    if (j > 0 && k > 0 && v !== (den[b + 1] > 0)) quad(vid[c - C - CC], vid[c - CC], vid[c], vid[c - C], !v);
    if (a > 0 && k > 0 && v !== (den[b + D] > 0)) quad(vid[c - CC - 1], vid[c - 1], vid[c], vid[c - CC], !v);
    if (a > 0 && j > 0 && v !== (den[b + DD] > 0)) quad(vid[c - 1 - C], vid[c - C], vid[c], vid[c - 1], !v);
  }
  laOn = false; if (!ni) return null;
  const bx = (x0 + x1) / 2, by = (y0 + y1) / 2, bz = (z0 + z1) / 2;
  return { pos: vPos.slice(0, nv * 3), nor: vNor.slice(0, nv * 4), aux: vAux.slice(0, nv * 2), idx: idx.slice(0, ni),
    bs: [ox + bx, oy + by, oz + bz, Math.sqrt((x1 - bx) ** 2 + (y1 - by) ** 2 + (z1 - bz) ** 2)] };
}

root.CakeCore = { R, HMIN, HMAX, N, noise, setMap, mapAt, biomeAt, height, density, sdBite, meshBlock,
  get coast() { return lastCoast; }, get bites() { return bites; }, set bites(v) { bites = v; } };
})(typeof self !== 'undefined' ? self : globalThis);
