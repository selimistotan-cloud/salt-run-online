# Iştoot Niche

The white and gold games page, separate from the Iştoot Studios arcade: https://istoot-niche.onrender.com

Render static site `istoot-niche`, branch `istoot-niche`, build command `node niche/build.js`, publish path `niche/dist`. Render does not redeploy on push, so trigger a deploy after each one.

- `games.json` : the eight games, in the order of the list. `wall` is the place on the front wall (4 and 5 are the two big middle arches).
- `template.html` : the front page. `logo/` holds the name and the controller as SVG.
- `games/<id>/` : each game exactly as it was made (copied from its Claude artifact). To update one, replace its files here. The build adds the "Iştoot Niche" back button, the page description and the link preview, and stops with an error if it cannot find the credit line it replaces.
- Kapow Bazaar is not in `games/`. The build takes it from the arcade's `public/games/kapow.html` and `public/lib/`. Merge `main` into this branch to pick up changes to it. Its online rooms still run on the arcade's server (`site/lib/room-socket.js` wakes it up first).
- Krampus Lane has online lobbies for up to 4 players. They run on the arcade's server (`/ws-krampus`, `krampus-server.js` on `main`); `games/krampus/net.js` wakes it up first.
- `site/` : copied as is. `art/<id>-480.webp` and `-960.webp` are the arch pictures (3:4), `art/<id>-card.jpg` is the link preview (1200x630), `og.jpg` is the front page's preview.

## The loading screen

`site/throne/throne.js` plays once per visit, before the front page (about six seconds, a tap finishes it, tapping the logo plays it again). It waits for the eight arch pictures: each one that has loaded lights a gem on the emperor's crown and throws lightning into its arch. If anything goes wrong (no WebGL, a missing picture, a slow connection), the page simply opens.

- The emperor, the arches and the clouds are pictures, rendered once with each kind of light on its own (`storm`, `key`, `halo`, `bolt`) and mixed live in WebGL. `throne.json` says where the crown gems, eyes and columns are on them; the build puts it into `throne.js`.
- `throne-src/` makes those pictures again (Python with `bpy`, `numpy`, `opencv-python-headless`, `OpenEXR`, `Pillow`, and a C compiler). Run inside that folder, about 25 minutes on two cores:
  `python3 cloth.py`, `python3 scene.py size=1400x1600 spp=28 pass=storm,key,halo,bolt out=final`, `python3 arch.py size=440x660 spp=40 pass=storm,lit out=archf`, `gcc -O3 -march=native -ffast-math -o clouds clouds.c -lpthread -lm`, `./clouds 1152 1152 sky.bin sq`, `./clouds 720 1440 tall.bin tall`, `./clouds 1280 480 bank.bin bank`, `python3 pack.py final archf`.

## Adding a game

To add a game: put its files in `games/<id>/`, add it to `games.json`, add the three pictures, and give its credit line to `CREDIT` in `build.js`. The front wall and the loading screen are both laid out for eight games: `ORDER`, `N` and the places in `throne.js`, and the number of crown rays in `throne-src/scene.py`.

Try it locally: `node niche/build.js && npx serve niche/dist`
