# دوپامین (Dopamine)

A Persian app for Mum's iPhone and Dad's Android phone: brain games, English,
Persian reading and writing, exercise and sleep, with your photo and voice
throughout. The name is a pun: **دوپا** (two feet) + **مین**, which is why the
mascot is a brain running on two legs.

It is a set of plain files (HTML, CSS, JavaScript) with no server code and no
build step. Once opened it works without internet.

## What is in it

### Games and thinking (بازی و فکر)

- **واژه‌ی روز (word of the day)**: guess the day's five-letter Persian word in six tries. The word is the same for everyone, so results can be compared. Words come from [js/guess-words.js](js/guess-words.js).
- **زمین بازی (playground)**: six quick games of about a minute each for speed, attention, memory and mental arithmetic, each with its own record ([js/arcade.js](js/arcade.js)).
- **واژه‌چین (word wheel)**: Persian words from a wheel of letters. 21 levels written by hand and more than 1,500 generated from a word list. Extra real words that are not on the board fill a jar; five of them pay one free hint.
- **بلوک‌چین (block puzzle)**: drag pieces onto an 8×8 board; a full row or column bursts, and bursting again and again builds a combo that multiplies the points. A tap turns a piece (a limited number of turns; clearing two lines at once earns one). «آزاد» goes on until nothing fits; «چالش امروز» gives everyone the same thirty pieces once a day ([js/blocks.js](js/blocks.js)).
- **سودوکو (Sudoku)**: a new puzzle every time, in five levels from a 6×6 learner grid to "very hard". Pencil notes (✏️ یادداشت) for the harder boards. **سودوکوی روز** is one puzzle a day, made from the date, so it is the same on every phone.

### Learning (یادگیری)

- **انگلیسی (English)**: everyday words and phrases in 24 units (greetings, family, food, doctor, airport, and so on), with the meaning, the sound written in Persian letters, a spoken example and short exercises. There is also an alphabet refresher. The phone's own English voice reads the words; if a phone has no English voice, the section still works without sound. Content is in [js/english-data.js](js/english-data.js).
- **فارسی (Persian reading and writing)**: 40 lessons, one letter or sound each, in the order of the first-grade primer (numbers are lesson 5). Every word and sentence uses only letters already taught. A lesson shows the letter and its shapes, then mixes finger tracing (checked against the letter), finding the letter, picture and word matching, building words from letter tiles, and reading short sentences. There is a review round for missed items and a free writing pad ([js/farsi.js](js/farsi.js), lessons in [js/farsi-data.js](js/farsi-data.js)).
  - **Sound.** The lessons speak only if the phone has a Persian voice, or once recordings are added (`window.FA_CLIPS`, a map from clip id to file). Without sound the listening exercises are left out and the lessons run on pictures. [tools/farsi-recording-script.txt](tools/farsi-recording-script.txt) lists the 519 lines to record, in 46 short recordings; the tool that cuts the recordings into clips is not written yet.

### Body (بدن)

- **ورزش (exercise)**
  - *Walking.* Start a walk before going out; the clock keeps counting with the phone locked. While the app stays open on screen it also counts steps with the phone's motion sensor (on an iPhone it asks for permission the first time). They can also tap "I already walked" and pick the minutes.
  - *Steps.* A ring shows today's steps against a goal of 4, 6, 8 or 10 thousand. The most reliable number is the one the phone's own Health app counted, typed in with «ثبت قدم‌ها».
  - *Routines* in three kinds and eleven levels (stretching, body-weight strength, cardio), plus a calm stretch before bed. A library shows all the moves (more than 50).
  - *The workout player.* Every routine plays as a follow-along to music. The app makes its own music (four styles: power, cardio, chill, night) at the routine's tempo; tiles with the cue for each rep («پایین», «بالا», «راست», «نگه‌دار ۵») slide down a neon lane and land exactly on the beat, and Mike does the move in time with them. The routine is cut into levels that rise to a last "boss" move («غولِ آخر»), then a cool-down. Reps are counted against a total, the turtle and rabbit buttons change the tempo, and at the end it asks how it felt (too easy raises the tempo next time, too hard lowers it). Code: [js/beat.js](js/beat.js) (clock and music), [js/workout.js](js/workout.js) (choreography and stage), [css/workout.css](css/workout.css).
  - *Mike and his muscles.* For the workouts Mike has his own body, drawn in code in [js/moves.js](js/moves.js): an athletic build with bare skin and a pair of shorts, every large muscle drawn as a shape under the skin. The muscles a move works light up red (blue in a cool-down), glow through the shorts where they sit under them, pulse with each rep, and are named on screen («جلوی ران», «باسن», «شکم» ...). Which muscles belong to which move is the `MUS` table in that file.
  - *What it cannot do.* A web page cannot see the person, so the app shows the move and keeps the beat; it does not check that the move was done. Reps are counted from the routine, not from the body.
  - *Tracking.* «📊 آمار» shows totals, the last eight weeks against the weekly goal, the last seven days of steps, a five-week calendar and twelve badges to earn.
  - *Reminders.* A button adds a repeating alarm to the phone's calendar.
