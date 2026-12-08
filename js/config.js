/*
 * ─────────────────────────────────────────────────────────────
 *  YOUR SETTINGS — this is the only file you need to edit.
 * ─────────────────────────────────────────────────────────────
 *  • Put your photo at   media/photos/me.jpg
 *  • Put voice notes in  media/voice/   (iPhone Voice Memos .m4a files work)
 *  • Put family photos in media/family/ (used as cards in the memory game)
 *  Then list the files below. Anything you leave empty simply falls back
 *  to text, so the app always works.
 */
window.APP_CONFIG = {
  appName: 'باغ یاد',

  // Signature shown under your messages
  from: 'از لندن، با عشق ❤️',

  // Your photo (shown on the home screen and after every game)
  childPhoto: 'media/photos/me.jpg',

  // Who plays. "call" is how you address them in messages.
  profiles: {
    mom:  { label: 'مامان', call: 'مامان جان', emoji: '🌷' },
    dad:  { label: 'بابا',  call: 'بابا جان',  emoji: '🌳' },
    both: { label: 'با هم', call: 'مامان و بابا جان', emoji: '💞' },
  },

  // Home-screen messages. {name} is replaced with the "call" above.
  // "one" is for Mum or Dad alone (singular), "both" for playing together (plural).
  greetings: {
    text: {
      one: [
        'امروز چطوری؟ دلم برات یه ذره شده.',
        'یه بازی کوچولو با من می‌کنی؟',
        'از اینجا تا اونجا راه زیاده، ولی دلم همیشه پیش توئه.',
        'امیدوارم امروز روز قشنگی داشته باشی.',
        'هر بار که بازی می‌کنی، انگار کنارتم.',
        'یادت نره یه لیوان آب بخوری و یه کم قدم بزنی!',
      ],
      both: [
        'امروز چطورید؟ دلم براتون یه ذره شده.',
        'با هم بازی کنید و یه کم هم به من فکر کنید!',
        'از اینجا تا اونجا راه زیاده، ولی دلم همیشه پیش شماست.',
        'امیدوارم امروز روز قشنگی داشته باشید.',
        'شما دو تا بهترین تیم دنیا هستید.',
      ],
    },
    // Voice files, e.g. 'media/voice/hello-mom-1.m4a'
    voice: { mom: [], dad: [], both: [] },
  },

  // Shown (and played) after every finished game.
  praise: {
    text: {
      one: [
        'آفرین {name}! خیلی بهت افتخار می‌کنم.',
        'عالی بود {name}! ذهنت مثل همیشه تیزه.',
        'باریکلا {name}! یکی دیگه بازی کنیم؟',
        'دمت گرم {name}! خیلی خوب بود.',
        'ماشالله {name}! از من هم بهتر بازی می‌کنی.',
      ],
      both: [
        'آفرین {name}! خیلی بهتون افتخار می‌کنم.',
        'عالی بود {name}! با هم معرکه‌اید.',
        'باریکلا! یکی دیگه بازی کنیم؟',
        'دمتون گرم {name}! خیلی خوب بود.',
      ],
    },
    voice: { mom: [], dad: [], both: [] },
  },

  // Family photos for the memory game, e.g. 'media/family/01.jpg'.
  // Up to 10 are used; if there are fewer, pictures fill the rest.
  familyPhotos: [],
};
