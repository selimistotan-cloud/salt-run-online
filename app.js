{
const $ = i => document.getElementById(i), R = window.RESORTS, SNAP = window.SNAP, IDS = Object.keys(R);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const safe = u => /^https:\/\//.test(u || '') ? u : '#';

// ---------- every ski area in France, Switzerland, Austria and Italy (alps.json, from OpenSkiData, ODbL) ----------
// row: id, name, country, region, town, km of runs, lifts, lowest m, highest m, lat, lon, airport, minutes from it, website
const ALONE = 'alone' in document.documentElement.dataset, PAGE = document.documentElement.dataset.r || '', HOME = document.title;
const AIR = {"GVA": "Geneva", "LYS": "Lyon", "TRN": "Turin", "MXP": "Milan Malpensa", "BGY": "Milan Bergamo", "VRN": "Verona", "VCE": "Venice", "INN": "Innsbruck", "SZG": "Salzburg", "MUC": "Munich", "ZRH": "Zurich", "BSL": "Basel", "GRZ": "Graz", "KLU": "Klagenfurt", "LNZ": "Linz", "VIE": "Vienna", "LJU": "Ljubljana", "MRS": "Marseille", "NCE": "Nice", "TLS": "Toulouse", "LDE": "Lourdes", "BIQ": "Biarritz", "CFE": "Clermont-Ferrand", "SXB": "Strasbourg", "BCN": "Barcelona", "AJA": "Ajaccio", "BIA": "Bastia", "OLB": "Olbia", "CTA": "Catania", "NAP": "Naples", "FCO": "Rome", "PSR": "Pescara", "SUF": "Lamezia Terme", "BLQ": "Bologna", "FLR": "Florence", "PSA": "Pisa", "GOA": "Genoa", "PEG": "Perugia", "TRS": "Trieste", "FMM": "Memmingen"};
const LAND = { FR: 'France', CH: 'Switzerland', AT: 'Austria', IT: 'Italy' };
const COST = { FR: [.95, 35, 70, 55, 150], CH: [1.15, 48, 90, 80, 210], AT: [1, 38, 75, 55, 170], IT: [.92, 30, 60, 48, 140] };
const EVE = { FR: ['Tartiflette or fondue, then an early night', 'Drinks in the village, then dinner', 'Pool or spa, if your hotel has one'], CH: ['Rösti or raclette, then an early night', 'Drinks in the village, then dinner', 'Pool or spa, if your hotel has one'], AT: ['Käsespätzle and an early night', 'Après-ski, then dinner in a Gasthaus', 'Sauna at the hotel, then Kaiserschmarrn'], IT: ['Polenta with local cheese and an early night', 'Aperitivo, then a long dinner', 'Spa, if your hotel has one, then hot chocolate'] };
const plainText = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ı/g, 'i');
const PICKS = IDS.map(i => ({ id: i, n: R[i].n, cc: '', c: R[i].c, km: R[i].km, hi: R[i].hi, mins: R[i].mins, lat: R[i].lat, lon: R[i].lon, key: plainText(R[i].n + ' ' + R[i].q + ' ' + R[i].c) }));
let ALL = null, ROW = {}, alps = null;
const loadAlps = () => alps ||= fetch('alps.json').then(x => x.json()).then(a => {
  a.forEach(x => ROW[x[0]] = x);
  ALL = a.map(x => ({ id: x[0], n: x[1], cc: x[2], c: LAND[x[2]], km: x[5], hi: x[8], mins: x[12], lat: x[9], lon: x[10], key: plainText(x[1] + ' ' + x[4] + ' ' + x[3] + ' ' + LAND[x[2]]) }));
}).catch(() => { alps = null; });
const far = (a, b) => Math.hypot((a.lat - b.lat) * 111.3, (a.lon - b.lon) * 111.3 * Math.cos(a.lat * Math.PI / 180));
const nearby = r => [...PICKS, ...(ALL || [])].filter(x => x.id !== r.id && x.km >= 8).map(x => ({ ...x, d: far(r, x) })).filter(x => x.d < 45 && x.d > 2).sort((a, b) => a.d - b.d).slice(0, 3);
function need(id) { // returns a resort, building one from its row the first time it is used
  if (R[id] || !ROW[id]) return R[id];
  const [, n, cc, reg, town, km, lifts, lo, hi, lat, lon, air, mins, web] = ROW[id], [f, rent, less, food, bed] = COST[cc], self = { id, lat, lon };
  const big = nearby(self).filter(x => x.km > km).sort((a, b) => b.km - a.km)[0], trip = big && km < 25 ? [`Day trip to ${big.n}, about ${Math.round(big.d)} km away as the crow flies`, 'Ski there until the lifts close'] : null;
  const size = km >= 100 ? 'very large' : km >= 40 ? 'large' : km >= 12 ? 'medium-sized' : km >= 3 ? 'small' : 'very small', apart = town && !plainText(n).includes(plainText(town));
  return R[id] = { gen: 1, id, n, c: LAND[cc], cc, q: town || n, q2: n, lat, lon, km, lo, hi, lifts, air, an: AIR[air], mins, web, bed, rent, less, food, fly: 200, tr: Math.max(20, Math.round(mins * .42)), pass: Math.round((16 + 11 * Math.log(1 + km)) * f),
    x: `A ${size} ski area in ${reg}, ${LAND[cc]}${apart ? `, near ${town}` : ''}. OpenSkiMap counts ${lifts ? plural(lifts, 'lift') : 'no lifts yet'}${km ? ` and about ${km} km of downhill runs` : ''}.`,
    go: `About ${hm(mins)} by road from ${AIR[air]} airport. That’s an estimate from the distance, so check the route before you book.`,
    b: [['Lesson on the nursery slopes', 'Practise on the same lift, with long breaks'], ['Second lesson, then your first full run', 'Easy laps on the gentlest runs'], ['Warm up on yesterday’s run, then try a longer one', 'Free skiing with an early finish']],
    i: [['Warm up on the blue runs, then work up to the highest lift', 'Ski the lifts you haven’t tried'], trip || ['First lifts, while the pistes are smooth', 'Long reds from the top to the base'], ['Your favourite run again, before it gets busy', 'Lunch in the sun and a last cruise']],
    a: [['First lift to the top and the steepest marked runs', 'Ungroomed snow beside the pistes, if patrol says it is open'], trip || ['Hire a guide for off-piste', 'Tree runs or the snowpark'], ['Fast laps before the crowds', 'Last run from top to bottom']],
    e: EVE[cc], o: `Slow day: a walk in ${town || n}, sledging or a spa` };
}
const search = (t, max = 8) => { const k = plainText(t.trim()); if (!k) return []; const score = x => { const n = plainText(x.n); return n === k ? 0 : n.startsWith(k) ? 1 : (' ' + n).includes(' ' + k) ? 2 : (' ' + x.key).includes(' ' + k) ? 3 : x.key.includes(k) ? 4 : 9; }; return [...PICKS, ...(ALL || [])].map(x => [score(x), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || b[1].km - a[1].km).slice(0, max).map(x => x[1]); };
const metres = m => m ? m.toLocaleString('en-GB') + ' m' : 'not listed';

// ---------- dates ----------
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const gap = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const today = () => iso(new Date());
const fd = (s, o = { day: 'numeric', month: 'short' }) => D(s).toLocaleDateString('en-GB', o);
const range = (a, b) => D(a).getMonth() === D(b).getMonth() ? `${D(a).getDate()}–${fd(b)}` : `${fd(a)}–${fd(b)}`;

// ---------- state ----------
let first = SNAP.in;
if (first <= today()) { first = add(today(), 21); while (D(first).getDay() !== 6) first = add(first, 1); }
const base = { r: PAGE || 'uludag', in: first, out: add(first, 4), ad: 2, ch: [], rm: 1, lv: 'i', from: 'IST', cur: 'EUR', hotel: null, fl: null, edits: {}, cost: {}, done: {}, sort: 'k', tab: 'p', live: true, trips: [], gone: {}, hs: 'd', h8: false, hf: false };
let ready = false, S = { ...base }, live = {}, flights = {}, wx = {}, showAll = false, showF = false, showB = false, showT = false;
const touched = new Set();
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const at1 = id => ALONE ? (IDS.includes(id) ? id + '.html' : './#' + id) : '#' + id; // each resort's own address
const fit = o => { // accept a stored plan only where it makes sense
  const s = { ...base, ...o };
  if (!need(s.r)) s.r = base.r;
  if (!/^\d{4}-\d\d-\d\d$/.test(s.in) || s.in < today()) { s.in = base.in; s.out = base.out; s.hotel = s.fl = null; }
  if (!(gap(s.in, s.out) > 0)) s.out = add(s.in, 4);
  return s;
};

// ---------- money ----------
const RATE = { EUR: [1, '€'], TRY: [55.14, '₺'], USD: [1.0704, '$'] }; // 27 to 30 Dec 2026
const money = e => RATE[S.cur][1] + Math.round(e * RATE[S.cur][0]).toLocaleString('en-GB');

// ---------- derived ----------
const nights = () => gap(S.in, S.out), skiDays = () => Math.max(1, nights() - 1), people = () => S.ad + S.ch.length;
const key = () => [S.r, S.in, S.out, S.ad, S.ch.join('.'), S.rm].join('|');
const snapKey = r => [r, SNAP.in, SNAP.out, SNAP.adults, '', 1].join('|');
const noFly = () => (R[S.r].near || []).includes(S.from);
const km = (h, r) => Math.hypot((h.la - r.lat) * 111.3, (h.lo - r.lon) * 111.3 * Math.cos(r.lat * Math.PI / 180));
const plural = (n, w) => n + ' ' + (n === 1 ? w : w === 'child' ? 'children' : w + 's');
const group = (ad = S.ad, ch = S.ch.length) => plural(ad, 'adult') + (ch ? ', ' + plural(ch, 'child') : '');
const pool = () => {
  const l = live[key()];
  if (!l && !SNAP.d[S.r]) return { rows: [], n: 0, at: 0, nights: nights(), none: true };
  if (l) return { rows: l.rows, n: l.n, at: l.at, next: l.next, fresh: true, nights: nights() };
  const s = SNAP.d[S.r];
  return { rows: s.rows, n: s.n, at: s.at, fresh: key() === snapKey(S.r), nights: 4, old: true };
};

// ---------- live data through the viewer's own Firecrawl connector ----------
const mcpReady = window.claude?.use ? window.claude.use('mcp').catch(() => null) : Promise.resolve(null);
const why = e => ({
  server_not_connected: 'Live search needs the Firecrawl connector on your Claude account.',
  needs_reauth: 'Your Firecrawl connector needs you to sign in again in Claude settings.',
  approval_required: 'Live search needs your approval. Press the button again and allow it.',
  selection_required: 'Choose which Firecrawl account to use, then try again.',
  blocked_by_policy: 'Your organisation blocks this connector, so live search can’t run here.',
  rate_limited: 'Too many searches just now. Wait a minute and try again.',
  none: 'Live search only works when you open this page in Claude with the Firecrawl connector on.',
  place: 'Booking.com didn’t recognise this place.',
  big: 'The answer was too long to load. Try fewer nights or another resort.'
}[e?.code] || 'The search didn’t go through. Try again in a moment.');
async function ask(calls) {
  const mcp = await Promise.race([mcpReady, new Promise(r => setTimeout(r, 15000, null))]);
  if (!mcp) throw { code: 'none' };
  const res = await mcp.callTool('Firecrawl', 'alexandria_library_read', { calls, objective: 'Plan a ski trip with available hotels, flights and weather' });
  let p = res?.payload ?? res;
  if (p?.content) p = p.content.map(c => c.text || '').join('');
  if (typeof p === 'string') p = JSON.parse(p);
  if (p?.delivery === 'retained') throw { code: 'big' };
  const list = p?.data?.alexandria;
  if (!Array.isArray(list)) throw { code: 'shape' };
  return list;
}
const hotelCall = (offset = 0, q = '', dest = null) => ({ provider: 'booking-com', capability: 'hotels/search', options: {
  ...(dest ? { dest_id: dest[0], dest_type: dest[1].toLowerCase() } : q ? { query: q, country_code: R[S.r].cc.toLowerCase() } : { dest_id: SNAP.d[S.r].id, dest_type: SNAP.d[S.r].ty.toLowerCase() }), checkin: S.in, checkout: S.out, adults: S.ad, rooms: S.rm, currency: 'EUR', rows: 10, offset,
  ...(S.ch.length ? { children_ages: S.ch } : {}), ...(R[S.r].filt ? { filters: R[S.r].filt } : {}) } });
const wxCall = (g = R[S.r]) => ({ provider: 'open-meteo-com', capability: 'weather/forecast', options: { latitude: g.lat, longitude: g.lon, forecast_days: 16, timezone: 'auto' } });
const toRow = h => ({ n: h.name, la: h.latitude, lo: h.longitude, p: Math.round(h.price_including_excluded_charges?.amount ?? h.price?.amount ?? 0), s: h.review_score, c: h.review_count, t: h.star_rating, f: h.free_cancellation, u: h.url, r: h.recommended_units?.[0]?.room_name, g: h.price_type === 'genius' ? 1 : 0 });

let busy = false, hErr = '';
const openBooking = () => { window.open(bookAll(), '_blank', 'noopener'); toast(`Booking.com is open with your dates for ${R[S.r].n}.`); };
async function findHotels(more) {
  if (ALONE) return openBooking();
  if (busy) return;
  busy = true; hErr = ''; const k = key(), r = S.r, had = live[k]; drawHotels(); tidy();
  try {
    const g = R[r], tries = g.gen ? (more && had?.dest ? [null] : [...new Set([g.q, g.q2])]) : [null]; let h;
    for (const q of tries) {
      const out = await ask([hotelCall(more ? had?.next || 0 : 0, q, more && had?.dest), ...(wx[r] ? [] : [wxCall(g)])]), w = out[out.length - 1]?.data;
      if (w?.daily) wx[r] = w;
      h = out[0]?.data;
      if (!g.gen || h?.results?.some(x => Math.hypot((x.latitude - g.lat) * 111, (x.longitude - g.lon) * 78) < 35)) break; // right place found
      h = null;
    }
    if (!h && g.gen) throw { code: 'place' };
    if (!h?.results) throw { code: 'shape' };
    const rows = h.results.filter(x => !x.is_sold_out && !x.is_closed).map(toRow).filter(x => x.p > 0);
    const seen = new Set(more && had ? had.rows.map(x => x.u) : []);
    live[k] = { got: Date.now(), rows: [...(more && had ? had.rows : []), ...rows.filter(x => !seen.has(x.u))], n: h.total_results, at: h.observed_at_ms || Date.now(), next: h.next_offset, dest: h.dest_id && /^(city|region|district|landmark|airport)$/i.test(h.dest_type) ? [h.dest_id, h.dest_type] : had?.dest };
    const ks = Object.keys(live); if (ks.length > 12) delete live[ks[0]];
    keep('ski-live', live);
  } catch (e) { hErr = why(e); }
  busy = false; draw();
}
let fBusy = false, fErr = '';
async function findFlights() {
  if (fBusy) return;
  fBusy = true; fErr = ''; const k = fkey(); drawTravel();
  try {
    const [o] = await ask([{ provider: 'flights-google-com', capability: 'flights/search_flights', options: { origin: S.from, destination: R[S.r].air, departure_date: S.in, return_date: S.out, adults: S.ad, children: S.ch.length, currency: 'EUR', limit: 5 } }]);
    if (!o?.data?.flights) throw { code: 'shape' };
    flights[k] = { at: Date.now(), url: o.data.search_url, rows: o.data.flights.filter(f => f.price).map(f => ({ p: f.price.amount, st: f.stops, m: f.duration_minutes, al: [...new Set(f.segments.map(s => s.airline_name))].join(' and '), d: f.segments[0].departure_local.slice(11, 16), a: f.segments.at(-1).arrival_local.slice(11, 16) })) };
  } catch (e) { fErr = why(e); }
  fBusy = false; draw();
}
const fkey = () => [S.from, R[S.r].air, S.in, S.out, S.ad, S.ch.length].join('|');

// ---------- links that work without a connector ----------
const bookQ = () => `checkin=${S.in}&checkout=${S.out}&group_adults=${S.ad}&no_rooms=${S.rm}&group_children=${S.ch.length}` + S.ch.map(a => '&age=' + a).join('');
const bookAll = () => `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(R[S.r].q)}&${bookQ()}`;
const gFlights = () => 'https://www.google.com/travel/flights?q=' + encodeURIComponent(`Flights from ${S.from} to ${R[S.r].air} on ${S.in} through ${S.out}`);

// ---------- hotels ----------
const chosen = () => S.hotel && S.hotel.k === key() ? S.hotel : null;
function drawHotels() {
  const r = R[S.r], p = pool();
  title($('htitle'), 'Places to stay in ' + (r.gen ? r.q : r.n));
  const when = new Date(p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const shown = p.old ? `${range(SNAP.in, SNAP.out)} for ${group(SNAP.adults, 0)}` : `${range(S.in, S.out)} for ${group()}`;
  $('hmsg').innerHTML = busy ? '<p>Searching Booking.com for your dates. This takes a few seconds.</p>'
    : p.none && !hErr ? `<p>${esc(r.n)} ${ALONE ? 'rooms are on Booking.com. It opens with your dates and group filled in:' : 'isn’t loaded yet. Search to see what’s left near ' + esc(r.q) + ' for'} ${range(S.in, S.out)}, ${group()}.</p><p><button class="link" data-do="find">Find my room for these dates</button></p>`
    : (hErr ? `<p><b>${esc(hErr)}</b> You can also <a href="${esc(bookAll())}">search these dates on Booking.com</a>.</p>` : p.fresh
      ? `<p>${p.n} ${p.n === 1 ? 'place' : 'places'} left for ${shown}. Checked ${when}. Prices are for the whole stay with taxes.</p>`
      : `<p>These prices are for ${shown}. Yours is ${range(S.in, S.out)} for ${group()}${S.rm > 1 ? ', ' + S.rm + ' rooms' : ''}.</p>`)
      + (p.fresh ? '' : '<p><button class="link" data-do="find">Find my room for these dates</button></p>');
  let rows = p.rows.map(h => ({ ...h, d: km(h, r) })).filter(h => (!S.h8 || h.s >= 8) && (!S.hf || h.f));
  rows.sort((a, b) => S.hs === 'p' ? a.p - b.p : S.hs === 's' ? (b.s || 0) - (a.s || 0) || b.c - a.c : a.d - b.d);
  const sig = [S.r, S.hs, S.h8, S.hf, p.at, p.rows.length].join(); $('stays').classList.toggle('busy', busy);
  const total = rows.length; const c = chosen();
  if (!showAll && total > 4) rows = rows.filter((h, i) => i < 3 || h.u === c?.u || h.u === openH);
  $('stays').innerHTML = rows.map(h => `<div class="stay${c?.u === h.u ? ' on' : ''}">
    <div><h3><a href="${esc(safe(h.u) + '?' + bookQ())}">${esc(h.n)}</a></h3><small>${esc([h.t ? h.t + '-star' : '', h.r, h.f ? 'free cancellation' : '', h.g ? 'member price' : ''].filter(Boolean).join(', '))}</small></div>
    <div><b>${h.d < .95 ? Math.max(1, Math.round(h.d * 10)) * 100 + ' m' : h.d.toFixed(1) + ' km'}</b><small>${R[S.r].gen ? 'to mid ski area' : 'to the lifts'}</small></div>
    <div>${h.s ? `<b>${Number(h.s).toFixed(1)}</b><small>${Number(h.c).toLocaleString('en-GB')} reviews</small>` : '<small>No reviews yet</small>'}</div>
    <div class="pr"><b>${money(h.p)}</b><small>${money(h.p / p.nights)} a night</small></div>
    <div class="do"><button class="link" data-info="${esc(h.u)}" aria-expanded="${openH === h.u}" aria-label="${openH === h.u ? 'Hide details of' : 'Details of'} ${esc(h.n)}">${openH === h.u ? 'Hide details' : 'Details'}</button>${p.fresh ? `<button class="link" data-pick="${esc(h.u)}" aria-label="${c?.u === h.u ? 'Remove' : 'Add'} ${esc(h.n)}">${c?.u === h.u ? 'Remove' : 'Add to plan'}</button>` : ''}</div>${openH === h.u ? infoHTML(h) : ''}</div>`).join('')
    || (p.none ? '' : '<p>Nothing matches these filters. Untick one to see more.</p>');
  document.querySelector('.filt').hidden = !!p.none;
  if (drawHotels.sig && drawHotels.sig !== sig) play($('stays'), 'swap');
  drawHotels.sig = sig;
  $('hfoot').innerHTML = (total > 4 ? `<button class="link" data-do="all">${showAll ? 'Show 3' : 'Show ' + (total - rows.length) + ' more'}</button>` : '')
    + (p.next && !busy && (showAll || total < 5) ? '<button class="link" data-do="more">Load 10 more</button>' : '')
    + `<a class="link" href="${esc(bookAll())}" style="display:flex;align-items:center">See every place on Booking.com</a>`
    + `<p class="small" style="flex-basis:100%">Distances are straight lines to ${r.gen ? 'the middle of the ski area, so lifts can be closer' : 'the main lift area'}. “Member price” needs a free Booking.com account. ${ALONE ? '' : 'Details use about 15 of your Firecrawl credits, and reviews 10.'}</p>`;
  $('find').disabled = busy; $('find').textContent = busy ? 'Looking…' : 'Find my room';
}

// ---------- one hotel close up: description from Booking.com, place and reviews from Google Maps ----------
const ISO = { Türkiye: 'tr', Bulgaria: 'bg', Georgia: 'ge', Italy: 'it', Austria: 'at', France: 'fr', Switzerland: 'ch' };
const WEEK = 6048e5, read1 = k => Object.fromEntries(Object.entries(read(k) || {}).filter(([, v]) => Date.now() - v.at < WEEK));
const info = read1('ski-info'), food = read1('ski-food'), revs = read1('ski-revs'), wait = {};
let openH = '', openR = '';
const gmap = (name, near, id) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(name + ' ' + near) + (id ? '&query_place_id=' + encodeURIComponent(id) : '');
const walk = (la, lo, r) => `https://www.google.com/maps/dir/?api=1&origin=${la},${lo}&destination=${r.lat},${r.lon}`;
const trim1 = (t, n) => { t = String(t || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; const c = t.slice(0, n), e = Math.max(c.lastIndexOf('. '), c.lastIndexOf('! ')); return e > n * .5 ? c.slice(0, e + 1) : c.slice(0, c.lastIndexOf(' ')) + '…'; };
const GOOD = [3, 54, 10, 433, 5, 99, 7, 28, 48, 17, 2, 47, 73, 304], SAY = { 3: 'restaurant', 54: 'spa', 10: 'sauna', 433: 'pool', 5: 'room service', 99: 'ski storage', 7: 'bar', 28: 'family rooms', 48: 'lift', 17: 'airport shuttle', 2: 'parking', 304: 'shuttle service', 73: 'packed lunches' };
async function hotelInfo(h) {
  const m = /\/hotel\/(\w\w)\/([^./?]+)/.exec(h.u), r = R[S.r]; if (!m || wait[h.u]) return;
  wait[h.u] = 1; drawHotels();
  try {
    const [a, b] = await ask([{ provider: 'booking-com', capability: 'hotels/hotel', options: { country_code: m[1], page_name: m[2], lang: 'en-gb' } },
      { provider: 'firecrawl-maps', capability: 'businesses/search', options: { query: `${h.n} ${r.q || r.n}`, latitude: h.la, longitude: h.lo, radius_km: 3, limit: 1, include_opening_hours: false } }]);
    const d = a?.data, g = b?.data?.results?.[0]; if (!d && !g) throw { code: 'shape' };
    info[h.u] = { at: Date.now(), t: trim1(d?.description, 620), ad: d?.address || g?.address || '', ci: d?.house_rules?.checkin_from, co: d?.house_rules?.checkout_until, st: d?.star_rating_type === 'stars' ? d.star_rating : 0,
      f: GOOD.filter(i => SAY[i] && d?.facilities?.some(x => x.id === i)).slice(0, 6).map(i => SAY[i]), g: g && g.name_match !== 'none' ? { r: g.rating, c: g.review_count, id: g.place_id, fid: g.feature_id, n: g.name } : null };
    keep('ski-info', info);
  } catch (e) { info[h.u] = { at: 0, err: why(e) }; }
  delete wait[h.u]; drawHotels(); tidy();
}
async function reviews(fid) {
  if (revs[fid]?.l || wait[fid]) return;
  wait[fid] = 1; drawHotels(); drawLook();
  try {
    const [a] = await ask([{ provider: 'firecrawl-maps', capability: 'businesses/reviews', options: { feature_id: fid, count: 3, sort: 'relevance', language: 'en' } }]);
    if (!a?.data?.reviews) throw { code: 'shape' };
    revs[fid] = { at: Date.now(), l: a.data.reviews.filter(x => x.text).map(x => ({ n: x.author_name, r: x.rating, w: x.relative_time, t: trim1(x.text, 240) })) }; keep('ski-revs', revs);
  } catch (e) { revs[fid] = { at: 0, err: why(e) }; }
  delete wait[fid]; drawHotels(); drawLook(); tidy();
}
function revHTML(fid, link) {
  const v = revs[fid]; if (wait[fid]) return '<div class="rev"><p>Loading Google reviews.</p></div>'; if (!v) return '';
  if (v.err) return `<div class="rev"><p>${esc(v.err)} <a href="${esc(link)}">Read them on Google Maps</a></p></div>`;
  return `<div class="rev">${v.l.map(x => `<p><b>${esc(x.r)} of 5</b>${esc(x.t)}<small>${esc(x.n)}, ${esc(x.w)}, on Google</small></p>`).join('') || '<p>No written reviews yet.</p>'}</div>`;
}
const mapBox = (q, name) => `<iframe class="map" loading="lazy" title="Google map of ${esc(name)}" src="https://maps.google.com/maps?q=${encodeURIComponent(q)}&amp;z=15&amp;output=embed"></iframe>`;
function infoHTML(h) {
  const i = info[h.u], r = R[S.r], near = r.gen ? r.q : r.n, map = gmap(h.n, near, i?.g?.id), b = safe(h.u) + '?' + bookQ(), fid = i?.g?.fid;
  const left = wait[h.u] ? '<p>Loading the description and map details.</p>' : i?.err ? `<p>${esc(i.err)}</p>` : i ? `${i.t ? `<p>${esc(i.t)}</p><p class="small">Description from Booking.com</p>` : '<p>Booking.com has no description for this place.</p>'}` : '';
  if (ALONE) { const d = h.d < .95 ? Math.max(1, Math.round(h.d * 10)) * 100 + ' metres' : h.d.toFixed(1) + ' km';
    return `<div class="info"><div><p>${h.t ? `A ${h.t}-star place` : 'A place to stay'} ${d} from the lifts in ${esc(near)}${h.s ? `, rated ${Number(h.s).toFixed(1)} out of 10 by ${Number(h.c).toLocaleString('en-GB')} Booking.com guests` : ''}.${h.r ? ` The price above is for “${esc(h.r)}”${h.f ? ', and you can cancel for free' : ''}.` : ''}</p><div class="acts"><a class="link" href="${esc(b)}">Full description and room photos</a><a class="link" href="${esc(walk(h.la, h.lo, r))}">Directions to the skiing</a><a class="link" href="${esc(map)}">Google reviews</a></div></div><div>${mapBox(h.n + ' ' + near, h.n)}</div></div>`; }
  const facts = i && !i.err ? `${i.ad ? `<p>${esc(i.ad)}</p>` : ''}${i.ci || i.co ? `<p>${[i.ci && 'Check in from ' + esc(i.ci), i.co && 'check out by ' + esc(i.co)].filter(Boolean).join(', ')}</p>` : ''}${i.f?.length ? `<p>Has ${esc(i.f.join(', '))}</p>` : ''}${i.g?.r ? `<p><strong>${esc(i.g.r)} of 5</strong> from ${Number(i.g.c).toLocaleString('en-GB')} Google reviews</p>` : ''}` : '';
  return `<div class="info"><div>${left}</div><div><h4>Where it is</h4>${facts}<div class="acts"><a class="link" href="${esc(map)}">Open in Google Maps</a><a class="link" href="${esc(walk(h.la, h.lo, r))}">Directions to the skiing</a>${fid && !revs[fid]?.l ? `<button class="link" data-rev="${esc(fid)}">Read Google reviews</button>` : ''}<a class="link" href="${esc(b)}">Room and view photos</a></div></div>${fid ? revHTML(fid, map) : ''}</div>`;
}

// ---------- a look around: photos for the ten picks, and the best-rated places to eat ----------
let moreEat = false, mapFor = '';
async function findFood() {
  const r = R[S.r], k = S.r; if (wait[k]) return; wait[k] = 1; drawLook();
  try {
    const [a] = await ask([{ provider: 'firecrawl-maps', capability: 'businesses/search', options: { query: 'restaurants ' + (r.q || r.n), latitude: r.lat, longitude: r.lon, radius_km: 12, country: ISO[r.c], sort: 'rating', min_reviews: 50, limit: 12, include_opening_hours: false } }]);
    if (!a?.data?.results) throw { code: a?.error ? 'food' : 'shape' };
    food[k] = { at: Date.now(), l: a.data.results.filter(x => x.business_status !== 'permanently_closed' && x.categories?.some(c => /restaurant|bistro|brasserie|pizz|caf|grill|steak|gast/i.test(c))).slice(0, 6).map(x => ({ n: x.name, k: x.categories[0], r: x.rating, c: x.review_count, a: x.address, la: x.latitude, lo: x.longitude, id: x.place_id, fid: x.feature_id, w: /^https?:/.test(x.website || '') ? x.website.replace(/^http:/, 'https:') : '' })) };
    keep('ski-food', food);
  } catch (e) { food[k] = { at: 0, err: e?.code === 'food' ? 'Google Maps lists no restaurants close to this ski area.' : why(e) }; }
  delete wait[k]; drawLook(); tidy();
}
function drawLook() {
  const r = R[S.r], name = r.gen ? r.q : r.n, P = window.LOOK[S.r] || [], f = food[S.r];
  title($('ltitle'), P.length ? 'A look around ' + name : 'Where to eat near ' + name); $('etitle').hidden = !P.length; $('etitle').textContent = 'Where to eat';
  if (drawLook.r !== S.r) { drawLook.r = S.r; $('pics').innerHTML = P.map(([t, by, lic, file], i) => `<figure><img src="${S.r}-${i + 1}.webp" alt="${esc(t)}" loading="lazy" decoding="async"><figcaption>${esc(t)}<small><a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}">Photo</a>: ${esc(by)}, ${lic}, cropped</small></figcaption></figure>`).join(''); $('pics').hidden = !P.length; }
  const map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('restaurants ' + name);
  $('emsg').innerHTML = wait[S.r] ? '<p>Checking Google Maps.</p>' : f?.err ? `<p>${esc(f.err)} You can also <a href="${esc(map)}">look on Google Maps</a>.</p>` : f ? '' : `<p>See the places near ${esc(name)} that Google reviewers rate highest.</p><p><button class="link" data-do="food">Show places to eat</button></p>`;
  if (ALONE) { const on = mapFor === S.r;
    $('emsg').innerHTML = on ? '' : `<p>See the places near ${esc(name)} on Google Maps, with their ratings, reviews and photos.</p><p><button class="link" data-do="food">Show places to eat</button></p>`;
    if ($('eats').dataset.r !== mapFor + S.r) { $('eats').dataset.r = mapFor + S.r; $('eats').innerHTML = on ? `<div style="grid-column:1/-1">${mapBox('restaurants near ' + name + ', ' + r.c, 'restaurants near ' + name)}<p><a class="link" href="${esc(map)}">Open in Google Maps</a></p></div>` : ''; }
    return; }
  const l = f?.l || [];
  $('eats').innerHTML = (moreEat ? l : l.slice(0, 3)).map(x => { const g = gmap(x.n, name, x.id); return `<div><h4>${esc(x.n)}</h4><p class="big2">${esc(x.r)} of 5 from ${Number(x.c).toLocaleString('en-GB')} Google reviews</p><p>${esc(x.k)}, ${esc(x.a)}</p><div class="acts"><a class="link" href="${esc(g)}">Map and photos</a>${revs[x.fid]?.l ? '' : `<button class="link" data-rev="${esc(x.fid)}">Reviews</button>`}${x.w ? `<a class="link" href="${esc(x.w)}">Website</a>` : ''}</div>${revHTML(x.fid, g)}</div>`; }).join('') || (f?.l ? '<p>Google Maps has no well-reviewed restaurants close by. Try the nearest town.</p>' : '');
  $('efoot').innerHTML = l.length > 3 ? `<p><button class="link" data-do="eats">${moreEat ? 'Show 3' : 'Show ' + (l.length - 3) + ' more'}</button></p>` : '';
}

// ---------- resorts ----------
const hm = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 : '');
const SORTS = { k: ['Most pistes', (a, b) => b.km - a.km], h: ['Highest', (a, b) => b.hi - a.hi], t: ['Shortest transfer', (a, b) => a.mins - b.mins], p: ['Cheapest pass', (a, b) => (R[a.id]?.pass ?? 999) - (R[b.id]?.pass ?? 999)] };
const TABS = { p: 'Top picks', FR: 'France', CH: 'Switzerland', AT: 'Austria', IT: 'Italy' };
let showN = 3, lq = '';
function drawResorts() {
  const r = R[S.r], soon = SNAP.in > today(), t = TABS[S.tab] ? S.tab : 'p', picks = t === 'p' && !lq, so = SORTS[S.sort] && (picks || S.sort !== 'p') ? S.sort : 'k';
  $('tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}" aria-pressed="${!lq && k === t}">${v}</button>`).join('');
  $('sb').innerHTML = Object.entries(SORTS).filter(([k]) => picks || k !== 'p').map(([k, [v]]) => `<option value="${k}"${so === k ? ' selected' : ''}>${v}</option>`).join(''); $('sb').parentNode.hidden = !!lq;
  const list = lq ? search(lq, 400) : picks ? [...PICKS].sort(SORTS[so][1]) : (ALL || []).filter(x => x.cc === t).sort(SORTS[so][1]), few = list.length < 6 ? 5 : showN, part = list.slice(0, few);
  const fact = x => so === 'h' && !lq ? 'up to ' + metres(x.hi) : so === 't' && !lq ? hm(x.mins) + ' from the airport' : so === 'p' && !lq ? money(R[x.id].pass) + ' a day' : x.km ? x.km + ' km of pistes' : 'under 1 km of pistes';
  $('names').classList.toggle('all', !picks);
  $('names').innerHTML = part.map(x => `<li><a href="${at1(x.id)}" data-r="${x.id}"${x.id === S.r ? ' aria-current="true"' : ''}><span>${esc(x.n)}</span><small>${fact(x)}${picks && soon ? `, <b>${SNAP.d[x.id].n.toLocaleString('en-GB')} places left</b>` : lq ? ', ' + x.c : ''}</small>${ALONE ? `<small class="wl">${lw[x.id] || ''}</small>` : ''}</a></li>`).join('') || `<li><p>${ALL ? 'No ski area matches that. Try the nearest town.' : 'Loading the list.'}</p></li>`;
  const step = Math.min(picks ? 7 : showN < 4 ? 9 : 30, list.length - part.length);
  $('more').hidden = step < 1; $('more').dataset.n = step; $('more').textContent = picks ? `Show ${step} more` : `Show ${step} more of ${list.length.toLocaleString('en-GB')}`;
  $('leftnote').textContent = picks ? soon ? `“Left” counts Booking.com places that still had rooms for ${range(SNAP.in, SNAP.out)}, ${group(SNAP.adults, 0)}, on ${new Date(SNAP.d.uludag.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.` : '' : ALL ? 'Kilometres are downhill runs as mapped on OpenSkiMap, so resorts may quote higher numbers. Linked areas are listed together and on their own.' : '';
  showResort();
  if (r.gen) fillOther(r);
  document.querySelectorAll('.rs.on [data-eur],.nums [data-eur]').forEach(x => x.textContent = money(+x.dataset.eur));
  if (!ALONE || PAGE || touched.has('r')) document.title = r.n + ' ski trip planner';
  const w = wx[S.r], snow = w?.daily?.slice(0, 7).filter(d => /^(7[1-7]|8[56])$/.test(d.weather_code)).length;
  $('now').textContent = w ? `${ALONE ? 'At the top now' : 'On the mountain now'}: ${Math.round(w.current.temperature_c)}°C, wind ${Math.round(w.current.wind_speed_kmh)} km/h. Snow forecast on ${snow} of the next 7 days.` : '';
}

// the new photo wipes up over the old one, and its text rises after it
const DRAW = { km: 'M2 20 9 7l4 7 2-3 7 9z', hi: 'M12 21V4M6 10l6-6 6 6M3 21h18', pass: 'M3 6h18v12H3zM8 6v12M12 10h6M12 14h4', road: 'M3 16V8h12v8zM15 11h3l3 3v2h-6M7 16v3M18 16v3' };
function fillOther(r) {
  const f = (i, b, t) => `<div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DRAW[i]}"/></svg><b>${b}</b>${t}</div>`, near = nearby(r);
  $('osize').textContent = r.km ? r.km + ' km' : '1 lift'; $('ocoord').textContent = `${r.lat.toFixed(2)}° N, ${Math.abs(r.lon).toFixed(2)}° ${r.lon < 0 ? 'W' : 'E'}`;
  $('oname').textContent = `${r.n}, ${r.c}`; $('otext').textContent = r.x;
  $('ofacts').innerHTML = f('km', r.km ? r.km + ' km' : 'Under 1 km', 'of pistes') + f('hi', metres(r.hi), r.lo ? 'top, from ' + metres(r.lo) : 'top') + f('pass', 'about ' + money(r.pass), 'lift pass, a day') + f('road', hm(r.mins), 'from ' + esc(r.an));
  $('onote').innerHTML = `The pass price is our estimate from the size of the area. ${r.web ? `Check <a href="${esc(safe(r.web))}">the official site</a> for real prices, or ` : 'See '}<a href="https://openskimap.org/#12.5/${r.lat}/${r.lon}">the piste map</a>.`;
  $('onear').innerHTML = near.length ? '<b style="flex-basis:100%;margin-top:16px">Nearby</b>' + near.map(x => `<a href="${at1(x.id)}" data-r="${x.id}">${esc(x.n)}, ${Math.round(x.d)} km away</a>`).join('') : '';
}
let shownR = '';
function showResort() {
  if (shownR === S.r) return;
  const pic = id => R[id]?.gen ? 'slope' : id, old = shownR, art = R[S.r].gen ? $('other') : $(S.r), ph = art.querySelector('.ph'), im = ph.querySelector('img'), about = art.querySelector('.about');
  document.querySelectorAll('.rs').forEach(x => x.classList.toggle('on', x === art)); shownR = S.r;
  if (!old || !calm()) return film();
  ph.style.backgroundImage = `url(${pic(old)}.webp)`; film(); ph.classList.add('hold'); im.loading = 'eager';
  const go = () => { if (!art.classList.contains('on')) return ph.classList.remove('hold'); ph.classList.remove('hold'); play(ph, 'wipe'); };
  im.complete ? go() : (im.onload = im.onerror = go);
  play(about, 'swap');
}

// ---------- travel ----------
const APS = { IST: 'Istanbul', SAW: 'Istanbul Sabiha Gökçen', ESB: 'Ankara', ADB: 'Izmir', AYT: 'Antalya', LHR: 'London Heathrow', LGW: 'London Gatwick', MAN: 'Manchester', AMS: 'Amsterdam', BER: 'Berlin', FRA: 'Frankfurt', CDG: 'Paris', MAD: 'Madrid', FCO: 'Rome', DUB: 'Dublin', DXB: 'Dubai', JFK: 'New York' };
$('aps').innerHTML = Object.entries(APS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
function drawTravel() {
  const r = R[S.r], nf = noFly(), f = flights[fkey()];
  const way = nf ? `Drive to ${esc(r.n)}` : `${esc(S.from)}<i></i>${r.air}`;
  if (drawTravel.way !== way) { $('route').classList.toggle('solo', nf); $('route').innerHTML = way; if (drawTravel.way) play($('route'), 'lift'); drawTravel.way = way; }
  $('route').setAttribute('aria-label', nf ? 'Drive to ' + r.n : `Fly from ${S.from} to ${r.air}`);
  $('fromname').textContent = APS[S.from] || '';
  $('xfer').textContent = r.go;
  $('fmsg').textContent = nf ? 'No flight needed. Leave Istanbul before 7:00 to miss the traffic and be there for lunch.'
    : fBusy ? 'Checking Google Flights.' : fErr ? fErr
    : f ? (f.rows.length ? `Return fares to ${r.an} for ${plural(people(), 'person').replace('persons', 'people')}, ${range(S.in, S.out)}. Times are for the way out.` : 'No flights found for these dates. Try a day either side.')
    : `${S.from} to ${r.an}, ${range(S.in, S.out)}. ${ALONE ? 'Look up the fare, then type it into your budget.' : 'Check prices to put a real fare in your budget.'}`;
  $('flights').innerHTML = !nf && f ? f.rows.slice(0, showF || f.rows.length < 5 ? 9 : 3).map((x, i) => `<div class="fly"><div>${esc(x.d)} to ${esc(x.a)}, ${esc(x.al)}<small>${x.st ? plural(x.st, 'stop') : 'Direct'}, ${hm(x.m)}</small></div><b>${money(x.p)}</b><button class="link" data-fly="${i}">${S.fl?.k === fkey() && S.fl.i === i ? 'Remove' : 'Add to plan'}</button></div>`).join('') : '';
  $('fact').innerHTML = nf ? '' : (f?.rows.length > 4 ? `<button class="link" data-do="allfly" style="margin-right:24px">${showF ? 'Show 3' : 'Show ' + (f.rows.length - 3) + ' more'}</button>` : '') + (fBusy || f || ALONE ? '' : '<button class="link" data-do="fly">Check flight prices</button>') + ` <a class="link" style="display:inline-flex;align-items:center;margin-left:${fBusy || f || ALONE ? 0 : 24}px" href="${esc(f ? safe(f.url) : gFlights())}">Open in Google Flights</a>`;
}

// ---------- days ----------
const WX = c => c <= 1 ? 'clear' : c <= 3 ? 'cloudy' : c < 50 ? 'fog' : c < 68 || (c > 79 && c < 83) ? 'rain' : (c < 78 || c === 85 || c === 86) ? 'snow' : 'storms';
function plan() {
  const r = R[S.r], n = nights(), sd = skiDays(), L = r[S.lv], h = chosen()?.n || 'your hotel', out = [], rest = sd >= 5 ? Math.ceil(sd / 2) : 0;
  const kid = S.ch.some(a => a >= 4 && a < 13);
  out.push(['Travel day', noFly() ? 'Drive up with snow chains in the boot' : `Fly ${S.from} to ${r.an}`, `Transfer, then check in at ${h}. Pick up skis and lift passes today so tomorrow starts early`, r.e[0]]);
  for (let i = 0, s = 0; i < n - 1; i++) {
    if (i + 1 === rest) { out.push(['Rest day', r.o, 'Nap, stretch and wax the skis', r.e[2]]); continue; }
    const [m, a] = L[s % L.length]; s++;
    out.push([`Ski day ${s}`, (kid ? 'Children to ski school. ' : '') + m, a, r.e[(i + 1) % r.e.length]]);
  }
  out.push(['Home', n === 1 ? L[0][0] : 'Last runs until 11:00 if you travel late, or a slow breakfast', noFly() ? 'Return skis, check out and drive down in daylight' : `Return skis, check out and leave ${hm(r.mins)} plus 3 hours before your flight`, 'Home']);
  return out.map((d, i) => ({ date: add(S.in, i), t: d[0], s: d.slice(1).map((x, j) => S.edits[`${S.r}.${S.lv}.${i}.${j}`] ?? x) }));
}
const glue = t => t.split(' ').length > 3 ? t.replace(/ (\S{1,14})$/, '\u00a0$1') : t;
const size = t => { if (!CSS.supports('field-sizing', 'content')) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; } };
function drawDays() {
  const open = add(S.in, -15), w = wx[S.r]?.daily;
  title($('dtitle'), `${plural(nights(), 'night')} in ${R[S.r].n}`);
  $('dnote').textContent = 'Tap any line to rewrite it. ' + (open > today() ? `The forecast for your dates opens on ${fd(open, { day: 'numeric', month: 'long' })}.` : w || ALONE ? '' : 'Search hotels to load the forecast too.');
  if (!$('dlist').contains(document.activeElement)) $('dlist').innerHTML = plan().map((d, i) => {
    const f = w?.find(x => x.date === d.date);
    return `<div class="day"><div><h3>${fd(d.date, { weekday: 'long' })}</h3><p>${fd(d.date, { day: 'numeric', month: 'long' })}, ${d.t.toLowerCase()}</p>${f ? `<p class="small">${ALONE ? 'At the top: ' : ''}${Math.round(f.temperature_min_c)} to ${Math.round(f.temperature_max_c)}°C, ${WX(f.weather_code)}</p>` : ''}</div>`
      + ['Morning', 'Afternoon', 'Evening'].map((t, j) => `<label class="slot"><span>${t}</span><textarea rows="2" id="d${i}-${j}" data-slot="${i}.${j}">${esc(glue(d.s[j]))}</textarea></label>`).join('') + '</div>';
  }).join('');
  $('dlist').querySelectorAll('textarea').forEach(size);
  $('dreset').hidden = !Object.keys(S.edits).some(k => k.startsWith(`${S.r}.${S.lv}.`));
}

// ---------- budget ----------
function budget() {
  const r = R[S.r], sd = skiDays(), days = nights() + 1, o = S.cost[S.r] || {}, p = pool(), c = chosen();
  const kids = S.ch.filter(a => a >= 6).length, little = S.ch.filter(a => a >= 4).length, lessonDays = Math.min(3, sd);
  const mid = [...p.rows].map(h => h.p / p.nights).sort((a, b) => a - b)[Math.floor(p.rows.length / 2)] || r.bed || 120;
  const fed = c && /full board|all[- ]inclusive/i.test(c.n), u = (k, v) => o[k] ?? v;
  const fl = S.fl?.k === fkey() && !noFly() ? S.fl : null, L = [];
  const line = (k, t, unit, q, note, per) => L.push({ k, t, unit, v: unit * q, note, per });
  if (c) L.push({ k: 'hotel', t: 'Hotel', v: c.p, note: c.n, fixed: 1 });
  else line('hotel', 'Hotel', u('hotel', Math.round(mid)), nights() * S.rm, `${plural(nights(), 'night')}${S.rm > 1 ? ', ' + S.rm + ' rooms' : ''}, ${p.none ? 'estimate. Find a room to use a real price' : 'at the middle price above. Add a hotel to use its real price'}`, 'a night');
  if (fl) L.push({ k: 'fly', t: 'Flights', v: fl.p, note: fl.t, fixed: 1 });
  else if (!noFly()) line('fly', 'Flights', u('fly', r.fly), people(), 'Estimate. Check prices above for a real fare', 'return, each');
  line('tr', noFly() ? 'Fuel, tolls and parking' : 'Airport transfer', u('tr', r.tr), people(), 'Estimate, there and back', 'each');
  line('pass', 'Lift passes', u('pass', r.pass), sd * (S.ad + .6 * kids), `${r.gen ? 'Estimate from the size of the area. ' : ''}${plural(sd, 'ski day')}. Children at about 60%, under 6 free`, 'a day');
  line('rent', 'Skis, boots and helmet', u('rent', r.rent), sd * (S.ad + .6 * little), S.r === 'bansko' || S.r === 'uludag' ? 'This season’s listed price' : 'Estimate', 'a day');
  const learners = (S.lv === 'b' ? S.ad : 0) + S.ch.filter(a => a >= 4 && a < 13).length;
  if (learners) line('less', 'Lessons', u('less', r.less), lessonDays * learners, `${plural(learners, 'learner')}, ${plural(lessonDays, 'day')}${S.r === 'uludag' ? ', one 50-minute lesson a day' : ''}`, 'a day');
  line('food', 'Food and drinks', u('food', fed ? Math.round(r.food * .3) : r.food), days * (S.ad + .7 * S.ch.length), fed ? 'Your hotel includes meals, so this covers extras' : 'Estimate', 'a day');
  line('ins', 'Insurance with winter sports', u('ins', 4), days * people(), 'Estimate', 'a day');
  const main = ['hotel', noFly() ? 'tr' : 'fly', 'pass'], at = x => (main.indexOf(x.k) + 1 || 9);
  return L.sort((a, b) => at(a) - at(b));
}
const typed = t => { t = t.trim(); return parseFloat(/^\d{1,3}([,.\s]\d{3})+$/.test(t) ? t.replace(/\D/g, '') : t.replace(',', '.')); };
function drawBudget(typing) {
  const L = budget(), T = L.reduce((a, x) => a + x.v, 0), max = Math.max(...L.map(x => x.v));
  count(T);
  $('per').textContent = `${money(T / people())} each, or ${money(T / people() / nights())} each a night. For ${group()}, ${plural(nights(), 'night')}.`;
  $('bnote').textContent = 'Lift passes use the price named under each resort. Lines marked “estimate” are rough, so change them to match what you find.' + (S.cur === 'EUR' ? '' : ` Converted at ${RATE[S.cur][0]} to the euro, late December 2026.`);
  if (typing) { L.forEach(x => { const b = $('v-' + x.k); if (b) { b.textContent = money(x.v); b.parentNode.querySelector('.bar i').style.width = (x.v / max * 100).toFixed(1) + '%'; } }); return; }
  const was = Object.fromEntries([...document.querySelectorAll('.line .bar i')].map(b => [b.dataset.k, b.style.width]));
  $('lines').innerHTML = (showB ? L : L.slice(0, 3)).map(x => `<div class="line"><h3>${x.t}</h3><b id="v-${x.k}">${money(x.v)}</b><div class="bar"><i data-k="${x.k}" style="width:${(x.v / max * 100).toFixed(1)}%"></i></div><p class="small">${esc(x.note)}</p>${x.fixed ? '' : `<label class="small">${RATE[S.cur][1]} <input id="c-${x.k}" inputmode="decimal" value="${(+(x.unit * RATE[S.cur][0]).toFixed(x.unit * RATE[S.cur][0] < 100 ? 1 : 0)).toLocaleString('en-GB')}"> ${x.per}</label>`}</div>`).join('')
    + `<button class="link" data-do="costs">${showB ? 'Show the 3 main costs' : `Show ${L.length - 3} smaller costs, ${money(L.slice(3).reduce((a, x) => a + x.v, 0))}`}</button>`;
  if (drawBudget.on && calm()) document.querySelectorAll('.line .bar i').forEach(b => { const to = b.style.width; b.style.width = was[b.dataset.k] ?? '0%'; b.offsetWidth; b.style.width = to; });
  drawBudget.on = true;
}

// ---------- lists ----------
const KIT = () => ({ 'For the slopes': ['Ski jacket and trousers', 'Goggles', 'Gloves, plus a spare pair', 'Neck warmer', 'Helmet, if you own one', 'Small backpack'],
  'Layers': [`Base layers, ${Math.ceil(nights() / 2) + 1} sets`, `Ski socks, ${Math.min(7, skiDays() + 1)} pairs`, 'Fleece or light down', 'Warm hat', 'Grippy winter boots', 'Swimwear for the spa'],
  'Small things': ['Sun cream, SPF 50', 'Lip balm', 'Blister plasters and painkillers', 'Power bank, as cold drains phones', 'Hand warmers', ['Türkiye', 'Switzerland'].includes(R[S.r].c) && !['IST', 'SAW', 'ESB', 'ADB', 'AYT'].includes(S.from) || R[S.r].c === 'Switzerland' ? 'Plug adapter' : 'Long charging cable'],
  ...(S.ch.length ? { 'For the children': ['Helmet that fits', 'Two pairs of waterproof mittens', 'Snacks for the lift', 'Phone number card in the pocket'] } : {}),
  ...(noFly() ? { 'In the car': ['Snow chains', 'Ice scraper and shovel', 'Blanket and water', 'Full tank before the climb'] } : {}) });
function todo() {
  const r = R[S.r], sch = { Bulgaria: 1, Italy: 1, Austria: 1, France: 1, Switzerland: 1 }[r.c], t = today(), at = n => add(S.in, n);
  return [[at(-45), 'papers', sch ? 'Check passports and Schengen visas' : 'Check passports or ID', sch ? 'Visa appointments can take weeks' : 'And entry rules for your nationality'],
    [at(-30), 'book', noFly() ? 'Book the hotel' : 'Book flights, then the hotel', chosen() ? chosen().n : 'School holidays fill first'],
    [at(-29), 'ins', 'Buy insurance that covers skiing', 'Check it includes mountain rescue'],
    [at(-14), 'rent', S.lv === 'b' ? 'Reserve skis and lessons' : 'Reserve skis', 'Online is usually cheaper than at the counter'],
    [at(-7), 'move', noFly() ? 'Check tyres, chains and the road' : 'Book the airport transfer', noFly() ? '' : 'About ' + hm(r.mins) + ' from ' + r.an],
    [at(-3), 'pass', 'Buy lift passes', 'Some resorts only discount three days ahead'],
    [at(-1), 'wx', 'Check snow, wind and road reports', 'Then pack']].map(([d, k, a, b]) => ({ k, a, b, d: d <= t ? 'Now' : fd(d) }));
}
function drawLists() {
  const box = (id, a, b) => `<label><input type="checkbox" data-done="${esc(id)}"${S.done[id] ? ' checked' : ''}><span>${a}${b ? `<small>${esc(b)}</small>` : ''}</span></label>`;
  const T = todo(), left = T.filter(x => !S.done['t-' + x.k]), now = showT || !left.length ? T : left.slice(0, 3);
  $('todo').innerHTML = now.map(x => box('t-' + x.k, `<b>${x.d}</b> ${esc(x.a)}`, x.b)).join('') + (left.length ? `<button class="link" data-do="todos">${showT ? 'Show the next 3' : 'Show all ' + T.length}</button>` : '');
  const K = KIT(), all = Object.values(K).flat(), id = s => 'k-' + s.split(',')[0];
  $('packed').textContent = `${all.filter(x => S.done[id(x)]).length} of ${all.length} packed`;
  $('kit').innerHTML = Object.entries(K).map(([h, l]) => `<div><p><b>${h}</b></p>${l.map(x => box(id(x), esc(x))).join('')}</div>`).join('');
}

// ---------- form ----------
const opt = (n, a = 1) => Array.from({ length: n }, (_, i) => `<option>${i + a}</option>`).join('');
$('ad').innerHTML = opt(8); $('ch').innerHTML = opt(5, 0); $('rm').innerHTML = opt(4);
function drawForm() {
  if (document.activeElement !== $('q')) $('q').value = `${R[S.r].n}, ${R[S.r].c}`;
  $('home').value = S.from; $('live').checked = S.live;
  for (const k of ['in', 'out', 'ad', 'rm', 'lv', 'cur', 'from', 'hs']) if (document.activeElement !== $(k) || $(k).tagName === 'SELECT') $(k).value = S[k];
  $('gsum').textContent = `${group()}, ${plural(S.rm, 'room')}`;
  $('docksum').innerHTML = `<b>${esc(R[S.r].n)}</b><small>${range(S.in, S.out)}, ${group()}</small>`; $('docksum').setAttribute('aria-label', `Change the search: ${R[S.r].n}, ${range(S.in, S.out)}, ${group()}`);
  $('ch').value = S.ch.length; $('h8').checked = S.h8; $('hf').checked = S.hf;
  $('in').min = today(); $('out').min = add(S.in, 1); $('out').max = add(S.in, 21);
  $('ages').innerHTML = S.ch.map((a, i) => `<label><span>Child ${i + 1} age</span><select id="age${i}" data-age="${i}">${Array.from({ length: 18 }, (_, n) => `<option${n === a ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('');
}
$('credits').innerHTML = 'Wikimedia Commons. ' + window.PHOTOS.map(([w, a, l, f]) => `<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, '_'))}">${esc(w)}</a>: ${esc(a)}, ${l}`).join('. ') + '.';
// ---------- weather: base, top and home, each with its own forecast ----------
// the website asks Open-Meteo itself; inside Claude it goes through the connector, which has one forecast per place and no hours
const CITY = { IST: ['Istanbul', 41.01, 28.98, 'Europe/Istanbul'], SAW: ['Istanbul', 41.01, 28.98, 'Europe/Istanbul'], ESB: ['Ankara', 39.93, 32.86, 'Europe/Istanbul'], ADB: ['Izmir', 38.42, 27.14, 'Europe/Istanbul'], AYT: ['Antalya', 36.9, 30.69, 'Europe/Istanbul'], LHR: ['London', 51.51, -.13, 'Europe/London'], LGW: ['London', 51.51, -.13, 'Europe/London'], MAN: ['Manchester', 53.48, -2.24, 'Europe/London'], AMS: ['Amsterdam', 52.37, 4.9, 'Europe/Amsterdam'], BER: ['Berlin', 52.52, 13.41, 'Europe/Berlin'], FRA: ['Frankfurt', 50.11, 8.68, 'Europe/Berlin'], CDG: ['Paris', 48.86, 2.35, 'Europe/Paris'], MAD: ['Madrid', 40.42, -3.7, 'Europe/Madrid'], FCO: ['Rome', 41.9, 12.5, 'Europe/Rome'], DUB: ['Dublin', 53.35, -6.26, 'Europe/Dublin'], DXB: ['Dubai', 25.2, 55.27, 'Asia/Dubai'], JFK: ['New York', 40.71, -74.01, 'America/New_York'] };
const SKY = { clear: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M19.8 4.2l-2.1 2.1M6.3 17.7l-2.1 2.1', cloudy: 'M7 19h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6 11.1 4 4 0 0 0 7 19z', fog: 'M3 7h18M3 12h18M6 17h12' };
const CLOUD = 'M7 14h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6 6.1 4 4 0 0 0 7 14z';
SKY.rain = CLOUD + 'M8.5 17l-1.5 5M13 17l-1.5 5M17.5 17 16 22'; SKY.snow = CLOUD + 'M8 16.5v6M5.4 18l5.2 3M5.4 21l5.2-3M16 16.5v6M13.4 18l5.2 3M13.4 21l5.2-3'; SKY.storms = CLOUD + 'M13 14l-3 4.5h4L11 23';
const wicon = c => `<svg class="wi" viewBox="0 0 24 24" aria-hidden="true"><path d="${SKY[WX(c)]}"/></svg>`;
const deg = t => Math.round(t).toString().replace('-', '\u2212') + '°';
const fc = {}, lw = {}; let spot = 'top', wday = '', wbusy = false, wErr = '', all16 = false;
const fkey1 = () => S.r + '|' + S.from;
const quick = () => AbortSignal.timeout ? { signal: AbortSignal.timeout(9000) } : {};
const om = async q => { const j = await (await fetch('https://api.open-meteo.com/v1/forecast?' + q + '&timezone=auto', quick())).json(); if (j.error) throw j; return [].concat(j); };
// backup when Open-Meteo is busy: MET Norway, about ten days. It gives rain in mm, so snow depth is worked out at 0.7 cm per mm
const LANDTZ = { Türkiye: 'Europe/Istanbul', Bulgaria: 'Europe/Sofia', Georgia: 'Asia/Tbilisi', Italy: 'Europe/Rome', Austria: 'Europe/Vienna', France: 'Europe/Paris', Switzerland: 'Europe/Zurich' };
const code = y => /thunder/.test(y) ? 95 : /snow/.test(y) ? 73 : /rain|sleet/.test(y) ? 63 : /fog/.test(y) ? 45 : /clearsky|fair/.test(y) ? 0 : 3;
async function met(lat, lon, alt, tz, label, sub) {
  const j = await (await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${(+lat).toFixed(3)}&lon=${(+lon).toFixed(3)}${alt > 0 ? '&altitude=' + Math.round(alt) : ''}`, quick())).json(), by = {}, hours = [];
  for (const { time, data } of j.properties.timeseries) {
    const [d, h] = new Date(time).toLocaleString('sv-SE', { timeZone: tz }).split(' '), a = data.instant.details, n = data.next_1_hours || data.next_6_hours; if (!n) continue;
    const x = { d, h: +h.slice(0, 2), t: a.air_temperature, c: code(n.summary.symbol_code), sn: a.air_temperature <= 1 ? (n.details.precipitation_amount || 0) * .7 : 0, w: a.wind_speed * 3.6 }; hours.push(x); (by[d] ||= []).push(x);
  }
  const days = Object.entries(by).filter(([d, l]) => d === Object.keys(by)[0] || l.length > 2).map(([date, l]) => { const noon = l.reduce((p, q) => Math.abs(q.h - 13) < Math.abs(p.h - 13) ? q : p); return { date, c: Math.max(...l.filter(x => x.h > 7 && x.h < 20).map(x => x.c), noon.c), hi: Math.max(...l.map(x => x.t)), lo: Math.min(...l.map(x => x.t)), sn: l.reduce((q, x) => q + x.sn, 0), w: Math.max(...l.map(x => x.w)) }; });
  return { label, sub, now: { t: hours[0].t, c: hours[0].c, w: hours[0].w }, days, hours };
}
const place = (j, label, sub) => ({ label, sub, now: { t: j.current.temperature_2m, f: j.current.apparent_temperature, c: j.current.weather_code, w: j.current.wind_speed_10m },
  days: j.daily.time.map((date, i) => ({ date, c: j.daily.weather_code[i], hi: j.daily.temperature_2m_max[i], lo: j.daily.temperature_2m_min[i], sn: j.daily.snowfall_sum[i], w: j.daily.wind_speed_10m_max[i] })),
  hours: j.hourly.time.map((t, i) => ({ d: t.slice(0, 10), h: +t.slice(11, 13), t: j.hourly.temperature_2m[i], c: j.hourly.weather_code[i], sn: j.hourly.snowfall[i], w: j.hourly.wind_speed_10m[i] })) });
const simple = (w, label, sub) => ({ label, sub, now: { t: w.current.temperature_c, c: w.current.weather_code, w: w.current.wind_speed_kmh }, days: w.daily.map(d => ({ date: d.date, c: d.weather_code, hi: d.temperature_max_c, lo: d.temperature_min_c, mm: d.precipitation_sum_mm })) });
async function skyNow(tap) {
  const r = S.r, g = R[r], k = fkey1(), home = CITY[S.from]; if (fc[k] || skyNow[k] || !(ALONE || tap)) return; skyNow[k] = 1; wbusy = true; wErr = ''; drawWeather();
  try {
    if (ALONE) {
      const kept = (() => { try { const v = JSON.parse(sessionStorage.getItem('ski-sky:' + k)); return v && Date.now() - v.at < 36e5 ? v.f : null; } catch { return null; } })();
      if (kept) fc[k] = kept; else {
        const P = [[g.lat, g.lon, g.lo || 'nan'], [g.lat, g.lon, g.hi || 'nan'], ...(home ? [[home[1], home[2], 'nan']] : [])], c = i => P.map(p => p[i]).join(), N = [['Base', metres(g.lo)], ['Top', metres(g.hi)], ...(home ? [[home[0], 'home']] : [])], Z = [LANDTZ[g.c], LANDTZ[g.c], home?.[3]];
        const all = await om(`latitude=${c(0)}&longitude=${c(1)}&elevation=${c(2)}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code,snowfall,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,wind_speed_10m_max&forecast_days=16`).then(a => a.map((j, i) => place(j, ...N[i]))).catch(() => Promise.all(P.map((p, i) => met(p[0], p[1], p[2], Z[i], ...N[i]))));
        fc[k] = { base: all[0], top: all[1], ...(all[2] ? { home: all[2] } : {}) }; try { sessionStorage.setItem('ski-sky:' + k, JSON.stringify({ at: Date.now(), f: fc[k] })); } catch {}
      }
      const t = fc[k].top; wx[r] = { current: { temperature_c: t.now.t, weather_code: t.now.c, wind_speed_kmh: t.now.w }, daily: t.days.map(d => ({ date: d.date, weather_code: d.c, temperature_max_c: d.hi, temperature_min_c: d.lo })) };
    } else {
      const a = await ask([...(wx[r] ? [] : [wxCall(g)]), ...(home ? [wxCall({ lat: home[1], lon: home[2] })] : [])]); if (!wx[r]) wx[r] = a.shift()?.data; if (!wx[r]?.daily) throw { code: 'shape' };
      fc[k] = { top: simple(wx[r], 'Ski area', g.n), ...(a[0]?.data?.daily ? { home: simple(a[0].data, home[0], 'home') } : {}) };
    }
  } catch (e) { wErr = ALONE ? 'The forecast didn’t load. Check your connection and try again.' : why(e); }
  delete skyNow[k]; wbusy = false; if (fc[k]) { drawResorts(); drawDays(); } drawWeather(); tidy(); arm();
}
function drawWeather() {
  if (!ALONE && !fc[fkey1()] && wx[S.r]?.daily) fc[fkey1()] = { top: simple(wx[S.r], 'Ski area', R[S.r].n) };
  const r = R[S.r], F = fc[fkey1()], f = F?.[spot] || F?.top, near = r.gen ? r.n : r.n;
  title($('wtitle'), 'Weather in ' + near);
  $('wtabs').innerHTML = F ? Object.entries(F).map(([k, p]) => `<button data-spot="${k}" aria-pressed="${p === f}">${esc(p.label)}</button>`).join('') : '';
  if (!f) {
    $('wnow').innerHTML = wbusy ? '<p style="margin-top:24px">Loading the forecast.</p>' : wErr ? `<p style="margin-top:24px">${esc(wErr)}</p><p><button class="link" data-do="sky">Try again</button></p>` : ALONE ? '' : '<p style="margin-top:24px">See the next 16 days on the mountain and at home. This uses 2 of your Firecrawl credits.</p><p><button class="link" data-do="sky">Show the forecast</button></p>';
    for (const i of ['week', 'parts', 'wnote', 'wfoot']) $(i).innerHTML = ''; $('wmain').hidden = true; return;
  }
  $('wmain').hidden = false;
  const n = f.now, days = f.days.filter(d => d.date >= today()), L = days.slice(0, all16 ? 16 : 7), hi = Math.max(...L.map(d => d.hi)), lo = Math.min(...L.map(d => d.lo)), y = t => (hi - t) / Math.max(1, hi - lo) * 100;
  if (!L.some(d => d.date === wday)) wday = L[0].date;
  $('wnow').innerHTML = `<div class="wbig">${deg(n.t)}${wicon(n.c)}</div><p><strong>${WX(n.c)[0].toUpperCase() + WX(n.c).slice(1)} now</strong>${f.sub === 'home' ? ' in ' + esc(f.label) : f.sub === 'not listed' || f.sub === r.n ? '' : ' at ' + f.sub}. ${n.f != null ? `Feels like ${deg(n.f)}, wind` : 'Wind'} ${Math.round(n.w)} km/h.</p>`;
  $('week').innerHTML = L.map(d => `<button data-wday="${d.date}" aria-pressed="${d.date === wday}"${d.date >= S.in && d.date <= S.out ? ' class="mine"' : ''} aria-label="${fd(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${WX(d.c)}, ${Math.round(d.lo)} to ${Math.round(d.hi)} degrees"><b>${d.date === today() ? 'Today' : fd(d.date, { weekday: 'short' })}</b>${L.length > 7 ? '' : `<span>${fd(d.date, { day: 'numeric' })}</span>`}${wicon(d.c)}<span class="tr"><em style="top:calc(${y(d.hi)}% - 26px)">${deg(d.hi)}</em><i style="top:${y(d.hi)}%;height:max(6px,${y(d.lo) - y(d.hi)}%)"></i><em style="top:calc(${y(d.lo)}% + 8px)">${deg(d.lo)}</em></span><span>${d.sn != null ? d.sn >= .5 ? Math.round(d.sn) + ' cm' : '–' : d.mm >= .5 ? Math.round(d.mm) + ' mm' : '–'}</span></button>`).join('');
  const d = L.find(x => x.date === wday), name = d.date === today() ? 'Today' : fd(d.date, { weekday: 'long', day: 'numeric', month: 'long' });
  const where = f.sub === 'home' ? 'in ' + f.label : f.hours ? 'at the ' + f.label.toLowerCase() : 'in the ski area';
  $('parts').innerHTML = `<h3 style="grid-column:1/-1">${name} ${esc(where)}</h3>` + (f.hours ? [['Morning', 7, 12], ['Afternoon', 12, 17], ['Evening', 17, 23]].map(([t, a, b]) => { const H = f.hours.filter(x => x.d === d.date && x.h >= a && x.h < b); if (!H.length) return ''; const av = H.reduce((q, x) => q + x.t, 0) / H.length, sn = H.reduce((q, x) => q + x.sn, 0), w = Math.max(...H.map(x => x.w)), m = H[H.length >> 1]; return `<div><p>${t}</p><b>${deg(av)}</b><p>${sn >= .5 ? Math.round(sn) + ' cm of new snow' : WX(m.c)[0].toUpperCase() + WX(m.c).slice(1)}, wind up to ${Math.round(w)} km/h</p></div>`; }).join('') : `<div style="grid-column:1/-1"><b>${deg(d.lo)} to ${deg(d.hi)}</b><p>${WX(d.c)[0].toUpperCase() + WX(d.c).slice(1)}${d.mm >= .5 ? `, ${Math.round(d.mm)} mm of rain or melted snow` : ''}</p></div>`);
  const best = f.sub !== 'home' && f.days[0].sn != null ? [...L].sort((a, b) => b.sn - a.sn)[0] : null, windy = f.sub !== 'home' && L.find(x => x.w >= 60), total = best ? L.reduce((q, x) => q + x.sn, 0) : 0;
  $('wnote').textContent = [best ? total >= 1 ? `About ${Math.round(total)} cm of new snow in these ${L.length} days, most on ${best.date === today() ? 'today' : fd(best.date, { weekday: 'long' })}.` : `No new snow expected in these ${L.length} days.` : '', windy ? `Wind may reach ${Math.round(windy.w)} km/h on ${fd(windy.date, { weekday: 'long' })}, which can close lifts.` : '', L.some(x => x.date >= S.in && x.date <= S.out) ? 'Darker bars are your trip.' : S.in > days.at(-1).date ? `Your trip starts ${fd(S.in, { day: 'numeric', month: 'long' })}, so its forecast opens on ${fd(add(S.in, -15), { day: 'numeric', month: 'long' })}.` : ''].filter(Boolean).join(' ');
  $('wfoot').innerHTML = days.length > 7 && innerWidth > 860 ? `<button class="link" data-do="d16">${all16 ? 'Show 7 days' : 'Show ' + days.length + ' days'}</button>` : '';
}
// every resort in the list shows its own weather (website only: one request covers all the names on screen)
async function listSky() {
  if (!ALONE) return; const ids = [...document.querySelectorAll('.names a')].map(a => a.dataset.r).filter(i => i && !lw[i]); if (!ids.length) return; ids.forEach(i => lw[i] = ' ');
  const at = i => PICKS.find(x => x.id === i) || ALL.find(x => x.id === i), P = ids.map(at);
  const say1 = (t, c, sn) => `${deg(t)} at the top, ${Math.round(sn) ? Math.round(sn) + ' cm of snow' : 'no snow'} this week`;
  try {
    try { (await om(`latitude=${P.map(x => x.lat).join()}&longitude=${P.map(x => x.lon).join()}&elevation=${P.map(x => x.hi || 'nan').join()}&current=temperature_2m,weather_code&daily=snowfall_sum&forecast_days=7`)).forEach((j, n) => { lw[ids[n]] = say1(j.current.temperature_2m, j.current.weather_code, j.daily.snowfall_sum.reduce((q, x) => q + (x || 0), 0)); }); }
    catch (e) { if (P.length > 10) throw e; await Promise.all(P.map(async (x, n) => { const f = await met(x.lat, x.lon, x.hi, LANDTZ[x.c], '', ''); lw[ids[n]] = say1(f.now.t, f.now.c, f.days.slice(0, 7).reduce((q, d) => q + d.sn, 0)); })); }
    document.querySelectorAll('.names a').forEach(x => { const l = x.querySelector('.wl'); if (l && lw[x.dataset.r]) l.textContent = lw[x.dataset.r]; });
  } catch { ids.forEach(i => delete lw[i]); }
}
function draw() { drawForm(); drawResorts(); drawWeather(); drawHotels(); drawLook(); drawTravel(); drawDays(); drawBudget(); drawLists(); drawTrips(); tidy(); arm(); move(); if (ready) { skyNow(); listSky(); } }
// no line ends with a single stranded word: glue the last two words of every paragraph and heading
function tidy() {
  for (const el of document.querySelectorAll('h2,h3,p,small')) {
    if (el.querySelector('input,button,select,p') || el.textContent.trim().split(/\s+/).length < 4) continue;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), t = []; while (w.nextNode()) t.push(w.currentNode);
    for (let i = t.length - 1, tail = 0; i >= 0; i--) { const v = t[i].data, e = i === t.length - 1 ? v.trimEnd() : v, k = e.search(/\s\S*$/); if (k >= 0) { if (tail + e.length - k < 24) t[i].data = v.slice(0, k) + '\u00a0' + v.slice(k + 1); break; } tail += e.length; }
  }
}
// ---------- profile ----------
const tripName = t => `${need(t.r)?.n || 'Trip'}, ${range(t.in, t.out)}`;
const sid = t => [t.r, t.in, t.out].join('.');
let allTrips = false;
function drawTrips() {
  const T = S.trips, days = T.reduce((a, t) => a + Math.max(1, gap(t.in, t.out) - 1), 0);
  $('record').textContent = T.length ? `${plural(T.length, 'trip')}, ${plural(days, 'ski day')}, ${plural(new Set(T.map(t => t.r)).size, 'resort')}.` : '';
  $('trips').innerHTML = T.slice(0, allTrips || T.length < 5 ? 99 : 3).map(t => `<li><div><button class="link" data-open="${esc(sid(t))}">${esc(tripName(t))}</button><small>${[t.sum && money(t.sum) + ' in total', t.out < today() ? 'past trip' : 'coming up'].filter(Boolean).join(', ')}</small></div><button class="link" data-drop="${esc(sid(t))}" aria-label="Remove ${esc(tripName(t))}">Remove</button></li>`).join('') + (T.length > 4 ? `<li><button class="link" data-do="alltrips">${allTrips ? 'Show 3' : 'Show ' + (T.length - 3) + ' more'}</button></li>` : '') || '<li><p class="small">None yet. Save a trip to keep a record of it.</p></li>';
}

// ---------- Google sign-in, website only. Trips go into one file in the person's own Google Drive, in a folder only this site can open ----------
const GID = ALONE && window.GOOGLE_CLIENT_ID || '', DRIVE = 'https://www.googleapis.com/auth/drive.appdata';
let tok = '', tokEnd = 0, tc = null, fid = '', gme = ALONE ? read('ski-google') : null, gnote = '', gtimer = 0, sure = false;
const gis = () => gis.p ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { gis.p = null; no(); }; document.head.append(s); });
const live1 = () => tok && Date.now() < tokEnd;
function drawG() {
  if (!GID) return; const b = $('gbox'); b.hidden = false; $('saved').hidden = !!gme;
  if (gme?.n) $('whoname').textContent = $('hi').textContent = gme.n;
  b.innerHTML = (gnote ? `<p class="small" role="status">${esc(gnote)}</p>` : '') + (gme ? `${live1() ? '' : '<p class="small">Signed in with Google. Sync to load your trips here.</p>'}<div class="acts">${live1() ? '' : '<button class="link" data-do="gin">Sync now</button>'}<button class="link" data-do="gout">Sign out</button>${live1() ? `<button class="link" data-do="gdel">${sure ? 'Press again to delete it all' : 'Delete my saved data'}</button>` : ''}</div>`
    : '<p>Keep your trips and your record on every device.</p><div class="acts"><button class="link" data-do="gin">Sign in with Google</button><a class="link" href="privacy.html">Privacy policy</a></div>');
}
const say = t => { gnote = t; drawG(); };
function gin() {
  if (!window.google?.accounts?.oauth2) return gis().then(gin).catch(() => say('Google sign-in didn’t load. Check your connection or ad blocker, then try again.'));
  tc ||= google.accounts.oauth2.initTokenClient({ client_id: GID, scope: 'openid profile ' + DRIVE, callback: gback,
    error_callback: e => say(e.type === 'popup_closed' ? 'The Google window closed before sign-in finished.' : 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.') });
  tc.requestAccessToken({ prompt: gme ? '' : 'select_account' });
}
async function gback(a) {
  if (a.error) return say('Google didn’t finish the sign-in. Try again.');
  if (!google.accounts.oauth2.hasGrantedAllScopes(a, DRIVE)) return say('To save your trips, tick the Google Drive box in the Google window. This site can only open its own file.');
  tok = a.access_token; tokEnd = Date.now() + (a.expires_in - 60) * 1000;
  try { if (!gme) { const m = await (await drv('oauth2/v3/userinfo')).json(); gme = { n: m.given_name || (m.name || '').split(' ')[0] || 'Profile' }; keep('ski-google', gme); } } catch { gme = { n: 'Profile' }; }
  await gsync();
}
async function drv(path, o = {}) {
  const x = await fetch('https://www.googleapis.com/' + path, { ...o, headers: { Authorization: 'Bearer ' + tok, ...o.headers } });
  if (x.status === 401) tok = ''; if (!x.ok) throw { code: x.status }; return x;
}
async function gsync() {
  say('Loading your trips from Google.');
  try {
    fid = (await (await drv('drive/v3/files?spaces=appDataFolder&fields=files(id)&q=' + encodeURIComponent("name='ski-trips.json'"))).json()).files?.[0]?.id || '';
    if (fid) await merge(await (await drv(`drive/v3/files/${fid}?alt=media`)).json());
    await gsave();
  } catch { say('Google didn’t answer. Your trips are still saved in this browser.'); }
}
async function merge(o) { // keep the newest copy of each trip, and respect removals from other devices
  const gone = { ...o.gone }; for (const [k, v] of Object.entries(S.gone)) gone[k] = Math.max(v, gone[k] || 0);
  const by = {}; for (const t of [...(o.trips || []), ...S.trips]) if (!((gone[sid(t)] || 0) > (t.at || 0)) && !((by[sid(t)]?.at || 0) > (t.at || 0))) by[sid(t)] = t;
  const trips = Object.values(by).sort((a, b) => (b.at || 0) - (a.at || 0)), plan = touched.size || !o.plan ? {} : o.plan;
  if (trips.some(t => !R[t.r]) || (plan.r && !R[plan.r])) await loadAlps();
  S = fit({ ...S, ...plan, trips: trips.filter(t => need(t.r)), gone }); keep('ski-plan', S); draw();
}
async function gsave() {
  if (!live1()) return drawG();
  const { trips, gone, ...plan } = plainState(), body = JSON.stringify({ v: 1, at: Date.now(), plan, trips, gone });
  try {
    if (fid) await drv(`upload/drive/v3/files/${fid}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    else fid = (await (await drv('upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=ski7trip' }, body: `--ski7trip\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: 'ski-trips.json', parents: ['appDataFolder'] })}\r\n--ski7trip\r\nContent-Type: application/json\r\n\r\n${body}\r\n--ski7trip--` })).json()).id;
    say(`Saved to your Google account at ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.`);
  } catch { say('That change is saved in this browser only. Sync to try Google again.'); }
}
function gleave(text) { tok = ''; gme = null; fid = ''; gnote = ''; sure = false; try { localStorage.removeItem('ski-google'); } catch {} $('whoname').textContent = 'Profile'; $('hi').textContent = 'Your profile'; set({ trips: [], gone: {} }); drawG(); toast(text); }
async function gout() {
  if (!live1() && S.trips.length && !sure) { sure = true; return say('Changes made since your last sync are only in this browser. Sync first, or press Sign out again.'); }
  if (live1()) await gsave(); gleave('Signed out. Your trips are still in your Google account.');
}
async function gdel() {
  if (!sure) { sure = true; return drawG(); }
  try { if (fid) await drv('drive/v3/files/' + fid, { method: 'DELETE' }); google.accounts.oauth2.revoke(tok, () => {}); gleave('Deleted. Nothing of yours is left in Google or in this browser.'); set({ ...base, trips: [], gone: {} }); }
  catch { sure = false; say('Google didn’t delete it. Try again in a moment.'); }
}
function menu(open) { if (open && GID) { sure = false; drawG(); gis().catch(() => {}); } $('me').hidden = !open; $('who').setAttribute('aria-expanded', open); if (open) $('home').focus({ preventScroll: true }); }

// ---------- moving photos: 3-second loops ----------
const moving = () => S.live && calm() && !navigator.connection?.saveData;
function clip(box, src) {
  let v = box.querySelector('video');
  if (!v) { v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.preload = 'none'; v.src = src; v.onplaying = () => v.classList.add('on'); v.onerror = () => v.remove(); box.querySelector('img').after(v); }
  return v;
}
const inView = new Set();
const screen = 'IntersectionObserver' in window ? new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)); film(); }, { rootMargin: '80px' }) : null;
function film() {
  const go = moving(), art = document.querySelector('.rs.on'), ph = art?.querySelector('.ph');
  document.documentElement.classList.toggle('still', !go);
  if (screen && ph && !ph._seen) { ph._seen = 1; screen.observe(ph); }
  document.querySelectorAll('video').forEach(v => { if (!go || !inView.has(v.parentNode) || (v.closest('.rs') && !v.closest('.rs.on'))) { v.pause(); if (!go) v.classList.remove('on'); } });
  if (!go) return;
  if (ph && inView.has(ph)) clip(ph, (art.id === 'other' ? 'slope' : art.id) + '.mp4').play().catch(() => {});
  if (inView.has($('endw'))) clip($('endw'), 'village.mp4').play().catch(() => {});
  flurry();
}
const cv = $('snow'), flakes = Array.from({ length: 64 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: .8 + (i % 4) * .55, s: 1 + (i % 3), p: Math.random() * 6.28 }));
let snowing = 0, last = 0;
function flurry() {
  if (snowing) return; const c = cv.getContext('2d'); if (!c) return;
  const step = t => {
    if (!moving() || !inView.has(cv) || document.hidden) { snowing = 0; c.clearRect(0, 0, cv.width, cv.height); return; }
    snowing = requestAnimationFrame(step); if (t - last < 30) return; last = t;
    const w = cv.clientWidth, h = Math.round($('top').offsetHeight * .82), k = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * k) || cv._h !== h) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv._h = h; cv.style.height = h + 'px'; }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); const u = (t % 9000) / 3000; c.fillStyle = '#fff';
    for (const f of flakes) { const y = (f.y + u * f.s / 3) % 1, x = (f.x + .02 * Math.sin(u / 3 * 6.283 + f.p) + 1) % 1; c.globalAlpha = .75 * Math.min(1, (1 - y) * 5, y * 8); c.beginPath(); c.arc(x * w, y * h, f.r, 0, 6.283); c.fill(); }
  };
  snowing = requestAnimationFrame(step);
}
screen?.observe(cv); screen?.observe($('endw'));
document.addEventListener('visibilitychange', () => document.hidden || film());

