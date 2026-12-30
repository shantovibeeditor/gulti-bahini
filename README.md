# ইকু বাহিনী (Iku Bahini)

Family jetpack game. One phone hosts a room, up to 8 people join with a 5-digit code. Six maps, twelve guns, grenades, smoke and gas, everyone for
themselves or red against blue, bots, and your own face on your character.

- `npm run dev` runs it at http://localhost:5190 (and on this Mac's Wi-Fi address for phones at home)
- `npm test` checks the rules, bots and map; `npm run test:net` plays real rooms in Chrome over the internet
- `test/safari.swift` opens the game in Safari's engine on the Mac (iPhone faults that Chrome does not show); `node tools/bake/icon.mjs` remakes the icons
- Speeds are at the top of `src/sim.js`, stick feel in `src/input.js`: walking and flying are slow for everybody, without a setting. Flying and bullets never run out, there is no reload. A full life is `HEALTH` in `src/sim.js`; phones only get the share that is left, so life and damage can change without a new `VER`. After changing how people move or the messages raise `VER` in `src/config.js`: old and new versions then tell each other to update
- Flying (`stepBody`): the character flies where the stick points, at an even pace in every direction. A push up takes off, a push to the side on the ground walks, a push to the side while falling flies on; pointing down or letting go switches the engine off. Thin floors (`one`) can be climbed through but stop bullets, grenades and blasts
- Bullets are drawn by every phone itself from one `shot` message (`bulletsOf` and `reach` in `src/sim.js`, `bullets` in `src/render.js`); a guest sees its own shots at once, the host decides what they hit. Only rockets and grenades travel in the snapshots
- Guns are the `WEAPONS` list in `src/sim.js`: `range` is how far a shot goes (a phone shows about 510 to each side and 235 up and down; `tilt` shortens shots up and down, `fade` weakens them on the last part), `one` marks the small guns that fit one in each hand (`gun` + `off`, on the back `alt` + `altoff`), `pierce` goes through people, `spin` has to turn first. A gun on the ground is only picked up by itself while the back is empty; after that the player presses "নিন" (`take`) or "দুই হাতে" (`both`). A new gun also needs its model in `tools/bake/body.js` (`node tools/bake/run.mjs guns`), its muzzle in `src/real.js` (`TIP`, `SPAN`), a name in `src/art.js`, a sound in `src/audio.js` and a place in the list of `src/pack.js`
- A match lasts 10 minutes (`min` in `src/session.js`), also online; a room's host can pick 3 or 5. The clock travels as 16 bits, so 18 minutes is the most
- Teams (`team` 1 red, 2 blue): the host switches a room to "লাল বনাম নীল" and picks how it is won (`RULES` in `src/sim.js`: ten minutes, first to `OUTS`, or `WINS` rounds in which nobody comes back). Everybody picks their own side in the room, the host can move people, at most `TEAM_SIZE` on each. `botsFor` in `src/session.js` says how many bots fill a side. Nothing hurts people of the own side (`mates`), and everybody wears the colour of their side (`dress` in `src/art.js`). Rooms with strangers have no teams
- Helping up, only in team matches: whoever runs out of life while a mate is still standing (`stands`) lies on the ground for `DOWN` seconds, can crawl but not shoot, and gets up again when a mate stays beside them for `HELP` seconds (`helperOf`, `lie` in `src/sim.js`). Hits take time away, `ko` is the real end and gives the point to whoever brought them down first. When nobody of a side is on their feet in a round, the round is over. Computer players help their mates and never shoot at people on the ground (`patient` in `src/bots.js`)
- Things to throw are the `BOMBS` list in `src/sim.js`: the grenade, smoke (hides people from aim help, bots, name tags and the small map: `hazy`, `inSmoke`) and gas (hurts whoever stands in it, not through floors: `gassed`). Clouds travel in the snapshots, every phone works out the puffs itself
- `node test/teams.test.mjs` checks all three
- Words and smileys (`src/says.js`): a fixed list, never free text. The button `say` opens it, a tap or a slide picks, on a computer `C` or 1 to 9. Words go to the own side only, smileys to everybody; `tell` in `src/session.js` decides that and holds back anybody who sends too many (`Talk`). They travel as a message of their own (`{t: 'say'}`), not in the snapshots, so phones with an older version just do not see them. Only add to the end of the list, its order is what travels. "বাঁচাও!" and "এদিকে আসো" bring the computer players of the own side for `CALL` seconds, the nearest one answers. `node test/says.test.mjs` checks it
- Funny voices (`src/fun.js`, clips in `src/fun`): `MOMENTS` says which ones play when I am out, get somebody or win. Every phone plays them for its own player only, from the events that arrive anyway (`events` in `src/render.js`), so they come at the same instant as the picture. "মজার শব্দ" on the first screen and in a room opens the list; in a room of friends a tap travels as `{t: 'tune'}` and everybody hears it, with strangers it stays on the own phone. Loudness is `vfun` in the settings. A new clip: 24 kHz mono WAV in `src/fun` and a line in `TUNES`. `node test/fun.test.mjs` checks it
- Back button on Android: `goBack` in `src/main.js` goes one step back and asks before leaving a match or a room; `MainActivity.java` calls it in the app, the page history does in a browser
- Computer players are all equally strong, everywhere and always (`L` in `src/bots.js`); there is no setting for it. They notice someone after `wait` seconds and use one gun at a time
- Update button (`src/update.js`): `vite.config.js` writes the build time and file list to `version.json`. The first screen looks for a newer one and offers it. The website and iPhone icon load the page again; the Android app fetches only the files it lacks into its own box, and `public/sw.js` (`sw.js?app`) serves them from then on. A version that fails to start four times is dropped. Raise `apk` in `vite.config.js` only when an update needs a newly installed app (new Android code); the button then offers the APK. `node test/update.test.mjs` tries all of it
- `src/settings.js` holds what a player can change and three layouts that say where every part of the match screen sits (`PARTS`; `off` parts such as the fly and fire buttons are there once the player adds them), `src/setup.js` the settings screen (pages, sliders, switches) and the editor. New screen parts go through `part()` in `src/render.js`, buttons that are held through `press()` there and `held` in `src/input.js`. `node test/settings.test.mjs <address>` tries it all with real touches
- `src/here.js` counts the people who have the game open: each one sends a random number (new every time, no name) to a public topic of the relay every 15 seconds. Pages opened with `?debug` or `?lane=` are counted apart
- `node test/smooth.mjs` measures how smooth running and turning look (camera jolt should stay under about 150 px/s)
- `npm run build` makes the web version in `dist/`; `.github/workflows/publish.yml` also builds the Android app
- `scripts/make-key.sh` makes the Android signing key in `~/.gulti-bahini` (keep it, updates need the same key)

`src/sim.js` holds the rules, `src/maps.js` the levels, `src/session.js` host/client play, `src/net.js` the room links
(direct WebRTC first, then an encrypted public MQTT relay). People, guns and all six maps are pictures in `src/real`, made on the Mac by
`tools/bake` and drawn by `src/real.js`; the older drawn style in `src/art.js` is only seen while pictures load. A map is a list of blocks in `src/maps.js` (caves need 3 free blocks,
or bots get stuck) plus a scene in `tools/bake` (`map.js` roofs, `valley.js` river and pond, `lands.js` ice, pyramid and jungle base): `node tools/bake/run.mjs <map>` makes its pictures.
It also needs a line in `WORLD` (`src/real.js`), a name in `MAPBN` and its small picture in `src/real/maps.webp` (3 by 2, in the order of `MAPBN`).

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
