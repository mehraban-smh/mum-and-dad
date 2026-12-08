# باغ یاد (Bagh-e Yad)

A Persian games app for Mum's iPhone. It has three games they can play
whenever they like, and your photo and voice appear throughout.

## The games

- **سودوکو (Sudoku)**: a new puzzle every time, in four levels. "Very easy" is a 6×6 grid to learn on. Wrong numbers turn red but there's no penalty. Finished rows, columns and boxes light up.
- **واژه‌چین (word game)**: Persian words from a wheel of letters, in the same style as Amirza. Tap letters one by one or slide a finger across them, and the letters fly into place. There are 21 levels on a map, ending with «خانواده».
- **جفت‌ها (memory pairs)**: matching card game with 12, 16 or 20 cards. It uses your family photos once you add them.

## What makes it feel alive

- **You "talk" during the game.** A small bubble with your photo drops in with short lines: praise after good moves, a gentle word after a mistake, and an offer of help if nothing is touched for 30 seconds.
- **Tapping your photo** on the home screen makes it wiggle, sends up hearts and shows a new message.
- **Stars.** Every finished game earns 1 to 3 stars (fewer mistakes and hints earn more). The total is shown on the home screen.
- **Daily goal.** One round of each game. The home screen shows the progress, and days played in a row are counted.
- **Records.** Best Sudoku time per level and fewest moves in memory pairs.
- **"Send it to me".** After every game, and from the home screen, a button opens the phone's share menu with a ready-made message, so they can send you the result through any messenger.
- **Special days.** A greeting appears on Yalda night and during Nowruz.

There are three players: **مامان**, **بابا** and **با هم** (together). Each keeps its own progress.

## Adding your photo, voice and messages

Everything is set in one file, [js/config.js](js/config.js).

1. **Your photo**: save it as `media/photos/me.jpg` (a square face photo looks best).
2. **Voice notes**: record them in the iPhone *Voice Memos* app and share them to
   yourself as `.m4a` files. Put them in `media/voice/` with simple names
   such as `hello-mom-1.m4a`, then list them in `config.js`:
   ```js
   greetings: { ..., voice: { mom: ['media/voice/hello-mom-1.m4a'], dad: [...], both: [...] } },
   praise:    { ..., voice: { mom: ['media/voice/bravo-mom-1.m4a'], ... } },
   ```
   Greetings play from a button on the home screen. Praise plays by itself after each finished game.
3. **Family photos** for the memory game: put up to 10 in `media/family/`
   and list them in `familyPhotos`.
4. **What you say**: the home messages (`greetings`), the win messages (`praise`) and
   the short lines during a game (`buddy`) are all plain text in the same file.

After changing anything, raise the number in `sw.js` (`bagh-yad-v2` → `bagh-yad-v3`)
so Mum's phone picks up the new version.

## Putting it on Mum's iPhone

The app is a set of plain files with no server code, hosted at an **https** address.

1. Open the address in **Safari** on her iPhone.
2. Tap the Share button (square with ↑) → **Add to Home Screen**.
3. From then on it opens from its own icon and **works without internet**.
   It only needs the internet again to pick up a new version.

## Trying it on a computer

From this folder, run `python -m http.server 8123` and open http://localhost:8123.
Add `?sw` to the address to test offline mode.

## Fonts

[Vazirmatn](https://github.com/rastikerdar/vazirmatn) and
[Lalezar](https://github.com/google/fonts/tree/main/ofl/lalezar), both under the SIL Open Font License.
