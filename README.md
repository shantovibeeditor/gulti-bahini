# ইকু বাহিনী (Iku Bahini)

Family jetpack game. One phone hosts a room, up to 8 people join with a 5-digit code. Three maps, six guns and a grenade, bots, and your own
face on your character.

- `npm run dev` runs it at http://localhost:5190 (and on this Mac's Wi-Fi address for phones at home)
- `npm test` checks the rules, bots and map; `npm run test:net` plays real rooms in Chrome over the internet
- `test/safari.swift` opens the game in Safari's engine on the Mac (iPhone faults that Chrome does not show); `node tools/bake/icon.mjs` remakes the icons
- Speeds are at the top of `src/sim.js`, stick feel in `src/input.js`: walking and flying are slow for everybody, without a setting. Flying and bullets never run out, there is no reload. A full life is `HEALTH` in `src/sim.js`; phones only get the share that is left, so life and damage can change without a new `VER`. After changing how people move or the messages raise `VER` in `src/config.js`: old and new versions then tell each other to update
- Flying (`stepBody`): the character flies where the stick points, at an even pace in every direction. A push up takes off, a push to the side on the ground walks, a push to the side while falling flies on; pointing down or letting go switches the engine off. Thin floors (`one`) can be climbed through but stop bullets, grenades and blasts
- Bullets are drawn by every phone itself from one `shot` message (`bulletsOf` and `reach` in `src/sim.js`, `bullets` in `src/render.js`); a guest sees its own shots at once, the host decides what they hit. Only rockets and grenades travel in the snapshots
- `src/settings.js` holds what a player can change and three layouts that say where every part of the match screen sits (`PARTS`; `off` parts such as the fly and fire buttons are there once the player adds them), `src/setup.js` the settings screen (pages, sliders, switches) and the editor. New screen parts go through `part()` in `src/render.js`, buttons that are held through `press()` there and `held` in `src/input.js`. `node test/settings.test.mjs <address>` tries it all with real touches
- `src/here.js` counts the people who have the game open: each one sends a random number (new every time, no name) to a public topic of the relay every 15 seconds. Pages opened with `?debug` or `?lane=` are counted apart
- `node test/smooth.mjs` measures how smooth running and turning look (camera jolt should stay under about 150 px/s)
- `npm run build` makes the web version in `dist/`; `.github/workflows/publish.yml` also builds the Android app
- `scripts/make-key.sh` makes the Android signing key in `~/.gulti-bahini` (keep it, updates need the same key)

`src/sim.js` holds the rules, `src/maps.js` the levels, `src/session.js` host/client play, `src/net.js` the room links
(direct WebRTC first, then an encrypted public MQTT relay). People, guns and the two diorama maps are pictures in `src/real`, made on the Mac by
`tools/bake` and drawn by `src/real.js`; the older drawn style in `src/art.js` and `src/scenery.js` is used for the pond map and while pictures load.

## Online, install page and invites

- "অনলাইনে খেলুন" (`src/online.js`): every host of an open room calls its code on one public MQTT topic every 3 seconds (`src/open.js`); a player joins the
  fullest one, or opens a room when there is none. Bots fill up to 4 and make room when people come. Nothing starts by itself: anyone in the room can press start.
- Strangers see a name and a character. Faces are only sent in open rooms when the player says yes, rude names and phone numbers are replaced, and there is no chat.
- `node test/install.test.mjs <built site address>` checks the Android install card; iPhones have no install event, only Safari's "Add to Home Screen"
- `?lane=<word>` moves matching to a private topic; tests always use it. Raise the number in `BOARD` when versions can no longer play together.
- The web link opens the install page (`src/welcome.js`) unless the game runs from its icon or the visitor chose to play in the browser (`?debug` skips it, `?land` forces it).
- `node test/shots.mjs <dir> store` takes the pictures for that page (`public/shot-*.webp`, `public/og.jpg`). Never use a real person's face in them.

## Own face

`src/photo.js` is the screen, `src/facenet.js` finds the face, `src/toon.js` turns it into a game head. All of it runs on the phone (the web version fetches `face.bin` the first time the screen is used, the app has it inside).
The finished head (under 14 KB) is saved on that phone and sent only to the people in the same room. The photo itself is never sent.
`src/real/face.bin` holds Google's MediaPipe face detection and face mesh models (Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0),
licence text in `public/licenses.txt`, converted by `tools/face/convert.py` to 8-bit weights for the small engine in `src/facenet.js`.

Renamed from গুলতি বাহিনী on 2026-12-27. The folder, repo, app ID (`com.gultibahini.app`), room prefix, APK file name and signing key keep the old
name on purpose: changing them would break links, rooms and updates of already installed apps.