- **خواب آرام (sleep)**: calm breathing in three patterns, muscle relaxation, a gentle stretch before bed, a good-night screen with your message, "how did you sleep?" each morning, and a bedtime reminder.

What a web app cannot do: read the iPhone's Health data, count steps while it
is closed, or send notifications by itself. That is why steps are typed in or
counted during a walk with the app open, and why reminders go through the
calendar. A fully automatic step counter needs an App Store app.

## What makes it feel alive

- **دوز امروز (today's dose).** Four capsules on the home screen. There are five kinds of activity (mind games, word games, English, Persian, exercise); any four fill the dose. Days in a row are counted.
- **Stars and records.** Every finished game earns 1 to 3 stars. Records are kept per game.
- **You "talk" during the game.** A small bubble drops in with short lines: praise after good moves, a gentle word after a mistake, and an offer of help if nothing is touched for a while. It shows your photo once you add it, and the mascot until then.
- **"Send it to me".** After every game, and from the home screen, a button opens the phone's share menu with a ready-made message.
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
3. **What you say**: the home messages (`greetings`), the win messages (`praise` and `fitPraise`) and
   the short lines during a game or a routine (`buddy`) are all plain text in the same file.
4. **Exercise goals**: `fit` sets the starting daily walking goal and the weekly goal in minutes.

After changing anything, raise the number in `sw.js` (`dopamine-v5` → `dopamine-v6`)
so the phones pick up the new version. A new file must also be added to the list in `sw.js`,
or it will not work offline.

## Rebuilding the generated content

Two files are made by scripts in [tools/](tools/). Run them with Node from this folder.

| File | Made by | From |
| --- | --- | --- |
| [js/word-levels.js](js/word-levels.js) | `node tools/make-word-levels.js`, then `node tools/check-word-levels.js` | [tools/lexicon-fa.txt](tools/lexicon-fa.txt) |
| [js/guess-words.js](js/guess-words.js) | `node tools/make-guess-words.js` | [tools/lexicon-fa.txt](tools/lexicon-fa.txt) |

Players' progress is stored by level number, and a rebuild changes the order of the generated
levels. Stars are kept, but a number they have finished may then show a different puzzle, so
rebuild rarely once your parents have started on the generated levels.

Saved progress on the phones uses keys that start with `bagh:` (the app's first name).
That is on purpose: renaming them would wipe everyone's progress.

## Putting it on a phone

The app is hosted at an **https** address.

- **iPhone**: open the address in **Safari**, tap the Share button (square with ↑), then **Add to Home Screen**.
- **Android**: open the address in **Chrome**, tap the ⋮ menu, then **Add to Home screen** (or **Install app**).

From then on it opens from its own icon and works without internet. It only needs the
internet again to pick up a new version.

## Trying it on a computer

From this folder, run `python -m http.server 8123` and open http://localhost:8123.
Add `?sw` to the address to test offline mode.

## Fonts

[Vazirmatn](https://github.com/rastikerdar/vazirmatn) and
[Lalezar](https://github.com/google/fonts/tree/main/ofl/lalezar), both under the SIL Open Font License.
