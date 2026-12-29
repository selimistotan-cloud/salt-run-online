// Builds the Iştoot Niche site into niche/dist.   node niche/build.js
// Seven games are kept as they were made in niche/games/<id>/. Kapow Bazaar comes from the arcade's own copy, so it never gets out of date.
const fs = require('fs'), path = require('path');
const HERE = __dirname, ROOT = path.join(HERE, '..'), OUT = path.join(HERE, 'dist');
const SITE = (process.env.RENDER_EXTERNAL_URL || 'https://istoot-niche.onrender.com').replace(/\/$/, '');
const ROOMS = process.env.KAPOW_ROOMS || 'wss://istoot-arcade.onrender.com/ws-kapow'; // online rooms run on the arcade's server
const games = JSON.parse(fs.readFileSync(path.join(HERE, 'games.json'), 'utf8'));
const read = f => fs.readFileSync(f, 'utf8'), write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// swap one piece of a page, and stop the build if that piece is not there exactly once
const swap = (s, what, find, put) => { const n = typeof find === 'string' ? s.split(find).length - 1 : (s.match(new RegExp(find.source, find.flags + 'g')) || []).length; if (n !== 1) throw Error(`${what}: expected 1 match, found ${n}`); return s.replace(find, () => put); };

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(HERE, 'site'), OUT, { recursive: true });

/* ---------- the front page ---------- */
const srcset = id => `/art/${id}-480.webp 480w, /art/${id}-960.webp 960w`;
const arch = g => `<a class="arch${g.big ? ' big' : ''}" id="${g.id}" href="/${g.id}/" data-wall="${g.wall}" style="--i:${Math.abs(g.wall - 4.5) - .5}"><span class="bay"><span class="pic"><img src="/art/${g.id}-480.webp" srcset="${srcset(g.id)}" sizes="${g.big ? '(max-width:719px) 50vw, 400px' : '(max-width:599px) 130px, 340px'}" width="960" height="1280" alt=""><i class="door l"></i><i class="door r"></i></span><i class="key"></i>${g.big ? '<b class="go">Play</b>' : ''}<span class="last" hidden>Last played</span></span><span class="cap"><span class="name">${esc(g.name)}</span><span class="kind">${esc(g.kind)}</span></span></a>`;
const row = g => `<li><h3>${esc(g.name)}</h3><p>${esc(g.about)}</p><div class="do"><a class="btn" href="/${g.id}/" aria-label="Play ${esc(g.name)}">Play</a><button class="btn alt" type="button" data-share="${g.id}" data-name="${esc(g.name)}" aria-label="Share ${esc(g.name)}">Share</button></div></li>`;
const page = read(path.join(HERE, 'template.html')).replaceAll('{{SITE}}', SITE).replace('{{TITLE}}', () => read(path.join(HERE, 'logo/title.svg'))).replace('{{LOCKUP}}', () => read(path.join(HERE, 'logo/lockup.svg'))).replace('{{ARCHES}}', () => [...games].sort((a, b) => a.wall - b.wall).map(arch).join('\n')).replace('{{LIST}}', () => games.map(row).join('\n'));
write(path.join(OUT, 'index.html'), page);
// the loading screen needs to know where the crown, the eyes and the rest are on the rendered pictures
write(path.join(OUT, 'throne/throne.js'), swap(read(path.join(HERE, 'site/throne/throne.js')), 'throne places', '/*PLACES*/{}/*END*/', JSON.stringify(JSON.parse(read(path.join(HERE, 'throne.json'))))));

