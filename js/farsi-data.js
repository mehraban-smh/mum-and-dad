/* خواندن و نوشتن — the lessons.
 * One letter or sound per lesson, in the order of the Iranian first-grade / adult literacy
 * primer. Every word and sentence of a lesson uses only what was taught up to that lesson
 * (tools: a Node check enforces it). Short vowels are written, as in the primer.
 *   w: [word, picture, flags]   flags.h = the last «ه» is the consonant h (ماه), not the vowel e (نامه)
 *   s: [sentence, the picture that fits it]
 * The file sets window.FA_LESSONS (an array, with a few helpers attached to it). */
(function () {
  'use strict';
  const J = '\u200D';            // zero-width joiner: forces the joined shape of a letter
  const T = '\u0640';            // tatweel: carries a vowel mark on its own (ـَ)
  const NJ = '\u200C';           // zero-width non-joiner (می‌کند)
  const NOJOIN = 'اآدذرزژو';     // these letters never join to the letter after them
  const MARKS = /[\u064B-\u0652\u0670]/;

  // id, glyph on the map, name, sound (said in the recording), extra fields
  const RAW = [
    { id: 'aa', ch: 'آ ا', name: 'اَلِف', sound: 'آ', chars: 'آا', hit: { chars: 'آا' },
      forms: ['آ', 'ا', J + 'ا'], write: ['آ', 'ا'],
      w: [], s: [] },
    { id: 'b', ch: 'ب', name: 'بِ',
      w: [['آب', '💧'], ['بابا', '👨']], s: [] },
    { id: 'a', ch: 'اَ', sound: 'اَ', chars: '\u064E', hit: { mark: '\u064E' },
      forms: ['اَ', T + '\u064E'], write: ['اَ', T + '\u064E'],
      w: [], s: [] },
    { id: 'd', ch: 'د', name: 'دال',
      w: [['باد', '🌬️'], ['بَد', '👎'], ['داد', '📢']], s: [] },
    { id: 'num', kind: 'num', ch: '۱۲۳', chars: '۰۱۲۳۴۵۶۷۸۹',
      digits: [['۰', 'صِفر'], ['۱', 'یِک'], ['۲', 'دو'], ['۳', 'سِه'], ['۴', 'چَهار'],
        ['۵', 'پَنج'], ['۶', 'شِش'], ['۷', 'هَفت'], ['۸', 'هَشت'], ['۹', 'نُه']],
      left: '۲۳۶۷' },
    { id: 'm', ch: 'م', name: 'میم',
      w: [['بادام', '🌰'], ['آدَم', '👤'], ['دَما', '🌡️']], s: [] },
    { id: 's', ch: 'س', name: 'سین',
      w: [['اَسب', '🐴'], ['سَبَد', '🛒'], ['سَم', '☠️'], ['آس', '🃏']], s: [] },
    { id: 'u', ch: 'او', sound: 'او', chars: 'و', hit: { chars: 'و' },
      forms: ['او', 'و', J + 'و'], write: ['و', 'او'],
      w: [['بو', '👃'], ['مو', '💇'], ['دود', '💨'], ['سود', '💰'], ['بوس', '😘']], s: [] },
    { id: 't', ch: 'ت', name: 'تِ',
      w: [['دَست', '✋'], ['دوست', '🤝'], ['توت', '🍓'], ['تَب', '🤒'], ['ماست', '🥛'], ['تاس', '🎲']],
      s: [['بابا آمَد.', '👨'], ['بابا آب داد.', '💧'], ['او با ما دوست اَست.', '🤝']] },
    { id: 'r', ch: 'ر', name: 'رِ',
      w: [['اَبر', '☁️'], ['دَر', '🚪'], ['مادَر', '👩'], ['مار', '🐍'], ['دارو', '💊'], ['دَرس', '📖'], ['رود', '🏞️'], ['تور', '🥅']],
      s: [['مادَر آمَد.', '👩'], ['مادَر دارو داد.', '💊'], ['مار دَر آب بود.', '🐍']] },
    { id: 'n', ch: 'ن', name: 'نون',
      w: [['نان', '🍞'], ['باران', '🌧️'], ['بَدَن', '💪'], ['دامَن', '👗'], ['دَندان', '😁'], ['مَن', '🙋'], ['بَندَر', '⚓']],
      s: [['بابا نان داد.', '🍞'], ['باران آمَد.', '🌧️'], ['مادَر دامَن دارَد.', '👗']] },
    { id: 'i', ch: 'ای', sound: 'ای', chars: 'ی', hit: { chars: 'ی' },
      forms: ['ای' + J, J + 'ی' + J, J + 'ی', 'ای'], write: ['ی', 'ی' + J],
      w: [['سیب', '🍎'], ['ایران', '🇮🇷'], ['بَستَنی', '🍦'], ['آبی', '🔵'], ['تیر', '🏹'], ['دوربین', '📷'], ['بیمار', '😷']],
      s: [['مَن سیب دارَم.', '🍎'], ['او بیمار اَست.', '😷'], ['اَمین بَستَنی دارَد.', '🍦']] },
    { id: 'z', ch: 'ز', name: 'زِ',
      w: [['بازی', '🎮'], ['سَبز', '💚'], ['زَرد', '💛'], ['زَبان', '👅'], ['زَمین', '🌍'], ['تَمیز', '✨'], ['تَرازو', '⚖️']],
      s: [['زَمین سَبز اَست.', '🌍'], ['مَن بازی را دوست دارَم.', '🎮'], ['میز تَمیز اَست.', '✨']] },
    { id: 'e', ch: 'اِ', sound: 'اِ', chars: '\u0650ه', hit: { mark: '\u0650', finalE: true },
      forms: ['اِ', T + '\u0650', J + 'ه', 'ه'], write: ['اِ', J + 'ه', 'ه'],
      w: [['نامه', '✉️'], ['سِتاره', '⭐'], ['مَدرِسه', '🏫'], ['مِداد', '✏️'], ['دانه', '🌱'], ['آسِمان', '🌌'], ['زِمِستان', '⛄'], ['تابِستان', '🏖️']],
      s: [['مَن نامه دارَم.', '✉️'], ['آسِمان سِتاره دارَد.', '⭐'], ['اِمروز مَدرِسه باز اَست.', '🏫']] },
    { id: 'sh', ch: 'ش', name: 'شین',
      w: [['شَب', '🌃'], ['آش', '🍲'], ['شیر', '🦁'], ['آتَش', '🔥'], ['ماشین', '🚗'], ['موش', '🐭'], ['شاد', '😀'], ['شِنا', '🏊']],
      s: [['شَب آمَد.', '🌃'], ['بابا ماشین دارَد.', '🚗'], ['مادَر آش داد.', '🍲']] },
    { id: 'y', ch: 'ی', name: 'یِ', chars: '', hit: { chars: 'ی' },
      write: ['ی' + J, J + 'ی' + J],
      w: [['دَریا', '🌊'], ['سایه', '👥'], ['دایِره', '⭕'], ['بیابان', '🏜️'], ['یادداشت', '📝'], ['رایانه', '💻'], ['نَمایِش', '🎭']],
      s: [['دَریا آبی اَست.', '🌊'], ['مَن رایانه دارَم.', '💻'], ['بابا دَر بیمارِستان اَست.', '🏥']] },
    { id: 'o', ch: 'اُ', sound: 'اُ', chars: '\u064F', hit: { mark: '\u064F' },
      forms: ['اُ', T + '\u064F'], write: ['اُ', T + '\u064F'],
      w: [['بُز', '🐐'], ['شُتُر', '🐫'], ['اُتوبوس', '🚌'], ['مُشت', '👊'], ['دُرُست', '✅'], ['سُرود', '🎶'], ['اُستاد', '🎓']],
      s: [['شُتُر دَر بیابان اَست.', '🐫'], ['مَن با اُتوبوس آمَدَم.', '🚌'], ['اُستاد دَرس داد.', '🎓']] },
    { id: 'k', ch: 'ک', name: 'کاف',
      w: [['کِتاب', '📕'], ['کَبوتَر', '🕊️'], ['کودَک', '👶'], ['کَشتی', '🚢'], ['کیک', '🎂'], ['اُردَک', '🦆'], ['کَباب', '🍢'], ['اَشک', '😢']],
      s: [['کودَک کِتاب دارَد.', '📕'], ['کَبوتَر دَر آسِمان اَست.', '🕊️'], ['مادَر کیک دُرُست کَرد.', '🎂']] },
    { id: 'v', ch: 'و', name: 'واو', chars: '', hit: { chars: 'و' },
      write: ['و', J + 'و'],
      w: [['وَرزِش', '🏃'], ['میوه', '🍌🍒🍐'], ['آواز', '🎤'], ['سَوار', '🏇'], ['کِشوَر', '🗺️'], ['وان', '🛁'], ['واکسَن', '💉'], ['دیو', '👹']],
      s: [['مَن وَرزِش را دوست دارَم.', '🏃'], ['مادَر میوه آوَرد.', '🍌🍒🍐'], ['ایران کِشوَرِ ما اَست.', '🗺️']] },
    { id: 'p', ch: 'پ', name: 'پِ',
      w: [['پا', '👣'], ['توپ', '⚽'], ['پَنیر', '🧀'], ['پِسَر', '👦'], ['پَرَنده', '🐦'], ['پاییز', '🍂'], ['پَروانه', '🦋'], ['پیتزا', '🍕']],
      s: [['پِسَر با توپ بازی کَرد.', '⚽'], ['پِدَر نان و پَنیر آوَرد.', '🧀'], ['پَرَنده دَر آسِمان پَرید.', '🐦']] },
    { id: 'g', ch: 'گ', name: 'گاف',
      w: [['گاو', '🐮'], ['سَگ', '🐶'], ['گُربه', '🐱'], ['بَرگ', '🍃'], ['گُرگ', '🐺'], ['اَنگور', '🍇'], ['زَنگ', '🔔'], ['گیتار', '🎸']],
      s: [['مَن اَنگور دوست دارَم.', '🍇'], ['گُرگ اَز سَگ تَرسید.', '🐺'], ['زَنگِ مَدرِسه را زَدَند.', '🔔']] },
    { id: 'f', ch: 'ف', name: 'فِ',
      w: [['بَرف', '❄️'], ['کیف', '👜'], ['کَفش', '👟'], ['دَفتَر', '📓'], ['آفتاب', '☀️'], ['بَنَفش', '💜'], ['گوسفَند', '🐑'], ['فِرِشته', '👼']],
      s: [['بَرف سِفید اَست.', '❄️'], ['مَن کیف و دَفتَر دارَم.', '👜'], ['اِمروز آفتابی اَست.', '☀️']] },
    { id: 'kh', ch: 'خ', name: 'خِ', from: 'left',
      w: [['خانه', '🏠'], ['دِرَخت', '🌳'], ['خَرس', '🐻'], ['خُروس', '🐓'], ['خیار', '🥒'], ['خَرگوش', '🐰'], ['دُختَر', '👧'], ['تَخت', '🛏️']],
      s: [['دُختَر دَر خانه اَست.', '🏠'], ['خَرس خَرگوش را دید.', '🐻'], ['خُروس روی دیوار اَست.', '🐓']] },
    { id: 'q', ch: 'ق', name: 'قاف',
      w: [['قاشُق', '🥄'], ['قایِق', '⛵'], ['بَرق', '⚡'], ['قِرمِز', '🔴'], ['آقا', '🤵'], ['بُشقاب', '🍽️'], ['قاب', '🖼️']],
      s: [['قاشُق کِنارِ بُشقاب اَست.', '🥄'], ['قایِق روی آب اَست.', '⛵'], ['بَرق رَفت.', '⚡']] },
    { id: 'l', ch: 'ل', name: 'لام',
      w: [['گُل', '🌹'], ['لَب', '👄'], ['لِباس', '👕'], ['فیل', '🐘'], ['پول', '💵'], ['سَلام', '👋'], ['کِلید', '🔑'], ['لیمو', '🍋']],
      s: [['مَن گُل را دوست دارَم.', '🌹'], ['فیل بُزُرگ اَست.', '🐘'], ['کِلید روی میز اَست.', '🔑']] },
    { id: 'j', ch: 'ج', name: 'جیم', from: 'left',
      w: [['جوجه', '🐥'], ['جَنگَل', '🌲🌲🌲'], ['تاج', '👑'], ['بُرج', '🗼'], ['جَشن', '🎉'], ['نارِنج', '🍊'], ['بِرِنج', '🍚'], ['جایِزه', '🏆']],
      s: [['جوجه اَز تُخم بیرون آمَد.', '🐥'], ['مَن جایِزه گِرِفتَم.', '🏆'], ['دَر جَنگَل دِرَخت زیاد اَست.', '🌲🌲🌲']] },
    { id: 'h', ch: 'ه', name: 'هِ', chars: '', hit: { chars: 'ه' },
      forms: ['ه' + J, J + 'ه' + J, J + 'ه', 'ه'], write: ['ه' + J, J + 'ه' + J],
      w: [['ماه', '🌙', { h: 1 }], ['ماهی', '🐟'], ['کوه', '⛰️', { h: 1 }], ['هِندِوانه', '🍉'], ['شَهر', '🏙️'], ['هَدیه', '🎁'], ['هَویج', '🥕'], ['هَواپِیما', '✈️']],
      s: [['ماهی دَر آب شِنا می' + NJ + 'کُنَد.', '🐟'], ['هَواپِیما دَر آسِمان اَست.', '✈️'], ['مَن هِندِوانه دوست دارَم.', '🍉']] },
    { id: 'ch', ch: 'چ', name: 'چِ', from: 'left',
      w: [['چای', '🍵'], ['چَشم', '👀'], ['چَتر', '☂️'], ['چاقو', '🔪'], ['چادُر', '⛺'], ['قارچ', '🍄'], ['چَکُش', '🔨'], ['مورچه', '🐜']],
      s: [['مَن چای دوست دارَم.', '🍵'], ['باران آمَد و مَن چَتر دارَم.', '☂️'], ['مورچه کوچَک اَست.', '🐜']] },
    { id: 'zh', ch: 'ژ', name: 'ژِ',
      w: [['ژاکَت', '🧥'], ['ژِله', '🍮'], ['اِژدِها', '🐉'], ['ژاپُن', '🗾'], ['آژیر', '🚨'], ['ماساژ', '💆'], ['دِژ', '🏰'], ['رُژ', '💄']],
      s: [['ژاکَتِ مَن گَرم اَست.', '🧥'], ['اِژدِها آتَش دارَد.', '🐉'], ['ژِله شیرین اَست.', '🍮']] },
    { id: 'khaa', ch: 'خوا', sound: 'خا', chars: '', hit: { seq: 'خوا' }, from: 'left',
      forms: ['خوا'], write: ['خوا'],
      w: [['خواب', '😴'], ['خواهَر', '👭'], ['خواهِش', '🙏'], ['اُستُخوان', '🍖']],
      s: [['کودَک خوابید.', '😴'], ['خواهَرِ مَن کِتاب می' + NJ + 'خوانَد.', '👭'], ['سَگ اُستُخوان دوست دارَد.', '🍖']] },
    { id: 'tashdid', ch: T + '\u0651', sound: 'تَشدید', chars: '\u0651', hit: { mark: '\u0651' },
      forms: [T + '\u0651'], write: [T + '\u0651'],
      w: [['بَنّا', '👷'], ['اَوَّل', '🥇'], ['نَقّاش', '🎨'], ['مَکّه', '🕋'], ['دُکّان', '🏪'], ['فَوّاره', '⛲']],
      s: [['بَنّا خانه می' + NJ + 'سازَد.', '👷'], ['نَقّاش دیوار را رَنگ کَرد.', '🎨'], ['مَن اَوَّل شُدَم.', '🥇']] },
    { id: 'sad', ch: 'ص', name: 'صاد',
      w: [['صَدا', '🗣️'], ['صَد', '💯'], ['صَدَف', '🐚'], ['صَندوق', '📦'], ['رَقص', '💃'], ['صَبر', '⏳'], ['صِفر', '0\uFE0F\u20E3']],
      s: [['صَدایِ پَرَنده قَشَنگ اَست.', '🐦'], ['مَن کِنارِ دَریا صَدَف دیدَم.', '🐚'], ['صَندوق پُر اَز کِتاب اَست.', '📦']] },
    { id: 'zal', ch: 'ذ', name: 'ذال',
      w: [['ذُرَّت', '🌽'], ['لَذیذ', '😋'], ['ذَرّه' + NJ + 'بین', '🔍'], ['ذَخیره', '💾'], ['اَذان', '🕌']],
      s: [['ذُرَّت لَذیذ اَست.', '🌽'], ['مَن با ذَرّه' + NJ + 'بین مورچه را دیدَم.', '🔍'], ['صَدایِ اَذان آمَد.', '🕌']] },
    { id: 'ain', ch: 'ع', name: 'عِین',
      w: [['عَسَل', '🍯'], ['ساعَت', '⏰'], ['عَینَک', '👓'], ['شَمع', '🕯️'], ['عَروس', '👰'], ['عَقرَب', '🦂'], ['عُقاب', '🦅'], ['مَزرَعه', '🚜']],
      s: [['عُقاب دَر آسِمان پَرواز می' + NJ + 'کُنَد.', '🦅'], ['ساعَت دَه اَست.', '⏰'], ['عَسَل شیرین اَست.', '🍯']] },
    { id: 'se', ch: 'ث', name: 'ثِ',
      w: [['مُثَلَّث', '🔺'], ['ثانیه', '⏱️'], ['اَثاث', '🛋️'], ['مُثبَت', '➕']],
      s: [['مُثَلَّث سِه گوشه دارَد.', '🔺'], ['یِک دَقیقه شَصت ثانیه اَست.', '⏱️'], ['اَثاثِ خانه نو اَست.', '🛋️']] },
    { id: 'hh', ch: 'ح', name: 'حِ', from: 'left',
      w: [['حَیوان', '🐾'], ['صُبح', '🌅'], ['حَلَزون', '🐌'], ['حَرف', '💬'], ['تِمساح', '🐊'], ['حَلقه', '💍'], ['روح', '👻'], ['حَشَره', '🐞']],
      s: [['صُبح بِخِیر!', '🌅'], ['حَلَزون آرام حَرَکَت می' + NJ + 'کُنَد.', '🐌'], ['تِمساح دَر آب اَست.', '🐊']] },
    { id: 'zad', ch: 'ض', name: 'ضاد',
      w: [['فَضا', '🚀'], ['ضَرب', '✖️'], ['اِمضا', '✒️'], ['ریاضی', '📐'], ['ضَربان', '💓']],
      s: [['مَن ریاضی را دوست دارَم.', '📐'], ['اینجا را اِمضا کُنید.', '✒️'], ['فَضا پُر اَز سِتاره اَست.', '🚀']] },
    { id: 'tt', ch: 'ط', name: 'طا',
      w: [['قَطار', '🚂'], ['طَبل', '🥁'], ['بَطری', '🍾'], ['طوفان', '🌪️'], ['شَیطان', '😈'], ['نُقطه', '⚫'], ['خَطَر', '⚠️'], ['حَیاط', '🏡']],
      s: [['قَطار اَز تونِل گُذَشت.', '🚂'], ['بَچّه' + NJ + 'ها دَر حَیاط بازی می' + NJ + 'کُنَند.', '🏡'], ['طوفان دِرَخت را شِکَست.', '🌪️']] },
    { id: 'gh', ch: 'غ', name: 'غِین',
      w: [['غَذا', '🍛'], ['مُرغ', '🐔'], ['قورباغه', '🐸'], ['چِراغ', '💡'], ['جُغد', '🦉'], ['کاغَذ', '📄'], ['دُروغ', '🤥'], ['داغ', '♨️']],
      s: [['غَذا داغ اَست.', '🍛'], ['قورباغه دَر آب پَرید.', '🐸'], ['جُغد شَب' + NJ + 'ها بیدار اَست.', '🦉']] },
    { id: 'zz', ch: 'ظ', name: 'ظا',
      w: [['ظَرف', '🥣'], ['ظُهر', '🕛'], ['نَظَر', '💭'], ['نِظامی', '💂'], ['حافِظه', '🧠'], ['تَنظیم', '🎚️']],
      s: [['ظُهر شُد.', '🕛'], ['ظَرف' + NJ + 'ها را شُستَم.', '🥣'], ['خُداحافِظ، تا فَردا!', '👋']] },
  ];
  // The letter whose joined shapes a vowel lesson shows.
  const BASE = { aa: 'ا', u: 'و', i: 'ی', e: 'ه' };

  // One short spoken sentence per kind of exercise (clip ids i-<key>).
  const INSTR = {
    meet: 'این حرف را ببینید و گوش کنید.',
    write: 'با انگشت، روی حرف بنویسید.',
    writew: 'با انگشت، روی کلمه بنویسید.',
    find: 'هر جا این حرف را دیدید، لمسش کنید.',
    hearl: 'گوش کنید و حرفِ درست را بزنید.',
    hearw: 'گوش کنید و کلمه' + NJ + 'ی درست را بزنید.',
    p2w: 'کلمه' + NJ + 'ی این عکس کدام است؟',
    w2p: 'عکسِ این کلمه کدام است؟',
    build: 'با این حرف' + NJ + 'ها، همین کلمه را بسازید.',
    sent: 'جمله را بخوانید و عکسش را پیدا کنید.',
    dict: 'گوش کنید و کلمه را بسازید.',
    dictp: 'کلمه' + NJ + 'ی این عکس را بسازید.',
    nmeet: 'این عددها را ببینید.',
    count: 'چند تا است؟',
    npic: 'کدام عکس به این عدد می' + NJ + 'خورد؟',
    hearn: 'گوش کنید و عددِ درست را بزنید.',
    order: 'عددها را از کوچک به بزرگ بزنید.',
  };

  // ── Letters inside a word ──────────────────────────────────
  // A unit is one letter with the marks written on it: «مادَر» → م ا دَ ر
  function units(word) {
    const out = [];
    for (const c of word) {
      if (c === NJ) { if (out.length) out[out.length - 1].cut = true; continue; }
      if (MARKS.test(c)) { if (out.length) out[out.length - 1].m += c; continue; }
      out.push({ b: c, m: '', cut: false });
    }
    out.forEach((u) => { u.m = [...u.m].sort().join(''); u.t = u.b + u.m; });
    return out;
  }
  // Does unit i join to the one after it?
  function joins(us, i) {
    return i >= 0 && i < us.length - 1 && !us[i].cut && !NOJOIN.includes(us[i].b);
  }
  // The same word as pieces that keep their joined shapes when each sits in its own element.
  function pieces(word) {
    const us = units(word);
    return us.map((u, i) => (joins(us, i - 1) ? J : '') + u.t + (joins(us, i) ? J : ''));
  }
  // Where a lesson's letter is in a word: a list of groups of unit positions.
  function hits(word, hit) {
    const us = units(word.w), g = [], seen = {};
    const add = (list) => { if (!seen[list[0]]) { seen[list[0]] = 1; g.push(list); } };
    us.forEach((u, i) => {
      if (hit.chars && hit.chars.includes(u.b)) add([i]);
      if (hit.mark && u.m.includes(hit.mark)) add([i]);
    });
    if (hit.finalE && !word.h && us.length > 1 && us[us.length - 1].b === 'ه') add([us.length - 1]);
    if (hit.seq) {
      const s = [...hit.seq];
      for (let i = 0; i + s.length <= us.length; i++) {
        if (s.every((c, k) => us[i + k].b === c)) add(s.map((_, k) => i + k));
      }
    }
    return g.sort((a, b) => a[0] - b[0]);
  }
  const plain = (w) => w.replace(/[\u064B-\u0652\u0670]/g, '');
  const tokens = (t) => t.split(/\s+/).map((x) => x.replace(/[.!؟،:]/g, '')).filter(Boolean);

  // Clip ids are made from the word itself, so they never change when lessons are edited.
  const LAT = {
    'ا': 'a', 'آ': 'aa', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ث': 'th', 'ج': 'j', 'چ': 'ch', 'ح': 'hh', 'خ': 'kh',
    'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 'ss', 'ض': 'dd', 'ط': 'tt',
    'ظ': 'zz', 'ع': 'x', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n',
    'و': 'w', 'ه': 'h', 'ی': 'y', '\u064E': 'e', '\u0650': 'i', '\u064F': 'o', '\u0651': '2', '\u200C': '-',
  };
  const translit = (w) => [...w].map((c) => (LAT[c] == null ? '_' : LAT[c])).join('');

  function shapes(c) {
    const nojoin = NOJOIN.includes(c);
    return nojoin ? { ini: c, med: J + c, fin: J + c, iso: c, nojoin }
      : { ini: c + J, med: J + c + J, fin: J + c, iso: c, nojoin };
  }

  // ── Build the lessons ──────────────────────────────────────
  const reg = new Map();     // every word that has a clip: pictured words, then the other words of the sentences
  const LESSONS = RAW.map((r, li) => {
    const L = { id: r.id, n: li + 1, kind: r.kind || 'letter', ch: r.ch, chars: r.chars != null ? r.chars : r.ch, from: r.from || null };
    L.words = []; L.sent = []; L.extra = [];
    if (L.kind === 'num') {
      L.digits = r.digits.map((d, k) => ({ d: d[0], n: k, name: d[1], id: 'd-' + k, from: r.left.includes(d[0]) ? 'left' : null }));
      return L;
    }
    const one = [...r.ch].length === 1 ? r.ch : null;
    const base = one || BASE[r.id] || null;
    L.base = base;
    L.name = r.name || null;
    L.sound = r.sound || (one + '\u0652');                              // what to say in the recording
    L.tts = { sound: r.sound || (one + '\u0650'), name: r.name || r.sound };   // what a phone voice can read
    L.clip = { sound: 'l-' + r.id, name: r.name ? 'n-' + r.id : null };
    L.hit = r.hit || { chars: one };
    L.shapes = base ? shapes(base) : null;
    const nj = L.shapes && L.shapes.nojoin;
    L.forms = r.forms || (nj ? [one, J + one] : [one + J, J + one + J, J + one, one]);
    L.write = r.write || (nj ? [one, J + one] : [one, one + J]);
    L.words = r.w.map((x) => {
      const w = { w: x[0], e: x[1], h: !!(x[2] && x[2].h), id: 'w-' + translit(x[0]), li };
      if (!reg.has(w.w)) reg.set(w.w, w);
      return w;
    });
    L.sent = r.s.map((x, k) => ({ t: x[0], e: x[1], id: 's-' + r.id + '-' + (k + 1), li }));
    return L;
  });
  LESSONS.forEach((L, li) => {
    L.sent.forEach((s) => tokens(s.t).forEach((tok) => {
      if (reg.has(tok)) return;
      const x = { w: tok, e: '', h: false, id: 'w-' + translit(tok), li, extra: true };
      reg.set(tok, x);
      L.extra.push(x);
    }));
  });

  // Everything that can be recorded, in the order of the recording script.
  function clipList() {
    const out = [];
    const add = (id, text, set, kind, lesson) => out.push({ id, text, set, kind, lesson: lesson || 0 });
    Object.keys(INSTR).forEach((k) => add('i-' + k, INSTR[k], 'راهنماها', 'instr'));
    LESSONS.forEach((L) => { if (L.clip) add(L.clip.sound, L.sound, 'صدای حرف' + NJ + 'ها', 'sound'); });
    LESSONS.forEach((L) => { if (L.clip && L.clip.name) add(L.clip.name, L.name, 'اسم حرف' + NJ + 'ها', 'name'); });
    LESSONS.forEach((L) => { if (L.kind === 'num') L.digits.forEach((d) => add(d.id, d.name, 'عددها', 'digit')); });
    LESSONS.forEach((L) => {
      if (L.kind === 'num') return;
      const set = 'درس ' + String(L.n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]) + ' — ' + L.ch;
      L.words.forEach((w) => { if (reg.get(w.w) === w) add(w.id, w.w, set, 'word', L.n); });
      L.extra.forEach((w) => add(w.id, w.w, set, 'word', L.n));
      L.sent.forEach((x) => add(x.id, x.t, set, 'sentence', L.n));
    });
    return out;
  }

  LESSONS.units = units;
  LESSONS.joins = joins;
  LESSONS.pieces = pieces;
  LESSONS.hits = hits;
  LESSONS.plain = plain;
  LESSONS.tokens = tokens;
  LESSONS.translit = translit;
  LESSONS.word = (w) => reg.get(w) || null;
  LESSONS.instr = INSTR;
  LESSONS.clipList = clipList;
  LESSONS.NOJOIN = NOJOIN;
  window.FA_LESSONS = LESSONS;
})();
