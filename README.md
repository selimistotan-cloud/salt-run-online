# Salt Run Online (Iştoot Studios)

4-player online version of Salt Run: build a salt empire, sell to customers, dodge the cops with your crew.

- `server.js` serves `public/index.html` and relays player positions over WebSockets (`/ws`) in rooms of up to 4.
- Progress (cash, bases, stash, skins, missions) saves in each player's browser.

Run locally: `npm install && npm start`, then open http://localhost:10000

Deploy on Render: New > Web Service from this repo (runtime Node, build `npm install`, start `node server.js`, health check `/healthz`), or New > Blueprint using `render.yaml`.
