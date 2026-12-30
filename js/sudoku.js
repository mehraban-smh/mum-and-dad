/* سودوکو — new puzzle every time, Persian digits, gentle mistakes, saved progress,
 * a quiet clock, stars, and live reactions when a row, column or box is finished.
 * Pencil notes for the harder boards, and one daily puzzle that is the same for
 * everyone (it is made from the date), so times can be compared. */
(function () {
  'use strict';
  const { el, fa, clock, sp, store, Sound, FX, Buddy, Progress, reward, topbar, toast, pkey, dayKey } = App.util;

  const LEVELS = {
    tiny:   { N: 6, br: 2, bc: 3, givens: 22, label: 'خیلی آسان', note: 'جدول کوچک ۶ در ۶ — برای شروع', c: '#3fe08a', n: '۱' },
    easy:   { N: 9, br: 3, bc: 3, givens: 45, label: 'آسان',      note: 'جدول ۹ در ۹', c: '#4fe3ff', n: '۲' },
    medium: { N: 9, br: 3, bc: 3, givens: 36, label: 'متوسط',     note: 'جدول ۹ در ۹', c: '#ffd93b', n: '۳' },
    hard:   { N: 9, br: 3, bc: 3, givens: 29, label: 'سخت',       note: 'جدول ۹ در ۹ — برای حرفه‌ای‌ها', c: '#ff4d6a', n: '۴' },
    expert: { N: 9, br: 3, bc: 3, givens: 24, label: 'خیلی سخت',  note: 'جدول ۹ در ۹ — بدون یادداشت نمی‌شود', c: '#9a6bff', n: '۵' },
  };
  const DAILY_LEVEL = 'medium';

  // A random-number maker that always gives the same numbers for the same seed.
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mix(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // "2026-12-30" -> a number, the same on every phone
  function seedOf(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  // ── Puzzle generator ───────────────────────────────────────
  function canPlace(g, N, br, bc, r, c, v) {
    for (let i = 0; i < N; i++) {
      if (g[r * N + i] === v || g[i * N + c] === v) return false;
    }
    const r0 = r - (r % br), c0 = c - (c % bc);
    for (let i = 0; i < br; i++) {
      for (let j = 0; j < bc; j++) if (g[(r0 + i) * N + c0 + j] === v) return false;
    }
    return true;
  }

  function fillGrid(g, N, br, bc, rnd) {
    const idx = g.indexOf(0);
    if (idx < 0) return true;
    const r = Math.floor(idx / N), c = idx % N;
    const vals = mix(Array.from({ length: N }, (_, i) => i + 1), rnd);
    for (const v of vals) {
      if (canPlace(g, N, br, bc, r, c, v)) {
        g[idx] = v;
        if (fillGrid(g, N, br, bc, rnd)) return true;
        g[idx] = 0;
      }
    }
    return false;
  }

  // Counts solutions up to `limit` (we only need to know if there is exactly one).
  function countSolutions(g, N, br, bc, limit) {
    let best = -1, bestCands = null;
    for (let i = 0; i < N * N; i++) {
      if (g[i] !== 0) continue;
      const r = Math.floor(i / N), c = i % N;
      const cands = [];
      for (let v = 1; v <= N; v++) if (canPlace(g, N, br, bc, r, c, v)) cands.push(v);
      if (!cands.length) return 0;
      if (!bestCands || cands.length < bestCands.length) {
        best = i; bestCands = cands;
        if (cands.length === 1) break;
      }
    }
    if (best < 0) return 1;
    let count = 0;
    for (const v of bestCands) {
      g[best] = v;
      count += countSolutions(g, N, br, bc, limit - count);
      g[best] = 0;
      if (count >= limit) break;
    }
    return count;
  }

  // With a seed the same puzzle comes out every time (the daily one); without, a new one.
  function generate(level, seed) {
    const L = LEVELS[level];
    const { N, br, bc } = L;
    const rnd = seed == null ? Math.random : seeded(seed);
    const sol = new Array(N * N).fill(0);
    fillGrid(sol, N, br, bc, rnd);
    const puz = sol.slice();
    let filled = N * N;
    for (const i of mix([...Array(N * N).keys()], rnd)) {
      if (filled <= L.givens) break;
      const keep = puz[i];
      puz[i] = 0;
      if (countSolutions(puz, N, br, bc, 2) !== 1) puz[i] = keep;
      else filled--;
    }
    return { level, N, br, bc, sol, puz, cur: puz.slice(), notes: {}, done: false, secs: 0, hints: 0, mistakes: 0 };
  }

  // ── Screen ─────────────────────────────────────────────────
  let root = null, st = null, sel = -1, undo = [], cellEls = [], padBtns = [];
  let leftEl = null, clockEl = null, barEl = null, keyHandler = null, ticker = null;
  let streak = 0, almostSaid = false, emptyAtStart = 0, noteMode = false;

  const save = () => store.set(pkey('sudoku'), st);
  const leftCount = () => { let n = 0; for (let i = 0; i < st.cur.length; i++) if (st.cur[i] !== st.sol[i]) n++; return n; };

  function mount(r) {
    root = r;
    const saved = store.get(pkey('sudoku'), null);
    if (saved && !saved.done && LEVELS[saved.level]) { st = saved; renderGame(false); }
    else renderMenu();
  }

  function unmount() {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = null;
    clearInterval(ticker);
    window.removeEventListener('resize', sizeBoard);
    if (st && !st.done) save();
  }

  function renderMenu() {
    unmount();
    Buddy.watch(false);
    root.innerHTML = '';
    const saved = store.get(pkey('sudoku'), null);
    const canContinue = saved && !saved.done && LEVELS[saved.level];
    const solved = store.get(pkey('sudoku-solved'), 0);
    const daily = store.get(pkey('sudoku-daily'), null);
    const dailyDone = !!daily && daily.date === dayKey();
    const s = el(`<section class="screen">
      ${topbar('سودوکو')}
      <div class="pad">
        <p class="lead">${solved ? `تا حالا ${fa(solved)} جدول حل کرده‌اید 👏` : 'یک سطح انتخاب کنید'}</p>
        <div class="opts">
          ${canContinue ? `<button class="opt cont" style="--i:0">
            <span class="lv">▶</span>
            <span class="opt-text"><b>ادامه‌ی بازی قبلی</b><small>${saved.daily ? 'سودوکوی روز' : LEVELS[saved.level].label} — ${clock(saved.secs || 0)}</small></span>
          </button>` : ''}
          <button class="opt daily" style="--i:0">
            <span class="lv">📅</span>
            <span class="opt-text"><b>سودوکوی روز</b><small>${dailyDone ? 'فردا یک جدول تازه می‌آید' : 'امروز برای همه یک جدول؛ کی زودتر حل می‌کنه؟'}</small></span>
            ${dailyDone ? `<span class="rec">✓ امروز<b>${clock(daily.secs)}</b></span>` : ''}
          </button>
          ${Object.keys(LEVELS).map((k, i) => {
            const best = Progress.best('sudoku:' + k);
            return `<button class="opt" data-level="${k}" style="--i:${i + 1};--c:${LEVELS[k].c}">
              <span class="lv">${LEVELS[k].n}</span>
              <span class="opt-text"><b>${LEVELS[k].label}</b><small>${LEVELS[k].note}</small></span>
              ${best != null ? `<span class="rec">🏆 رکورد<b>${clock(best)}</b></span>` : ''}
            </button>`;
          }).join('')}
        </div>
        <details class="howto">
          <summary>سودوکو چطور بازی می‌شود؟</summary>
          <p>در هر ردیف، هر ستون و هر مربعِ کوچک، هر عدد فقط یک بار می‌آید (در جدول ۹ در ۹ از ۱ تا ۹، و در جدول ۶ در ۶ از ۱ تا ۶).</p>
          <p>یک خانه‌ی خالی را لمس کنید، بعد عدد را از پایین صفحه انتخاب کنید. اگر عدد اشتباه باشد قرمز می‌شود؛ نگران نباشید، دوباره امتحان کنید. هر وقت گیر کردید، «راهنما» را بزنید.</p>
          <p>هرچه کمتر اشتباه کنید و کمتر راهنما بگیرید، ستاره‌ی بیشتری می‌گیرید ⭐</p>
        </details>
      </div>
    </section>`);
    const cont = s.querySelector('.cont');
    if (cont) cont.onclick = () => { Sound.tap(); st = saved; renderGame(false); };
    s.querySelectorAll('[data-level]').forEach((b) => {
      b.onclick = () => { Sound.tap(); startNew(b.dataset.level); };
    });
    s.querySelector('.daily').onclick = () => {
      Sound.tap();
      if (dailyDone) return toast('سودوکوی امروز حل شده؛ فردا دوباره 😉');
      if (canContinue && saved.daily === dayKey()) { st = saved; return renderGame(false); }
      startNew(DAILY_LEVEL, dayKey());
    };
    root.appendChild(s);
  }

  // `date` makes it the daily puzzle of that day.
  function startNew(level, date) {
    unmount();
    root.innerHTML = `<section class="screen">${topbar('سودوکو')}<div class="pad"><p class="busy">در حال ساختن یک جدول تازه…</p></div></section>`;
    setTimeout(() => {
      st = generate(level, date ? seedOf('sudoku ' + date) : null);
      if (date) st.daily = date;
      save();
      renderGame(true);
    }, 60);
  }

  // Square cells sized to fill the screen width (the board is at most 460px wide).
  function sizeBoard() {
    const board = root && root.querySelector('.sd-board');
    if (!board || !st) return;
    const { N, bc } = st;
    const boxCols = N / bc;
    const avail = Math.min(460, root.querySelector('.pad').clientWidth - 32);
    const lines = 8 + (boxCols - 1) * 3 + boxCols * (bc - 1);
    board.style.setProperty('--cell', Math.floor((avail - lines) / N) + 'px');
  }

  function renderGame(fresh) {
    unmount();
    root.innerHTML = '';
    const { N, br, bc } = st;
    st.secs = st.secs || 0; st.hints = st.hints || 0; st.mistakes = st.mistakes || 0; st.notes = st.notes || {};
    sel = -1; undo = []; streak = 0; almostSaid = false; noteMode = false;
    emptyAtStart = st.puz.filter((v) => !v).length;
    const s = el(`<section class="screen sudoku">
      ${topbar('سودوکو', '<button class="chip new-game">جدول جدید</button>')}
      <div class="pad">
        <div class="statbar">
          <span>${st.daily ? 'سودوکوی روز' : LEVELS[st.level].label}</span>
          <span class="clock">⏱ <b>${clock(st.secs)}</b></span>
          <span class="left"></span>
        </div>
        <div class="progress"><i></i></div>
        <div class="sd-board n${N}"></div>
        <div class="sd-pad n${N}">
          ${Array.from({ length: N }, (_, i) => `<button class="num" data-v="${i + 1}">${fa(i + 1)}</button>`).join('')}
          <button class="erase" aria-label="پاک کردن">⌫</button>
        </div>
        <div class="tools">
          <button class="tool undo">↶ برگشت</button>
          <button class="tool note">✏️ یادداشت</button>
          <button class="tool hint">💡 راهنما</button>
        </div>
      </div>
    </section>`);

    // Board made of boxes, each box made of cells.
    const board = s.querySelector('.sd-board');
    const boxCols = N / bc;
    board.style.gridTemplateColumns = `repeat(${boxCols}, auto)`;
    cellEls = new Array(N * N);
    for (let b = 0; b < N; b++) {
      const box = document.createElement('div');
      box.className = 'sd-box';
      box.style.gridTemplateColumns = `repeat(${bc}, auto)`;
      const R0 = Math.floor(b / boxCols) * br, C0 = (b % boxCols) * bc;
      for (let i = 0; i < br; i++) {
        for (let j = 0; j < bc; j++) {
          const idx = (R0 + i) * N + (C0 + j);
          const c = document.createElement('div');
          c.className = 'sd-cell';
          c.dataset.i = idx;
          cellEls[idx] = c;
          box.appendChild(c);
        }
      }
      board.appendChild(box);
    }
    padBtns = [...s.querySelectorAll('.num')];
    leftEl = s.querySelector('.left');
    clockEl = s.querySelector('.clock b');
    barEl = s.querySelector('.progress i');

    board.addEventListener('click', (e) => {
      const c = e.target.closest('.sd-cell');
      if (!c) return;
      sel = +c.dataset.i;
      Sound.tap();
      paint();
    });
    padBtns.forEach((b) => { b.onclick = () => setVal(+b.dataset.v); });
    s.querySelector('.erase').onclick = () => setVal(0);
    s.querySelector('.undo').onclick = doUndo;
    s.querySelector('.hint').onclick = hint;
    const noteBtn = s.querySelector('.note');
    noteBtn.onclick = () => {
      noteMode = !noteMode;
      noteBtn.classList.toggle('primary', noteMode);
      s.querySelector('.sd-pad').classList.toggle('notes', noteMode);
      Sound.tap();
      if (noteMode && !store.get('sudoku-note-tip', false)) {
        store.set('sudoku-note-tip', true);
        toast('عددهای احتمالی را کوچک در خانه بنویس');
      }
    };
    s.querySelector('.new-game').onclick = () => { Sound.tap(); renderMenu(); };

    keyHandler = (e) => {
      if (/^[1-9]$/.test(e.key) && +e.key <= N) setVal(+e.key);
      else if (e.key === 'Backspace' || e.key === 'Delete') setVal(0);
    };
    document.addEventListener('keydown', keyHandler);
    window.addEventListener('resize', sizeBoard);

    root.appendChild(s);
    sizeBoard();
    paint();

    ticker = setInterval(() => {
      if (document.hidden || st.done || document.querySelector('.overlay')) return;
      st.secs++;
      clockEl.textContent = clock(st.secs);
      if (st.secs % 5 === 0) save();
    }, 1000);
    Buddy.watch(true);
    if (fresh) setTimeout(() => Buddy.say('start', { force: true }), 500);
  }

  const KEEP = ['pop', 'shake', 'wave'];
  function paint() {
    const { N, br, bc, puz, cur, sol } = st;
    const sv = sel >= 0 ? cur[sel] : 0;
    const sr = Math.floor(sel / N), sc = sel % N;
    for (let i = 0; i < N * N; i++) {
      const c = cellEls[i];
      const r = Math.floor(i / N), col = i % N;
      const v = cur[i];
      const marks = !v && st.notes[i];
      if (marks) {
        let html = '';
        for (let k = 1; k <= N; k++) html += `<b>${marks & (1 << k) ? fa(k) : ''}</b>`;
        c.innerHTML = `<span class="sd-notes">${html}</span>`;
      } else c.textContent = v ? fa(v) : '';
      let cls = 'sd-cell';
      if (puz[i]) cls += ' given';
      else if (v && v !== sol[i]) cls += ' wrong';
      if (sel >= 0) {
        if (i === sel) cls += ' sel';
        else if (r === sr || col === sc ||
          (Math.floor(r / br) === Math.floor(sr / br) && Math.floor(col / bc) === Math.floor(sc / bc))) cls += ' peer';
        if (sv && v === sv && i !== sel) cls += ' same';
      }
      for (const k of KEEP) if (c.classList.contains(k)) cls += ' ' + k;
      c.className = cls;
    }
    padBtns.forEach((b) => {
      const v = +b.dataset.v;
      let n = 0;
      for (let i = 0; i < cur.length; i++) if (cur[i] === v && sol[i] === v) n++;
      const was = b.classList.contains('done');
      b.classList.toggle('done', n >= N);
      if (n >= N && !was && b.dataset.seen) FX.burstAt(b, { count: 10, power: 140, size: 6 });
      b.dataset.seen = '1';
    });
    const left = leftCount();
    leftEl.textContent = fa(left) + ' خانه مانده';
    barEl.style.width = (emptyAtStart ? Math.round(100 * (emptyAtStart - left) / emptyAtStart) : 100) + '%';
  }

  function flash(i, cls, ms) {
    const c = cellEls[i];
    c.classList.remove(cls);
    void c.offsetWidth;
    c.classList.add(cls);
    setTimeout(() => c.classList.remove(cls), ms || 420);
  }

  // The row, column and box that cell i belongs to.
  function unitsOf(i) {
    const { N, br, bc } = st;
    const r = Math.floor(i / N), c = i % N;
    const row = [], col = [], box = [];
    for (let k = 0; k < N; k++) { row.push(r * N + k); col.push(k * N + c); }
    const r0 = r - (r % br), c0 = c - (c % bc);
    for (let a = 0; a < br; a++) for (let b = 0; b < bc; b++) box.push((r0 + a) * N + c0 + b);
    return [row, col, box];
  }

  // Everything that happens after a correct number lands in cell i.
  function celebrate(i) {
    flash(i, 'pop');
    FX.burstAt(cellEls[i], { count: 8, power: 130, size: 6, life: 0.7 });
    const full = unitsOf(i).filter((u) => u.every((k) => st.cur[k] === st.sol[k]));
    const left = leftCount();
    if (!left) return;
    if (full.length) {
      full.forEach((u) => u.forEach((k, n) => {
        cellEls[k].style.setProperty('--k', n);
        flash(k, 'wave', 700 + n * 45);
      }));
      Sound.great();
      Buddy.say('unit', { chance: 0.75, gap: 6000 });
    } else {
      Sound.note(Math.min(7, streak));
      if (streak && streak % 5 === 0) Buddy.say('great', { gap: 3000 });
      else Buddy.say('good', { chance: 0.22, gap: 10000 });
    }
    if (left <= 4 && emptyAtStart > 12 && !almostSaid) {
      almostSaid = true;
      Buddy.say('almost', { force: true });
    }
  }

  function setVal(v) {
    if (sel < 0) { toast('اول یک خانه‌ی خالی را لمس کنید'); return; }
    if (st.puz[sel]) { toast('این عدد از اول در جدول بوده'); return; }
    // Pencil mode: small maybe-numbers in an empty cell; they are never right or wrong.
    if (noteMode && v && st.cur[sel] !== st.sol[sel]) {
      undo.push([sel, st.cur[sel], st.notes[sel] || 0]);
      st.cur[sel] = 0;
      st.notes[sel] = (st.notes[sel] || 0) ^ (1 << v);
      Sound.tap();
      save();
      paint();
      return;
    }
    if (st.cur[sel] === v && !(v === 0 && st.notes[sel])) return;
    undo.push([sel, st.cur[sel], st.notes[sel] || 0]);
    st.cur[sel] = v;
    if (v === 0) delete st.notes[sel];
    const right = v && v === st.sol[sel];
    if (right) clearNotes(sel, v);
    if (v && !right) {
      st.mistakes++;
      streak = 0;
      Sound.soft();
      flash(sel, 'shake');
      Buddy.say('oops', { chance: 0.5, gap: 9000 });
    } else if (right) {
      streak++;
    } else {
      Sound.tap();
    }
    save();
    paint();
    if (right) celebrate(sel);
    checkWin();
  }

  // A number that has found its place is rubbed out of the notes around it.
  function clearNotes(i, v) {
    delete st.notes[i];
    unitsOf(i).forEach((u) => u.forEach((k) => { if (st.notes[k]) st.notes[k] &= ~(1 << v); }));
  }

  function doUndo() {
    const last = undo.pop();
    if (!last) { toast('چیزی برای برگشت نیست'); return; }
    st.cur[last[0]] = last[1];
    if (last[2]) st.notes[last[0]] = last[2]; else delete st.notes[last[0]];
    sel = last[0];
    Sound.tap();
    save();
    paint();
  }

  function hint() {
    let i = sel;
    if (i < 0 || st.puz[i] || st.cur[i] === st.sol[i]) {
      const open = [];
      for (let k = 0; k < st.cur.length; k++) if (st.cur[k] !== st.sol[k]) open.push(k);
      if (!open.length) return;
      i = open[Math.floor(Math.random() * open.length)];
    }
    undo.push([i, st.cur[i], st.notes[i] || 0]);
    st.cur[i] = st.sol[i];
    clearNotes(i, st.sol[i]);
    st.hints++;
    sel = i;
    save();
    paint();
    celebrate(i);
    checkWin();
  }

  function checkWin() {
    if (leftCount()) return;
    st.done = true;
    save();
    clearInterval(ticker);
    Buddy.watch(false);
    store.set(pkey('sudoku-solved'), store.get(pkey('sudoku-solved'), 0) + 1);
    const level = st.level, L = LEVELS[level];
    const stars = st.hints === 0 && st.mistakes <= 2 ? 3 : st.hints <= 2 && st.mistakes <= 6 ? 2 : 1;
    const daily = st.daily && st.daily === dayKey();
    const record = Progress.record('sudoku:' + (daily ? 'daily' : level), st.secs, true);
    if (daily) store.set(pkey('sudoku-daily'), { date: st.daily, secs: st.secs, stars });
    // A golden wave across the whole board.
    cellEls.forEach((c, k) => { c.style.setProperty('--k', (k % st.N) + Math.floor(k / st.N)); flash(k, 'wave', 1400); });
    reward({
      game: 'sudoku', stars, record,
      stats: [['زمان', clock(st.secs), true], ['اشتباه', fa(st.mistakes)], ['راهنما', fa(st.hints)]],
      share: daily
        ? sp(`سودوکوی امروز را در ${clock(st.secs)} حل کردم! تو چند دقیقه‌ای حلش می‌کنی؟`, `سودوکوی امروز را با هم در ${clock(st.secs)} حل کردیم! تو چند دقیقه‌ای حلش می‌کنی؟`)
        : sp(`یک سودوکوی «${L.label}» را در ${clock(st.secs)} حل کردم!`, `با هم یک سودوکوی «${L.label}» را در ${clock(st.secs)} حل کردیم!`),
      nextLabel: daily ? 'یک جدول دیگر' : 'جدول بعدی',
      onNext: () => (daily ? renderMenu() : startNew(level)),
    });
  }

  App.games.sudoku = { mount, unmount, _generate: generate };
})();
