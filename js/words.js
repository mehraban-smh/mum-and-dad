/* واژه‌چین — make Persian words from a wheel of letters. Tap letters or slide a finger across them. */
(function () {
  'use strict';
  const { el, esc, fa, store, shuffle, Sound, reward, topbar, toast, pkey } = App.util;

  // l = letters on the wheel, w = words to find, b = extra real words (praised, not required)
  const RAW_LEVELS = [
    { l: 'ابر',     w: ['ابر', 'بار', 'با', 'بر'] },
    { l: 'پدر',     w: ['پدر', 'پر', 'در', 'رد'] },
    { l: 'گلاب',    w: ['گلاب', 'بال', 'گل', 'لب'], b: ['با'] },
    { l: 'نامه',    w: ['نامه', 'همان', 'ماه', 'نام', 'مه'], b: ['ما', 'نه', 'امن', 'نما'] },
    { l: 'کتاب',    w: ['کتاب', 'تاب', 'کت', 'تک', 'بت'], b: ['تا', 'با', 'باک'] },
    { l: 'مادر',    w: ['مادر', 'مدار', 'مرد', 'مار', 'دام', 'رام'], b: ['دار', 'دم', 'در', 'رد', 'ما', 'امر', 'دارم'] },
    { l: 'حافظه',   w: ['حافظه', 'حافظ', 'حفظ'] },
    { l: 'دوست',    w: ['دوست', 'دست', 'سود', 'دو', 'تو'], b: ['سو'] },
    { l: 'درست',    w: ['درست', 'دست', 'سرد', 'ترد', 'سر', 'در'], b: ['رد', 'دسر'] },
    { l: 'گردن',    w: ['گردن', 'گرد', 'نرد', 'رند', 'نر'], b: ['در', 'رد'] },
    { l: 'بهار',    w: ['بهار', 'راه', 'ابر', 'بار', 'بها', 'به'], b: ['رها', 'بر', 'با'] },
    { l: 'باغچه',   w: ['باغچه', 'بچه', 'باغ', 'چه'], b: ['به', 'بها', 'با'] },
    { l: 'شیرین',   w: ['شیرین', 'شیر', 'ریش', 'نیش', 'نی'] },
    { l: 'ناهار',   w: ['ناهار', 'انار', 'هنر', 'راه', 'نهر', 'ران'], b: ['رها', 'نر', 'نه'] },
    { l: 'ستاره',   w: ['ستاره', 'راست', 'هست', 'تار', 'راه', 'سه'], b: ['سار', 'سر', 'است', 'رها', 'تره'] },
    { l: 'کبوتر',   w: ['کبوتر', 'تبر', 'تور', 'کور', 'کت', 'رو'], b: ['بور', 'تک', 'بت', 'بر', 'رب'] },
    { l: 'فرشته',   w: ['فرشته', 'رشته', 'فرش', 'شتر', 'هشت'], b: ['رشت', 'تره', 'شر'] },
    { l: 'سبزیا',   w: ['زیبا', 'بازی', 'سبزی', 'سبز', 'سیب', 'ساز'], b: ['باز', 'بز', 'یاس'] },
    { l: 'یادگار',  w: ['یادگار', 'دریا', 'دیگر', 'یاد', 'یار', 'دیگ'], b: ['دار', 'گرد', 'گاری', 'گدا'] },
    { l: 'مهربان',  w: ['مهربان', 'بهار', 'همان', 'نامه', 'مهر', 'ماه', 'بام'], b: ['نام', 'راه', 'رمان', 'امن', 'ابر', 'بار', 'ران', 'هنر', 'نهر', 'بره', 'مربا'] },
    { l: 'خانواده', w: ['خانواده', 'خانه', 'دانه', 'نوه', 'هوا', 'دوا'], b: ['خواند', 'ناخدا', 'خان', 'نوا', 'ده', 'نه', 'دو', 'او'] },
  ];

  // Use Persian ی and ک everywhere.
  const norm = (s) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, '');
  const LEVELS = RAW_LEVELS.map((L) => ({
    letters: [...norm(L.l)],
    words: L.w.map(norm).sort((a, b) => a.length - b.length),
    bonus: (L.b || []).map(norm),
  }));

  // ── State ──────────────────────────────────────────────────
  let root = null, st = null, L = null, sel = [], slotsEl = null, curEl = null, wheel = null, svg = null;
  let letterEls = [], centers = [], drag = null, pointerPos = null;

  function load() {
    st = store.get(pkey('words'), null) || { level: 0, found: [], hints: {}, bonus: [] };
    if (st.level >= LEVELS.length) st.level = 0;
    L = LEVELS[st.level];
  }
  const save = () => store.set(pkey('words'), st);

  function mount(r) {
    root = r;
    load();
    render();
  }

  function unmount() {
    window.removeEventListener('resize', layoutWheel);
  }

  function render() {
    unmount();
    root.innerHTML = '';
    sel = [];
    const s = el(`<section class="screen words">
      ${topbar('واژه‌چین', `<span class="chip">مرحله‌ی ${fa(st.level + 1)}</span>`)}
      <div class="slots ${L.words.length > 4 ? 'two' : ''}"></div>
      <div class="current"></div>
      <div class="wheel-wrap"><div class="wheel"><svg></svg><button class="shuffle" aria-label="جابه‌جا کردن حروف">🔄</button></div></div>
      <div class="tools">
        <button class="tool hint">💡 راهنما</button>
        <button class="tool erase">⌫ پاک کن</button>
        <button class="tool primary ok">✓ تأیید</button>
      </div>
    </section>`);
    slotsEl = s.querySelector('.slots');
    curEl = s.querySelector('.current');
    wheel = s.querySelector('.wheel');
    svg = s.querySelector('svg');

    const order = shuffle(L.letters.map((_, i) => i));
    letterEls = order.map((i) => {
      const b = document.createElement('button');
      b.className = 'letter';
      b.dataset.i = i;
      b.textContent = L.letters[i];
      wheel.appendChild(b);
      return b;
    });

    s.querySelector('.shuffle').onclick = () => {
      Sound.tap();
      shuffle(letterEls);
      clearSel();
      layoutWheel();
    };
    s.querySelector('.hint').onclick = hint;
    s.querySelector('.erase').onclick = () => { if (sel.length) { sel.pop(); Sound.tap(); paintSel(); } };
    s.querySelector('.ok').onclick = () => submit();

    wheel.addEventListener('pointerdown', onDown);
    wheel.addEventListener('pointermove', onMove);
    wheel.addEventListener('pointerup', onUp);
    wheel.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', layoutWheel);

    root.appendChild(s);
    paintSlots();
    paintSel();
    layoutWheel();
  }

  // ── Wheel layout ───────────────────────────────────────────
  function layoutWheel() {
    if (!wheel) return;
    const n = letterEls.length;
    const W = Math.min(290, Math.round(window.innerWidth * 0.74));
    const btn = n <= 4 ? 76 : n <= 6 ? 68 : 62;
    wheel.style.width = wheel.style.height = W + 'px';
    const R = W / 2 - btn / 2 - 8;
    centers = [];
    letterEls.forEach((b, k) => {
      const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
      const x = W / 2 + R * Math.cos(a), y = W / 2 + R * Math.sin(a);
      b.style.width = b.style.height = btn + 'px';
      b.style.left = (x - btn / 2) + 'px';
      b.style.top = (y - btn / 2) + 'px';
      b.style.fontSize = Math.round(btn * 0.46) + 'px';
      centers[+b.dataset.i] = [x, y];
    });
    svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
    drawLine();
  }

  function drawLine() {
    if (!svg) return;
    const pts = sel.map((i) => centers[i]).filter(Boolean);
    if (drag && drag.active && pointerPos && pts.length) pts.push(pointerPos);
    svg.innerHTML = pts.length > 1
      ? `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#1d7874" stroke-opacity=".35" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';
  }

  // ── Selecting letters: tap one by one, or slide across ─────
  function letterAt(x, y) {
    const t = document.elementFromPoint(x, y);
    return t && t.closest ? t.closest('.letter') : null;
  }

  function onDown(e) {
    const b = e.target.closest('.letter');
    if (!b) return;
    e.preventDefault();
    const i = +b.dataset.i;
    drag = { active: true, moved: false, removeOnUp: false };
    if (sel.includes(i)) {
      if (sel[sel.length - 1] === i) drag.removeOnUp = true;
    } else {
      sel.push(i);
      Sound.tap();
    }
    try { wheel.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    paintSel();
  }

  function onMove(e) {
    if (!drag || !drag.active) return;
    const rect = wheel.getBoundingClientRect();
    pointerPos = [e.clientX - rect.left, e.clientY - rect.top];
    const b = letterAt(e.clientX, e.clientY);
    if (b) {
      const i = +b.dataset.i;
      if (!sel.includes(i)) {
        sel.push(i); drag.moved = true; drag.removeOnUp = false; Sound.tap(); paintSel();
      } else if (sel.length >= 2 && sel[sel.length - 2] === i) {
        sel.pop(); drag.moved = true; drag.removeOnUp = false; paintSel();
      }
    }
    drawLine();
  }

  function onUp() {
    if (!drag || !drag.active) return;
    const d = drag;
    drag.active = false;
    pointerPos = null;
    if (d.moved && sel.length >= 2) submit();
    else if (!d.moved && d.removeOnUp) { sel.pop(); paintSel(); }
    drawLine();
  }

  function clearSel() { sel = []; paintSel(); }

  function paintSel() {
    letterEls.forEach((b) => b.classList.toggle('on', sel.includes(+b.dataset.i)));
    const w = sel.map((i) => L.letters[i]).join('');
    curEl.classList.remove('shake');
    curEl.innerHTML = w ? esc(w) : '<span class="ph">حروف را یکی‌یکی لمس کنید، یا انگشتتان را روی آنها بکشید</span>';
    drawLine();
  }

  // ── Word slots ─────────────────────────────────────────────
  function paintSlots(justFound) {
    slotsEl.innerHTML = L.words.map((w) => {
      const long = w.length >= 5 ? ' long' : '';
      if (st.found.includes(w)) {
        return `<div class="slot found${long}${w === justFound ? ' just' : ''}"><span class="word">${esc(w)}</span></div>`;
      }
      const shown = st.hints[w] || [];
      const boxes = [...w].map((ch, k) => shown.includes(k)
        ? `<span class="box hinted">${esc(ch)}</span>` : '<span class="box"></span>').join('');
      return `<div class="slot${long}">${boxes}</div>`;
    }).join('');
  }

  function submit() {
    const w = sel.map((i) => L.letters[i]).join('');
    if (w.length < 2) {
      if (w.length) toast('دست‌کم دو حرف انتخاب کنید');
      return;
    }
    if (L.words.includes(w)) {
      if (st.found.includes(w)) { toast('این کلمه را قبلاً پیدا کرده‌اید'); Sound.soft(); clearSel(); return; }
      st.found.push(w);
      save();
      clearSel();
      paintSlots(w);
      if (st.found.length === L.words.length) { win(); return; }
      Sound.good();
      toast('آفرین! «' + w + '»', 'good');
      return;
    }
    if (L.bonus.includes(w)) {
      if (!st.bonus.includes(w)) {
        st.bonus.push(w); save();
        Sound.good();
        toast('👏 این هم یک کلمه‌ی درست است!', 'good');
      } else {
        toast('این کلمه را قبلاً گفته‌اید');
      }
      clearSel();
      return;
    }
    Sound.soft();
    toast('«' + w + '» در این مرحله نیست');
    curEl.classList.remove('shake');
    void curEl.offsetWidth;
    curEl.classList.add('shake');
    setTimeout(clearSel, 650);
  }

  function hint() {
    const w = L.words.find((x) => !st.found.includes(x));
    if (!w) return;
    const shown = st.hints[w] || (st.hints[w] = []);
    let k = 0;
    while (shown.includes(k)) k++;
    shown.push(k);
    Sound.tap();
    if (shown.length >= w.length) {
      st.found.push(w);
      save();
      paintSlots(w);
      if (st.found.length === L.words.length) { win(); return; }
      return;
    }
    save();
    paintSlots();
  }

  function win() {
    const last = st.level + 1 >= LEVELS.length;
    st = { level: last ? 0 : st.level + 1, found: [], hints: {}, bonus: [] };
    save();
    store.set(pkey('words-done'), store.get(pkey('words-done'), 0) + 1);
    L = LEVELS[st.level];
    if (last) toast('همه‌ی مراحل تمام شد! از اول شروع می‌کنیم 🎉', 'good');
    reward({ nextLabel: 'مرحله‌ی بعد', onNext: render });
  }

  App.games.words = { mount, unmount, _levels: LEVELS };
})();