// ---------- motion ----------
const quiet = matchMedia('(prefers-reduced-motion:reduce)'), calm = () => !quiet.matches;
function play(el, cls) {
  if (!calm() || !ready) return;
  el.classList.remove(cls); el.offsetWidth; el.classList.add(cls);
  clearTimeout(el['_' + cls]); el['_' + cls] = setTimeout(() => el.classList.remove(cls), 1300);
}
function title(el, t) { if (el.textContent.replace(/\u00a0/g, ' ') === t) return; el.textContent = t; play(el, 'lift'); }
let sum = null, tick = 0;
function count(to) {
  const from = sum; sum = to; cancelAnimationFrame(tick);
  if (from === null || from === to || !ready || !calm()) { $('total').textContent = money(to); return; }
  const t0 = performance.now(), step = t => { const k = Math.min(1, Math.max(0, (t - t0) / 700)), e = 1 - (1 - k) ** 4; $('total').textContent = money(from + (to - from) * e); if (k < 1) tick = requestAnimationFrame(step); };
  tick = requestAnimationFrame(step);
}
function toast(t) { const b = $('toast'); b.textContent = t; b.classList.add('up'); clearTimeout(toast.t); toast.t = setTimeout(() => b.classList.remove('up'), 3600); }
// text waits below the fold, then rises once as it scrolls into view
const RISE = ['h2', '.nums p', '.sorts', '.names li', '#leftnote', '#week', '#parts', '.rs.on .ph', '.rs.on .about>*', '#hmsg', '.filt', '.stay', '#hfoot', '.pics figure', '#emsg', '.eats>div', '.legs>div', '.dh p', '.day', '.sum .big', '.sum p', '.line', '#todo label', '.pk h3', '.kit>div', 'footer .cols>div'];
const risen = new Set();
const eye = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left).forEach((e, i) => {
    const el = e.target; eye.unobserve(el); risen.add(el._id);
    el.classList.add('coming'); el.style.transitionDelay = Math.min(i, 7) * 70 + 'ms'; el.offsetWidth; el.classList.remove('wait');
    setTimeout(() => { el.classList.remove('coming'); el.style.transitionDelay = ''; }, 1900);
  });
}, { rootMargin: '0px 0px -7% 0px' }) : null;
function arm() {
  if (!eye || !calm()) return;
  const all = [], fold = innerHeight * .95;
  for (const q of RISE) document.querySelectorAll(q).forEach((el, i) => { const id = q + i; if (!risen.has(id) && !el.classList.contains('wait')) all.push([el, id, el.getBoundingClientRect().top]); });
  for (const [el, id, top] of all) { if (top < fold) { risen.add(id); continue; } el._id = id; el.classList.add('wait'); eye.observe(el); }
}
quiet.addEventListener?.('change', () => { if (!calm()) document.querySelectorAll('.wait').forEach(e => e.classList.remove('wait')); });

