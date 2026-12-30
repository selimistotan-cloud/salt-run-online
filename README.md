# Iştoot Studios Arcade

All Iştoot Studios browser games in one place, plus the 4-player online server for Salt Run.

- `/` : the arcade (`public/index.html`)
- `/games/<name>.html` : each game
- `/salt-run` : shortcut to Salt Run online
- `/ws` : WebSocket server for Salt Run rooms (up to 4 players)
- `/sabotage` : shortcut to Sabotage Station (crew vs impostor, up to 10 players, bots fill empty seats)
- `/ws-crew` : WebSocket server for Sabotage Station rooms (`crew-server.js`)
- `/kapow` : shortcut to Kapow Bazaar (3D brawler: 25 heroes with 3 power-ups each, 50 skins, 7 modes, 14 maps)
- `/ws-kapow` : WebSocket server for Kapow Bazaar rooms (`kapow-server.js`, rules in `public/lib/kapow-core.js`)
- `/powder` : shortcut to Powder Panic (3D snowboard race, tricks and an avalanche)
- `/ws-powder` : WebSocket server for Powder Panic race rooms (up to 6 riders, bots fill empty places, `powder-server.js`)
- `/still` : shortcut to Hold Still (3D hide and seek against one of seven monsters that hunt by sound: Pip, Dot, Gus, Wick, Fib, Mudge, Flit; four maps: forest, mine, school, Samewell; stun bombs, traps, online rooms; files in `public/games/still/`)
- `/ws-still` : WebSocket server for Hold Still rooms (up to 6 people, one of them the monster; the computer fills empty places, `still-server.js`)
- `/earth` : shortcut to Eat The Earth (3D: the whole planet is cake, eat it with 14 utensils from baby fork to golden spork; files in `public/games/earth/`)
- `/ws-krampus` : WebSocket server for Krampus Lane lobbies (up to 4 players, joined by code, `krampus-server.js`). The game itself is on Iştoot Niche

Run locally: `npm install && npm start`, then open http://localhost:10000
