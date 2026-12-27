# গুলতি বাহিনী (Gulti Bahini)

Family jetpack game. One phone hosts a room, up to 8 people join with a 5-digit code. Two maps, four weapons, bots.

- `npm run dev` runs it at http://localhost:5190 (and on this Mac's Wi-Fi address for phones at home)
- `npm test` checks the rules, bots and map; `npm run test:net` plays real rooms in Chrome over the internet
- `npm run build` makes the web version in `dist/`; `.github/workflows/publish.yml` also builds the Android app
- `scripts/make-key.sh` makes the Android signing key in `~/.gulti-bahini` (keep it, updates need the same key)

`src/sim.js` holds the rules, `src/maps.js` the levels, `src/session.js` host/client play, `src/net.js` the room links
(direct WebRTC first, then an encrypted public MQTT relay). Art is all drawn in `src/art.js` and `src/scenery.js`.
