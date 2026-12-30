/* واژه‌چین — make Persian words from a wheel of letters. Tap letters or slide a finger
 * across them. Letters fly into place, each level earns stars, and a map shows the journey. */
(function () {
  'use strict';
  const { el, esc, fa, sp, store, shuffle, Sound, FX, Buddy, reward, topbar, toast, pkey } = App.util;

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
  // The first levels are written by hand; hundreds more come from js/word-levels.js.
  const LEVELS = RAW_LEVELS.concat(window.WORD_LEVELS || []).map((L) => ({
    letters: [...norm(L.l)],
    words: L.w.map(norm).sort((a, b) => a.length - b.length),
    bonus: (L.b || []).map(norm),
  }));
  const CH = 20, CHAPTERS = Math.ceil(LEVELS.length / CH);   // the map shows one chapter of levels at a time
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SHUFFLE_ICON = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 0 1-14 5.3"/><path d="M4 12a8 8 0 0 1 14-5.300"/><path d="M18 2.500v4.500h-4.500"/><path d="M6 21.500V17h4.500"/></svg>';

  // ── State ──────────────────────────────────────────────────
  let root = null, st = null, L = null, sel = [], slotsEl = null, curEl = null, wheel = null, svg = null, countEl = null;
  let letterEls = [], centers = [], slotMap = {}, drag = null, pointerPos = null, almostSaid = false;

  function load() {
    const s = store.get(pkey('words'), null) || {};
    st = {
      level: s.level || 0,
      max: s.max == null ? (s.level || 0) : s.max,
      stars: s.stars || {},
      found: s.found || [], hints: s.hints || {}, bonus: s.bonus || [], used: s.used || 0,
      jar: s.jar || 0, free: s.free || 0,       // extra words fill a jar; a full jar pays a free hint
    };
    if (st.level >= LEVELS.length) st.level = LEVELS.length - 1;
    if (st.max >= LEVELS.length) st.max = LEVELS.length - 1;
    const was = st.max;
    while (st.stars[st.max] && st.max < LEVELS.length - 1) st.max++;   // new levels were added after the one they finished last
    L = LEVELS[st.level];
    if (st.max > was && st.level === was && !st.found.length) openLevel(st.max);   // …so carry on with the first new one
  }
  const save = () => store.set(pkey('words'), st);
  const JAR = 5;
  function openLevel(i) {
    st.level = i;
    st.found = []; st.hints = {}; st.bonus = []; st.used = 0;
    L = LEVELS[i];
    save();
  }

  function mount(r) {
    root = r;
    load();
    render();
  }

  function unmount() {
    window.removeEventListener('resize', layoutWheel);
  }

  // ── The game screen ────────────────────────────────────────
  function render() {
    unmount();
    root.innerHTML = '';
    L = LEVELS[st.level];
    sel = []; almostSaid = false;
    const s = el(`<section class="screen words">
      ${topbar('واژه‌چین', '<button class="chip map-btn">🗺️ مرحله‌ها</button>')}
      <div class="pad">
        <div class="statbar"><span>مرحله‌ی <b>${fa(st.level + 1)}</b></span><span class="jar" aria-label="کلمه‌های اضافه"></span><span class="count"></span></div>
        <div class="slots"></div>
        <div class="current"></div>
        <div class="wheel-wrap"><div class="wheel"><svg></svg><button class="shuffle" aria-label="جابه‌جا کردن حروف">${SHUFFLE_ICON}</button></div></div>
        <div class="tools">
          <button class="tool hint">💡 راهنما</button>
          <button class="tool erase">⌫ پاک کن</button>
          <button class="tool primary ok">✓ تأیید</button>
        </div>
      </div>
    </section>`);
    slotsEl = s.querySelector('.slots');
    curEl = s.querySelector('.current');
    wheel = s.querySelector('.wheel');
    svg = s.querySelector('.wheel svg');
    countEl = s.querySelector('.count');

    const order = shuffle(L.letters.map((_, i) => i));
    letterEls = order.map((i) => {
      const b = document.createElement('button');
      b.className = 'letter';
      b.dataset.i = i;
      b.textContent = L.letters[i];
      wheel.appendChild(b);
      return b;
    });

    const shuffleBtn = s.querySelector('.shuffle');
    shuffleBtn.onclick = () => {
      Sound.flip();
      shuffle(letterEls);
      clearSel();
      layoutWheel();
      shuffleBtn.classList.remove('spin');
      void shuffleBtn.offsetWidth;
      shuffleBtn.classList.add('spin');
    };
    s.querySelector('.hint').onclick = hint;
    s.querySelector('.erase').onclick = () => { if (sel.length) { sel.pop(); Sound.tap(); paintSel(); } };
    s.querySelector('.ok').onclick = () => submit();
    s.querySelector('.map-btn').onclick = () => { Sound.tap(); renderMap(); };

    wheel.addEventListener('pointerdown', onDown);
    wheel.addEventListener('pointermove', onMove);
    wheel.addEventListener('pointerup', onUp);
    wheel.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', layoutWheel);

    root.appendChild(s);
    buildSlots();
    paintSel();
    paintCount();
    paintJar();
    layoutWheel();
    Buddy.watch(true);
    if (!st.found.length) setTimeout(() => Buddy.say('start', { chance: 0.6 }), 500);
  }

  function paintCount() {
    countEl.innerHTML = `<b>${fa(st.found.length)}</b> از <b>${fa(L.words.length)}</b> کلمه`;
  }

  // The jar of extra words, and the free hints it has paid out.
  function paintJar() {
    const jar = root.querySelector('.jar'), btn = root.querySelector('.tool.hint');
    if (!jar || !btn) return;
    let dots = '';
    for (let i = 0; i < JAR; i++) dots += `<i class="${i < st.jar ? 'on' : ''}"></i>`;
    jar.innerHTML = dots + '<em>🎁</em>';
    btn.innerHTML = st.free ? `💡 راهنما <em class="free">${fa(st.free)} رایگان</em>` : '💡 راهنما';
  }

  // ── Wheel layout ───────────────────────────────────────────
  function layoutWheel() {
    if (!wheel || !wheel.isConnected) return;
    const n = letterEls.length;
    const W = Math.min(270, Math.round(window.innerWidth * 0.7));
    const btn = n <= 4 ? 74 : n <= 6 ? 66 : 60;
    wheel.style.width = wheel.style.height = W + 'px';
    const R = W / 2 - btn / 2 - 10;
    centers = [];
    letterEls.forEach((b, k) => {
      const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
      const x = W / 2 + R * Math.cos(a), y = W / 2 + R * Math.sin(a);
      b.style.width = b.style.height = btn + 'px';
      b.style.left = (x - btn / 2) + 'px';
      b.style.top = (y - btn / 2) + 'px';
      b.style.fontSize = Math.round(btn * 0.5) + 'px';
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
      ? `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#ffd93b" stroke-opacity=".9" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';
  }

  // ── Selecting letters: tap one by one, or slide across ─────
  function letterAt(x, y) {
    const t = document.elementFromPoint(x, y);
    return t && t.closest ? t.closest('.letter') : null;
  }
  function addLetter(i) {
    sel.push(i);
    Sound.note(sel.length - 1, { dur: 0.25, vol: 0.1 });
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
      addLetter(i);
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
        addLetter(i); drag.moved = true; drag.removeOnUp = false; paintSel();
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
    curEl.innerHTML = w ? `<span class="word">${esc(w)}</span>`
      : '<span class="ph">حروف را یکی‌یکی لمس کنید،<br>یا انگشتتان را روی آنها بکشید</span>';
    drawLine();
  }

  // ── Word slots ─────────────────────────────────────────────
  function buildSlots() {
    slotsEl.className = 'slots' + (L.words.length > 4 ? ' two' : '');
    slotsEl.innerHTML = '';
    slotMap = {};
    L.words.forEach((w) => {
      const d = document.createElement('div');
      d.className = 'slot' + (w.length >= 5 ? ' long' : '');
      const boxes = [...w].map(() => {
        const b = document.createElement('span');
        b.className = 'box';
        d.appendChild(b);
        return b;
      });
      slotMap[w] = { el: d, boxes };
      slotsEl.appendChild(d);
      if (st.found.includes(w)) fillSlot(w, false);
      else (st.hints[w] || []).forEach((k) => { boxes[k].textContent = [...w][k]; });
    });
  }

  function popBox(b, delay) {
    b.classList.remove('pop');
    b.style.animationDelay = (delay || 0) + 'ms';
    void b.offsetWidth;
    b.classList.add('pop');
  }

  function fillSlot(w, animate) {
    const s = slotMap[w];
    s.el.classList.add('found');
    s.boxes.forEach((b, k) => {
      b.textContent = [...w][k];
      if (animate) popBox(b, k * 60);
    });
  }

  // Letters leave the wheel and land in their boxes.
  function flyWord(w, picked) {
    const s = slotMap[w];
    if (reducedMotion || !document.body.animate) { fillSlot(w, true); return; }
    picked.forEach((li, k) => {
      const from = letterEls.find((b) => +b.dataset.i === li);
      const to = s.boxes[k];
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      const ch = L.letters[li];
      const f = document.createElement('div');
      f.className = 'fly';
      f.textContent = ch;
      f.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;font-size:${Math.round(a.width * 0.5)}px`;
      document.body.appendChild(f);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      const sc = b.width / a.width;
      const anim = f.animate([
        { transform: 'translate(0,0) scale(1)' },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.6 - 30}px) scale(${(1 + sc) / 2})`, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(${sc})` },
      ], { duration: 430, delay: k * 70, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' });
      anim.onfinish = () => {
        f.remove();
        to.textContent = ch;
        if (k === picked.length - 1) {
          s.el.classList.add('found');
          s.boxes.forEach((bx, n) => popBox(bx, n * 40));
          FX.burstAt(s.el, { count: 12, power: 150, size: 7 });
        } else popBox(to, 0);
      };
    });
  }

  function submit() {
    const picked = sel.slice();
    const w = picked.map((i) => L.letters[i]).join('');
    if (w.length < 2) {
      if (w.length) toast('دست‌کم دو حرف انتخاب کنید');
      return;
    }
    if (L.words.includes(w)) {
      if (st.found.includes(w)) { toast('این کلمه را قبلاً پیدا کرده‌اید'); Sound.soft(); clearSel(); return; }
      st.found.push(w);
      save();
      flyWord(w, picked);
      clearSel();
      paintCount();
      const left = L.words.length - st.found.length;
      if (!left) { win(); return; }
      Sound.great();
      if (left === 1 && L.words.length > 3 && !almostSaid) { almostSaid = true; Buddy.say('almost', { force: true }); }
      else Buddy.say('good', { chance: 0.45, gap: 7000 });
      return;
    }
    if (L.bonus.includes(w)) {
      if (!st.bonus.includes(w)) {
        st.bonus.push(w);
        st.jar++;
        const full = st.jar >= JAR;
        if (full) { st.jar = 0; st.free++; }
        save();
        paintJar();
        FX.burstAt(curEl, { count: 10, power: 150, size: 7 });
        if (full) {
          Sound.great();
          FX.burstAt(root.querySelector('.jar'), { count: 22, power: 200 });
          toast('🎁 شیشه پر شد: یک راهنمای رایگان!', 'good');
        } else {
          Sound.good();
          if (!Buddy.say('bonus', { gap: 2500 })) toast('👏 این هم یک کلمه‌ی درست است!', 'good');
        }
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
    Buddy.say('oops', { chance: 0.3, gap: 12000 });
    setTimeout(clearSel, 650);
  }

  function hint() {
    const w = L.words.find((x) => !st.found.includes(x));
    if (!w) return;
    const shown = st.hints[w] || (st.hints[w] = []);
    let k = 0;
    while (shown.includes(k)) k++;
    shown.push(k);
    if (st.free) st.free--; else st.used++;      // a free hint does not cost a star
    paintJar();
    Sound.good();
    const box = slotMap[w].boxes[k];
    box.textContent = [...w][k];
    popBox(box, 0);
    FX.burstAt(box, { count: 6, power: 110, size: 6 });
    if (shown.length >= w.length) {
      st.found.push(w);
      fillSlot(w, true);
      paintCount();
      save();
      if (st.found.length === L.words.length) win();
      return;
    }
    save();
  }

  function win() {
    const lvl = st.level;
    const stars = st.used === 0 ? 3 : st.used <= 2 ? 2 : 1;
    const hintsUsed = st.used, extra = st.bonus.length;
    const last = lvl + 1 >= LEVELS.length;
    st.stars[lvl] = Math.max(st.stars[lvl] || 0, stars);
    st.max = Math.max(st.max, Math.min(LEVELS.length - 1, lvl + 1));
    openLevel(last ? lvl : lvl + 1);
    Buddy.watch(false);
    reward({
      game: 'words', stars,
      stats: [['مرحله', fa(lvl + 1)], ['راهنما', fa(hintsUsed)], ['کلمه‌ی اضافه', fa(extra)]],
      share: sp(`مرحله‌ی ${fa(lvl + 1)} واژه‌چین را تمام کردم!`, `با هم مرحله‌ی ${fa(lvl + 1)} واژه‌چین را تمام کردیم!`),
      nextLabel: last ? 'دیدن همه‌ی مرحله‌ها' : 'مرحله‌ی بعد',
      onNext: last ? () => renderMap() : render,
    });
  }

  // ── The map of levels ──────────────────────────────────────
  // The levels are shown one chapter at a time, so the map stays short however many there are.
  function renderMap(ch) {
    unmount();
    Buddy.watch(false);
    root.innerHTML = '';
    const open = Math.floor(st.max / CH);         // the furthest chapter they have reached
    ch = Math.max(0, Math.min(open, ch == null ? Math.floor(st.level / CH) : ch));
    const from = ch * CH, n = Math.min(CH, LEVELS.length - from), stepY = 112;
    const pos = (k) => [150 + 100 * Math.sin((from + k) * 1.05), 62 + k * stepY];
    const H = 62 + (n - 1) * stepY + 90;
    const total = Object.keys(st.stars).reduce((a, k) => a + (st.stars[k] || 0), 0);
    const pts = Array.from({ length: n }, (_, k) => pos(k));
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let k = 1; k < n; k++) {
      const my = (pts[k - 1][1] + pts[k][1]) / 2;
      d += ` C${pts[k - 1][0]} ${my} ${pts[k][0]} ${my} ${pts[k][0]} ${pts[k][1]}`;
    }
    const s = el(`<section class="screen">
      ${topbar('مرحله‌ها', '<button class="chip back">بازی</button>')}
      <div class="pad map-wrap">
        <p class="lead">⭐ ${fa(total)} ستاره — مرحله‌ی <b>${fa(st.max + 1)}</b> از ${fa(LEVELS.length)}</p>
        <div class="chap">
          <button class="chip prev" ${ch === 0 ? 'disabled' : ''}>→ قبلی</button>
          <button class="chip all">فصل ${fa(ch + 1)} از ${fa(CHAPTERS)} ▾</button>
          <button class="chip next" ${ch >= open ? 'disabled' : ''}>بعدی ←</button>
        </div>
        <div class="map" style="height:${H}px">
          <svg viewBox="0 0 300 ${H}" preserveAspectRatio="none">
            <path d="${d}" fill="none" stroke="#4a3d94" stroke-width="12" stroke-linecap="round" stroke-dasharray="2 22"/>
          </svg>
          ${pts.map((p, k) => {
            const i = from + k, stars = st.stars[i] || 0;
            const state = stars ? 'done' : i === st.max ? 'current' : i < st.max ? 'done' : 'locked';
            return `<button class="node ${state} ${i >= 999 ? 'wide' : ''}" data-i="${i}" style="left:${p[0]}px;top:${p[1]}px">
              ${state === 'locked' ? '🔒' : fa(i + 1)}
              ${stars ? `<span class="st">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>` : ''}
            </button>`;
          }).join('')}
        </div>
        ${ch < open ? '<button class="btn primary more">فصل بعد</button>' : ''}
      </div>
    </section>`);
    s.querySelectorAll('.node').forEach((b) => {
      b.onclick = () => {
        const i = +b.dataset.i;
        if (i > st.max) { Sound.soft(); toast('اول مرحله‌های قبلی را تمام کنید'); return; }
        Sound.good();
        if (i !== st.level || !st.found.length) openLevel(i);
        render();
      };
    });
    s.querySelector('.back').onclick = () => { Sound.tap(); render(); };
    s.querySelector('.prev').onclick = () => { Sound.tap(); renderMap(ch - 1); };
    s.querySelector('.next').onclick = () => { Sound.tap(); renderMap(ch + 1); };
    const more = s.querySelector('.more');
    if (more) more.onclick = () => { Sound.tap(); renderMap(ch + 1); };
    s.querySelector('.all').onclick = () => {
      Sound.tap();
      const sh = el(`<div class="sheet"><div class="sheet-card">
        <h2>فصل‌ها</h2>
        <p>هر فصل ${fa(CH)} مرحله دارد. فصل‌های بعدی با تمام کردن مرحله‌ها باز می‌شوند.</p>
        <div class="chap-grid">
          ${Array.from({ length: CHAPTERS }, (_, c) => `<button data-c="${c}" class="${c > open ? 'locked' : c === open ? 'cur' : 'done'}">${fa(c + 1)}</button>`).join('')}
        </div>
        <button class="btn ghost close">بستن</button>
      </div></div>`);
      sh.addEventListener('click', (e) => { if (e.target === sh) sh.remove(); });
      sh.querySelector('.close').onclick = () => sh.remove();
      sh.querySelectorAll('[data-c]').forEach((b) => {
        b.onclick = () => {
          if (+b.dataset.c > open) { Sound.soft(); return; }
          Sound.tap();
          sh.remove();
          renderMap(+b.dataset.c);
        };
      });
      document.body.appendChild(sh);
      const cur = sh.querySelector('.cur');
      if (cur) cur.scrollIntoView({ block: 'center' });
    };
    root.appendChild(s);
    window.scrollTo(0, 0);
    const cur = s.querySelector('.node.current') || s.querySelector(`.node[data-i="${st.level}"]`);
    if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 50);
  }

  App.games.words = { mount, unmount, _levels: LEVELS };
})();
