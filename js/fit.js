/* ورزش — walking (a timer or "I already walked"), and stretching routines in
 * three levels, shown move by move with a countdown. Everything is kept on
 * the phone, per player: minutes per day, this week's total, and an estimate
 * of steps and calories. */
(function () {
  'use strict';
  const { el, fa, sp, store, clock, Sound, FX, Buddy, reward, topbar, toast, pkey, dayKey } = App.util;
  const C = window.APP_CONFIG || {};
  const CFG = C.fit || {};
  const M = window.Moves;
  const WEEK_GOAL = CFG.weekGoal || 150;       // minutes of movement a week
  const STEPS_PER_MIN = 100, KCAL_WALK = 3.5, KCAL_STRETCH = 2.5;   // rough estimates
  const DAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];                  // the week starts on Saturday
  const READY = 6;                             // seconds to get ready before each move

  const LEVELS = [
    { key: 'l1', n: '۱', title: 'نشسته روی صندلی', note: 'آسان', c: '#2a9d6a',
      need: 'یک صندلی محکم و بدون چرخ لازم است.',
      list: ['breathe', 'neckTilt', 'neckTurn', 'shrug', 'sideReach', 'kneeExt', 'ankle', 'sitMarch', 'hamstring'] },
    { key: 'l2', n: '۲', title: 'ایستاده، با کمک صندلی', note: 'متوسط', c: '#e99a23',
      need: 'یک صندلی محکم کنار خود بگذارید تا آن را بگیرید.',
      list: ['march', 'heelRaise', 'sideLeg', 'backLeg', 'squat', 'sitStand', 'calf', 'sideBend', 'shoulder', 'breatheUp'] },
    { key: 'l3', n: '۳', title: 'تعادل و قدرت', note: 'کامل‌تر', c: '#d3405c',
      need: 'یک صندلی محکم و یک دیوار خالی لازم است.',
      list: ['march', 'armCircles', 'wallPush', 'squat', 'sitStand', 'heelRaise', 'oneLeg', 'sideLeg', 'backLeg', 'calf', 'hamstring', 'sideBend', 'shoulder', 'breatheUp'] },
  ];
  const minutesOf = (lv) => Math.round(lv.list.reduce((s, id) => s + M.EX[id].secs + READY, 0) / 60);
  const num = (n) => fa(String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '٬'));
  const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

  // ── What is remembered ─────────────────────────────────────
  // days: { '2026-12-08': { w: minutes walked, s: steps typed in, x: minutes of stretching, n: routines } }
  function data() {
    const d = store.get(pkey('fit'), null) || {};
    d.days = d.days || {};
    d.done = d.done || {};
    return d;
  }
  function save(d) {
    const keys = Object.keys(d.days).sort();
    while (keys.length > 70) delete d.days[keys.shift()];
    store.set(pkey('fit'), d);
  }
  const dayOf = (d, key) => Object.assign({ w: 0, s: 0, x: 0, n: 0 }, d.days[key]);
  const walkGoal = (d) => d.goal || CFG.walkGoal || 20;

  function today() {
    const t = dayOf(data(), dayKey());
    return {
      w: t.w, x: t.x, mins: t.w + t.x,
      steps: t.s || t.w * STEPS_PER_MIN, counted: !!t.s,
      kcal: t.w * KCAL_WALK + t.x * KCAL_STRETCH,
    };
  }
  function week() {
    const now = new Date(), since = (now.getDay() + 1) % 7, d = data();
    const days = [];
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const dt = new Date(now);
      dt.setDate(now.getDate() - since + i);
      const t = dayOf(d, dayKey(dt));
      total += t.w + t.x;
      days.push({ label: DAYS[i], mins: t.w + t.x, today: i === since, future: i > since });
    }
    return { days, total };
  }

  // ── Screen state ───────────────────────────────────────────
  let root = null, figs = [], ticker = null, wake = null, player = null;

  function clear() {
    clearInterval(ticker);
    ticker = null;
    figs.forEach((f) => f.stop());
    figs = [];
    if (player) { player = null; keepAwake(false); }
  }
  function mount(r) { root = r; renderHome(); }
  function unmount() { clear(); }

  // Keeps the screen on while a routine is running (where the phone allows it).
  async function keepAwake(on) {
    try {
      if (on) {
        if (!wake && navigator.wakeLock) {
          wake = await navigator.wakeLock.request('screen');
          wake.addEventListener('release', () => { wake = null; });
        }
      } else if (wake) { const w = wake; wake = null; await w.release(); }
    } catch (e) { wake = null; }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && player && !player.paused) keepAwake(true);
  });

  function sheet(html) {
    const s = el(`<div class="sheet"><div class="sheet-card">${html}<button class="btn ghost close">بستن</button></div></div>`);
    s.addEventListener('click', (e) => { if (e.target === s) s.remove(); });
    s.querySelector('.close').onclick = () => s.remove();
    document.body.appendChild(s);
    return s;
  }

  // ── Home of the section ────────────────────────────────────
  function renderHome() {
    clear();
    Buddy.watch(false);
    const d = data(), s = today(), w = week(), goal = walkGoal(d);
    const elapsed = () => Math.max(0, (Date.now() - d.walk) / 1000);
    root.innerHTML = '';
    const scr = el(`<section class="screen fit">
      ${topbar('ورزش')}
      <div class="pad">
        <div class="week">
          <div class="week-head"><b>این هفته</b><span><b>${fa(w.total)}</b> از ${fa(WEEK_GOAL)} دقیقه</span></div>
          <div class="progress"><i style="width:${Math.min(100, Math.round(100 * w.total / WEEK_GOAL))}%"></i></div>
          <div class="week-days">
            ${w.days.map((x) => `<span class="wd ${x.mins ? 'on' : ''} ${x.today ? 'today' : ''} ${x.future ? 'future' : ''}"><i>${x.mins ? '✓' : ''}</i>${x.label}</span>`).join('')}
          </div>
          <div class="fstats">
            <div class="fstat"><b>${fa(s.mins)}</b>دقیقه امروز</div>
            <div class="fstat"><b>${num(s.steps)}</b>${s.counted ? 'قدم' : 'قدم (تقریبی)'}</div>
            <div class="fstat"><b>${num(s.kcal)}</b>کالری (تقریبی)</div>
          </div>
        </div>

        ${d.walk ? `<div class="walk live">
          <div class="walk-fig"></div>
          <div class="walk-text"><small>در حال پیاده‌روی…</small><div class="walk-clock">${clock(elapsed())}</div></div>
          <p class="walk-note">می‌توانید گوشی را قفل کنید و در جیب بگذارید؛ زمان حساب می‌شود.</p>
          <div class="walk-btns"><button class="btn rose stop">⏹ برگشتم</button><button class="btn ghost cancel">لغو</button></div>
        </div>` : `<div class="walk">
          <div class="walk-fig">${M.still('walk', 0)}</div>
          <div class="walk-text">
            <b>پیاده‌روی</b>
            <small>امروز ${fa(s.w)} از ${fa(goal)} دقیقه</small>
            <div class="progress"><i style="width:${Math.min(100, Math.round(100 * s.w / goal))}%"></i></div>
          </div>
          <div class="walk-btns"><button class="btn primary start">▶ شروع</button><button class="btn ghost log">✍️ قبلاً رفته‌ام</button></div>
          <button class="walk-goal">هدف هر روز: ${fa(goal)} دقیقه — <u>تغییر</u></button>
        </div>`}

        <h2 class="section-title">نرمش و حرکات کششی</h2>
        <div class="opts">
          ${LEVELS.map((lv, i) => `<button class="opt" data-lv="${i}" style="--i:${i};--c:${lv.c}">
            <span class="lv">${lv.n}</span>
            <span class="opt-text"><b>${lv.title}</b><small>${lv.note} — ${fa(lv.list.length)} حرکت، حدود ${fa(minutesOf(lv))} دقیقه</small></span>
            ${d.done[lv.key] ? `<span class="rec">انجام‌شده<b>${fa(d.done[lv.key])}</b>بار</span>` : ''}
          </button>`).join('')}
        </div>
        <div class="fit-links">
          <button class="chip lib">📖 همه‌ی حرکت‌ها</button>
          <button class="chip remind">⏰ یادآور روزانه</button>
        </div>
        <details class="howto">
          <summary>چند نکته‌ی مهم</summary>
          <p>آرام و بدون عجله حرکت کنید و نفس را حبس نکنید.</p>
          <p>اگر درد، سرگیجه یا تنگی نفس داشتید، همان لحظه بایستید و استراحت کنید.</p>
          <p>اگر بیماری قلبی، فشار خون بالا یا درد مفصل دارید، اول با پزشک‌تان مشورت کنید.</p>
          <p>قدم و کالری تقریبی است: هر دقیقه پیاده‌روی حدود ۱۰۰ قدم حساب می‌شود، مگر اینکه خودتان تعداد قدم‌ها را بنویسید.</p>
        </details>
      </div>
    </section>`);

    if (d.walk) {
      figs.push(M.mount(scr.querySelector('.walk-fig'), 'walk'));
      const clockEl = scr.querySelector('.walk-clock');
      ticker = setInterval(() => { clockEl.textContent = clock(elapsed()); }, 1000);
      scr.querySelector('.stop').onclick = () => { Sound.tap(); finishWalk(); };
      scr.querySelector('.cancel').onclick = () => { Sound.tap(); const x = data(); x.walk = null; save(x); renderHome(); };
    } else {
      scr.querySelector('.start').onclick = () => {
        Sound.good();
        const x = data();
        x.walk = Date.now();
        save(x);
        renderHome();
        Buddy.say('walk', { force: true, ms: 4200 });
      };
      scr.querySelector('.log').onclick = () => { Sound.tap(); openLogSheet({ after: renderHome }); };
      scr.querySelector('.walk-goal').onclick = () => { Sound.tap(); openGoalSheet(); };
    }
    scr.querySelectorAll('[data-lv]').forEach((b) => { b.onclick = () => { Sound.tap(); renderLevel(+b.dataset.lv); }; });
    scr.querySelector('.lib').onclick = () => { Sound.tap(); renderLibrary(); };
    scr.querySelector('.remind').onclick = () => { Sound.tap(); openRemindSheet(); };
    root.appendChild(scr);
    window.scrollTo(0, 0);
  }

  // ── Walking ────────────────────────────────────────────────
  function finishWalk() {
    const d = data();
    if (!d.walk) return;
    const secs = (Date.now() - d.walk) / 1000;
    d.walk = null;
    save(d);
    renderHome();
    if (secs < 60) return toast('خیلی کوتاه بود؛ ثبت نشد');
    if (secs > 3 * 3600) {
      return openLogSheet({ note: 'زمان‌سنج خیلی وقت روشن مانده بود. خودتان بگویید چند دقیقه پیاده‌روی کردید.', after: renderHome });
    }
    logWalk(Math.round(secs / 60), 0, renderHome);
  }

  function logWalk(mins, steps, after) {
    const d = data(), k = dayKey(), t = dayOf(d, k);
    t.w += mins;
    if (steps) t.s = steps;
    d.days[k] = t;
    save(d);
    const goal = walkGoal(d);
    reward({
      game: 'fit', praise: 'fitPraise',
      stars: t.w >= goal ? 3 : t.w >= goal / 2 ? 2 : 1,
      stats: [['دقیقه', fa(mins)], [steps ? 'قدم' : 'قدم (تقریبی)', num(steps || mins * STEPS_PER_MIN)], ['کالری (تقریبی)', num(mins * KCAL_WALK)]],
      share: sp(`امروز ${fa(mins)} دقیقه پیاده‌روی کردم! 🚶`, `امروز با هم ${fa(mins)} دقیقه پیاده‌روی کردیم! 🚶`),
      nextLabel: 'باشه',
      onNext: after,
    });
  }

  // "How long did you walk?" — also opened from the question on the home screen.
  function openLogSheet(o) {
    o = o || {};
    const s = sheet(`
      <h2>${sp('چقدر پیاده‌روی کردی؟', 'چقدر پیاده‌روی کردید؟')}</h2>
      <p>${o.note || 'یکی را بزنید تا ثبت شود.'}</p>
      <div class="mins">
        ${[10, 15, 20, 30, 45, 60].map((m) => `<button class="min-btn" data-m="${m}"><b>${fa(m)}</b>دقیقه</button>`).join('')}
      </div>
      <label class="steps">
        <span>اگر گوشی قدم‌های امروز را شمرده، عددش را اینجا بنویسید (لازم نیست)</span>
        <input type="text" inputmode="numeric" maxlength="6" placeholder="مثلاً ۴۰۰۰" autocomplete="off">
      </label>`);
    s.querySelectorAll('.min-btn').forEach((b) => {
      b.onclick = () => {
        const typed = parseInt(latin(s.querySelector('input').value).replace(/\D/g, ''), 10);
        const steps = typed >= 100 && typed <= 60000 ? typed : 0;
        s.remove();
        logWalk(+b.dataset.m, steps, o.after);
      };
    });
  }

  function openGoalSheet() {
    const s = sheet(`
      <h2>هدف پیاده‌روی هر روز</h2>
      <p>هر وقت راحت بودید، کم‌کم بیشترش کنید.</p>
      <div class="mins">
        ${[10, 15, 20, 30, 45, 60].map((m) => `<button class="min-btn" data-m="${m}"><b>${fa(m)}</b>دقیقه</button>`).join('')}
      </div>`);
    s.querySelectorAll('.min-btn').forEach((b) => {
      b.onclick = () => { Sound.good(); const d = data(); d.goal = +b.dataset.m; save(d); s.remove(); renderHome(); };
    });
  }

  // A daily alarm, kept by the phone's own calendar (the app cannot ring by itself).
  function openRemindSheet() {
    const times = [['08', '۸', 'صبح'], ['10', '۱۰', 'صبح'], ['17', '۵', 'عصر'], ['19', '۷', 'عصر']];
    const s = sheet(`
      <h2>یادآور روزانه</h2>
      <p>یک ساعت را انتخاب کنید. تقویم گوشی باز می‌شود؛ آنجا دکمه‌ی «Add» را بزنید. از آن به بعد گوشی هر روز همان ساعت یادتان می‌اندازد.</p>
      <div class="mins four">
        ${times.map((t) => `<a class="min-btn" href="cal/workout-${t[0]}.ics"><b>${t[1]}</b>${t[2]}</a>`).join('')}
      </div>`);
    s.querySelectorAll('a').forEach((a) => { a.onclick = () => { setTimeout(() => s.remove(), 300); }; });
  }

  // ── A routine: the list before starting ────────────────────
  function preview(id) {
    const ex = M.EX[id];
    const s = sheet(`<div class="fig-card"><div class="fig-box"></div></div><h2>${ex.name}</h2><p class="ex-text">${ex.text}</p>`);
    M.mount(s.querySelector('.fig-box'), id);   // stops by itself when the sheet closes
  }

  function renderLevel(li) {
    clear();
    const lv = LEVELS[li];
    root.innerHTML = '';
    const scr = el(`<section class="screen fit">
      ${topbar('سطح ' + lv.n, '<button class="chip back">ورزش</button>')}
      <div class="pad">
        <p class="lead"><b>${lv.title}</b><br>${fa(lv.list.length)} حرکت — حدود ${fa(minutesOf(lv))} دقیقه</p>
        <div class="safety">🪑 ${lv.need}<br>🌿 آرام حرکت کنید. اگر درد یا سرگیجه داشتید، بایستید و استراحت کنید.</div>
        <div class="ex-list">
          ${lv.list.map((id) => `<button class="ex-row" data-id="${id}">
            <span class="mini">${M.still(id)}</span><b>${M.EX[id].name}</b><small>${fa(M.EX[id].secs)} ثانیه</small>
          </button>`).join('')}
        </div>
        <div class="start-bar"><button class="btn primary go">▶ شروع نرمش</button></div>
      </div>
    </section>`);
    scr.querySelector('.back').onclick = () => { Sound.tap(); renderHome(); };
    scr.querySelectorAll('.ex-row').forEach((b) => { b.onclick = () => { Sound.tap(); preview(b.dataset.id); }; });
    scr.querySelector('.go').onclick = () => { Sound.good(); play(li); };
    root.appendChild(scr);
    window.scrollTo(0, 0);
  }

  function renderLibrary() {
    clear();
    root.innerHTML = '';
    const ids = Object.keys(M.EX).filter((id) => M.EX[id].secs);
    const scr = el(`<section class="screen fit">
      ${topbar('حرکت‌ها', '<button class="chip back">ورزش</button>')}
      <div class="pad">
        <p class="lead">روی هر حرکت بزنید تا آن را ببینید.</p>
        <div class="lib-grid">
          ${ids.map((id) => `<button class="lib-card" data-id="${id}"><span class="mini">${M.still(id)}</span>${M.EX[id].name}</button>`).join('')}
        </div>
      </div>
    </section>`);
    scr.querySelector('.back').onclick = () => { Sound.tap(); renderHome(); };
    scr.querySelectorAll('.lib-card').forEach((b) => { b.onclick = () => { Sound.tap(); preview(b.dataset.id); }; });
    root.appendChild(scr);
    window.scrollTo(0, 0);
  }

  // ── A routine: move by move ────────────────────────────────
  function play(li) {
    clear();
    const lv = LEVELS[li], last = lv.list.length - 1;
    const P = player = { i: 0, phase: 'ready', left: 0, paused: false, skipped: 0, done: 0, doneSecs: 0, flipped: false, fig: null, sec: 0, at: performance.now() };
    keepAwake(true);
    root.innerHTML = '';
    const scr = el(`<section class="screen fit player">
      ${topbar('سطح ' + lv.n, '<button class="chip quit">پایان</button>')}
      <div class="pad">
        <div class="statbar"><span class="pos"></span><span class="phase"></span></div>
        <div class="progress"><i></i></div>
        <div class="fig-card"><div class="fig-box"></div><div class="flip-note">🔄 حالا طرف دیگر</div></div>
        <h2 class="ex-name"></h2>
        <p class="ex-text"></p>
        <div class="ctrl">
          <button class="tool prev">قبلی</button>
          <button class="count" aria-label="مکث یا ادامه"><span class="count-ring"><b></b></span><small></small></button>
          <button class="tool next">بعدی</button>
        </div>
      </div>
    </section>`);
    const q = (sel) => scr.querySelector(sel);
    const box = q('.fig-box'), card = q('.fig-card'), note = q('.flip-note'), ring = q('.count-ring');
    const ex = () => M.EX[lv.list[P.i]];

    function paint() {
      const total = (P.phase === 'ready' ? READY : ex().secs) * 1000;
      ring.style.setProperty('--p', Math.max(0, Math.min(1, P.left / total)));
      ring.classList.toggle('ready', P.phase === 'ready');
      ring.classList.toggle('paused', P.paused);
      q('.count-ring b').textContent = P.paused ? '▶' : fa(Math.max(0, Math.ceil(P.left / 1000)));
      q('.count small').textContent = P.paused ? 'ادامه' : 'مکث';
      q('.phase').textContent = P.paused ? 'مکث' : P.phase === 'ready' ? 'آماده شوید…' : 'همین‌طور ادامه بدهید';
    }
    function show() {
      if (P.fig) { P.fig.stop(); figs = figs.filter((f) => f !== P.fig); }
      P.fig = M.mount(box, lv.list[P.i]);
      P.fig.pause(P.paused);
      figs.push(P.fig);
      P.phase = 'ready';
      P.left = READY * 1000;
      P.flipped = false;
      P.sec = READY + 1;
      note.classList.remove('show');
      q('.ex-name').textContent = ex().name;
      q('.ex-text').textContent = ex().text;
      q('.pos').innerHTML = `حرکت <b>${fa(P.i + 1)}</b> از <b>${fa(lv.list.length)}</b>`;
      q('.progress i').style.width = Math.round(100 * P.i / lv.list.length) + '%';
      paint();
    }
    function next() { if (P.i < last) { P.i++; show(); } else finish(); }

    function finish() {
      const mins = Math.max(1, Math.round(P.doneSecs / 60)), done = P.done, skipped = P.skipped;
      clear();
      if (done < 2) { toast('این بار ثبت نشد'); return renderLevel(li); }
      const d = data(), k = dayKey(), t = dayOf(d, k);
      t.x += mins;
      t.n += 1;
      d.days[k] = t;
      d.done[lv.key] = (d.done[lv.key] || 0) + 1;
      save(d);
      q('.progress i').style.width = '100%';
      reward({
        game: 'fit', praise: 'fitPraise',
        stars: skipped === 0 ? 3 : skipped <= 2 ? 2 : 1,
        stats: [['حرکت', fa(done)], ['دقیقه', fa(mins)], ['کالری (تقریبی)', num(mins * KCAL_STRETCH)]],
        share: sp(`نرمش «${lv.title}» را تمام کردم! 💪`, `با هم نرمش «${lv.title}» را تمام کردیم! 💪`),
        nextLabel: 'باشه',
        onNext: renderHome,
      });
    }

    ticker = setInterval(() => {
      const now = performance.now(), dt = Math.min(250, now - P.at);
      P.at = now;
      if (P.paused || document.hidden || document.querySelector('.overlay, .sheet')) return;
      P.left -= dt;
      const sec = Math.ceil(P.left / 1000);
      if (sec !== P.sec && sec > 0 && sec <= 3) Sound.pluck(P.phase === 'ready' ? 660 : 523, { dur: 0.08, vol: 0.06, type: 'sine' });
      P.sec = sec;
      if (P.phase === 'go' && ex().sides && !P.flipped && P.left <= ex().secs * 500) {
        P.flipped = true;
        P.fig.flip(true);
        note.classList.add('show');
        Sound.soft();
        setTimeout(() => note.classList.remove('show'), 4500);
      }
      if (P.left <= 0) {
        if (P.phase === 'ready') {
          P.phase = 'go';
          P.left = ex().secs * 1000;
          Sound.good();
        } else {
          P.done++;
          P.doneSecs += ex().secs;
          Sound.great();
          FX.burstAt(card, { count: 14 });
          if (P.i < last) Buddy.say('move', { chance: 0.6, gap: 9000 });
          return next();
        }
      }
      paint();
    }, 100);

    q('.count').onclick = () => {
      P.paused = !P.paused;
      P.fig.pause(P.paused);
      keepAwake(!P.paused);
      Sound.tap();
      paint();
    };
    q('.next').onclick = () => {
      Sound.tap();
      if (P.phase === 'go') {
        const spent = ex().secs - P.left / 1000;
        if (P.left > 5000) P.skipped++; else P.done++;
        P.doneSecs += Math.max(0, spent);
      } else P.skipped++;
      next();
    };
    q('.prev').onclick = () => { Sound.tap(); if (P.i > 0) P.i--; show(); };
    q('.quit').onclick = () => {
      Sound.tap();
      const mins = Math.round(P.doneSecs / 60);
      clear();
      if (mins >= 1) {
        const d = data(), k = dayKey(), t = dayOf(d, k);
        t.x += mins;
        d.days[k] = t;
        save(d);
        toast(`${fa(mins)} دقیقه نرمش ثبت شد`, 'good');
      }
      renderHome();
    };

    root.appendChild(scr);
    window.scrollTo(0, 0);
    show();
    setTimeout(() => Buddy.say('start', { chance: 0.7 }), 700);
  }

  // What the home screen needs to know.
  App.fit = {
    today,
    walking: () => !!data().walk,
    ask() { openLogSheet({ after: () => App.go('home') }); },
    art: () => M.still('walk', 0),
  };
  App.games.fit = { mount, unmount };
})();
