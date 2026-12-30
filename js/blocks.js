/* بلوک‌چین — drag the pieces onto the board; a full row or column bursts. Clearing again and
 * again builds a combo that multiplies the points. Tapping a piece turns it (a few turns only).
 * Two ways to play: «آزاد» goes on until nothing fits, and «چالش امروز» gives everyone the
 * same thirty pieces in the same order (made from the date), once a day, so scores can be compared. */
(function () {
  'use strict';
  const { el, fa, sp, store, pkey, Sound, FX, Buddy, Progress, reward, topbar, toast, dayKey } = App.util;

  const N = 8;
  const LINE = [0, 100, 300, 600, 1000, 1500, 2100, 2800, 3600];   // points for 1, 2, 3… lines in one move
  const MAX_COMBO = 9, MAX_ROT = 5, START_ROT = 3;
  const CLEAN = 1000;                    // the whole board emptied
  const STARS = [2000, 8000];            // free game: two stars, three stars
  const DAY_TRAYS = 10;                  // the daily challenge: ten rounds of three pieces
  const DAY_STARS = [1500, 4000];
  const DAY_ALL = 500;                   // …and a bonus for placing all thirty
  const LIFT = 78;                       // how far above the finger the piece floats, so it can be seen

  // ── The pieces ─────────────────────────────────────────────
  // w = how often it comes, c = its colour (1–7).
  const SHAPES = [
    { w: 2, c: 4, rows: ['#'] },
    { w: 3, c: 2, rows: ['##'] },
    { w: 4, c: 2, rows: ['###'] },
    { w: 3, c: 2, rows: ['####'] },
    { w: 2, c: 7, rows: ['#####'] },
    { w: 4, c: 3, rows: ['#.', '##'] },
    { w: 4, c: 4, rows: ['##', '##'] },
    { w: 3, c: 5, rows: ['#.', '#.', '##'] },
    { w: 3, c: 1, rows: ['.#', '.#', '##'] },
    { w: 3, c: 6, rows: ['###', '.#.'] },
    { w: 2, c: 3, rows: ['.##', '##.'] },
    { w: 2, c: 7, rows: ['##.', '.##'] },
    { w: 2, c: 5, rows: ['#..', '#..', '###'] },
    { w: 1.5, c: 1, rows: ['###', '###', '###'] },
    { w: 1.5, c: 6, rows: ['###', '###'] },
  ];
  function norm(cells) {
    const r0 = Math.min(...cells.map((x) => x[0])), c0 = Math.min(...cells.map((x) => x[1]));
    return cells.map((x) => [x[0] - r0, x[1] - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
  const turn = (cells) => norm(cells.map((x) => [x[1], -x[0]]));          // a quarter turn clockwise
  // ROT[shape][turns] = its cells
  const ROT = SHAPES.map((s) => {
    let cells = [];
    s.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') cells.push([r, c]); }));
    cells = norm(cells);
    const out = [cells];
    for (let i = 1; i < 4; i++) out.push(turn(out[i - 1]));
    return out;
  });
  const cellsOf = (p) => ROT[p.s][p.r];
  const sizeOf = (cells) => [1 + Math.max(...cells.map((x) => x[0])), 1 + Math.max(...cells.map((x) => x[1]))];
  const sameShape = (a, b) => a.length === b.length && a.every((x, i) => x[0] === b[i][0] && x[1] === b[i][1]);

  // A random-number maker that gives the same numbers for the same seed.
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedOf(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  // ── The rules (no screen involved) ─────────────────────────
  function fits(b, cells, r0, c0) {
    for (const [r, c] of cells) {
      const R = r0 + r, C = c0 + c;
      if (R < 0 || C < 0 || R >= N || C >= N || b[R * N + C]) return false;
    }
    return true;
  }
  function anyFit(b, cells) {
    const [h, w] = sizeOf(cells);
    for (let r = 0; r <= N - h; r++) for (let c = 0; c <= N - w; c++) if (fits(b, cells, r, c)) return true;
    return false;
  }
  // Rows and columns that are full on board b.
  function fullLines(b) {
    const rows = [], cols = [];
    for (let i = 0; i < N; i++) {
      let row = true, col = true;
      for (let k = 0; k < N; k++) {
        if (!b[i * N + k]) row = false;
        if (!b[k * N + i]) col = false;
      }
      if (row) rows.push(i);
      if (col) cols.push(i);
    }
    return { rows, cols };
  }
  function lineCells(L) {
    const set = new Set();
    L.rows.forEach((r) => { for (let k = 0; k < N; k++) set.add(r * N + k); });
    L.cols.forEach((c) => { for (let k = 0; k < N; k++) set.add(k * N + c); });
    return [...set];
  }
  const filled = (b) => b.reduce((n, v) => n + (v ? 1 : 0), 0);

  function pickPiece(rnd, crowded) {
    let total = 0;
    const ws = SHAPES.map((s, i) => {
      const size = ROT[i][0].length;
      const w = s.w * (crowded ? (size <= 3 ? 2.2 : size >= 5 ? 0.35 : 1) : 1);
      total += w;
      return w;
    });
    let x = rnd() * total, s = 0;
    while (s < ws.length - 1 && x >= ws[s]) { x -= ws[s]; s++; }
    return { s, r: Math.floor(rnd() * 4) };
  }
  // The daily challenge: the same thirty pieces for everyone, made from the date alone. A plan
  // is only used if a simple careful player (below) can place all of it, so nobody is handed a
  // day that cannot be finished.
  const plans = {};
  function dayPlan(date) {
    if (plans[date]) return plans[date];
    let plan = null;
    for (let tryNo = 0; tryNo < 60; tryNo++) {
      const rnd = seeded(seedOf('blocks ' + date + ' ' + tryNo));
      plan = [];
      for (let i = 0; i < DAY_TRAYS; i++) plan.push([pickPiece(rnd, false), pickPiece(rnd, false), pickPiece(rnd, false)]);
      if (botFinishes(plan)) break;
    }
    return (plans[date] = plan);
  }
  // Plays a plan with no luck involved: always the move that completes most lines, then the one
  // that touches most walls and blocks. True if every piece found a place.
  function botFinishes(plan) {
    const b = new Array(N * N).fill(0);
    for (const tray of plan) {
      const left = tray.slice();
      while (left.length) {
        let best = null, bestScore = -1;
        left.forEach((p, n) => {
          const cells = cellsOf(p), [h, w] = sizeOf(cells);
          for (let r0 = 0; r0 <= N - h; r0++) for (let c0 = 0; c0 <= N - w; c0++) {
            if (!fits(b, cells, r0, c0)) continue;
            cells.forEach(([r, c]) => { b[(r0 + r) * N + c0 + c] = 1; });
            const L = fullLines(b);
            let score = (L.rows.length + L.cols.length) * 20;
            cells.forEach(([r, c]) => {
              const R = r0 + r, C = c0 + c;
              [[R - 1, C], [R + 1, C], [R, C - 1], [R, C + 1]].forEach(([a, d]) => {
                if (a < 0 || d < 0 || a >= N || d >= N || b[a * N + d]) score++;
              });
            });
            cells.forEach(([r, c]) => { b[(r0 + r) * N + c0 + c] = 0; });
            if (score > bestScore) { bestScore = score; best = { n, cells, r0, c0 }; }
          }
        });
        if (!best) return false;
        best.cells.forEach(([r, c]) => { b[(best.r0 + r) * N + best.c0 + c] = 1; });
        lineCells(fullLines(b)).forEach((i) => { b[i] = 0; });
        left.splice(best.n, 1);
      }
    }
    return true;
  }
  // Three new pieces. A free game makes sure at least one of the three has a place to go.
  function newTray(g) {
    if (g.date) return dayPlan(g.date)[g.n].map((p) => ({ s: p.s, r: p.r }));
    const crowded = filled(g.b) > N * N * 0.55;
    let tray = null;
    for (let i = 0; i < 40; i++) {
      tray = [pickPiece(Math.random, crowded), pickPiece(Math.random, crowded), pickPiece(Math.random, crowded)];
      if (tray.some((p) => anyFit(g.b, cellsOf(p)))) break;
    }
    return tray;
  }
  function newGame(date) {
    const g = { b: new Array(N * N).fill(0), tray: [], n: 0, score: 0, combo: 0, miss: 0, rot: START_ROT, lines: 0, top: 0, moves: 0, over: false };
    if (date) g.date = date;
    g.tray = newTray(g);
    return g;
  }
  // Puts tray piece `slot` at (r0, c0). Returns what happened, or null if it does not fit.
  function place(g, slot, r0, c0) {
    const p = g.tray[slot];
    if (!p) return null;
    const cells = cellsOf(p);
    if (!fits(g.b, cells, r0, c0)) return null;
    const put = cells.map(([r, c]) => (r0 + r) * N + c0 + c);
    put.forEach((i) => { g.b[i] = SHAPES[p.s].c; });
    g.tray[slot] = null;
    g.moves++;
    let points = put.length;
    const L = fullLines(g.b), k = L.rows.length + L.cols.length;
    const gone = lineCells(L), colours = gone.map((i) => g.b[i]);
    let clean = false, gained = 0;
    if (k) {
      gone.forEach((i) => { g.b[i] = 0; });
      g.combo = Math.min(MAX_COMBO, g.combo + 1);
      g.miss = 0;
      g.lines += k;
      g.top = Math.max(g.top, g.combo);
      points += LINE[Math.min(k, LINE.length - 1)] * g.combo;
      if (k >= 2 && g.rot < MAX_ROT) { g.rot++; gained = 1; }
      clean = !filled(g.b);
      if (clean) points += CLEAN;
    } else if (g.combo && ++g.miss >= 3) {
      g.combo = 0; g.miss = 0;
    }
    if (g.tray.every((x) => !x)) {
      g.n++;
      if (g.date && g.n >= DAY_TRAYS) { g.fin = true; points += DAY_ALL; }      // all of today's pieces are placed
      else g.tray = newTray(g);
    }
    g.score += points;
    g.over = !!g.fin || !canMove(g);
    return { put, k, L, gone, colours, points, clean, gained, combo: g.combo, colour: SHAPES[p.s].c };
  }
  // Can anything still be placed (turning a piece counts while there are turns left)?
  function canMove(g) {
    return g.tray.some((p) => {
      if (!p) return false;
      for (let t = 0; t < (g.rot > 0 ? 4 : 1); t++) {
        if (anyFit(g.b, ROT[p.s][(p.r + t) % 4])) return true;
      }
      return false;
    });
  }
  const starsFor = (score, daily) => { const t = daily ? DAY_STARS : STARS; return score >= t[1] ? 3 : score >= t[0] ? 2 : 1; };
  const piecesLeft = (g) => (DAY_TRAYS - g.n - 1) * 3 + g.tray.filter(Boolean).length;

  // ── State ──────────────────────────────────────────────────
  let root = null, st = null, mode = 'free', g = null;
  let boardEl = null, cellEls = [], slotEls = [], scoreEl = null, bestEl = null, comboEl = null, rotEl = null, tipEl = null;
  let drag = null, ending = 0, shownScore = 0, scoreAnim = 0, beaten = false, geo = null;

  function load() {
    const s = store.get(pkey('blocks'), null) || {};
    st = { free: s.free || null, day: s.day || null, tip: !!s.tip, mode: s.mode === 'day' ? 'day' : 'free' };
    if (st.day && st.day.date !== dayKey()) st.day = null;
  }
  const save = () => store.set(pkey('blocks'), st);
  const sane = (x) => x && Array.isArray(x.b) && x.b.length === N * N && Array.isArray(x.tray) && x.tray.length === 3 &&
    x.tray.every((p) => !p || (ROT[p.s] && p.r >= 0 && p.r < 4));

  function mount(r) {
    root = r;
    load();
    open(st.mode);
  }
  function unmount() {
    endDrag(true);
    clearTimeout(ending);          // a game that ended is saved as ended; its result shows when they come back
    ending = 0;
    cancelAnimationFrame(scoreAnim);
    window.removeEventListener('resize', sizeBoard);
    Buddy.watch(false);
  }

  function open(m) {
    mode = m;
    st.mode = m;
    if (m === 'day') {
      if (!sane(st.day)) st.day = newGame(dayKey());
      g = st.day;
    } else {
      if (!sane(st.free)) st.free = newGame(null);
      g = st.free;
    }
    save();
    render();
  }

  // ── The screen ─────────────────────────────────────────────
  function render() {
    unmount();
    root.innerHTML = '';
    const best = Progress.best(mode === 'day' ? 'blocks-day' : 'blocks');
    beaten = !!best && g.score > best;
    const s = el(`<section class="screen bk">
      ${topbar('بلوک‌چین', '<button class="chip bk-help">راهنما</button>')}
      <div class="pad">
        <div class="seg bk-seg">
          <button data-m="free" class="${mode === 'free' ? 'on' : ''}">آزاد</button>
          <button data-m="day" class="${mode === 'day' ? 'on' : ''}">📅 چالش امروز</button>
        </div>
        <div class="bk-head">
          <div class="bk-best">🏆 <b>${fa(best || 0)}</b></div>
          <div class="bk-score"><b>${fa(g.score)}</b></div>
          <div class="bk-combo"></div>
        </div>
        <div class="bk-board"><div class="bk-grid">${'<i class="bk-cell"></i>'.repeat(N * N)}</div><div class="bk-banner"></div></div>
        <div class="bk-tray"></div>
        <div class="bk-foot">
          <span class="bk-rot"></span>
          <button class="chip bk-end">پایان بازی</button>
        </div>
        <p class="bk-tip"></p>
      </div>
    </section>`);
    boardEl = s.querySelector('.bk-board');
    cellEls = [...s.querySelectorAll('.bk-cell')];
    scoreEl = s.querySelector('.bk-score b');
    bestEl = s.querySelector('.bk-best b');
    comboEl = s.querySelector('.bk-combo');
    rotEl = s.querySelector('.bk-rot');
    tipEl = s.querySelector('.bk-tip');
    const tray = s.querySelector('.bk-tray');
    slotEls = [0, 1, 2].map((i) => {
      const b = document.createElement('button');
      b.className = 'bk-slot';
      b.dataset.i = i;
      b.addEventListener('pointerdown', onDown);
      b.addEventListener('pointermove', onMove);
      b.addEventListener('pointerup', onUp);
      b.addEventListener('pointercancel', onCancel);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      tray.appendChild(b);
      return b;
    });
    s.querySelectorAll('.bk-seg button').forEach((b) => {
      b.onclick = () => { if (b.dataset.m !== mode && !ending) { Sound.tap(); open(b.dataset.m); } };
    });
    s.querySelector('.bk-help').onclick = () => { Sound.tap(); help(); };
    s.querySelector('.bk-end').onclick = askEnd;
    window.addEventListener('resize', sizeBoard);

    root.appendChild(s);
    sizeBoard();
    shownScore = g.score;
    paintBoard();
    paintTray(true);
    paintInfo();
    Buddy.watch(true);
    if (g.over && g.done) { boardEl.classList.add('over'); showDone(); }      // today's challenge, already played
    else if (g.over) finished();
    else if (!st.tip) setTimeout(help, 350);
  }

  // The board is as big as the screen allows: full width on a phone, shorter if the screen is short.
  function sizeBoard() {
    if (!boardEl || !boardEl.isConnected) return;
    const pad = root.querySelector('.pad'), cs = getComputedStyle(pad), kids = [...pad.children];
    let used = root.querySelector('.topbar').offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) +
      (parseFloat(cs.rowGap) || 0) * (kids.length - 1);
    kids.forEach((k) => { if (k !== boardEl) used += k.offsetHeight; });
    const w = Math.min(pad.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), 430, Math.max(232, window.innerHeight - used));
    root.querySelector('.bk').style.setProperty('--size', Math.floor(w) + 'px');
    geo = null;
  }
  // Where the cells are on screen (measured when a drag starts).
  function measure() {
    const a = cellEls[0].getBoundingClientRect(), b = cellEls[N + 1].getBoundingClientRect();
    geo = { x: a.left, y: a.top, step: b.left - a.left, cell: a.width };
  }

  function paintBoard() {
    cellEls.forEach((c, i) => setCell(i));
    boardEl.classList.toggle('tight', filled(g.b) > N * N * 0.62);
  }
  function miniHtml(p, size) {
    const cells = cellsOf(p), [h, w] = sizeOf(cells);
    const m = size || Math.min(24, Math.floor(100 / Math.max(h, w)));
    return `<span class="bk-mini" style="width:${w * m}px;height:${h * m}px;--m:${m}px">${
      cells.map(([r, c]) => `<i class="c${SHAPES[p.s].c}" style="left:${c * m}px;top:${r * m}px"></i>`).join('')}</span>`;
  }
  function paintTray(fresh) {
    slotEls.forEach((b, i) => {
      const p = g.tray[i];
      b.innerHTML = p ? miniHtml(p) : '';
      b.classList.toggle('empty', !p);
      b.classList.toggle('stuck', !!p && !g.over && !anyFit(g.b, cellsOf(p)));
      if (fresh && p) { b.style.setProperty('--i', i); again(b, 'in'); }
    });
  }
  function paintInfo() {
    rotEl.innerHTML = `🔄 <b>${fa(g.rot)}</b> چرخش` + (g.date ? ` <i>·</i> 🧩 <b>${fa(Math.max(0, piecesLeft(g)))}</b> قطعه` : '');
    rotEl.classList.toggle('none', !g.rot);
    comboEl.innerHTML = g.combo > 1 ? `<b>×${fa(g.combo)}</b> کمبو` : '';
    comboEl.classList.toggle('on', g.combo > 1 && !g.over);
    tipEl.textContent = g.moves < 3 ? 'قطعه رو بکش روی تخته. برای چرخوندن، یه بار بزن روش.' : '';
    const best = Progress.best(mode === 'day' ? 'blocks-day' : 'blocks') || 0;
    bestEl.textContent = fa(Math.max(best, g.score));
    if (best && g.score > best && !beaten && !g.over) {
      beaten = true;
      toast('🏆 رکوردت رو زدی!', 'good');
      FX.burstAt(bestEl, { count: 18, power: 180 });
    }
    setScore(g.score);
  }
  // The score counts up instead of jumping.
  function setScore(to) {
    cancelAnimationFrame(scoreAnim);
    const from = shownScore;
    if (from === to || document.hidden) { shownScore = to; scoreEl.textContent = fa(to); return; }
    const t0 = performance.now(), ms = Math.min(700, 250 + (to - from) / 4);
    again(scoreEl.parentNode, 'bump');
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      shownScore = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      scoreEl.textContent = fa(shownScore);
      if (k < 1) scoreAnim = requestAnimationFrame(tick);
    };
    scoreAnim = requestAnimationFrame(tick);
    setTimeout(() => { if (shownScore !== to && g && g.score === to) { shownScore = to; scoreEl.textContent = fa(to); } }, ms + 200);
  }

  // ── Dragging a piece ───────────────────────────────────────
  function onDown(e) {
    if (ending || drag || g.over || e.button > 0) return;
    const slot = +e.currentTarget.dataset.i, p = g.tray[slot];
    if (!p) return;
    e.preventDefault();
    Buddy.touch();
    measure();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* moves still arrive on the slot */ }
    drag = { id: e.pointerId, slot, x0: e.clientX, y0: e.clientY, t0: Date.now(), moved: false, node: null, r0: -1, c0: -1, ok: false, ghost: [], lift: e.pointerType === 'mouse' ? 30 : LIFT };
  }
  function lift(e) {
    const d = drag, p = g.tray[d.slot], cells = cellsOf(p), [h, w] = sizeOf(cells);
    d.cells = cells; d.h = h; d.w = w;
    const node = document.createElement('div');
    node.className = 'bk-drag';
    node.style.width = (w - 1) * geo.step + geo.cell + 'px';
    node.style.height = (h - 1) * geo.step + geo.cell + 'px';
    node.innerHTML = cells.map(([r, c]) =>
      `<i class="c${SHAPES[p.s].c}" style="left:${c * geo.step}px;top:${r * geo.step}px;width:${geo.cell}px;height:${geo.cell}px"></i>`).join('');
    document.body.appendChild(node);
    d.node = node;
    slotEls[d.slot].classList.add('lifted');
    Sound.tap();
    follow(e);
  }
  function follow(e) {
    const d = drag;
    const left = e.clientX - d.node.offsetWidth / 2, top = e.clientY - d.lift - d.node.offsetHeight;
    d.node.style.transform = `translate(${left}px, ${top}px)`;
    const c0 = Math.round((left - geo.x) / geo.step), r0 = Math.round((top - geo.y) / geo.step);
    if (c0 === d.c0 && r0 === d.r0) return;
    d.c0 = c0; d.r0 = r0;
    d.ghost.forEach((i) => { cellEls[i].classList.remove('ghost', 'will'); cellEls[i].style.removeProperty('--g'); });
    d.ghost = [];
    // near enough to the board to mean it?
    d.ok = r0 > -2 && c0 > -2 && r0 < N + 1 && c0 < N + 1 && fits(g.b, d.cells, r0, c0);
    if (!d.ok) return;
    const colour = SHAPES[g.tray[d.slot].s].c;
    const after = g.b.slice();
    d.cells.forEach(([r, c]) => { after[(r0 + r) * N + c0 + c] = colour; });
    const will = new Set(lineCells(fullLines(after)));
    d.cells.forEach(([r, c]) => {
      const i = (r0 + r) * N + c0 + c;
      cellEls[i].classList.add('ghost');
      cellEls[i].style.setProperty('--g', `var(--bk${colour})`);
      d.ghost.push(i);
    });
    will.forEach((i) => { cellEls[i].classList.add('will'); if (!d.ghost.includes(i)) d.ghost.push(i); });
    if (will.size) Sound.pluck(660, { dur: 0.05, vol: 0.03, type: 'sine' });
  }
  function onMove(e) {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    e.preventDefault();
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) return;
      d.moved = true;
      lift(e);
      return;
    }
    follow(e);
  }
  function onUp(e) {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moved) {                      // a tap: turn the piece
      drag = null;
      if (Date.now() - d.t0 < 450) rotate(d.slot);
      return;
    }
    const ok = d.ok, r0 = d.r0, c0 = d.c0, slot = d.slot;
    if (ok) { endDrag(true); drop(slot, r0, c0); }
    else { Sound.soft(); endDrag(false); }
  }
  function onCancel(e) {
    if (drag && e.pointerId === drag.id) endDrag(false);
  }
  // Lets go of the piece; unless it was placed, it flies back to its slot.
  function endDrag(now) {
    const d = drag;
    drag = null;
    if (!d) return;
    d.ghost.forEach((i) => { cellEls[i].classList.remove('ghost', 'will'); cellEls[i].style.removeProperty('--g'); });
    const slotEl = slotEls[d.slot], node = d.node;
    if (!node) return;
    if (now) { node.remove(); if (slotEl) slotEl.classList.remove('lifted'); return; }
    const r = slotEl.getBoundingClientRect();
    node.classList.add('back');
    node.style.transform = `translate(${r.left + r.width / 2 - node.offsetWidth / 2}px, ${r.top + r.height / 2 - node.offsetHeight / 2}px) scale(0.45)`;
    setTimeout(() => { node.remove(); slotEl.classList.remove('lifted'); }, 190);
  }

  function rotate(slot) {
    const p = g.tray[slot];
    if (!p || g.over) return;
    if (sameShape(ROT[p.s][p.r], ROT[p.s][(p.r + 1) % 4])) { toast('این یکی چرخیدن نداره 😄'); return; }
    if (!g.rot) { toast('چرخش تموم شد. با دوبل (دو خط با هم) یکی می‌گیری.'); Sound.soft(); return; }
    g.rot--;
    p.r = (p.r + 1) % 4;
    Sound.flip();
    save();
    paintTray(false);
    again(slotEls[slot], 'spin');
    paintInfo();
    if (!canMove(g)) { g.over = true; save(); finished(); }
  }

  // ── A piece lands ──────────────────────────────────────────
  const WORDS = ['', '', 'دوبل!', 'سه‌تایی!', 'چهارتایی!!', 'غوغا!!!'];
  function drop(slot, r0, c0) {
    const hadTray = g.n;
    const res = place(g, slot, r0, c0);
    if (!res) return;
    if (!st.tip) st.tip = true;
    save();
    Buddy.touch();
    paintBoard();
    paintTray(g.n !== hadTray);
    res.put.forEach((i) => { if (g.b[i]) again(cellEls[i], 'land'); });
    Sound.pluck(170, { dur: 0.1, vol: 0.09, type: 'triangle' });
    if (res.k) {
      // the full lines are already empty on the board; show them once more and let them burst
      const order = burstOrder(res);
      res.gone.forEach((i, n) => {
        const c = cellEls[i];
        c.classList.remove('land');
        c.classList.add('on', 'c' + res.colours[n], 'burst');
        c.style.setProperty('--k', order[i]);
      });
      setTimeout(() => res.gone.forEach((i) => setCell(i)), 460);
      for (let n = 0; n < Math.min(res.k, 4); n++) setTimeout(() => Sound.note(Math.min(7, res.combo - 1 + n)), 60 + n * 90);
      if (res.k >= 2) setTimeout(() => Sound.great(), 260);
      burstFx(res);
      banner(res);
      if (res.k >= 2 || res.clean) again(boardEl, 'shake');
      if (res.k >= 2) Buddy.say('great', { chance: 0.6, gap: 5000 });
      else Buddy.say('good', { chance: 0.15, gap: 12000 });
    }
    paintInfo();
    if (g.over) finished();
  }
  // Restart a short animation on a node.
  function again(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }
  // One cell as the board has it now (a piece being dragged over it keeps its shadow).
  function setCell(i) {
    const c = cellEls[i], keep = (c.classList.contains('ghost') ? ' ghost' : '') + (c.classList.contains('will') ? ' will' : '');
    c.className = 'bk-cell' + (g.b[i] ? ' on c' + g.b[i] : '') + keep;
  }
  // Each bursting cell waits a little longer the further it is from where the piece landed.
  function burstOrder(res) {
    const out = {};
    const pr = res.put.map((i) => [Math.floor(i / N), i % N]);
    res.gone.forEach((i) => {
      const r = Math.floor(i / N), c = i % N;
      out[i] = Math.min(...pr.map(([a, b]) => Math.abs(a - r) + Math.abs(b - c)));
    });
    return out;
  }
  function burstFx(res) {
    const pts = [];
    res.L.rows.forEach((r) => pts.push(r * N + 1, r * N + N - 2, r * N + (N >> 1)));
    res.L.cols.forEach((c) => pts.push(N + c, (N - 2) * N + c, (N >> 1) * N + c));
    pts.slice(0, 9).forEach((i, n) => setTimeout(() => FX.burstAt(cellEls[i], { count: 7, power: 150, size: 7, life: 0.7 }), n * 35));
    if (res.clean) setTimeout(() => FX.confetti(1200), 200);
  }
  function banner(res) {
    const b = boardEl.querySelector('.bk-banner');
    const word = res.clean ? 'تمیزِ تمیز!' : WORDS[Math.min(res.k, WORDS.length - 1)];
    b.innerHTML = `${word ? `<b>${word}</b>` : ''}<span>+${fa(res.points)}</span>${res.combo > 1 ? `<em>کمبو ×${fa(res.combo)}</em>` : ''}`;
    // over the middle of what burst
    const rs = res.gone.map((i) => Math.floor(i / N)), cs = res.gone.map((i) => i % N);
    const mid = (a) => (Math.min(...a) + Math.max(...a) + 1) / 2 / N * 100;
    b.style.left = Math.max(22, Math.min(78, mid(cs))) + '%';
    b.style.top = Math.max(16, Math.min(84, mid(rs))) + '%';
    b.classList.remove('stay');
    again(b, 'on');
    if (res.gained) setTimeout(() => { toast('🔄 یه چرخش جایزه گرفتی!', 'good'); }, 500);
  }
  // ── The end of a game ──────────────────────────────────────
  function finished() {
    Buddy.watch(false);
    boardEl.classList.add('over');
    const b = boardEl.querySelector('.bk-banner');
    b.innerHTML = g.fin ? `<b>همه رو چیدی!</b><span>+${fa(DAY_ALL)}</span>` : '<b>جا نشد!</b>';
    b.style.left = '50%'; b.style.top = '50%';
    again(b, 'on');
    b.classList.add('stay');
    if (g.fin) Sound.great(); else Sound.soft();
    ending = setTimeout(result, 1100);
  }
  function result() {
    ending = 0;
    const daily = mode === 'day', score = g.score;
    const record = Progress.record(daily ? 'blocks-day' : 'blocks', score, false);
    const stats = [['امتیاز', fa(score)], ['خط', fa(g.lines)], ['بهترین کمبو', '×' + fa(Math.max(1, g.top))]];
    const text = daily
      ? sp(`چالش امروزِ بلوک‌چین: ${fa(score)} امتیاز گرفتم! تو چند می‌گیری؟`, `چالش امروزِ بلوک‌چین: با هم ${fa(score)} امتیاز گرفتیم! تو چند می‌گیری؟`)
      : sp(`توی بلوک‌چین ${fa(score)} امتیاز گرفتم!`, `توی بلوک‌چین با هم ${fa(score)} امتیاز گرفتیم!`);
    if (daily) { g.done = true; save(); }
    else { st.free = null; save(); }
    reward({
      game: 'blocks', stars: starsFor(score, daily), record, stats, share: text,
      nextLabel: daily ? 'بازی آزاد' : 'یه دست دیگه',
      onNext: () => open('free'),
    });
    if (daily) showDone();
  }
  // The daily challenge is played once; afterwards the board stays as it ended.
  function showDone() {
    const foot = root.querySelector('.bk-foot');
    if (foot) foot.innerHTML = `<span class="bk-rot">✓ چالش امروز: <b>${fa(g.score)}</b> امتیاز. فردا دوباره!</span>`;
    tipEl.textContent = '';
  }

  function askEnd() {
    if (ending || g.over) return;
    Sound.tap();
    if (!g.moves) { toast('هنوز که شروع نکردی 😄'); return; }
    const s = el(`<div class="sheet"><div class="sheet-card">
      <h2>تمومش کنم؟</h2>
      <p>${mode === 'day' ? 'چالش امروز فقط یه بار بازی می‌شه. امتیازت همین‌جا ثبت می‌شه.' : 'امتیازت ثبت می‌شه و یه بازی تازه شروع می‌شه.'}</p>
      <button class="btn primary yes">آره، ثبت کن (${fa(g.score)} امتیاز)</button>
      <button class="btn ghost no">نه، ادامه می‌دم</button>
    </div></div>`);
    s.querySelector('.no').onclick = () => { Sound.tap(); s.remove(); };
    s.querySelector('.yes').onclick = () => { s.remove(); g.over = true; save(); Buddy.watch(false); result(); };
    s.addEventListener('click', (e) => { if (e.target === s) s.remove(); });
    document.body.appendChild(s);
  }

  function help() {
    const demo = (p) => miniHtml(p, 16);
    const s = el(`<div class="sheet"><div class="sheet-card bk-how">
      <h2>بلوک‌چین چطوریه؟</h2>
      <div class="bk-how-row">${demo({ s: 7, r: 0 })}<span>قطعه‌ها رو از پایین <b>بکش</b> و روی تخته جا بده.</span></div>
      <div class="bk-how-row"><span class="bk-how-line">${'<i></i>'.repeat(6)}</span><span>هر <b>ردیف یا ستونی</b> که پُر بشه می‌ترکه و جا باز می‌شه.</span></div>
      <div class="bk-how-row"><span class="bk-how-x">×۳</span><span>پشت‌سرهم بترکون تا <b>کمبو</b> بره بالا؛ امتیاز چند برابر می‌شه.</span></div>
      <div class="bk-how-row"><span class="bk-how-x">🔄</span><span>روی قطعه <b>بزن</b> تا بچرخه. چرخش محدوده؛ با دوبل یکی جایزه می‌گیری.</span></div>
      <p>وقتی هیچ قطعه‌ای جا نشه، بازی تمومه. «چالش امروز» سی تا قطعه‌ست و برای همه یه‌جوره؛ ببین کی بیشتر می‌گیره.</p>
      <button class="btn primary go">بزن بریم!</button>
    </div></div>`);
    const close = () => { s.remove(); if (!st.tip) { st.tip = true; save(); } };
    s.querySelector('.go').onclick = () => { Sound.tap(); close(); };
    s.addEventListener('click', (e) => { if (e.target === s) close(); });
    document.body.appendChild(s);
  }

  // For the app's home screen.
  function stats() {
    const s = store.get(pkey('blocks'), null) || {};
    const best = Progress.best('blocks') || 0;
    const live = s.free && !s.free.over && s.free.moves ? s.free.score : 0;
    return {
      best,
      sub: live ? 'ادامه‌ی بازی: ' + fa(live) + ' امتیاز' : best ? 'رکورد: ' + fa(best) : '',
    };
  }

  App.games.blocks = {
    mount, unmount, stats,
    _t: { N, SHAPES, ROT, fits, anyFit, fullLines, newGame, place, canMove, starsFor, pickPiece, seeded, seedOf, newTray, filled, dayPlan, botFinishes, DAY_TRAYS },
  };
})();