// scrolling sinks the headline behind the mountain and draws the flight line
let raf = 0;
function move() {
  raf = 0; const h = $('h1'), l = $('route').querySelector('i');
  if (!calm()) { h.style.transform = ''; if (l) l.style.transform = ''; return; }
  if (scrollY < innerHeight * 1.3) h.style.transform = `translate3d(0,${Math.min(scrollY * .45, h.offsetHeight * .8).toFixed(1)}px,0)`;
  if (l) { const b = $('route').getBoundingClientRect(); l.style.transform = `scaleX(${Math.max(0, Math.min(1, (innerHeight * .95 - b.top) / (innerHeight * .6))).toFixed(3)})`; }
}
addEventListener('scroll', () => raf ||= requestAnimationFrame(move), { passive: true });
addEventListener('resize', () => raf ||= requestAnimationFrame(move));

// ---------- saving: this browser at once, then a private copy so your other devices see it ----------
let store = null, loaded = false, timer = 0;
const plainState = () => JSON.parse(JSON.stringify(S));
function set(o, redraw = true) {
  Object.assign(S, o); Object.keys(o).forEach(k => touched.add(k));
  keep('ski-plan', S); if (redraw) draw();
  clearTimeout(timer); timer = setTimeout(push, 900);
}
let pushing = false, again = false;
async function push() {
  if (live1()) { clearTimeout(gtimer); gtimer = setTimeout(gsave, 300); }
  if (!store || !loaded) return;
  if (pushing) { again = true; return; }
  pushing = true;
  try { await store.set({ plan: JSON.stringify(plainState()), at: Date.now() }); $('saved').textContent = 'Saved. Open this page on any device to carry on.'; }
  catch { $('saved').textContent = 'Saved in this browser only.'; }
  pushing = false; if (again) { again = false; push(); }
}
async function cloud() {
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
  const [db, user] = await Promise.all([use('db'), use('user')]);
  const mine = (await user?.isOwner?.().catch(() => false)) ?? false, id = mine ? '' : await user?.id?.().catch(() => null);
  if (!db || !(mine || id)) { $('saved').textContent = 'Saved in this browser only.'; return; }
  // each person's plan is private to them: the owner's has an owner-only rule, everyone else's sits under their own id
  user?.me?.().then(m => { const n = (m?.name || '').trim().split(/\s+/)[0]; if (n) { $('whoname').textContent = n; $('hi').textContent = n; } }).catch(() => {});
  store = db.doc(mine ? 'trips/current' : `data/users/${id}/plan`);
  try {
    const s = await store.get();
    if (s.metadata?.fromCache && !s.exists) return;
    loaded = true;
    if (s.exists) { const o = JSON.parse(s.data().plan), own = {}; if (!R[o.r] || o.trips?.some(t => !R[t.r])) await loadAlps(); touched.forEach(k => own[k] = S[k]); S = fit({ ...o, ...own }); keep('ski-plan', S); draw(); }
    $('saved').textContent = 'Changes save by themselves.';
    if (touched.size) push();
  } catch { $('saved').textContent = 'Saved in this browser only.'; }
}