/* ---------- the games ---------- */
const pad = read(path.join(HERE, 'logo/pad.svg'));
const home = `<a class="niche-home" href="/" aria-label="Back to Iştoot Niche"><svg class="ch" viewBox="0 0 8 14" aria-hidden="true"><path d="M7 1 1.500 7 7 13" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>${pad}Iştoot Niche</a>`;
const css = `<style>.niche-home{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 15px 0 12px;border-radius:999px;background:#fff;color:#3b2706!important;font-size:16px;font-weight:700;line-height:1;text-shadow:none;text-decoration:none;box-shadow:0 0 0 2px #f2b01e,0 0 0 3px #6b4a10;pointer-events:auto;touch-action:manipulation;opacity:1;margin:3px 8px 3px 3px;vertical-align:middle}a.niche-home svg{width:34px;height:29px;flex:none;display:block}a.niche-home .ch{width:8px;height:14px}.niche-home:focus-visible{outline:3px solid #f2b01e;outline-offset:5px}</style>`;
const head = g => `
<script>if(!/\\/$|\\.html$/.test(location.pathname))location.replace(location.pathname+'/'+location.search+location.hash);try{localStorage.setItem('niche-last','${g.id}')}catch(e){}</script>
<meta name="description" content="${esc(g.about)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Iştoot Niche"><meta property="og:title" content="${esc(g.name)}"><meta property="og:description" content="${esc(g.about)}"><meta property="og:url" content="${SITE}/${g.id}/"><meta property="og:image" content="${SITE}/art/${g.id}-card.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="icon" href="/icon-192.png" sizes="192x192" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
${css}`;
const CREDIT = {
  poyraz: /<svg(?:(?!<\/svg>)[^])*<\/svg>Iştoot Studios(?=<\/p>)/, powder: /<svg(?:(?!<\/svg>)[^])*<\/svg>Iştoot Studios(?=<\/p>)/, brawl: /<svg(?:(?!<\/svg>)[^])*<\/svg>Iştoot Studios, est\. 2020/,
  siren: /<svg(?:(?!<\/svg>)[^])*<\/svg>Iştoot Studios(?=<\/div>)/,
  krampus: /Iştoot Studios\. Best with headphones\.(?=<\/div>)/, hush: /Iştoot Studios\. Best with headphones\.(?=<\/div>)/, huesos: /An Iştoot Studios game\. Best with headphones\.(?=<\/small>)/,
};
for (const g of games) {
  const dir = path.join(OUT, g.id); let s;
  if (g.id === 'kapow') {
    s = read(path.join(ROOT, 'public/games/kapow.html'));
    for (const f of ['kapow-core.js', 'kapow-art.js', 'kapow-intro.js', 'three.module.min.js', 'three.core.min.js']) { fs.mkdirSync(path.join(OUT, 'lib'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'public/lib', f), path.join(OUT, 'lib', f)); }
    s = swap(s, 'kapow socket', "new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://')+location.host+'/ws-kapow')", `new RoomSocket('${ROOMS}')`);
    s = swap(s, 'kapow socket class', '<script src="../lib/kapow-core.js"></script>', '<script src="../lib/kapow-core.js"></script>\n<script src="../lib/room-socket.js"></script>');
    s = swap(s, 'kapow invite link', "location.origin+'/kapow?room='", "location.origin+'/kapow/?room='");
    s = swap(s, 'kapow home button', '<div class="top"><input id="nameIn"', `<div class="top"><a class="ic niche-tile" href="/" aria-label="Back to Iştoot Niche">${pad}</a><input id="nameIn"`);
    s = swap(s, 'kapow head', '</head>', '<style>.niche-tile{border:3px solid var(--ink);border-radius:14px;background:#fff;box-shadow:0 4px 0 var(--ink);touch-action:manipulation}.niche-tile svg{width:34px;height:29px;display:block}.niche-tile:active{transform:translateY(3px);box-shadow:0 1px 0 var(--ink)}</style>\n</head>');
    write(path.join(dir, 'index.html'), swap(s, 'kapow charset', '<meta charset="utf-8">', '<meta charset="utf-8">' + head(g)));
    continue;
  }
  fs.cpSync(path.join(HERE, 'games', g.id), dir, { recursive: true });
  s = read(path.join(dir, 'index.html'));
  s = swap(s, g.id + ' credit', CREDIT[g.id], /headphones/.test(CREDIT[g.id].source) ? home + '<span style="white-space:nowrap">Best with headphones.</span>' : home);
  s = swap(s, g.id + ' description', /<meta name="claude:search" content="[^"]*">\n?/, '');
  if (g.id === 'siren') s = swap(s, 'siren title', '</head>', '<style>.studio{position:relative;z-index:3}</style>\n</head>'); // the big title would cover half of the back button
  write(path.join(dir, 'index.html'), swap(s, g.id + ' charset', '<meta charset="utf-8">', '<meta charset="utf-8">' + head(g)));
}
console.log(`Iştoot Niche: ${games.length} games built for ${SITE}`);
