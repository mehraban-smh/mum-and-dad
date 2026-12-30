/* واژه‌ی روز — find the hidden five-letter word in six tries. After every try each letter is
 * marked: right place, in the word but elsewhere, or not in the word. One word a day (the same for
 * everyone, picked by the date) and a practice mode with as many words as they like.
 * Words come from js/guess-words.js (made by tools/make-guess-words.js). */
(function () {
  'use strict';
  const { el, esc, fa, sp, store, pkey, Sound, FX, Buddy, Progress, reward, topbar, toast, share } = App.util;

  const WORDS = window.GUESS_WORDS || { answers: [], allowed: [] };
  const ALLOWED = new Set(WORDS.allowed);
  const LEN = 5, TRIES = 6;
  const DAY_ONE = Date.UTC(2026, 11, 30);     // word number 1 belongs to 30 December 2026
  const SEED = 0xd09a;
  const SOON = 30;                            // practice never uses a word of the day of the next 30 days
  const KEYS = ['اآبپتثجچح', 'خدذرزژسشص', 'ضطظعغفقکگ', 'لمنوهی'];   // alphabet order, nine keys to a row
  const ALPHABET = new Set(KEYS.join(''));
  const STEP = 150, FLIP = 350;               // tiles turn one after the other; a whole row takes just under a second
  const NAMES = ['no', 'mid', 'ok'];          // marks: 0 not in the word, 1 elsewhere in the word, 2 right place
  const TONES = [233, 523, 784];
  const SQUARES = ['⬛', '🟡', '🟩'];      // the same shapes as on the board: dark, yellow circle, green square
  const GAP = 6;                              // space between tiles (the same number is in css/guess.css)

  // ── The word of the day ────────────────────────────────────
  // The answers in one fixed shuffled order, the same on every phone, so the whole family gets the
  // same word on the same day. The order only repeats after every answer has had its day.
  const ORDER = (() => {
    const a = WORDS.answers.slice();
    let x = SEED >>> 0;
    const next = () => {              // mulberry32
      x = (x + 0x6d2b79f5) >>> 0;
      let t = x;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  })();
  // Days since day one by the phone's own calendar, so the word changes at midnight wherever they are.
  function dayNumber(d) {
    d = d || new Date();
    return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAY_ONE) / 86400000);
  }
  const wordOfDay = (n) => ORDER[((n % ORDER.length) + ORDER.length) % ORDER.length];
  const dayLabel = (n) => (n >= 0 ? ' ' + fa(n + 1) : '');     // " ۱۲"; nothing if the phone's date is before day one

  // Marks a guess against the answer. A letter that comes twice in the guess is marked twice only
  // if the answer has it twice: right places are counted first, then the others from the start.
  function mark(guess, answer) {
    const g = [...guess], a = [...answer], out = new Array(g.length).fill(0), left = {};
    for (let i = 0; i < a.length; i++) {
      if (g[i] === a[i]) out[i] = 2;
      else left[a[i]] = (left[a[i]] || 0) + 1;
    }
    for (let i = 0; i < g.length; i++) {
      if (!out[i] && left[g[i]]) { out[i] = 1; left[g[i]]--; }
    }
    return out;
  }

  // What they send to their son: no letters, only the squares. Every row starts and ends with a
  // right-to-left mark, so the squares run right to left like the board in every messenger.
  function shareText(g, daily, answer) {
    const tries = g.done === 1 ? fa(g.g.length) : '✗';
    const head = `${daily ? 'واژه‌ی روز' + dayLabel(g.n) : 'واژه‌ی روز (تمرین)'} — ${tries}/${fa(TRIES)}`;
    const grid = g.g.map((w) => '\u200f' + mark(w, answer).map((m) => SQUARES[m]).join('') + '\u200f');
    return head + '\n' + grid.join('\n') + '\n';
  }

  // ── State ──────────────────────────────────────────────────
  let root = null, st = null, mode = 'day', game = null, answer = '', cur = '', busy = false;
  let boardEl = null, wrapEl = null, footEl = null, rows = [], keyEls = {}, timers = [], clockTimer = null;

  function load() {
    const s = store.get(pkey('guess'), null) || {};
    const fine = (g) => !!g && Array.isArray(g.g) && g.g.length <= TRIES && g.g.every((w) => typeof w === 'string' && w.length === LEN);
    const stats = s.stats || {};
    st = {
      day: fine(s.day) && Number.isInteger(s.day.n) ? s.day : null,          // today's game: { n: day number, g: guesses, done: 0 | 1 won | 2 lost }
      prac: fine(s.prac) && ALLOWED.has(s.prac.w) ? s.prac : null,           // the practice game: { w: its word, g, done }
      stats: {                                                               // games of the day only
        played: stats.played || 0, won: stats.won || 0, streak: stats.streak || 0, best: stats.best || 0,
        last: Number.isInteger(stats.last) ? stats.last : null,              // day number of the last win
        dist: Array.isArray(stats.dist) && stats.dist.length === TRIES ? stats.dist : new Array(TRIES).fill(0),
      },
      p: { played: (s.p && s.p.played) || 0, won: (s.p && s.p.won) || 0 },   // practice games
      seen: !!s.seen,                                                        // the how-to has been shown
    };
    const n = dayNumber();
    if (!st.day || st.day.n !== n) st.day = { n, g: [], done: 0 };            // a new day, a new word
  }
  const save = () => store.set(pkey('guess'), st);

  function newPractice() {
    const today = dayNumber();
    const skip = new Set([st.prac && st.prac.w]);
    for (let k = 0; k <= SOON; k++) skip.add(wordOfDay(today + k));
    const pool = ORDER.filter((w) => !skip.has(w));
    st.prac = { w: pool[Math.floor(Math.random() * pool.length)], g: [], done: 0 };
    save();
  }

  function mount(r) {
    root = r;
    load();
    mode = 'day';
    if (ORDER.length <= SOON + 2) {
      root.appendChild(el(`<section class="screen gs">${topbar('واژه‌ی روز')}<div class="pad"><p class="lead">واژه‌ها پیدا نشدن. یه بار صفحه رو تازه کن.</p></div></section>`));
      return;
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', fit);
    render();
    if (!st.seen) { st.seen = true; save(); howTo(); }
  }

  function cleanup() {
    timers.forEach(clearTimeout);
    timers = [];
    clearInterval(clockTimer);
    clockTimer = null;
    document.querySelectorAll('.gs-sheet').forEach((x) => x.remove());
  }
  function unmount() {
    cleanup();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', fit);
  }
  const after = (ms, fn) => { timers.push(setTimeout(fn, ms)); };

  // Restart a short animation on a node.
  function again(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }

  // ── The game screen ────────────────────────────────────────
  function render() {
    cleanup();
    root.innerHTML = '';
    const daily = mode === 'day';
    if (!daily && !st.prac) newPractice();
    game = daily ? st.day : st.prac;
    answer = daily ? wordOfDay(game.n) : game.w;
    cur = ''; busy = false;
    const tile = (i) => `<div class="gs-tile" style="--i:${i}"><span class="gs-in"><span class="gs-f"></span><span class="gs-b"></span></span></div>`;
    const s = el(`<section class="screen gs">
      ${topbar('واژه‌ی روز', '<button class="chip gs-stats">📊 آمار</button>')}
      <div class="pad gs-pad">
        <div class="gs-top">
          <div class="seg gs-seg">
            <button data-m="day" class="${daily ? 'on' : ''}">واژه‌ی روز${dayLabel(st.day.n)}</button>
            <button data-m="prac" class="${daily ? '' : 'on'}">تمرین</button>
          </div>
          <button class="gs-help" aria-label="راهنما">؟</button>
        </div>
        <div class="gs-wrap">
          <div class="gs-board">
            ${Array.from({ length: TRIES }, () => `<div class="gs-row">${Array.from({ length: LEN }, (_, i) => tile(i)).join('')}</div>`).join('')}
          </div>
        </div>
        <div class="gs-foot"></div>
      </div>
    </section>`);
    boardEl = s.querySelector('.gs-board');
    wrapEl = s.querySelector('.gs-wrap');
    footEl = s.querySelector('.gs-foot');
    rows = [...s.querySelectorAll('.gs-row')].map((row) => ({
      el: row,
      tiles: [...row.querySelectorAll('.gs-tile')].map((t) => ({ el: t, f: t.querySelector('.gs-f'), b: t.querySelector('.gs-b') })),
    }));

    // tries made before (no turning this time)
    game.g.forEach((w, r) => {
      const m = mark(w, answer);
      rows[r].tiles.forEach((t, i) => {
        t.f.textContent = t.b.textContent = w[i];
        t.el.classList.add('rev', 'still', NAMES[m[i]]);
      });
    });

    s.querySelectorAll('.gs-seg button').forEach((b) => {
      b.onclick = () => {
        if (busy || b.dataset.m === mode) return;
        Sound.tap();
        mode = b.dataset.m;
        render();
      };
    });
    s.querySelector('.gs-stats').onclick = () => { Sound.tap(); statsSheet(); };
    s.querySelector('.gs-help').onclick = () => { Sound.tap(); howTo(); };

    root.appendChild(s);
    if (game.done) showAfter(false);
    else {
      showKeys();
      rows[game.g.length].el.classList.add('now');
    }
    fit();
    Buddy.watch(!game.done);
  }

  // The tiles take whatever room is left between the tabs and the keyboard.
  function fit() {
    if (!wrapEl || !wrapEl.isConnected) return;
    const t = Math.min(62, (wrapEl.clientHeight - GAP * (TRIES - 1)) / TRIES, (wrapEl.clientWidth - GAP * (LEN - 1)) / LEN);
    boardEl.style.setProperty('--t', Math.max(34, Math.floor(t)) + 'px');
  }

  // ── Keyboard ───────────────────────────────────────────────
  function showKeys() {
    footEl.innerHTML = `<div class="gs-kb">${KEYS.map((row, r) => `<div class="gs-kr">
      ${r === KEYS.length - 1 ? '<button class="gs-k gs-wide gs-del" data-k="del" aria-label="پاک کردن">⌫</button>' : ''}
      ${[...row].map((ch) => `<button class="gs-k" data-k="${ch}">${ch}</button>`).join('')}
      ${r === KEYS.length - 1 ? '<button class="gs-k gs-wide gs-enter" data-k="enter">بزن!</button>' : ''}
    </div>`).join('')}</div>`;
    keyEls = {};
    footEl.querySelectorAll('.gs-k').forEach((b) => { keyEls[b.dataset.k] = b; });
    footEl.querySelector('.gs-kb').addEventListener('click', (e) => {
      const b = e.target.closest('.gs-k');
      if (b) press(b.dataset.k);
    });
    paintKeys();
  }

  // Every key shows the best mark its letter has had so far.
  function paintKeys() {
    const best = {};
    game.g.forEach((w) => {
      const m = mark(w, answer);
      [...w].forEach((ch, i) => { best[ch] = Math.max(best[ch] == null ? -1 : best[ch], m[i]); });
    });
    Object.keys(best).forEach((ch) => {
      const k = keyEls[ch];
      if (!k) return;
      k.classList.remove('no', 'mid', 'ok');
      k.classList.add(NAMES[best[ch]]);
    });
  }

  // A real keyboard works too (handy on a computer).
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !footEl || !footEl.isConnected) return;
    if (document.querySelector('.sheet, .overlay')) return;
    if (e.key === 'Enter') { e.preventDefault(); press('enter'); return; }
    if (e.key === 'Backspace') { e.preventDefault(); press('del'); return; }
    const ch = String(e.key).replace(/ي/g, 'ی').replace(/ك/g, 'ک');
    if (ALPHABET.has(ch)) press(ch);
  }

  function press(k) {
    if (busy || !game || game.done) return;
    if (k === 'enter') { submit(); return; }
    if (k === 'del') {
      if (!cur) return;
      cur = cur.slice(0, -1);
      Sound.tap();
      paintCur(-1);
      return;
    }
    if (cur.length >= LEN) return;
    cur += k;
    Sound.pluck(440 + cur.length * 50, { dur: 0.07, vol: 0.05, type: 'sine' });
    paintCur(cur.length - 1);
  }

  function paintCur(popAt) {
    rows[game.g.length].tiles.forEach((t, i) => {
      const ch = cur[i] || '';
      t.f.textContent = ch;
      t.el.classList.toggle('has', !!ch);
      if (i === popAt) again(t.el, 'pop');
    });
  }

  function submit() {
    const r = game.g.length, row = rows[r];
    const refuse = (msg) => { Sound.soft(); toast(msg); again(row.el, 'shake'); };
    if (cur.length < LEN) { refuse('پنج تا حرف لازمه!'); return; }
    if (!ALLOWED.has(cur)) { refuse('این واژه تو فهرست ما نیست'); return; }
    if (game.g.includes(cur)) { refuse(sp('اینو که قبلاً زدی!', 'اینو که قبلاً زدید!')); return; }
    const guess = cur, m = mark(guess, answer);
    game.g.push(guess);
    cur = '';
    const won = guess === answer, lost = !won && game.g.length >= TRIES;
    if (won || lost) finish(won);      // counted now, so leaving in the middle of the turning tiles loses nothing
    save();

    busy = true;
    row.el.classList.remove('now');
    row.tiles.forEach((t, i) => {
      t.b.textContent = guess[i];
      t.el.classList.remove('pop');
      t.el.classList.add('rev', NAMES[m[i]]);
      Sound.pluck(TONES[m[i]], { dur: 0.16, vol: 0.07, delay: (i * STEP + FLIP / 2) / 1000 });
    });
    // one plain timer of under a second: the win screen may still start its sound on iPhone
    after(STEP * (LEN - 1) + FLIP + 30, () => {
      busy = false;
      paintKeys();
      if (won) { win(r); return; }
      if (lost) { lose(); return; }
      rows[r + 1].el.classList.add('now');
      if (m.filter((x) => x === 2).length === LEN - 1) Buddy.say('almost', { gap: 3000 });
    });
  }

  // ── The end of a game ──────────────────────────────────────
  function finish(won) {
    game.done = won ? 1 : 2;
    if (mode !== 'day') {
      st.p.played++;
      if (won) st.p.won++;
      return;
    }
    const S = st.stats;
    S.played++;
    if (!won) { S.streak = 0; return; }
    S.won++;
    S.dist[game.g.length - 1]++;
    S.streak = S.last === game.n - 1 ? S.streak + 1 : 1;
    S.last = game.n;
    S.best = Math.max(S.best, S.streak);
  }

  function practiceNow() {
    mode = 'prac';
    newPractice();
    render();
  }

  function win(r) {
    const daily = mode === 'day', tries = game.g.length;
    const stars = tries <= 3 ? 3 : tries <= 5 ? 2 : 1;
    rows[r].el.classList.add('win');
    FX.burstAt(rows[r].el, { count: 30 });
    Buddy.watch(false);
    showAfter(true);
    const record = daily && Progress.record('guess:streak', st.stats.streak, false);   // longest run of days won
    const outOf = `${fa(tries)} از ${fa(TRIES)}`;
    reward({
      game: 'guess', stars, record,
      stats: daily ? [['واژه‌ی روز', fa(Math.max(1, game.n + 1))], ['تلاش', outOf], ['روز پشت‌سرهم', fa(st.stats.streak)]]
        : [['تلاش', outOf], ['برد تمرینی', fa(st.p.won)]],
      share: shareText(game, daily, answer),
      nextLabel: daily ? 'یه دست تمرینی' : 'یه واژه‌ی دیگه',
      onNext: practiceNow,
    });
  }

  function lose() {
    const daily = mode === 'day', g = game, a = answer;
    Sound.soft();
    Buddy.watch(false);
    showAfter(true);
    const sh = sheet(`
      <h2>این بار نشد!</h2>
      <p>${daily ? 'واژه‌ی امروز این بود:' : 'واژه این بود:'}</p>
      <div class="gs-word">${[...a].map((ch) => `<span>${ch}</span>`).join('')}</div>
      <button class="btn primary gs-go">🎯 ${daily ? sp('یه دست تمرینی بزن', 'یه دست تمرینی بزنید') : 'یه واژه‌ی دیگه'}</button>
      <button class="btn rose gs-send">📨 برام بفرست</button>
      <button class="btn ghost close">بستن</button>`);
    sh.querySelector('.gs-go').onclick = () => { Sound.tap(); sh.remove(); practiceNow(); };
    sh.querySelector('.gs-send').onclick = () => { Sound.tap(); share(shareText(g, daily, a).trim()); };
  }

  // When a game is over the keyboard gives way to the result: for the word of the day a countdown to
  // the next one, and always a way on into practice. `hold` keeps the room the keyboard had, so the
  // board does not jump at the moment of winning.
  function showAfter(hold) {
    const daily = mode === 'day', won = game.done === 1, g = game, a = answer;
    footEl.style.minHeight = hold ? footEl.offsetHeight + 'px' : '';
    footEl.innerHTML = `<div class="gs-after">
      <div class="gs-res">${won ? '🎉 ' + (daily ? sp('واژه‌ی امروز رو زدی!', 'واژه‌ی امروز رو زدید!') : sp('زدی به هدف!', 'زدید به هدف!')) : `واژه «${esc(a)}» بود`}</div>
      ${daily ? '<div class="gs-next">واژه‌ی بعدی تا <b class="gs-clock"></b> دیگه</div>' : ''}
      <div class="gs-btns">
        <button class="btn primary gs-go">🎯 ${daily ? 'تمرین' : 'یه واژه‌ی دیگه'}</button>
        <button class="btn rose gs-send">📨 بفرست</button>
      </div>
    </div>`;
    footEl.querySelector('.gs-go').onclick = () => { Sound.tap(); practiceNow(); };
    footEl.querySelector('.gs-send').onclick = () => { Sound.tap(); share(shareText(g, daily, a).trim()); };
    if (!daily) return;
    const clockEl = footEl.querySelector('.gs-clock');
    const paintClock = () => {
      const now = new Date();
      if (dayNumber(now) !== g.n) {            // midnight has passed: the new word is ready
        load();
        mode = 'day';
        render();
        return;
      }
      const left = Math.max(0, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
      clockEl.textContent = fa([Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60].map((x) => String(x).padStart(2, '0')).join(':'));
    };
    clearInterval(clockTimer);
    clockTimer = setInterval(paintClock, 1000);
    paintClock();
  }

  // ── Sheets ─────────────────────────────────────────────────
  function sheet(inner) {
    const sh = el(`<div class="sheet gs-sheet"><div class="sheet-card">${inner}</div></div>`);
    sh.addEventListener('click', (e) => { if (e.target === sh) sh.remove(); });
    sh.querySelector('.close').onclick = () => { Sound.tap(); sh.remove(); };
    document.body.appendChild(sh);
    return sh;
  }

  function howTo() {
    sheet(`
      <h2>چطوریه؟</h2>
      <p>${sp('یه واژه‌ی پنج‌حرفی قایم شده. شش بار می‌تونی حدس بزنی؛ بعد از هر حدس، رنگ خونه‌ها می‌گه چقدر نزدیکی.', 'یه واژه‌ی پنج‌حرفی قایم شده. شش بار می‌تونید حدس بزنید؛ بعد از هر حدس، رنگ خونه‌ها می‌گه چقدر نزدیکید.')}</p>
      <div class="gs-how">
        <div><span class="gs-mini ok">س</span>این حرف درسته و سر جاشه</div>
        <div><span class="gs-mini mid">ت</span>این حرف تو واژه هست، ولی جاش اینجا نیست</div>
        <div><span class="gs-mini no">ر</span>این حرف اصلاً تو واژه نیست</div>
      </div>
      <p>«آ» و «ا» دو حرف جدا هستن. واژه‌ی روز برای همه یکیه و نصفه‌شب عوض می‌شه.</p>
      <button class="btn primary close">بزن بریم!</button>`);
  }

  function statsSheet() {
    const S = st.stats, today = dayNumber();
    const streak = S.last != null && S.last >= today - 1 ? S.streak : 0;     // a missed day ends the run
    const pct = S.played ? Math.round((100 * S.won) / S.played) : 0;
    const top = Math.max(1, ...S.dist);
    const mine = st.day.done === 1 ? st.day.g.length : 0;
    const sh = sheet(`
      <h2>آمار واژه‌ی روز</h2>
      <div class="gs-nums">
        <div><b>${fa(S.played)}</b>بازی</div>
        <div><b>${fa(pct)}٪</b>برد</div>
        <div><b>${fa(streak)}</b>روز پشت‌سرهم</div>
        <div><b>${fa(S.best)}</b>بهترین رکورد</div>
      </div>
      <p>${sp('با چند تلاش بردی؟', 'با چند تلاش بردید؟')}</p>
      <div class="gs-dist">
        ${S.dist.map((v, i) => `<div class="gs-line ${i + 1 === mine ? 'me' : ''}"><span>${fa(i + 1)}</span><div class="gs-bar"><i style="width:${Math.round((100 * v) / top)}%"><b>${fa(v)}</b></i></div></div>`).join('')}
      </div>
      ${st.p.played ? `<p>تمرین: ${fa(st.p.won)} برد از ${fa(st.p.played)} بازی</p>` : ''}
      ${st.day.done ? '<button class="btn rose gs-send">📨 نتیجه‌ی امروز رو بفرست</button>' : ''}
      <button class="btn ghost close">بستن</button>`);
    const send = sh.querySelector('.gs-send');
    if (send) send.onclick = () => { Sound.tap(); share(shareText(st.day, true, wordOfDay(st.day.n)).trim()); };
  }

  // ── For the home screen ────────────────────────────────────
  // One short line about today's word for the home tile: not played yet, in the middle, solved or
  // missed, with the run of days won when there is one. Reads storage only; never throws.
  function homeLine() {
    try {
      const s = store.get(pkey('guess'), null) || {};
      const today = dayNumber();
      const d = s.day && s.day.n === today && Array.isArray(s.day.g) ? s.day : null;
      const S = s.stats || {};
      const run = Number.isInteger(S.last) && S.last >= today - 1 && Number.isInteger(S.streak) ? S.streak : 0;   // a missed day ends the run
      // kept short: the tile has room for about twenty letters
      if (d && d.done === 1) return { sub: `حل شد با ${fa(d.g.length)} تلاش${run > 1 ? ` · 🔥${fa(run)}` : ''}` };
      if (d && d.done === 2) return { sub: 'امروز نشد؛ فردا دوباره' };
      if (d && d.g.length) return { sub: `نیمه‌کاره: ${fa(d.g.length)} از ${fa(TRIES)}` };
      return { sub: run > 0 ? `🔥 ${fa(run)} روز پشت‌سرهم؛ امروز؟` : 'واژه‌ی امروز آماده‌ست' };
    } catch (e) {
      return { sub: 'واژه‌ی پنج‌حرفی امروز' };
    }
  }

  App.games.guess = { mount, unmount, stats: homeLine, _test: { mark, dayNumber, wordOfDay, shareText, order: ORDER } };
})();
