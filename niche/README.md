# Iştoot Niche

The white and gold games page, separate from the Iştoot Studios arcade: https://istoot-niche.onrender.com

Render static site `istoot-niche`, branch `istoot-niche`, build command `node niche/build.js`, publish path `niche/dist`. Render does not redeploy on push, so trigger a deploy after each one.

- `games.json` : the seven games, in the order of the list. `wall` is the place on the front wall (4 is the big middle arch).
- `template.html` : the front page. `logo/` holds the name and the controller as SVG.
- `games/<id>/` : each game exactly as it was made (copied from its Claude artifact). To update one, replace its files here. The build adds the "Iştoot Niche" back button, the page description and the link preview, and stops with an error if it cannot find the credit line it replaces.
- Kapow Bazaar is not in `games/`. The build takes it from the arcade's `public/games/kapow.html` and `public/lib/`. Merge `main` into this branch to pick up changes to it. Its online rooms still run on the arcade's server (`site/lib/room-socket.js` wakes it up first).
- `site/` : copied as is. `art/<id>-480.webp` and `-960.webp` are the arch pictures (3:4), `art/<id>-card.jpg` is the link preview (1200x630), `og.jpg` is the front page's preview.

To add a game: put its files in `games/<id>/`, add it to `games.json`, add the three pictures, and give its credit line to `CREDIT` in `build.js`.

Try it locally: `node niche/build.js && npx serve niche/dist`
