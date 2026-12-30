/* زمین بازی — six one-minute brain games: عددیاب، حساب تند، رنگ‌بازی، دنباله، نقشه‌ی ذهن، تیزبین.
 * Route #arcade. Screens: the six cards → a game's start screen → ۳ ۲ ۱ → the round → reward() → result.
 * Everything that decides a question lives in `Logic` (no DOM), so it can be tested from Node. */
(function () {
  'use strict';
  const { el, esc, fa, clock, rand, shuffle, pick, store, pkey, sp, Sound, FX, Buddy, Progress, reward, topbar, toast, dayKey } = App.util;

  // ── Small helpers ──────────────────────────────────────────
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));          // whole number from a to b
  const one = (a) => a[Math.floor(Math.random() * a.length)];
  const range = (n, from) => Array.from({ length: n }, (_, i) => i + (from || 0));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function mix(a) {                                                            // a shuffled copy
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }
  // 23.44 seconds -> "۲۳٫۴"    75.2 -> "۱:۱۵٫۲"
  function fmtTime(t) {
    const tenths = Math.round(t * 10);
    const m = Math.floor(tenths / 600), s = (tenths % 600) / 10;
    return fa(m ? m + ':' + (s < 10 ? '0' : '') + s.toFixed(1) : s.toFixed(1)).replace('.', '٫');
  }

  // ══ Logic: questions, levels and stars ═════════════════════
  const Logic = {};

  // Stars. [★★, ★★★] — for عددیاب these are seconds (less is better), for the rest points (more is better).
  const SCHULTE_STARS = { 4: [30, 18], 5: [55, 35], 6: [100, 65] };
  const STARS = { math: [150, 400], stroop: [16, 28], seq: [6, 9], pattern: [6, 9], odd: [9, 15] };
  Logic.tiers = (id, opts) => (id === 'schulte' ? SCHULTE_STARS[opts.size] : STARS[id]);
  Logic.stars = (id, value, opts) => {
    const [two, three] = Logic.tiers(id, opts);
    if (id === 'schulte') return value <= three ? 3 : value <= two ? 2 : 1;
    return value >= three ? 3 : value >= two ? 2 : 1;
  };

  // 1. عددیاب: the numbers 1..n² in a random order.
  Logic.schulte = (n) => mix(range(n * n, 1));

  // 2. حساب تند. Every form gives whole, non-negative answers; division is always exact.
  // `slips` are the answers a real mistake would give (wrong sign, a neighbour in the times table…).
  const MATH_FORMS = [
    ['add1', 'sub1'],
    ['add2', 'sub2'],
    ['mul', 'mul', 'add3', 'sub3'],
    ['div', 'div', 'mul2', 'add3', 'sub3'],
    ['mulAdd', 'mulSub', 'addSub', 'divAdd', 'sumMul'],
  ];
  function mathForm(f) {
    let a, b, c;
    switch (f) {
      case 'add1': a = ri(2, 9); b = ri(2, 9);
        return { text: `${a} + ${b}`, answer: a + b, slips: [a + b + 3, a + b - 3] };
      case 'sub1': a = ri(5, 18); b = ri(2, Math.min(9, a - 1));
        return { text: `${a} − ${b}`, answer: a - b, slips: [a + b] };
      case 'add2': a = ri(11, 59); b = ri(3, 29);
        return { text: `${a} + ${b}`, answer: a + b, slips: [a + b + 10, a + b - 10] };
      case 'sub2': a = ri(21, 79); b = ri(3, 19);
        return { text: `${a} − ${b}`, answer: a - b, slips: [a - b + 10, a - b - 10, a + b] };
      case 'add3': a = ri(12, 68); b = ri(12, 68);
        return { text: `${a} + ${b}`, answer: a + b, slips: [a + b + 10, a + b - 10, a + b + 20] };
      case 'sub3': a = ri(41, 99); b = ri(12, a - 9);
        return { text: `${a} − ${b}`, answer: a - b, slips: [a - b + 10, a - b - 10, a - b + 20] };
      case 'mul': a = ri(2, 9); b = ri(2, 9);
        return { text: `${a} × ${b}`, answer: a * b, slips: [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a + b] };
      case 'mul2': a = ri(11, 15); b = ri(3, 9);
        return { text: `${a} × ${b}`, answer: a * b, slips: [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a * b + 10, a * b - 10] };
      case 'div': b = ri(2, 9); c = ri(2, 9);
        return { text: `${b * c} ÷ ${b}`, answer: c, slips: [c + 1, c - 1, b, c + 2] };
      case 'mulAdd': a = ri(2, 9); b = ri(2, 9); c = ri(2, 19);
        return { text: `${a} × ${b} + ${c}`, answer: a * b + c, slips: [a * b - c, a * b, a * (b + 1) + c, a * b + c + 10] };
      case 'mulSub': a = ri(3, 9); b = ri(3, 9); c = ri(2, Math.min(19, a * b - 1));
        return { text: `${a} × ${b} − ${c}`, answer: a * b - c, slips: [a * b + c, a * b, a * (b - 1) - c, a * b - c + 10] };
      case 'addSub': a = ri(15, 60); b = ri(11, 39); c = ri(6, Math.min(29, a + b - 1));
        return { text: `${a} + ${b} − ${c}`, answer: a + b - c, slips: [a + b + c, a + b, a + b - c + 10, a + b - c - 10] };
      case 'divAdd': b = ri(2, 9); a = ri(2, 9); c = ri(3, 19);
        return { text: `${a * b} ÷ ${b} + ${c}`, answer: a + c, slips: [a - c, a * c, b + c, a + c + 2] };
      default: a = ri(2, 7); b = ri(2, 7); c = ri(2, 6);      // sumMul
        return { text: `(${a} + ${b}) × ${c}`, answer: (a + b) * c, slips: [a + b * c, a * c + b, (a + b) * (c + 1), (a + b) * (c - 1)] };
    }
  }
  // Three wrong answers: different from each other and from the right one, never negative, all believable
  // (close to the answer). The right one is as often the smallest or the largest of the four as in between.
  Logic.mathOptions = (q) => {
    const ans = q.answer, lo = [], hi = [];
    const add = (v) => {
      if (!Number.isInteger(v) || v < 0 || v === ans || Math.abs(v - ans) > Math.max(12, ans * 0.6)) return;
      const side = v < ans ? lo : hi;
      if (!side.includes(v)) side.push(v);
    };
    [1, -1, 2, -2].forEach((d) => add(ans + d));
    if (ans >= 10) { add(ans + 10); add(ans - 10); }
    const tens = Math.floor(ans / 10), units = ans % 10;
    if (ans > 11 && ans < 99 && units && units !== tens && Math.abs(units - tens) <= 2) add(units * 10 + tens);   // 45 → 54
    q.slips.forEach(add);
    const below = Math.min(ri(0, 3), lo.length);
    const wrong = mix(lo).slice(0, below).concat(mix(hi).slice(0, 3 - below));
    for (let k = 1; wrong.length < 3; k++) if (!wrong.includes(ans + k)) wrong.push(ans + k);
    return mix([ans].concat(wrong));
  };
  Logic.mathLevel = (right) => (right < 4 ? 0 : right < 9 ? 1 : right < 15 ? 2 : right < 22 ? 3 : 4);
  Logic.mathQ = (level, lastText) => {
    for (let guard = 0; ; guard++) {
      const r = Math.random();
      const lv = clamp(level - (r < 0.65 ? 0 : r < 0.9 ? 1 : 2), 0, MATH_FORMS.length - 1);   // mostly the current level, sometimes a breather
      const q = mathForm(one(MATH_FORMS[lv]));
      if (q.text === lastText && guard < 30) continue;
      q.level = lv;
      q.options = Logic.mathOptions(q);
      return q;
    }
  };
  // Combo: ×1 for the first three in a row, then ×2, ×3 … up to ×5.
  Logic.mult = (streak) => Math.min(5, 1 + Math.floor(streak / 3));

  // 3. رنگ‌بازی. The word is never written in its own colour, so the two possible answers always differ.
  const INKS = [
    { id: 'red', name: 'قرمز' },
    { id: 'blue', name: 'آبی' },
    { id: 'green', name: 'سبز' },
    { id: 'yellow', name: 'زرد' },
  ];
  // right = correct answers so far; wordRun = how many "word" questions came just before this one.
  Logic.stroopQ = (right, prev, wordRun) => {
    const chance = right < 8 ? 0 : right < 18 ? 0.25 : 0.4;
    const mode = (wordRun || 0) < 2 && Math.random() < chance ? 'word' : 'ink';
    let word, ink;
    do { word = ri(0, INKS.length - 1); ink = ri(0, INKS.length - 1); }
    while (word === ink || (prev && prev.word === word && prev.ink === ink));
    return { word, ink, mode, answer: mode === 'word' ? word : ink };
  };
  Logic.stroopLimit = (right) => clamp(4000 - right * 110, 1600, 4000);       // ms allowed for one question

  // 4. دنباله. The board is 3×3; pads open in this order: four corners, two sides, then the rest.
  const SEQ_ORDER = [0, 2, 6, 8, 3, 5, 1, 4, 7];
  Logic.seqPads = (len) => (len <= 5 ? 4 : len <= 9 ? 6 : 9);
  Logic.seqNext = (seq, pads) => {
    let p;
    do { p = SEQ_ORDER[ri(0, pads - 1)]; }
    while (seq.length >= 2 && seq[seq.length - 1] === p && seq[seq.length - 2] === p);   // never three of the same in a row
    return p;
  };
  Logic.seqStep = (len) => clamp(640 - len * 28, 340, 640);                   // ms from one light to the next

  // 5. نقشه‌ی ذهن. [grid size, lit cells] for each level.
  const PAT_LEVELS = [[3, 3], [3, 4], [4, 4], [4, 5], [4, 6], [5, 6], [5, 7], [5, 8], [5, 9], [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [6, 15], [6, 16]];
  Logic.patLevel = (level) => {
    const [size, cells] = PAT_LEVELS[clamp(level, 1, PAT_LEVELS.length) - 1];
    return { size, cells, show: clamp(700 + cells * 140, 1000, 2500) };
  };
  Logic.patCells = (size, cells, prev) => {
    const before = (prev || []).join();
    for (;;) {
      const set = mix(range(size * size)).slice(0, cells).sort((a, b) => a - b);
      if (set.join() !== before) return set;
    }
  };

  // 6. تیزبین. Shapes are drawn as SVG so they look the same on every phone.
  const ring = (n, R, r, a0) => range(r ? n * 2 : n).map((i) => {
    const rad = r && i % 2 ? r : R, a = a0 + (Math.PI * 2 * i) / (r ? n * 2 : n);
    return (50 + rad * Math.cos(a)).toFixed(1) + ' ' + (50 + rad * Math.sin(a)).toFixed(1);
  });
  const poly = (pts) => `<path class="ar-f" d="M${pts.join('L')}Z"/>`;
  // Shapes that look the same from several sides: used when the odd one differs in shade or size.
  const SOLID = {
    circle: '<circle class="ar-f" cx="50" cy="50" r="37"/>',
    square: '<rect class="ar-f" x="15" y="15" width="70" height="70" rx="16"/>',
    diamond: '<path class="ar-f" d="M50 9L89 50L50 91L11 50Z"/>',
    star: poly(ring(5, 43, 19, -Math.PI / 2)),
    hex: poly(ring(6, 41, 0, 0)),
    heart: '<path class="ar-f" d="M50 86C22 64 11 48 11 34a20 20 0 0 1 39-6a20 20 0 0 1 39 6c0 14-11 30-39 52Z"/>',
  };
  // Shapes with no turning symmetry at all: any turn shows.
  const TURN = {
    arrow: '<path class="ar-f" d="M50 10L86 50H64V90H36V50H14Z"/>',
    drop: '<path class="ar-f" d="M50 8C50 8 82 44 82 62a32 32 0 0 1-64 0C18 44 50 8 50 8Z"/>',
    pac: '<path class="ar-f" d="M50 50L84.6 30A40 40 0 1 0 84.6 70Z"/>',
    ell: '<path class="ar-f" d="M22 12H48V62H80V88H22Z"/>',
    dart: '<path class="ar-f" d="M50 10L82 86L50 70L18 86Z"/>',
  };
  const ODD_COLORS = ['cyan', 'pink', 'lime', 'yellow', 'orange', 'purple', 'green'];
  // How big the difference is, from the first puzzles (easy) to the late ones (subtle).
  const ODD_TURN = [90, 60, 45, 35, 28, 22, 18, 15];             // degrees
  const ODD_SHADE = [0.45, 0.55, 0.62, 0.68, 0.73, 0.78, 0.82, 0.85];   // opacity of the dimmer one
  const ODD_SIZE = [0.6, 0.68, 0.74, 0.79, 0.83, 0.86, 0.88, 0.9];      // size of the smaller one
  const ODD_PIPS = [4, 4, 5, 6, 6, 7, 8, 9];
  const ODD_PETALS = [5, 5, 6, 6, 7, 8, 8, 9];
  Logic.oddQ = (found, lastKind) => {
    const n = found < 3 ? 3 : found < 8 ? 4 : found < 15 ? 5 : 6;
    const t = Math.min(7, Math.floor(found / 3));
    let kind;
    do { kind = one(['turn', 'shade', 'size', 'part']); } while (kind === lastKind);
    const q = { n, t, kind, idx: ri(0, n * n - 1), color: one(ODD_COLORS) };
    if (kind === 'turn') {
      q.shape = one(Object.keys(TURN));
      q.base = ri(0, 7) * 45;
      q.delta = ODD_TURN[t] * (Math.random() < 0.5 ? 1 : -1);
    } else if (kind === 'shade') {
      q.shape = one(Object.keys(SOLID));
      if (Math.random() < 0.6) { q.baseA = 1; q.oddA = ODD_SHADE[t]; }           // one is dimmer…
      else { q.baseA = Math.max(0.6, ODD_SHADE[t]); q.oddA = 1; }                // …or one is brighter
    } else if (kind === 'size') {
      q.shape = one(Object.keys(SOLID));
      q.baseS = 0.8;
      q.oddS = +(0.8 * (Math.random() < 0.5 ? ODD_SIZE[t] : Math.min(1.25, 1 / ODD_SIZE[t]))).toFixed(3);
    } else {
      q.shape = one(t <= 1 ? ['face', 'pips', 'petals'] : ['pips', 'petals']);
      if (q.shape === 'face') q.k = 3;
      else if (q.shape === 'pips') { q.k = ODD_PIPS[t]; q.spots = mix(range(9)).slice(0, q.k).sort((a, b) => a - b); }
      else { q.k = ODD_PETALS[t]; q.rot = ri(0, 359); }
      q.miss = ri(0, q.k - 1);                                                   // which detail the odd one lacks
    }
    return q;
  };
  function oddParts(q, odd) {
    const skip = odd ? q.miss : -1;
    if (q.shape === 'face') {
      return '<circle class="ar-f" cx="50" cy="50" r="40"/>' + [
        '<circle class="ar-d" cx="36" cy="42" r="6.5"/>',
        '<circle class="ar-d" cx="64" cy="42" r="6.5"/>',
        '<path class="ar-l" d="M34 61Q50 76 66 61"/>',
      ].filter((_, i) => i !== skip).join('');
    }
    if (q.shape === 'pips') {
      return '<rect class="ar-f" x="10" y="10" width="80" height="80" rx="18"/>' + q.spots.filter((_, i) => i !== skip)
        .map((s) => `<circle class="ar-d" cx="${28 + (s % 3) * 22}" cy="${28 + Math.floor(s / 3) * 22}" r="7.5"/>`).join('');
    }
    const pr = Math.min(15, 29 * Math.sin(Math.PI / q.k) * 0.95);
    return range(q.k).filter((i) => i !== skip).map((i) => {
      const a = ((q.rot + (360 / q.k) * i) * Math.PI) / 180;
      return `<circle class="ar-f" cx="${(50 + 29 * Math.cos(a)).toFixed(1)}" cy="${(50 + 29 * Math.sin(a)).toFixed(1)}" r="${pr.toFixed(1)}"/>`;
    }).join('') + '<circle class="ar-cn" cx="50" cy="50" r="12"/>';
  }
  Logic.oddSvg = (q, odd) => {
    let inner, attr = '';
    if (q.kind === 'turn') {
      inner = TURN[q.shape];
      attr = ` transform="rotate(${odd ? q.base + q.delta : q.base} 50 50)"`;
    } else if (q.kind === 'shade') {
      inner = SOLID[q.shape];
      attr = ` opacity="${odd ? q.oddA : q.baseA}"`;
    } else if (q.kind === 'size') {
      const s = odd ? q.oddS : q.baseS, off = +(50 - 50 * s).toFixed(2);
      inner = SOLID[q.shape];
      attr = ` transform="translate(${off} ${off}) scale(${s})"`;
    } else inner = oddParts(q, odd);
    return `<svg class="ar-sv" viewBox="0 0 100 100" aria-hidden="true"><g${attr}>${inner}</g></svg>`;
  };

  // ══ The six games ══════════════════════════════════════════
  // c: colour token; time: seconds for a timed round (0 = no clock); lower: a smaller score is better.
  // pitch (on the card), rule (one line) and tip (the small print) each come as [to one player, to both].
  const GAMES = [
    { id: 'schulte', name: 'عددیاب', c: 'cyan', time: 0, lower: true, hud: ['بعدی', 'زمان'],
      pitch: ['به ترتیب، برق‌آسا', 'به ترتیب، برق‌آسا'],
      rule: ['از ۱ به ترتیب بزن؛ هر چی تندتر، بهتر!', 'از ۱ به ترتیب بزنید؛ هر چی تندتر، بهتر!'],
      tip: ['اشتباه بزنی، یه ثانیه جریمه می‌شی.', 'اشتباه بزنید، یه ثانیه جریمه می‌شید.'] },
    { id: 'math', name: 'حساب تند', c: 'yellow', time: 60, hud: ['امتیاز', 'ثانیه'],
      pitch: ['۶۰ ثانیه حسابِ ذهنی', '۶۰ ثانیه حسابِ ذهنی'],
      rule: ['جواب درست رو بزن؛ تند و پشت‌سرهم!', 'جواب درست رو بزنید؛ تند و پشت‌سرهم!'],
      tip: ['پشت‌سرهم درست بزنی، امتیازت چند برابر می‌شه. غلط بزنی، ضریب می‌پره!',
        'پشت‌سرهم درست بزنید، امتیازتون چند برابر می‌شه. غلط بزنید، ضریب می‌پره!'] },
    { id: 'stroop', name: 'رنگ‌بازی', c: 'pink', time: 45, hud: ['درست', 'ثانیه'],
      pitch: ['گولِ کلمه رو نخور', 'گولِ کلمه رو نخورید'],
      rule: ['رنگِ نوشته رو بزن، نه خودِ کلمه رو!', 'رنگِ نوشته رو بزنید، نه خودِ کلمه رو!'],
      tip: ['حواست باشه: گاهی برعکس می‌شه و باید خودِ کلمه رو بزنی.', 'حواستون باشه: گاهی برعکس می‌شه و باید خودِ کلمه رو بزنید.'] },
    { id: 'seq', name: 'دنباله', c: 'purple', time: 0, hud: ['دنباله', 'جان'],
      pitch: ['نورها رو تکرار کن', 'نورها رو تکرار کنید'],
      rule: ['نورها رو به همون ترتیب تکرار کن.', 'نورها رو به همون ترتیب تکرار کنید.'],
      tip: ['هر دور یه نور بیشتر. یه اشتباه بخشیده می‌شه، دومی نه!', 'هر دور یه نور بیشتر. یه اشتباه بخشیده می‌شه، دومی نه!'] },
    { id: 'pattern', name: 'نقشه‌ی ذهن', c: 'lime', time: 0, hud: ['مرحله', 'جان'],
      pitch: ['یادت می‌مونه کجا بود؟', 'یادتون می‌مونه کجا بود؟'],
      rule: ['خونه‌های روشن رو یادت نگه دار و بزن.', 'خونه‌های روشن رو یادتون نگه دارید و بزنید.'],
      tip: ['یه لحظه روشن می‌شن و خاموش. سه تا اشتباه، و تمام!', 'یه لحظه روشن می‌شن و خاموش. سه تا اشتباه، و تمام!'] },
    { id: 'odd', name: 'تیزبین', c: 'orange', time: 45, hud: ['پیدا شد', 'ثانیه'],
      pitch: ['کدوم فرق داره؟', 'کدوم فرق داره؟'],
      rule: ['یکی با بقیه فرق داره؛ پیداش کن!', 'یکی با بقیه فرق داره؛ پیداش کنید!'],
      tip: ['چرخیده، کم‌رنگ‌تره، اندازه‌ش فرق داره یا یه چیزی کم داره. هر چی جلوتر، فرقش ریزتر.',
        'چرخیده، کم‌رنگ‌تره، اندازه‌ش فرق داره یا یه چیزی کم داره. هر چی جلوتر، فرقش ریزتر.'] },
  ];
  const BY_ID = {};
  GAMES.forEach((g) => { BY_ID[g.id] = g; });
  const WHO = [['mom', 'مامان'], ['dad', 'بابا'], ['both', 'با هم']];
  const CHEERS = ['ایول!', 'دمت گرم!', 'همینه!', 'عالی!', 'ترکوندی!'];
  const PAD_COLORS = ['pink', 'orange', 'cyan', 'purple', 'ink', 'green', 'yellow', 'red', 'lime'];   // the nine pads of دنباله

  const tint = (g) => `--c:var(--${g.c});--cd:var(--${g.c}-d)`;
  const recKey = (g, opts) => (g.id === 'schulte' ? 'arcade-schulte-' + opts.size : 'arcade-' + g.id);
  const recOf = (key, who) => store.get('rec:' + key + ':' + who, null);       // anyone's best, not only the current player's
  function schulteSize() {
    const n = store.get(pkey('arcade-size'), 4);
    return n === 5 || n === 6 ? n : 4;
  }
  const optsFor = (g) => (g.id === 'schulte' ? { size: schulteSize() } : {});
  const scoreNum = (g, v) => (g.lower ? fmtTime(v) : fa(v));
  function scoreHtml(g, v) {
    const n = `<b>${scoreNum(g, v)}</b>`;
    switch (g.id) {
      case 'schulte': return n + ' ثانیه';
      case 'math': return n + ' امتیاز';
      case 'stroop': return n + ' درست';
      case 'seq': return n + ' نور';
      case 'pattern': return 'مرحله‌ی ' + n;
      default: return n + ' تا';
    }
  }
  function goalText(g, v) {
    switch (g.id) {
      case 'schulte': return 'تا ' + fa(v) + ' ثانیه';
      case 'math': return fa(v) + ' امتیاز';
      case 'stroop': return fa(v) + ' درست';
      case 'seq': return fa(v) + ' نور';
      case 'pattern': return 'مرحله‌ی ' + fa(v);
      default: return fa(v) + ' تا';
    }
  }

  // ── Small drawings ─────────────────────────────────────────
  const svg24 = (cls, d) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const STAR = 'M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z';
  const HEART = 'M12 21C5.5 15.6 2 12.1 2 8.1 2 5.2 4.2 3 7 3c1.9 0 3.7 1 5 2.7C13.3 4 15.1 3 17 3c2.8 0 5 2.2 5 5.1 0 4-3.5 7.5-10 12.9z';
  const CROWN = 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z';
  const stars = (n) => `<span class="ar-stars">${range(3).map((i) => svg24('ar-star' + (i < n ? ' ar-on' : ''), STAR)).join('')}</span>`;
  const hearts = (n, max) => range(max).map((i) => svg24('ar-heart' + (i < n ? '' : ' ar-gone'), HEART)).join('');
  const crown = svg24('ar-crown', CROWN);

  const ICON = {
    schulte: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="ar-iw" x="6" y="6" width="52" height="52" rx="13"/><path class="ar-ik" d="M32 8v48M8 32h48"/>
      <g class="ar-it"><text x="19" y="27">${fa(3)}</text><text x="45" y="27">${fa(1)}</text><text x="19" y="53">${fa(2)}</text><text x="45" y="53">${fa(4)}</text></g></svg>`,
    math: `<svg viewBox="0 0 64 64" aria-hidden="true"><g class="ar-ik ar-ik6"><path d="M10 19h18M19 10v18"/><path d="M38 15h16M38 23h16"/><path d="M12 39l14 14M26 39L12 53"/><path d="M37 46h18"/></g>
      <circle class="ar-id" cx="46" cy="38" r="3.4"/><circle class="ar-id" cx="46" cy="54" r="3.4"/></svg>`,
    stroop: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="ar-io" style="fill:var(--ar-red)" cx="22" cy="24" r="15"/><circle class="ar-io" style="fill:var(--ar-blue)" cx="42" cy="24" r="15"/>
      <circle class="ar-io" style="fill:var(--ar-yellow)" cx="32" cy="42" r="15"/></svg>`,
    seq: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="ar-io ar-im" x="7" y="7" width="23" height="23" rx="7"/><rect class="ar-iw" x="34" y="7" width="23" height="23" rx="7"/>
      <rect class="ar-io ar-im" x="7" y="34" width="23" height="23" rx="7"/><rect class="ar-io ar-im" x="34" y="34" width="23" height="23" rx="7"/></svg>`,
    pattern: `<svg viewBox="0 0 64 64" aria-hidden="true">${range(9).map((i) =>
      `<rect class="${[0, 4, 5, 7].includes(i) ? 'ar-iw' : 'ar-io ar-im'}" x="${6 + (i % 3) * 18.5}" y="${6 + Math.floor(i / 3) * 18.5}" width="15" height="15" rx="4.5"/>`).join('')}</svg>`,
    odd: `<svg viewBox="0 0 64 64" aria-hidden="true"><path class="ar-iw" d="M4 32C12 19 21 13 32 13s20 6 28 19C52 45 43 51 32 51S12 45 4 32Z"/>
      <circle class="ar-id" cx="32" cy="32" r="10.5"/><circle class="ar-ig" cx="36" cy="28" r="3.5"/></svg>`,
  };

  // A tiny looping example for each start screen (`ar-eg` marks what stays lit when motion is turned off).
  const DEMO = {
    schulte: () => `<div class="ar-dm-grid" style="--n:3">${[4, 9, 2, 7, 1, 6, 3, 8, 5].map((v) =>
      `<i class="ar-dm-step${v <= 3 ? ' ar-eg' : ''}" style="--k:${v - 1}"><u>${fa(v)}</u></i>`).join('')}</div>`,
    math: () => `<div class="ar-dm-quiz"><b class="ar-ltr">${fa('7 + 8')} = ؟</b>
      <span>${[13, 15, 16, 25].map((v) => `<i class="${v === 15 ? 'ar-dm-yes ar-eg' : ''}">${fa(v)}</i>`).join('')}</span></div>`,
    stroop: () => `<div class="ar-dm-quiz"><b style="color:var(--ar-blue)">قرمز</b>
      <span>${INKS.map((c) => `<i class="ar-dm-ink${c.id === 'blue' ? ' ar-dm-yes ar-eg' : ''}" style="--k:var(--ar-${c.id})"></i>`).join('')}</span></div>`,
    seq: () => `<div class="ar-dm-grid ar-dm-pads" style="--n:2">${[['pink', 0], ['cyan', 2], ['yellow', 3], ['lime', 1]].map((p) =>
      `<i class="ar-dm-step${p[1] === 0 ? ' ar-eg' : ''}" style="--k:${p[1] * 1.6};--pc:var(--${p[0]})"></i>`).join('')}</div>`,
    pattern: () => `<div class="ar-dm-grid" style="--n:3">${range(9).map((i) => {
      const k = [1, 3, 5, 8].indexOf(i);
      return k < 0 ? '<i></i>' : `<i class="ar-dm-flash ar-eg" style="--k:${k}"><s></s></i>`;
    }).join('')}</div>`,
    odd: () => `<div class="ar-dm-grid ar-dm-odd" style="--n:3">${range(9).map((i) =>
      `<i class="${i === 5 ? 'ar-dm-find ar-eg' : ''}"><svg class="ar-sv" viewBox="0 0 100 100"><g transform="rotate(${i === 5 ? 45 : 0} 50 50)">${TURN.arrow}</g></svg></i>`).join('')}</div>`,
  };

  // ══ Engine: screens, timers, the clock, pausing ════════════
  let root = null;
  let round = null;                  // the round on screen, or null
  let rafId = 0;
  const timers = new Set();

  function after(ms, fn) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  function clearTimers() { timers.forEach((id) => clearTimeout(id)); timers.clear(); }
  function stopClock() { if (rafId) cancelAnimationFrame(rafId); rafId = 0; }
  function halt() { clearTimers(); stopClock(); round = null; }
  function show(html) {
    halt();
    root.innerHTML = '';
    const s = el(html);
    root.appendChild(s);
    window.scrollTo(0, 0);
    return s;
  }

  // Run an animation class again from its start.
  function restart(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }
  // A state that shows for a moment and goes away by itself.
  const flashing = new WeakMap();
  function flash(node, cls, ms) {
    restart(node, cls);
    const t = flashing.get(node) || {};
    clearTimeout(t[cls]);                                  // a second flash on the same thing starts its time afresh
    t[cls] = setTimeout(() => node.classList.remove(cls), ms);
    flashing.set(node, t);
  }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) { /* not on this phone */ } }
  // A little "+۲۰" that floats up from a button (html is ours, never the player's).
  const plus = (n) => `<span class="ar-ltr">+${fa(n)}</span>`;
  function floatText(R, node, html, cls) {
    const a = node.getBoundingClientRect(), b = R.stage.getBoundingClientRect();
    const f = el(`<span class="ar-float ${cls || ''}">${html}</span>`);
    f.style.left = (a.left - b.left + a.width / 2) + 'px';
    f.style.top = (a.top - b.top) + 'px';
    R.stage.appendChild(f);
    setTimeout(() => f.remove(), 800);
  }
  // Taps answer on the way down (faster than waiting for the finger to lift).
  // A real click still works for keyboards: those arrive with detail 0.
  const HAS_POINTER = typeof window !== 'undefined' && 'PointerEvent' in window;
  function tapOn(node, sel, fn) {
    const hit = (e) => {
      const t = e.target && e.target.closest ? e.target.closest(sel) : null;
      if (t && node.contains(t)) fn(t);
    };
    if (HAS_POINTER) node.addEventListener('pointerdown', (e) => { if (!e.button) hit(e); });
    node.addEventListener('click', (e) => { if (!HAS_POINTER || e.detail === 0) hit(e); });
  }

  function mount(r) {
    root = r;
    document.addEventListener('visibilitychange', onHide);
    document.addEventListener('click', onRelease, true);
    renderHub();
  }
  function unmount() {
    halt();
    document.removeEventListener('visibilitychange', onHide);
    document.removeEventListener('click', onRelease, true);
  }
  function onHide() { if (document.hidden) pauseRound(); }
  // A round that ended on a tap is celebrated as the finger lifts: iPhone only lets a voice note start from there.
  function onRelease() { if (round && round.ending) finish(round); }

  // ── The six cards ──────────────────────────────────────────
  function renderHub() {
    const s = show(`<section class="screen ar-root ar-hub">
      ${topbar('زمین بازی')}
      <div class="pad">
        <p class="lead">${sp('شش بازی، هر کدوم یه دقیقه. مغزت رو روشن کن!', 'شش بازی، هر کدوم یه دقیقه. مغزتون رو روشن کنید!')}</p>
        <div class="ar-cards">
          ${GAMES.map((g, i) => {
            const opts = optsFor(g), key = recKey(g, opts), best = Progress.best(key);
            const mom = recOf(key, 'mom'), dad = recOf(key, 'dad');
            const lead = mom == null || dad == null || mom === dad ? '' : (g.lower ? mom < dad : mom > dad) ? 'mom' : 'dad';
            const size = g.id === 'schulte' ? `<i>${fa(opts.size)}×${fa(opts.size)}</i>` : '';
            return `<button class="ar-card" data-g="${g.id}" style="${tint(g)};--i:${i}">
              <span class="ar-card-top">${ICON[g.id]}</span>
              <span class="ar-card-body"><b class="ar-name">${g.name}</b><small>${sp(g.pitch[0], g.pitch[1])}</small></span>
              <span class="ar-card-foot">
                ${best != null ? `<span class="ar-best">${crown}${size}<span>${scoreHtml(g, best)}</span></span>`
                  : `<span class="ar-best ar-none">${sp('هنوز رکوردی نزدی', 'هنوز رکوردی نزدید')}</span>`}
                ${mom != null && dad != null ? `<span class="ar-vs"><span class="${lead === 'mom' ? 'ar-lead' : ''}">مامان ${scoreNum(g, mom)}</span><span class="${lead === 'dad' ? 'ar-lead' : ''}">بابا ${scoreNum(g, dad)}</span></span>` : ''}
              </span>
            </button>`;
          }).join('')}
        </div>
      </div>
    </section>`);
    s.querySelectorAll('.ar-card').forEach((b) => {
      b.onclick = () => { Sound.tap(); renderStart(BY_ID[b.dataset.g]); };
    });
  }

  // Everyone's best at this game, side by side.
  function familyHtml(g, key) {
    const vals = WHO.map((w) => recOf(key, w[0]));
    const have = vals.filter((v) => v != null);
    if (!have.length) return `<p class="ar-nobody">${sp('هنوز هیچ‌کس رکورد نزده. اولیش مالِ تو!', 'هنوز هیچ‌کس رکورد نزده. اولیش مالِ شما!')}</p>`;
    const top = have.length > 1 ? (g.lower ? Math.min.apply(null, have) : Math.max.apply(null, have)) : null;
    return WHO.map((w, i) => `<div class="ar-fam${w[0] === App.profile ? ' ar-me' : ''}${vals[i] != null && vals[i] === top ? ' ar-top' : ''}">
      <small>${vals[i] != null && vals[i] === top ? crown : ''}${w[1]}</small>
      <b>${vals[i] == null ? '—' : scoreNum(g, vals[i])}</b>
    </div>`).join('');
  }

  // ── A game's start screen ──────────────────────────────────
  function renderStart(g, opts) {
    opts = opts || optsFor(g);
    const s = show(`<section class="screen ar-root ar-start" style="${tint(g)}">
      ${topbar(g.name, '<button class="chip back">بازی‌ها</button>')}
      <div class="pad">
        <div class="ar-demo" aria-hidden="true">${DEMO[g.id]()}</div>
        <p class="ar-rule">${sp(g.rule[0], g.rule[1])}</p>
        <p class="ar-tip">${sp(g.tip[0], g.tip[1])}</p>
        ${g.id === 'schulte' ? `<div class="seg ar-sizes">${[4, 5, 6].map((n) => `<button data-n="${n}">${fa(n)}×${fa(n)}</button>`).join('')}</div>` : ''}
        <div class="ar-goals"></div>
        <div class="ar-family"></div>
        <button class="btn primary ar-go">بزن بریم!</button>
      </div>
    </section>`);
    const paint = () => {
      const tiers = Logic.tiers(g.id, opts);
      s.querySelector('.ar-goals').innerHTML = [sp('تمومش کن', 'تمومش کنید'), goalText(g, tiers[0]), goalText(g, tiers[1])]
        .map((t, i) => `<div class="ar-goal">${stars(i + 1)}<span>${t}</span></div>`).join('');
      s.querySelector('.ar-family').innerHTML = familyHtml(g, recKey(g, opts));
      s.querySelectorAll('.ar-sizes button').forEach((b) => b.classList.toggle('on', +b.dataset.n === opts.size));
    };
    paint();
    s.querySelectorAll('.ar-sizes button').forEach((b) => {
      b.onclick = () => {
        Sound.tap();
        opts = { size: +b.dataset.n };
        store.set(pkey('arcade-size'), opts.size);
        paint();
      };
    });
    s.querySelector('.back').onclick = () => { Sound.tap(); renderHub(); };
    s.querySelector('.ar-go').onclick = () => { Sound.tap(); startRound(g, opts); };
  }

  // ── A round ────────────────────────────────────────────────
  // phase: 'count' (۳ ۲ ۱) → 'play' → 'over'.  hold: paused, or counting down to carry on.
  function startRound(g, opts) {
    const s = show(`<section class="screen ar-root ar-play ar-g-${g.id}" style="${tint(g)}">
      ${topbar(g.name, '<button class="chip back">خروج</button>')}
      <div class="pad">
        <div class="ar-hud">
          <div class="ar-hud-box"><small>${g.hud[0]}</small><b class="ar-a">${fa(0)}</b></div>
          <div class="ar-combo"></div>
          <div class="ar-hud-box"><small>${g.hud[1]}</small><b class="ar-b"></b></div>
        </div>
        ${g.time ? '<div class="ar-time"><i></i></div>' : ''}
        <div class="ar-stage"></div>
      </div>
    </section>`);
    const aEl = s.querySelector('.ar-a'), bEl = s.querySelector('.ar-b'), comboEl = s.querySelector('.ar-combo');
    const R = round = {
      g, opts, s,
      pad: s.querySelector('.pad'), stage: s.querySelector('.ar-stage'), timeEl: s.querySelector('.ar-time'),
      phase: 'count', hold: false, ending: false, done: false,
      t: 0,                          // ms played
      left: g.time * 1000,           // ms left, for timed games
      shownSec: -1, api: null, count: null, pauseEl: null,
      on() { return round === R && R.phase === 'play' && !R.hold; },
      a(html) { aEl.innerHTML = html; restart(aEl, 'ar-pop'); },
      b(html) { bEl.innerHTML = html; },
      // The combo badge: grows with `heat` (0..1) and shakes each time it changes.
      combo(html, heat) {
        if (!html) { comboEl.classList.remove('ar-show', 'ar-bump'); return; }
        comboEl.innerHTML = html;
        comboEl.style.setProperty('--k', (1 + clamp(heat || 0, 0, 1) * 0.45).toFixed(2));
        comboEl.classList.add('ar-show');
        restart(comboEl, 'ar-bump');
      },
      // The round is over, and it ended on a tap (see onRelease).
      end() {
        if (R.phase === 'over') return;
        R.phase = 'over';
        R.ending = true;
        clearTimers();
        stopClock();
        after(450, () => finish(R));          // …in case the finger never reports back
      },
    };
    if (g.time) paintTime(R);
    s.querySelector('.back').onclick = () => { Sound.tap(); renderStart(g, opts); };
    countdown(R, () => begin(R));
  }

  function begin(R) {
    R.phase = 'play';
    R.api = PLAY[R.g.id](R);
    startClock(R);
  }

  function countdown(R, done) {
    const c = el('<div class="ar-count" aria-hidden="true"><b></b></div>');
    R.pad.appendChild(c);
    R.count = c;
    let n = 3;
    (function step() {
      if (!n) {
        c.remove();
        R.count = null;
        Sound.pluck(1046.5, { dur: 0.3, vol: 0.12 });
        done();
        return;
      }
      c.firstElementChild.textContent = fa(n--);
      restart(c.firstElementChild, 'ar-tick');
      Sound.pluck(523.25, { dur: 0.12, vol: 0.09 });
      after(520, step);
    })();
  }

  function startClock(R) {
    let last = performance.now();
    const tick = (now) => {
      rafId = 0;
      if (round !== R || R.phase !== 'play' || R.hold) return;
      const dt = clamp(now - last, 0, 250);
      last = now;
      R.t += dt;
      if (R.api.tick) R.api.tick(dt);
      if (round !== R || R.phase !== 'play') return;      // the tick may have ended the round
      if (R.g.time) {
        R.left -= dt;
        paintTime(R);
        if (R.left <= 0) { timeUp(R); return; }
      }
      rafId = requestAnimationFrame(tick);
    };
    stopClock();
    rafId = requestAnimationFrame(tick);
  }

  function paintTime(R) {
    const bar = R.timeEl.firstElementChild;
    bar.style.transform = 'scaleX(' + clamp(R.left / (R.g.time * 1000), 0, 1).toFixed(4) + ')';
    const sec = Math.max(0, Math.ceil(R.left / 1000));
    if (sec === R.shownSec) return;
    R.shownSec = sec;
    R.b(fa(sec));
    R.timeEl.classList.toggle('ar-low', sec <= 10);
    if (sec <= 5 && sec > 0 && R.phase === 'play') Sound.pluck(698.46, { dur: 0.07, vol: 0.05, type: 'sine' });
  }

  // Time is up. The result opens on a tap (so the voice note may play), or by itself after a moment.
  function timeUp(R) {
    R.phase = 'over';
    R.left = 0;
    clearTimers();
    stopClock();
    paintTime(R);
    Sound.pluck(783.99, { dur: 0.16, vol: 0.12 });
    Sound.pluck(523.25, { dur: 0.34, vol: 0.12, delay: 0.15 });
    buzz();
    const st = el(`<div class="ar-stamp"><b>تمام!</b><button class="btn gold ar-see" disabled>${sp('ببینم چی شد', 'ببینیم چی شد')}</button></div>`);
    R.pad.appendChild(st);
    const see = st.querySelector('.ar-see');
    see.onclick = () => finish(R);
    after(450, () => { see.disabled = false; });      // a tap meant for the game must not skip the stamp
    after(2600, () => finish(R));
  }

  function pauseRound() {
    const R = round;
    if (!R || R.phase === 'over' || R.pauseEl) return;
    R.hold = true;
    clearTimers();
    stopClock();
    if (R.count) { R.count.remove(); R.count = null; }
    if (R.api && R.api.pause) R.api.pause();
    R.stage.classList.add('ar-veil');
    const p = R.pauseEl = el(`<div class="ar-pause"><div class="ar-pause-card">
      <h2>مکث!</h2>
      <p>${sp('بازی رو نگه داشتم. هر وقت آماده‌ای بگو.', 'بازی رو نگه داشتم. هر وقت آماده‌اید بگید.')}</p>
      <button class="btn primary ar-resume">ادامه بده</button>
      <button class="btn ghost ar-quit">ولش کن</button>
    </div></div>`);
    R.s.appendChild(p);
    p.querySelector('.ar-resume').onclick = () => {
      Sound.tap();
      p.remove();
      R.pauseEl = null;
      countdown(R, () => {
        R.hold = false;
        R.stage.classList.remove('ar-veil');
        if (R.phase === 'count') { begin(R); return; }
        if (R.api.resume) R.api.resume();
        startClock(R);
      });
    };
    p.querySelector('.ar-quit').onclick = () => { Sound.tap(); renderStart(R.g, R.opts); };
  }

  // ── The end of a round ─────────────────────────────────────
  function finish(R) {
    if (round !== R || R.done) return;
    R.done = true;
    R.ending = false;
    R.phase = 'over';
    clearTimers();
    stopClock();
    const g = R.g, out = R.api.result(), key = recKey(g, R.opts);
    const x = { g, opts: R.opts, value: out.value, stars: Logic.stars(g.id, out.value, R.opts), record: false };
    if (g.lower || out.value > 0) x.record = Progress.record(key, out.value, !!g.lower);
    let shown = true;
    try {
      reward({
        game: 'arcade', stars: x.stars, stats: out.stats, record: x.record, share: out.share,
        nextLabel: 'دوباره', onNext: () => startRound(g, R.opts),
      });
      addWayBack();
    } catch (e) { shown = false; }
    if (shown) after(700, () => renderResult(x));     // the result waits underneath the win screen
    else renderResult(x);
  }

  // The win screen offers "again" and "home"; add a way back to the six games.
  // (If the win screen ever changes shape this quietly does nothing: the result screen underneath has the same button.)
  function addWayBack() {
    const all = document.querySelectorAll('.overlay');
    const ov = all[all.length - 1];
    const next = ov && ov.querySelector('.btn.next');
    if (!next || ov.querySelector('.ar-more')) return;
    const b = el('<button class="btn ghost ar-more">بازی‌های دیگه</button>');
    next.insertAdjacentElement('afterend', b);
    b.onclick = () => {
      Sound.tap();
      const V = App.util.Voice;
      if (V && V.stop) V.stop();
      ov.remove();
      renderHub();
    };
  }

  function renderResult(x) {
    const g = x.g, tiers = Logic.tiers(g.id, x.opts);
    const goal = x.stars < 3 ? tiers[x.stars - 1] : null;
    const bigger = g.id === 'schulte' && x.stars === 3 && x.opts.size < 6 ? x.opts.size + 1 : 0;
    const s = show(`<section class="screen ar-root ar-result" style="${tint(g)}">
      ${topbar(g.name, '<button class="chip back">بازی‌ها</button>')}
      <div class="pad">
        <div class="ar-res">
          ${stars(x.stars)}
          <div class="ar-res-score">${scoreHtml(g, x.value)}</div>
          ${x.record ? `<div class="ar-badge">${crown} رکورد تازه!</div>` : ''}
          <p>${goal != null ? 'ستاره‌ی بعدی: ' + goalText(g, goal) : sp('سه ستاره‌ی کامل. دمت گرم!', 'سه ستاره‌ی کامل. دمتون گرم!')}</p>
        </div>
        <div class="ar-family">${familyHtml(g, recKey(g, x.opts))}</div>
        <button class="btn primary ar-go ar-again">دوباره</button>
        ${bigger ? `<button class="btn gold ar-bigger">سخت‌ترش کن: ${fa(bigger)}×${fa(bigger)}</button>` : ''}
        <button class="btn ghost ar-others">بازی‌های دیگه</button>
      </div>
    </section>`);
    s.querySelector('.back').onclick = () => { Sound.tap(); renderHub(); };
    s.querySelector('.ar-others').onclick = () => { Sound.tap(); renderHub(); };
    s.querySelector('.ar-again').onclick = () => { Sound.tap(); startRound(g, x.opts); };
    const up = s.querySelector('.ar-bigger');
    if (up) up.onclick = () => {
      Sound.tap();
      store.set(pkey('arcade-size'), bigger);
      startRound(g, { size: bigger });
    };
  }

  // ══ The rounds themselves ══════════════════════════════════
  // Each gets the round R (R.stage to draw in, R.a/R.b/R.combo for the top row, R.on(), R.end())
  // and returns { result(), tick(dt)?, pause()?, resume()? }.
  const PLAY = {};

  // 1. عددیاب ───────────────────────────────────────────────
  PLAY.schulte = (R) => {
    const n = R.opts.size, total = n * n;
    let next = 1, slips = 0, shown = '';
    R.stage.innerHTML = `<div class="ar-board ar-nums ar-in" style="--n:${n}">${Logic.schulte(n).map((v) =>
      `<button class="ar-num" data-v="${v}">${fa(v)}</button>`).join('')}</div>`;
    const board = R.stage.firstElementChild;
    const paint = () => { const t = fmtTime(R.t / 1000); if (t !== shown) R.b(shown = t); };
    R.a(fa(1));
    paint();
    tapOn(board, '.ar-num', (b) => {
      if (!R.on()) return;
      const v = +b.dataset.v;
      if (v < next) return;                               // already done
      if (v !== next) {
        slips++;
        R.t += 1000;
        flash(b, 'ar-no', 380);
        Sound.soft();
        buzz();
        floatText(R, b, plus(1) + ' ثانیه', 'ar-bad');
        paint();
        return;
      }
      b.classList.add('ar-ok');
      Sound.note(Math.floor(((next - 1) * 10) / total));  // the scale climbs as the board empties
      next++;
      if (next <= total) { R.a(fa(next)); return; }
      paint();
      FX.burstAt(board, { count: 26 });
      R.end();
    });
    return {
      tick: paint,
      result() {
        const t = Math.round(R.t / 100) / 10, size = fa(n) + '×' + fa(n), time = fmtTime(t);
        return {
          value: t,
          stats: [['جدول', size], ['ثانیه', time, true], ['اشتباه', fa(slips)]],
          share: sp(`عددیابِ ${size} رو تو ${time} ثانیه تموم کردم! می‌تونی رکوردم رو بزنی؟`,
            `عددیابِ ${size} رو با هم تو ${time} ثانیه تموم کردیم! می‌تونی رکوردمون رو بزنی؟`),
        };
      },
    };
  };

  // 2. حساب تند ─────────────────────────────────────────────
  PLAY.math = (R) => {
    let score = 0, streak = 0, best = 0, right = 0, q = null, locked = true, last = '';
    R.stage.innerHTML = `<div class="ar-q"><b class="ar-ltr"></b></div>
      <div class="ar-answers">${range(4).map(() => '<button class="ar-ans"></button>').join('')}</div>`;
    const card = R.stage.querySelector('.ar-q'), text = card.firstElementChild;
    const box = R.stage.querySelector('.ar-answers'), btns = Array.from(box.children);
    function ask() {
      q = Logic.mathQ(Logic.mathLevel(right), last);
      last = q.text;
      text.textContent = fa(q.text) + ' = ؟';
      card.classList.toggle('ar-long', q.text.length >= 10);
      restart(card, 'ar-in');
      btns.forEach((b, i) => { b.className = 'ar-ans'; b.textContent = fa(q.options[i]); b.dataset.v = q.options[i]; });
      locked = false;
    }
    tapOn(box, '.ar-ans', (b) => {
      if (locked || !R.on()) return;
      locked = true;
      if (+b.dataset.v === q.answer) {
        const gain = 10 * Logic.mult(streak);
        streak++; right++; score += gain;
        best = Math.max(best, streak);
        b.classList.add('ar-ok');
        Sound.note(Math.min(9, streak - 1));               // the notes climb with the combo
        floatText(R, b, plus(gain));
        R.a(fa(score));
        const m = Logic.mult(streak);
        if (m > 1) R.combo('×' + fa(m), m / 5);
        if (streak % 3 === 0) FX.burstAt(b, { count: 6 + m * 3 });
        after(170, ask);
      } else {
        streak = 0;
        b.classList.add('ar-no');
        const ok = btns.find((x) => +x.dataset.v === q.answer);
        if (ok) ok.classList.add('ar-was');                // show what it was…
        Sound.soft();
        buzz();
        R.combo('');
        after(900, ask);                                   // …and that costs a moment
      }
    });
    R.a(fa(0));
    ask();
    return {
      resume: ask,
      result() {
        return {
          value: score,
          stats: [['امتیاز', fa(score)], ['جواب درست', fa(right)], ['پشت‌سرهم', fa(best)]],
          share: sp(`تو «حساب تند» ${fa(score)} امتیاز گرفتم؛ ${fa(right)} تا جواب درست تو یه دقیقه!`,
            `تو «حساب تند» با هم ${fa(score)} امتیاز گرفتیم؛ ${fa(right)} تا جواب درست تو یه دقیقه!`),
        };
      },
    };
  };

  // 3. رنگ‌بازی ──────────────────────────────────────────────
  PLAY.stroop = (R) => {
    let right = 0, slips = 0, streak = 0, best = 0, q = null, locked = true, wordRun = 0, left = 0, total = 1;
    R.stage.innerHTML = `<div class="ar-ink">
        <span class="ar-ink-mode"></span>
        <b class="ar-ink-word"></b>
        <span class="ar-ink-bar"><i></i></span>
      </div>
      <div class="ar-ink-btns">${mix(range(INKS.length)).map((i) =>
        `<button class="ar-ink-btn" data-c="${i}" style="--k:var(--ar-${INKS[i].id});--kd:var(--ar-${INKS[i].id}-d)">${INKS[i].name}</button>`).join('')}</div>`;
    const card = R.stage.querySelector('.ar-ink'), mode = card.querySelector('.ar-ink-mode');
    const word = card.querySelector('.ar-ink-word'), bar = card.querySelector('.ar-ink-bar i');
    const box = R.stage.querySelector('.ar-ink-btns'), btns = Array.from(box.children);
    function ask() {
      const was = q && q.mode;
      q = Logic.stroopQ(right, q, wordRun);
      wordRun = q.mode === 'word' ? wordRun + 1 : 0;
      card.className = 'ar-ink' + (q.mode === 'word' ? ' ar-flip' : '');
      mode.textContent = q.mode === 'word' ? 'برعکس! خودِ کلمه رو بزن' : 'رنگِ نوشته رو بزن';
      word.textContent = INKS[q.word].name;
      word.style.color = `var(--ar-${INKS[q.ink].id})`;
      btns.forEach((b) => { b.className = 'ar-ink-btn'; });
      restart(word, 'ar-in');
      if (q.mode === 'word' && was !== 'word') {           // the switch is flagged: card, label and a sound
        restart(mode, 'ar-pop');
        Sound.pluck(329.63, { dur: 0.16, vol: 0.09, type: 'square' });
      }
      total = left = Logic.stroopLimit(right) + (q.mode === 'word' ? 700 : 0);
      bar.style.transform = 'scaleX(1)';
      locked = false;
    }
    // b = the button they hit, or null when the time for this one ran out
    function judge(b) {
      locked = true;
      if (b && +b.dataset.c === q.answer) {
        right++; streak++;
        best = Math.max(best, streak);
        b.classList.add('ar-ok');
        card.classList.add('ar-good');
        Sound.note(Math.min(9, streak - 1));
        R.a(fa(right));
        if (streak >= 3) R.combo(fa(streak) + '<small>پشت‌هم</small>', streak / 15);
        if (streak % 5 === 0) FX.burstAt(b, { count: 8 + streak });
        after(150, ask);
        return;
      }
      slips++;
      streak = 0;
      if (b) b.classList.add('ar-no'); else mode.textContent = 'دیر شد!';
      card.classList.add('ar-bad');
      const ok = btns.find((x) => +x.dataset.c === q.answer);
      if (ok) ok.classList.add('ar-was');
      Sound.soft();
      buzz();
      R.combo('');
      after(850, ask);
    }
    tapOn(box, '.ar-ink-btn', (b) => { if (!locked && R.on()) judge(b); });
    R.a(fa(0));
    ask();
    return {
      tick(dt) {
        if (locked) return;
        left -= dt;
        bar.style.transform = 'scaleX(' + clamp(left / total, 0, 1).toFixed(3) + ')';
        if (left <= 0) judge(null);
      },
      resume: ask,
      result() {
        return {
          value: right,
          stats: [['درست', fa(right)], ['اشتباه', fa(slips)], ['پشت‌سرهم', fa(best)]],
          share: sp(`تو «رنگ‌بازی» ${fa(right)} تا رو درست زدم و گولِ کلمه‌ها رو نخوردم!`,
            `تو «رنگ‌بازی» با هم ${fa(right)} تا رو درست زدیم و گولِ کلمه‌ها رو نخوردیم!`),
        };
      },
    };
  };

  // 4. دنباله ────────────────────────────────────────────────
  PLAY.seq = (R) => {
    const seq = [];
    let pads = 0, lives = 2, pos = 0, phase = 'show', best = 0, growNext = false;
    R.stage.innerHTML = `<p class="ar-say"></p>
      <div class="ar-board ar-pads" style="--n:3">${PAD_COLORS.map((c, i) =>
        `<button class="ar-pad ar-locked" data-p="${i}" style="--k:var(--${c});--kd:var(--${c}-d, var(--muted))" aria-label="خونه‌ی ${fa(i + 1)}"></button>`).join('')}</div>`;
    const sayEl = R.stage.querySelector('.ar-say'), board = R.stage.querySelector('.ar-board'), els = Array.from(board.children);
    const say = (t) => { sayEl.textContent = t; restart(sayEl, 'ar-in'); };
    const clean = () => els.forEach((e) => e.classList.remove('ar-lit', 'ar-no', 'ar-was'));
    const turn = (p) => { phase = p; board.classList.toggle('ar-watch', p !== 'input'); };   // pads are dead while watching
    // n pads are live; the others wait as dashed outlines. True when new ones just opened.
    function open(n) {
      const grew = pads > 0 && n > pads;
      els.forEach((e, i) => {
        const live = SEQ_ORDER.indexOf(i) < n;
        if (live && grew && e.classList.contains('ar-locked')) { flash(e, 'ar-new', 600); FX.burstAt(e, { count: 8 }); }
        e.classList.toggle('ar-locked', !live);
      });
      pads = n;
      return grew;
    }
    function light(i, ms) {
      els[i].classList.add('ar-lit');
      Sound.note(i);
      after(ms, () => els[i].classList.remove('ar-lit'));
    }
    function replay(wait, note) {
      turn('show');
      pos = 0;
      growNext = false;
      clean();
      say(note || sp('خوب نگاه کن…', 'خوب نگاه کنید…'));
      const step = Logic.seqStep(seq.length);
      seq.forEach((p, k) => after(wait + k * step, () => light(p, step * 0.6)));
      after(wait + seq.length * step, () => { turn('input'); say(sp('نوبتِ توئه!', 'نوبتِ شماست!')); });
    }
    function grow() {
      const grew = open(Logic.seqPads(seq.length + 1));
      seq.push(Logic.seqNext(seq, pads));
      R.a(fa(seq.length));
      if (grew) Sound.great();
      replay(grew ? 1300 : 600, grew ? 'خونه‌های تازه باز شد!' : '');
    }
    tapOn(board, '.ar-pad', (b) => {
      if (phase !== 'input' || !R.on() || b.classList.contains('ar-locked')) return;
      const p = +b.dataset.p;
      if (p === seq[pos]) {
        flash(b, 'ar-lit', 170);
        Sound.note(p);
        if (++pos < seq.length) return;
        turn('wait');
        best = seq.length;
        growNext = true;
        say(one(CHEERS));
        FX.burstAt(board, { count: 10 + seq.length });
        after(650, grow);
        return;
      }
      lives--;
      R.b(hearts(lives, 2));
      b.classList.add('ar-no');
      els[seq[pos]].classList.add('ar-was');               // this was the one
      Sound.soft();
      buzz();
      if (lives <= 0) { turn('over'); say('تمام!'); R.end(); return; }
      turn('wait');
      say(sp('نه! یه بار دیگه ببین', 'نه! یه بار دیگه ببینید'));
      after(1200, () => replay(300));
    });
    R.b(hearts(lives, 2));
    open(Logic.seqPads(1));
    seq.push(Logic.seqNext(seq, pads));                    // the first round already shows two
    grow();
    return {
      pause: clean,
      resume() { if (growNext) grow(); else replay(400); },
      result() {
        return {
          value: best,
          stats: [['بلندترین دنباله', fa(best)], ['خونه', fa(pads)]],
          share: sp(`تو «دنباله» یه ردیفِ ${fa(best)} تایی از نورها رو از حفظ زدم!`,
            `تو «دنباله» با هم یه ردیفِ ${fa(best)} تایی از نورها رو از حفظ زدیم!`),
        };
      },
    };
  };

  // 5. نقشه‌ی ذهن ────────────────────────────────────────────
  PLAY.pattern = (R) => {
    let level = 1, lives = 3, cells = [], els = [], found = 0, phase = 'show', clean = true, perfect = 0;
    R.stage.innerHTML = '<p class="ar-say"></p><div class="ar-board ar-pat"></div>';
    const sayEl = R.stage.querySelector('.ar-say'), board = R.stage.querySelector('.ar-board');
    const say = (t) => { sayEl.textContent = t; restart(sayEl, 'ar-in'); };
    function deal() {
      const lv = Logic.patLevel(level);
      cells = Logic.patCells(lv.size, lv.cells, cells);
      found = 0;
      clean = true;
      phase = 'show';
      board.style.setProperty('--n', lv.size);
      board.innerHTML = range(lv.size * lv.size).map((i) => `<button class="ar-pc" data-i="${i}" aria-label="خونه‌ی ${fa(i + 1)}"></button>`).join('');
      els = Array.from(board.children);
      R.a(fa(level));
      say(sp('یادت بمونه…', 'یادتون بمونه…'));
      after(450, () => {
        cells.forEach((i) => els[i].classList.add('ar-lit'));
        Sound.pluck(659.25, { dur: 0.25, vol: 0.09 });
      });
      after(450 + lv.show, () => {
        cells.forEach((i) => els[i].classList.remove('ar-lit'));
        phase = 'input';
        say(fa(lv.cells) + sp(' تا خونه بود. بزنشون!', ' تا خونه بود. بزنیدشون!'));
      });
    }
    tapOn(board, '.ar-pc', (b) => {
      if (phase !== 'input' || !R.on()) return;
      if (b.classList.contains('ar-ok') || b.classList.contains('ar-no')) return;
      if (cells.includes(+b.dataset.i)) {
        b.classList.add('ar-ok');
        Sound.note(Math.min(9, found));
        if (++found < cells.length) return;
        phase = 'wait';
        level++;
        if (clean) perfect++;
        say(one(CHEERS));
        Sound.good();
        FX.burstAt(board, { count: 12 + level });
        after(700, deal);
        return;
      }
      clean = false;
      lives--;
      R.b(hearts(lives, 3));
      b.classList.add('ar-no');
      Sound.soft();
      buzz();
      if (lives > 0) return;
      phase = 'over';
      cells.forEach((i) => { if (!els[i].classList.contains('ar-ok')) els[i].classList.add('ar-was'); });   // here is what was missed
      say('تمام!');
      R.end();
    });
    R.b(hearts(lives, 3));
    deal();
    return {
      resume: deal,                                        // a fresh pattern at the same level
      result() {
        return {
          value: level,
          stats: [['مرحله', fa(level)], ['بی‌اشتباه', fa(perfect)]],
          share: sp(`تو «نقشه‌ی ذهن» تا مرحله‌ی ${fa(level)} رفتم!`, `تو «نقشه‌ی ذهن» با هم تا مرحله‌ی ${fa(level)} رفتیم!`),
        };
      },
    };
  };

  // 6. تیزبین ────────────────────────────────────────────────
  PLAY.odd = (R) => {
    let found = 0, slips = 0, streak = 0, best = 0, q = null, locked = true, waited = 0, hinted = false;
    R.stage.innerHTML = '<div class="ar-board ar-odd"></div>';
    const board = R.stage.firstElementChild;
    function deal() {
      q = Logic.oddQ(found, q && q.kind);
      const same = Logic.oddSvg(q, false), odd = Logic.oddSvg(q, true);
      board.style.setProperty('--n', q.n);
      board.style.color = `var(--${q.color})`;
      board.innerHTML = range(q.n * q.n).map((i) => `<button class="ar-oc" data-i="${i}" aria-label="شکل ${fa(i + 1)}">${i === q.idx ? odd : same}</button>`).join('');
      restart(board, 'ar-in');
      waited = 0;
      hinted = false;
      locked = false;
    }
    tapOn(board, '.ar-oc', (b) => {
      if (locked || !R.on()) return;
      locked = true;
      if (+b.dataset.i === q.idx) {
        found++; streak++;
        best = Math.max(best, streak);
        b.classList.add('ar-ok');
        Sound.note(Math.min(9, streak - 1));
        R.a(fa(found));
        if (streak >= 3) R.combo(fa(streak) + '<small>پشت‌هم</small>', streak / 12);
        if (streak % 5 === 0) FX.burstAt(b, { count: 10 + streak });
        after(220, deal);
        return;
      }
      slips++;
      streak = 0;
      b.classList.add('ar-no');
      Sound.soft();
      buzz();
      R.combo('');
      after(550, () => { b.classList.remove('ar-no'); locked = false; });   // a wrong tap costs a moment
    });
    R.a(fa(0));
    deal();
    return {
      // Nobody stays stuck: after a while the odd one starts to wobble.
      tick(dt) {
        if (hinted || locked) return;
        waited += dt;
        if (waited < 7000) return;
        hinted = true;
        board.children[q.idx].classList.add('ar-hint');
      },
      resume: deal,
      result() {
        return {
          value: found,
          stats: [['پیدا شد', fa(found)], ['اشتباه', fa(slips)], ['پشت‌سرهم', fa(best)]],
          share: sp(`تو «تیزبین» ${fa(found)} تا فرق رو تو ۴۵ ثانیه پیدا کردم!`, `تو «تیزبین» با هم ${fa(found)} تا فرق رو تو ۴۵ ثانیه پیدا کردیم!`),
        };
      },
    };
  };

  App.games.arcade = { mount, unmount, _logic: Logic };
})();
