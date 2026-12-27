# ইকু বাহিনী (Iku Bahini)

Family jetpack game. One phone hosts a room, up to 8 people join with a 5-digit code. Three maps, six guns and a grenade, bots, and your own
face on your character.

- `npm run dev` runs it at http://localhost:5190 (and on this Mac's Wi-Fi address for phones at home)
- `npm test` checks the rules, bots and map; `npm run test:net` plays real rooms in Chrome over the internet
- `test/safari.swift` opens the game in Safari's engine on the Mac (iPhone faults that Chrome does not show); `node tools/bake/icon.mjs` remakes the icons
- `npm run build` makes the web version in `dist/`; `.github/workflows/publish.yml` also builds the Android app
- `scripts/make-key.sh` makes the Android signing key in `~/.gulti-bahini` (keep it, updates need the same key)

`src/sim.js` holds the rules, `src/maps.js` the levels, `src/session.js` host/client play, `src/net.js` the room links
(direct WebRTC first, then an encrypted public MQTT relay). People, guns and the two diorama maps are pictures in `src/real`, made on the Mac by
`tools/bake` and drawn by `src/real.js`; the older drawn style in `src/art.js` and `src/scenery.js` is used for the pond map and while pictures load.

## Own face

`src/photo.js` is the screen, `src/facenet.js` finds the face, `src/toon.js` turns it into a game head. All of it runs on the phone (the web version fetches `face.bin` the first time the screen is used, the app has it inside).
The finished head (under 14 KB) is saved on that phone and sent only to the people in the same room. The photo itself is never sent.
`src/real/face.bin` holds Google's MediaPipe face detection and face mesh models (Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0),
licence text in `public/licenses.txt`, converted by `tools/face/convert.py` to 8-bit weights for the small engine in `src/facenet.js`.

Renamed from গুলতি বাহিনী on 2026-12-27. The folder, repo, app ID (`com.gultibahini.app`), room prefix, APK file name and signing key keep the old
name on purpose: changing them would break links, rooms and updates of already installed apps.
