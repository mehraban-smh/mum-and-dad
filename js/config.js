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

  // Shown (and played) after a walk or a stretching routine.
  fitPraise: {
    text: {
      one: [
        'آفرین {name}! بدنت ازت تشکر می‌کنه 💪',
        'عالی بود {name}! همین‌طور ادامه بده.',
        'باریکلا {name}! خیلی خوشحالم که ورزش کردی.',
        'دمت گرم {name}! همیشه سلامت باشی.',
      ],
      both: [
        'آفرین {name}! بدنتون ازتون تشکر می‌کنه 💪',
        'عالی بود! همین‌طور ادامه بدید.',
        'باریکلا! خیلی خوشحالم که ورزش کردید.',
        'دمتون گرم! همیشه سلامت باشید.',
      ],
    },
    voice: { mom: [], dad: [], both: [] },
  },

  // Shown (and played, if you add a voice note) at the end of a breathing or
  // relaxing session in the sleep section.
  goodnight: {
    text: {
      one: [
        'شب بخیر {name}. خوب بخوابی 🌙',
        'شبت آروم {name}. فردا باهات حرف می‌زنم.',
        'خواب‌های خوب ببینی {name} 💙',
        'شب بخیر {name}. دوستت دارم.',
      ],
      both: [
        'شب بخیر {name}. خوب بخوابید 🌙',
        'شبتون آروم. فردا باهاتون حرف می‌زنم.',
        'خواب‌های خوب ببینید 💙',
        'شب بخیر {name}. دوستتون دارم.',
      ],
    },
    voice: { mom: [], dad: [], both: [] },
  },

  // Short things "you" say DURING a game, in a small bubble with your photo.
  // "one" is for Mum or Dad alone; "both" (optional) is for playing together.
  buddy: {
    start: {
      one: ['بزن بریم {name}! 💪', 'من کنارتم؛ شروع کن!', 'آماده‌ای؟ بریم!'],
      both: ['بزنید بریم! 💪', 'من کنارتونم؛ شروع کنید!', 'آماده‌اید؟ بریم!'],
    },
    good: { one: ['آفرین! 👏', 'درسته!', 'عالیه!', 'همینه! 👌', 'ای‌ول!', 'باریکلا!'] },
    great: {
      one: ['چه تند و تیز! 🔥', 'ماشالله، پشت سر هم!', 'دست مریزاد {name}!', 'کی جلودارته؟ 😄'],
      both: ['چه تند و تیز! 🔥', 'ماشالله، پشت سر هم!', 'دست مریزاد!', 'کی جلودارتونه؟ 😄'],
    },
    oops: {
      one: ['اشکال نداره، دوباره امتحان کن 🙂', 'نزدیک بود! یه بار دیگه', 'عجله نکن، وقت زیاده'],
      both: ['اشکال نداره، دوباره امتحان کنید 🙂', 'نزدیک بود! یه بار دیگه', 'عجله نکنید، وقت زیاده'],
    },
    stuck: {
      one: ['گیر کردی؟ دکمه‌ی راهنما رو بزن 💡', 'یه نفس عمیق بکش… پیداش می‌کنی', 'کمک می‌خوای؟ راهنما اون پایینه 💡'],
      both: ['گیر کردید؟ دکمه‌ی راهنما رو بزنید 💡', 'با هم فکر کنید… پیداش می‌کنید', 'کمک می‌خواید؟ راهنما اون پایینه 💡'],
    },
    almost: {
      one: ['چیزی نمونده! 🎯', 'داری تمومش می‌کنی!', 'آخراشه، ادامه بده!'],
      both: ['چیزی نمونده! 🎯', 'دارید تمومش می‌کنید!', 'آخراشه، ادامه بدید!'],
    },
    unit: { one: ['یه بخش کامل شد! ✨', 'این هم از این! ✨', 'یه تیکه‌ی دیگه هم تموم شد 👌'] },
    bonus: {
      one: ['این کلمه رو هم بلد بودی؟ آفرین! 👏', 'به‌به، یه کلمه‌ی اضافه!'],
      both: ['این کلمه رو هم بلد بودید؟ آفرین! 👏', 'به‌به، یه کلمه‌ی اضافه!'],
    },
    // During a stretching routine, and when a walk starts
    move: {
      one: ['عالیه! 💪', 'آروم و راحت، عجله نکن', 'نفس کشیدن یادت نره 😊', 'خیلی خوبه، ادامه بده!'],
      both: ['عالیه! 💪', 'آروم و راحت، عجله نکنید', 'نفس کشیدن یادتون نره 😊', 'خیلی خوبه، ادامه بدید!'],
    },
    walk: {
      one: ['خوش بگذره! مواظب خودت باش 🚶', 'هوای تازه نوش جان! 🌿'],
      both: ['خوش بگذره! مواظب خودتون باشید 🚶', 'هوای تازه نوش جان! 🌿'],
    },
    // After they answer "how did you sleep last night?" in the sleep section.
    sleptWell: {
      one: ['چه خوب! خیالم راحت شد 😊', 'عالیه {name}! همیشه خوب بخوابی.'],
      both: ['چه خوب! خیالم راحت شد 😊', 'عالیه! همیشه خوب بخوابید.'],
    },
    sleptBad: {
      one: ['ای بابا… امشب قبل از خواب چند نفس آرام بکش 🌙', 'امشب با هم آرام می‌شیم {name} 💙'],
      both: ['ای بابا… امشب قبل از خواب چند نفس آرام بکشید 🌙', 'امشب با هم آرام می‌شیم 💙'],
    },
    photo: {
      one: ['جانم {name}؟ 😊', 'منم دلم برات تنگ شده ❤️', 'از دور می‌بوسمت 😘', 'قربونت برم {name}!'],
      both: ['جانم؟ 😊', 'منم دلم براتون تنگ شده ❤️', 'از دور می‌بوسمتون 😘', 'قربونتون برم!'],
    },
  },

  // Exercise: minutes of walking to aim for each day (they can change it in the
  // app), and minutes of movement to aim for each week.
  fit: { walkGoal: 20, weekGoal: 150 },

  // Family photos for the memory game, e.g. 'media/family/01.jpg'.
  // Up to 10 are used; if there are fewer, pictures fill the rest.
  familyPhotos: [],
};
