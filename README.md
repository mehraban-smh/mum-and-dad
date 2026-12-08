# باغ یاد (Bagh-e Yad)

A Persian app for Mum's iPhone. It has three games they can play whenever
they like, an exercise section (walking, stretching, strength and cardio), a
section for winding down before sleep, and your photo and voice throughout.

## The games

- **سودوکو (Sudoku)**: a new puzzle every time, in four levels. "Very easy" is a 6×6 grid to learn on. Wrong numbers turn red but there's no penalty. Finished rows, columns and boxes light up.
- **واژه‌چین (word game)**: Persian words from a wheel of letters, in the same style as Amirza. Tap letters one by one or slide a finger across them, and the letters fly into place. The first 21 levels are written by hand; more than 1,500 more are generated from a word list (see "More word levels" below). The map shows one chapter of 20 levels at a time, and chapters open as the earlier ones are finished.
- **جفت‌ها (memory pairs)**: matching card game with 12, 16 or 20 cards. It uses your family photos once you add them.

## Exercise (ورزش)

- **Walking.** They can start a timer before going out (it keeps counting with the phone locked), or tap "I already walked" and choose how many minutes. They can also type in the steps the phone counted.
- **Routines in three kinds, eleven levels**, chosen with the tabs «نرمش», «قدرتی» and «هوازی»:
  - *Stretching* (4 levels, 6 to 11 minutes): seated on a chair, standing with a chair for support, balance, and a floor routine on a mat.
  - *Strength with body weight* (4 levels, 6 to about 27 minutes): squats, lunges, push-ups (wall, bench, knees, full), chair dips, plank, wall sit, bridge and more. The harder levels repeat the main part for 2 or 3 rounds with a rest between moves.
  - *Cardio* (3 levels, 7 to 18 minutes): marching, side steps, jumping jacks (with a no-jump version), high knees, punches.
  - Each routine has a warm-up, the main part and a cool-down. Every move is shown by an animated figure of Mike with a countdown. For one-sided moves the picture turns over halfway and asks them to change sides.
- **All moves**: a library screen shows every move (more than 50) so they can look at one before trying it.
- **Progress.** Minutes today, this week's total against 150 minutes, and an estimate of steps and calories. Steps are estimated at 100 per minute of walking unless they type the real number.
- **Reminders.** The home screen asks every day whether they have walked. A "daily reminder" button adds a repeating alarm to the phone's calendar at 8 or 10 in the morning, or 5 or 7 in the evening.
- The figure is drawn by the app itself ([js/moves.js](js/moves.js)) around one small picture of Mike's head (`media/mike/head.webp`), so there are no video files and it works offline. The routines are listed at the top of [js/fit.js](js/fit.js).

## Sleep (خواب آرام)

- **Calm breathing** in three patterns (4–6, 4–7–8 and box breathing) for 2, 3 or 5 minutes. A circle grows and shrinks with the breath, with a soft breath sound that can be turned off. The screen stays on during the session.
- **Muscle relaxation**: tense and release eight parts of the body from feet to face, about 3 minutes.
- **A gentle stretch before bed**: seven slow moves, about 5 minutes.
- **Good-night screen** with a short message from you after each session (`goodnight` in `config.js`; it can also play a voice note).
- **"How did you sleep?"**: one tap each morning, kept for the last seven nights.
- **Sleep habits**: eight short tips, and a bedtime reminder for the phone's calendar at 9:30, 10, 10:30 or 11 at night.
- Late in the evening the home screen offers the sleep section instead of asking about the walk.

The app cannot read the iPhone's Health data (step counter); only installed App Store apps can.
It also cannot send notifications by itself, which is why the reminder goes through the calendar.

## What makes it feel alive

- **You "talk" during the game.** A small bubble with your photo drops in with short lines: praise after good moves, a gentle word after a mistake, and an offer of help if nothing is touched for 30 seconds.
- **Tapping your photo** on the home screen makes it wiggle, sends up hearts and shows a new message.
- **Stars.** Every finished game earns 1 to 3 stars (fewer mistakes and hints earn more). The total is shown on the home screen.
- **Daily goal.** One round of each game, and some exercise. The home screen shows the progress, and days played in a row are counted.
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
   `fitPraise` works the same way for after a walk or a routine, and `goodnight` for the
   good-night screen in the sleep section.
3. **Family photos** for the memory game: put up to 10 in `media/family/`
   and list them in `familyPhotos`.
4. **What you say**: the home messages (`greetings`), the win messages (`praise` and `fitPraise`) and
   the short lines during a game or a routine (`buddy`) are all plain text in the same file.
5. **Exercise goals**: `fit` sets the starting daily walking goal and the weekly goal in minutes.

After changing anything, raise the number in `sw.js` (`bagh-yad-v4` → `bagh-yad-v5`)
so Mum's phone picks up the new version.

## More word levels

The generated levels live in [js/word-levels.js](js/word-levels.js). They are built from the word list
[tools/lexicon-fa.txt](tools/lexicon-fa.txt) (one word per line with how common it is), so to add or
remove words, edit that list and run:

```
node tools/make-word-levels.js
node tools/check-word-levels.js
```

Players' progress is stored by level number, and a rebuild changes the order of the generated
levels. Stars are kept, but a number they have finished may then show a different puzzle, so
rebuild rarely once your parents have started on the generated levels.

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
