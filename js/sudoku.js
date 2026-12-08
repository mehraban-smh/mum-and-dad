/* سودوکو — new puzzle every time, Persian digits, gentle mistakes, saved progress. */
(function () {
  'use strict';
  const { el, fa, store, shuffle, Sound, reward, topbar, toast, pkey } = App.util;

  const LEVELS = {
    tiny:   { N: 6, br: 2, bc: 3, givens: 22, label: 'خیلی آسان', note: 'جدول کوچک ۶ در ۶ — برای شروع' },
    easy:   { N: 9, br: 3, bc: 3, givens: 45, label: 'آسان',      note: 'جدول ۹ در ۹' },
    medium: { N: 9, br: 3, bc: 3, givens: 36, label: 'متوسط',     note: 'جدول ۹ در ۹' },
    hard:   { N: 9, br: 3, bc: 3, givens: 29, label: 'سخت',       note: 'جدول ۹ در ۹ — برای حرفه‌ای‌ها' },
  };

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

  function fillGrid(g, N, br, bc) {
    const idx = g.indexOf(0);
    if (idx < 0) return true;
    const r = Math.floor(idx / N), c = idx % N;
    const vals = shuffle(Array.from({ length: N }, (_, i) => i + 1));
    for (const v of vals) {
      if (canPlace(g, N, br, bc, r, c, v)) {
        g[idx] = v;
        if (fillGrid(g, N, br, bc)) return true;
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

  function generate(level) {
    const L = LEVELS[level];
    const { N, br, bc } = L;
    const sol = new Array(N * N).fill(0);
    fillGrid(sol, N, br, bc);
    const puz = sol.slice();
    let filled = N * N;
    for (const i of shuffle([...Array(N * N).keys()])) {
      if (filled <= L.givens) break;
      const keep = puz[i];
      puz[i] = 0;
      if (countSolutions(puz, N, br, bc, 2) !== 1) puz[i] = keep;
      else filled--;
    }
    return { level, N, br, bc, sol, puz, cur: puz.slice(), done: false };
  }

  // ── Screen ─────────────────────────────────────────────────
  let root = null, st = null, sel = -1, undo = [], cellEls = [], padBtns = [], leftEl = null, keyHandler = null;

  const save = () => store.set(pkey('sudoku'), st);

  function mount(r) {
    root = r;
    const saved = store.get(pkey('sudoku'), null);
    if (saved && !saved.done && LEVELS[saved.level]) { st = saved; renderGame(); }
    else renderMenu();
  }

  function unmount() {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = null;
    window.removeEventListener('resize', sizeBoard);
  }

  // Square cells sized to fill the screen width (max 460px board).
  function sizeBoard() {
    const board = root && root.querySelector('.sd-board');
    if (!board || !st) return;
    const { N, bc } = st;
    const boxCols = N / bc;
    const avail = Math.min(460, root.querySelector('.screen').clientWidth - 32);
    const lines = 6 + (boxCols - 1) * 3 + boxCols * (bc - 1);
    board.style.setProperty('--cell', Math.floor((avail - lines) / N) + 'px');
  }

  function renderMenu() {
    unmount();
    root.innerHTML = '';
    const saved = store.get(pkey('sudoku'), null);
    const canContinue = saved && !saved.done && LEVELS[saved.level];
    const solved = store.get(pkey('sudoku-solved'), 0);
    const s = el(`<section class="screen">
      ${topbar('سودوکو')}
      <p class="lead">یک سطح انتخاب کنید</p>
      <div class="level-list">
        ${canContinue ? `<button class="level-btn cont">▶ ادامه‌ی بازی قبلی <small>${LEVELS[saved.level].label}</small></button>` : ''}
        ${Object.keys(LEVELS).map((k) => `
          <button class="level-btn" data-level="${k}"><b>${LEVELS[k].label}</b><small>${LEVELS[k].note}</small></button>`).join('')}
      </div>
      ${solved ? `<p class="lead">تا حالا ${fa(solved)} جدول حل کرده‌اید 👏</p>` : ''}
      <details class="howto">
        <summary>سودوکو چطور بازی می‌شود؟</summary>
        <p>در هر ردیف، هر ستون و هر مربعِ کوچک، هر عدد فقط یک بار می‌آید (در جدول ۹ در ۹ از ۱ تا ۹، و در جدول ۶ در ۶ از ۱ تا ۶).</p>
        <p>یک خانه‌ی خالی را لمس کنید، بعد عدد را از پایین صفحه انتخاب کنید. اگر عدد اشتباه باشد قرمز می‌شود؛ نگران نباشید، دوباره امتحان کنید. هر وقت گیر کردید، «راهنما» را بزنید.</p>
      </details>
    </section>`);
    const cont = s.querySelector('.cont');
    if (cont) cont.onclick = () => { Sound.tap(); st = saved; renderGame(); };
    s.querySelectorAll('[data-level]').forEach((b) => {
      b.onclick = () => { Sound.tap(); startNew(b.dataset.level); };
    });
    root.appendChild(s);
  }

  function startNew(level) {
    unmount();
    root.innerHTML = `<section class="screen">${topbar('سودوکو')}<p class="busy">در حال ساختن یک جدول تازه…</p></section>`;
    setTimeout(() => {
      st = generate(level);
      save();
      renderGame();
    }, 40);
  }

  function renderGame() {
    unmount();
    root.innerHTML = '';
    const { N, br, bc } = st;
    sel = -1; undo = [];
    const s = el(`<section class="screen sudoku">
      ${topbar('سودوکو', '<button class="chip new-game">جدول جدید</button>')}
      <div class="sd-info"><span>${LEVELS[st.level].label}</span><span class="sd-left"></span></div>
      <div class="sd-board n${N}"></div>
      <div class="sd-pad n${N}">
        ${Array.from({ length: N }, (_, i) => `<button class="num" data-v="${i + 1}">${fa(i + 1)}</button>`).join('')}
      </div>
      <div class="tools">
        <button class="tool undo">↶ برگشت</button>
        <button class="tool erase">⌫ پاک کن</button>
        <button class="tool hint">💡 راهنما</button>
      </div>
    </section>`);

    // Board made of boxes, each box made of cells.
    const board = s.querySelector('.sd-board');
    const boxCols = N / bc;
    board.style.gridTemplateColumns = `repeat(${boxCols}, 1fr)`;
    cellEls = new Array(N * N);
    for (let b = 0; b < N; b++) {
      const box = document.createElement('div');
      box.className = 'sd-box';
      box.style.gridTemplateColumns = `repeat(${bc}, 1fr)`;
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
    leftEl = s.querySelector('.sd-left');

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
  }

  function paint() {
    const { N, br, bc, puz, cur, sol } = st;
    const sv = sel >= 0 ? cur[sel] : 0;
    const sr = Math.floor(sel / N), sc = sel % N;
    for (let i = 0; i < N * N; i++) {
      const c = cellEls[i];
      const r = Math.floor(i / N), col = i % N;
      const v = cur[i];
      c.textContent = v ? fa(v) : '';
      let cls = 'sd-cell';
      if (puz[i]) cls += ' given';
      else if (v && v !== sol[i]) cls += ' wrong';
      if (sel >= 0) {
        if (i === sel) cls += ' sel';
        else if (r === sr || col === sc ||
          (Math.floor(r / br) === Math.floor(sr / br) && Math.floor(col / bc) === Math.floor(sc / bc))) cls += ' peer';
        if (sv && v === sv && i !== sel) cls += ' same';
      }
      if (c.classList.contains('pop')) cls += ' pop';
      c.className = cls;
    }
    padBtns.forEach((b) => {
      const v = +b.dataset.v;
      let n = 0;
      for (let i = 0; i < cur.length; i++) if (cur[i] === v && sol[i] === v) n++;
      b.classList.toggle('done', n >= N);
    });
    let left = 0;
    for (let i = 0; i < cur.length; i++) if (cur[i] !== sol[i]) left++;
    leftEl.textContent = 'خانه‌های باقی‌مانده: ' + fa(left);
  }

  function popCell(i) {
    const c = cellEls[i];
    c.classList.remove('pop');
    void c.offsetWidth;
    c.classList.add('pop');
    setTimeout(() => c.classList.remove('pop'), 400);
  }

  function setVal(v) {
    if (sel < 0) { toast('اول یک خانه‌ی خالی را لمس کنید'); return; }
    if (st.puz[sel]) { toast('این عدد از اول در جدول بوده'); return; }
    if (st.cur[sel] === v) return;
    undo.push([sel, st.cur[sel]]);
    st.cur[sel] = v;
    if (v && v !== st.sol[sel]) Sound.soft();
    else if (v) { Sound.tap(); popCell(sel); }
    save();
    paint();
    checkWin();
  }

  function doUndo() {
    const last = undo.pop();
    if (!last) { toast('چیزی برای برگشت نیست'); return; }
    st.cur[last[0]] = last[1];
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
    undo.push([i, st.cur[i]]);
    st.cur[i] = st.sol[i];
    sel = i;
    Sound.good();
    save();
    paint();
    popCell(i);
    checkWin();
  }

  function checkWin() {
    for (let i = 0; i < st.cur.length; i++) if (st.cur[i] !== st.sol[i]) return;
    st.done = true;
    save();
    store.set(pkey('sudoku-solved'), store.get(pkey('sudoku-solved'), 0) + 1);
    const level = st.level;
    reward({ nextLabel: 'جدول بعدی', onNext: () => startNew(level) });
  }

  App.games.sudoku = { mount, unmount, _generate: generate };
})();
