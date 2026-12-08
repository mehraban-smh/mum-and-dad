# باغ یاد (Bagh-e Yad) — version 1

A Persian brain-games app for Mum's iPhone. It has three games they can play
whenever they like, and your photo and voice appear throughout.

- **سودوکو (Sudoku)**: a new puzzle every time, in four levels. "Very easy" is a 6×6 grid to learn on. Wrong numbers turn red but there's no penalty, and there's a hint button.
- **واژه‌چین (word game)**: Persian words from a wheel of letters, in the same style as Amirza. Tap letters one by one or slide a finger across them. There are 21 levels, ending with «خانواده».
- **جفت‌ها (memory pairs)**: matching card game with 12, 16 or 20 cards. It uses your family photos once you add them.

Every finished game shows your photo and a message from you (plus a voice note
if you've recorded one), and plants a flower in that person's garden on the
home screen. There are three players: **مامان**, **بابا** and **با هم**
(together). Each keeps its own progress.

## Adding your photo and voice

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
   Record several of each (5–10 is plenty) so they don't hear the same one every time.
3. **Family photos** for the memory game: put up to 10 in `media/family/`
   and list them in `familyPhotos`.
4. You can also change the written messages and what you call them (`call`) in the same file.

After changing anything, raise the number in `sw.js` (`bagh-yad-v1` → `bagh-yad-v2`)
so Mum's phone picks up the new version.

## Putting it on Mum's iPhone

The app is a set of plain files with no server code. It needs to be hosted on any
**https** address that Mum's phone can reach from Iran. Then:

1. Open the address in **Safari** on her iPhone.
2. Tap the Share button (square with ↑) → **Add to Home Screen**.
3. From then on it opens from its own icon and **works without internet**.
   It only needs the internet again to pick up new photos and voice notes.

## Trying it on a computer

From this folder, run `python -m http.server 8123` and open http://localhost:8123.
Add `?sw` to the address to test offline mode.