// ---------- events ----------
// each resort has its own address, such as #bansko, so it can be linked and shared
const SPOTS = new Set(['', 'top', 'resort', 'weather', 'hotels', 'look', 'travel', 'days', 'budget', 'pack']);
const hashResort = () => { const h = location.hash.slice(1); return !SPOTS.has(h) && need(h) ? h : null; };
const mark = r => { try { history.replaceState(null, '', at1(r)); } catch {} };
const pickResort = r => { if (!need(r)) return; showAll = moreEat = false; openH = ''; hErr = fErr = ''; set({ r }); mark(r); };
document.addEventListener('click', e => { const a = e.target.closest('.names a,.near a'); if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); pickResort(a.dataset.r); if (innerWidth <= 860) $('resort').querySelector('.shot').scrollIntoView(); } });
addEventListener('hashchange', async () => { if (!SPOTS.has(location.hash.slice(1))) await loadAlps(); const r = hashResort(); if (r && r !== S.r) pickResort(r); });
$('trip').addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); who(false); if (ALONE) return openBooking(); $('hotels').scrollIntoView(); if (Date.now() - (live[key()]?.got || 0) > 18e5) findHotels(); else { hErr = ''; drawHotels(); tidy(); toast('These rooms were checked a few minutes ago.'); } });
// resort search in the cover form
let hit = [], at = -1, typing = false;
function suggest() {
  const t = $('q').value; typing = t.trim() && t !== `${R[S.r].n}, ${R[S.r].c}`; hit = typing ? search(t, 5) : [...PICKS].sort(SORTS.k[1]).slice(0, 3); at = typing && hit.length ? 0 : -1;
  $('ql').innerHTML = hit.map((x, i) => `<li role="option" id="o${i}" aria-selected="${i === at}" data-i="${i}"><b>${esc(x.n)}</b><small>${x.km ? x.km + ' km, ' : ''}${x.c}</small></li>`).join('') || `<li><small>${ALL ? 'No ski area matches that. Try the nearest town.' : 'Loading the list.'}</small></li>`;
  $('ql').style.top = $('q').getBoundingClientRect().bottom - $('trip').getBoundingClientRect().top + 2 + 'px';
  $('ql').hidden = false; $('q').setAttribute('aria-expanded', 'true'); aim();
}
const aim = () => { [...$('ql').children].forEach((l, i) => l.setAttribute('aria-selected', i === at)); $('q').setAttribute('aria-activedescendant', at >= 0 ? 'o' + at : ''); $('ql').children[at]?.scrollIntoView({ block: 'nearest', behavior: 'auto' }); };
const shut = () => { $('ql').hidden = true; $('q').setAttribute('aria-expanded', 'false'); };
const take = i => { const x = hit[i]; shut(); $('q').blur(); if (x) pickResort(x.id); else drawForm(); };
$('q').addEventListener('focus', () => { setTimeout(() => $('q').select()); suggest(); loadAlps().then(() => typing && !$('ql').hidden && suggest()); });
$('q').addEventListener('input', suggest);
$('q').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if ($('ql').hidden) return suggest(); at = at < 0 ? (e.key === 'ArrowDown' ? 0 : hit.length - 1) : (at + (e.key === 'ArrowDown' ? 1 : -1) + hit.length) % hit.length; aim(); }
  if (e.key === 'Enter' && !$('ql').hidden && at >= 0) { e.preventDefault(); take(at); }
  if (e.key === 'Escape') { shut(); drawForm(); $('q').blur(); }
});
$('ql').addEventListener('pointerdown', e => e.preventDefault());
$('ql').addEventListener('click', e => { const l = e.target.closest('[data-i]'); if (l) take(+l.dataset.i); });
$('q').addEventListener('blur', () => { shut(); drawForm(); });
// the list in the resort section
$('lq').addEventListener('input', async e => { lq = e.target.value.trim(); showN = 3; drawResorts(); if (!ALL) { await loadAlps(); drawResorts(); } clearTimeout(listSky.t); listSky.t = setTimeout(listSky, 500); });
// who is going: folded away until asked for
const who = open => { $('extra').hidden = !open; $('gb').setAttribute('aria-expanded', open); };
$('gb').addEventListener('click', () => who($('extra').hidden));
// the one button follows: it moves into the bar when the search leaves the screen, and back again
if ('IntersectionObserver' in window) {
  let gone = false; const place = () => {
    const up = gone && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || gone && innerWidth > 860, b = $('find'), to = gone ? $('dock') : $('gh');
    if (b.parentNode !== to) { const f = document.activeElement === b; to.append(b); if (f) b.focus({ preventScroll: true }); }
    $('dock').classList.toggle('up', up);
  };
  new IntersectionObserver(([e]) => { gone = !e.isIntersecting && e.boundingClientRect.top < 0; place(); }).observe($('trip'));
  document.addEventListener('focusin', place); document.addEventListener('focusout', () => setTimeout(place));
}
// profile menu
$('who').addEventListener('click', () => menu($('me').hidden));
document.addEventListener('pointerdown', e => { if (!$('me').hidden && !e.target.closest('#me,#who')) menu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('me').hidden) { menu(false); $('who').focus(); } });
$('live').addEventListener('change', e => { set({ live: e.target.checked }, false); film(); });
$('home').addEventListener('input', e => { const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); if (v.length === 3 && v !== S.from) { fErr = ''; S.from = v; set({ from: v }); } });
$('in').addEventListener('change', e => { const v = e.target.value; if (!v || v < today()) return drawForm(); const n = nights(); hErr = fErr = ''; set({ in: v, out: add(v, n) }); });
$('out').addEventListener('change', e => { const v = e.target.value; if (!v || gap(S.in, v) < 1) return drawForm(); hErr = fErr = ''; set({ out: gap(S.in, v) > 21 ? add(S.in, 21) : v }); });
$('ad').addEventListener('change', e => set({ ad: +e.target.value, rm: Math.min(S.rm, +e.target.value) }));
$('rm').addEventListener('change', e => set({ rm: Math.min(+e.target.value, S.ad) }));
$('ch').addEventListener('change', e => set({ ch: Array.from({ length: +e.target.value }, (_, i) => S.ch[i] ?? 8) }));
$('sb').addEventListener('change', e => { showN = 3; set({ sort: e.target.value }); play($('names'), 'swap'); });
for (const k of ['lv', 'cur', 'hs']) $(k).addEventListener('change', e => set({ [k]: e.target.value }));
for (const k of ['h8', 'hf']) $(k).addEventListener('change', e => set({ [k]: e.target.checked }));
$('from').addEventListener('input', e => { const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); if (v.length === 3 && v !== S.from) { fErr = ''; set({ from: v }); } });
$('from').addEventListener('blur', () => $('from').value = S.from);
document.addEventListener('change', e => {
  const d = e.target.dataset;
  if (d.age) { const ch = [...S.ch]; ch[+d.age] = +e.target.value; set({ ch }); }
  if (d.done) { const done = { ...S.done }; e.target.checked ? done[d.done] = 1 : delete done[d.done]; set({ done }, false); const K = Object.values(KIT()).flat(); $('packed').textContent = `${K.filter(x => done['k-' + x.split(',')[0]]).length} of ${K.length} packed`; }
  if (e.target.id?.startsWith('c-')) { e.target.blur(); drawBudget(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.slot) { size(t); set({ edits: { ...S.edits, [`${S.r}.${S.lv}.${t.dataset.slot}`]: t.value.replace(/\u00a0/g, ' ') } }, false); $('dreset').hidden = false; }
  if (t.id?.startsWith('c-')) { const v = typed(t.value); if (v >= 0) { set({ cost: { ...S.cost, [S.r]: { ...S.cost[S.r], [t.id.slice(2)]: v / RATE[S.cur][0] } } }, false); drawBudget(true); } }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { lq = $('lq').value = ''; showN = 3; if (d.tab !== 'p') await loadAlps(); set({ tab: d.tab }); play($('names'), 'swap'); }
  if (d.do === 'more-names') { showN += +d.n; drawResorts(); listSky(); }
  if (d.do === 'save') { const { trips, gone, live: l, tab, sort, cur, ...t } = plainState(); t.edits = Object.fromEntries(Object.entries(t.edits).filter(([k]) => k.startsWith(S.r + '.'))); t.cost = S.cost[S.r] ? { [S.r]: S.cost[S.r] } : {}; t.at = Date.now(); t.sum = Math.round(budget().reduce((a, x) => a + x.v, 0)); set({ trips: [t, ...S.trips.filter(x => sid(x) !== sid(t))].slice(0, 60) }); toast(`${tripName(t)} is saved in your profile.`); }
  if (d.open) { await loadAlps(); const t = S.trips.find(x => sid(x) === d.open); if (t && need(t.r)) { const { trips, gone, live: l, tab, sort, cur, at: a1, sum, ...x } = fit(t); set(x); mark(S.r); menu(false); toast(`${tripName(x)} is open.`); } }
  if (d.drop) { const t = S.trips.find(x => sid(x) === d.drop); if (t) { set({ trips: S.trips.filter(x => x !== t), gone: { ...S.gone, [sid(t)]: Date.now() } }); toast(`${tripName(t)} removed.`); } }
  if (d.do === 'alltrips') { allTrips = !allTrips; drawTrips(); }
  if (d.do === 'gin') gin(); if (d.do === 'gout') gout(); if (d.do === 'gdel') gdel();
  if (d.do === 'new') { set({ in: base.in, out: base.out, ad: 2, ch: [], rm: 1, hotel: null, fl: null, edits: {}, cost: {}, done: {} }); menu(false); toast('Fresh plan started. Your saved trips are still here.'); }
  if (d.do === 'find') findHotels(); if (d.do === 'more') { showAll = true; findHotels(true); }
  if (d.info) { openH = openH === d.info ? '' : d.info; drawHotels(); tidy(); const h = pool().rows.find(x => x.u === openH); if (h && !ALONE && !info[openH]?.at) hotelInfo(h); document.querySelector(`[data-info="${CSS.escape(d.info)}"]`)?.focus({ preventScroll: true }); }
  if (d.rev) reviews(d.rev);
  if (d.do === 'food') { if (ALONE) { mapFor = S.r; drawLook(); } else findFood(); }
  if (d.spot) { spot = d.spot; drawWeather(); tidy(); play($('wnow'), 'swap'); }
  if (d.wday) { wday = d.wday; drawWeather(); tidy(); play($('parts'), 'swap'); document.querySelector(`[data-wday="${wday}"]`)?.focus({ preventScroll: true }); }
  if (d.do === 'd16') { all16 = !all16; drawWeather(); tidy(); }
  if (d.do === 'sky') skyNow(1);
  if (d.do === 'eats') { moreEat = !moreEat; drawLook(); tidy(); }
  if (d.do === 'costs') { showB = !showB; drawBudget(); tidy(); }
  if (d.do === 'todos') { showT = !showT; drawLists(); tidy(); }
  if (d.do === 'allfly') { showF = !showF; drawTravel(); }
  if (d.do === 'all') { showAll = !showAll; drawHotels(); } if (d.do === 'fly') findFlights();
  if (d.pick) { const h = pool().rows.find(x => x.u === d.pick); const off = chosen()?.u === d.pick; set({ hotel: off ? null : { k: key(), u: h.u, n: h.n, p: h.p } }); toast(off ? `${h.n} removed from your plan.` : `${h.n} added. Your trip is now ${money(sum)}.`); }
  if (d.fly) { const i = +d.fly, x = flights[fkey()].rows[i]; set({ fl: S.fl?.k === fkey() && S.fl.i === i ? null : { k: fkey(), i, p: x.p, t: `${x.al}, out at ${x.d}` } }); toast(S.fl ? `${x.al} added. Your trip is now ${money(sum)}.` : 'Flight removed from your plan.'); }
  if (b.id === 'dreset') set({ edits: Object.fromEntries(Object.entries(S.edits).filter(([k]) => !k.startsWith(`${S.r}.${S.lv}.`))) });
  if (b.id === 'copy') {
    const T = budget(), t = [`${R[S.r].n}, ${range(S.in, S.out)}, ${group()}`, chosen() ? `Hotel: ${chosen().n}, ${money(chosen().p)}` : '', '', ...plan().flatMap(x => [`${fd(x.date, { weekday: 'long', day: 'numeric', month: 'short' })} (${x.t.toLowerCase()})`, ...x.s.map(y => '- ' + y), '']), 'Budget', ...T.map(x => `- ${x.t}: ${money(x.v)}`), `Total: ${money(T.reduce((a, x) => a + x.v, 0))}`].join('\n');
    try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; toast('Your plan is copied. Paste it anywhere.'); } catch { b.textContent = 'Copying was blocked here'; }
    setTimeout(() => b.textContent = 'Copy the plan as text', 2500);
  }
});

// ---------- start ----------
const start = async d => {
  const raw = { ...read('ski-plan'), ...d?.S }, hs = location.hash.slice(1);
  if ((!SPOTS.has(hs) && !R[hs]) || (raw.r && !R[raw.r]) || raw.trips?.some(t => !R[t.r]) || (raw.tab && raw.tab !== 'p')) await Promise.race([loadAlps(), new Promise(r => setTimeout(r, 6000))]);
  S = fit(raw); live = read('ski-live') || {}; const h = hashResort() || PAGE; if (h) { S.r = h; touched.add('r'); } if (d?.wx) wx = d.wx; if (d?.flights) flights = d.flights; draw(); ready = true; film(); cloud(); skyNow(); listSky(); drawG();
  (window.requestIdleCallback || setTimeout)(() => loadAlps()); };
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ S: plainState(), wx, flights }));
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
