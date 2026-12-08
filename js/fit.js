/* ورزش — walking (a timer or "I already walked"), and routines in three kinds
 * (stretching, strength with body weight, and getting the heart going), each in
 * several levels, shown move by move with a countdown. Everything is kept on
 * the phone, per player: minutes per day, this week's total, and an estimate
 * of steps and calories. */
(function () {
  'use strict';
  const { el, fa, sp, store, clock, Sound, FX, Buddy, reward, topbar, toast, pkey, dayKey } = App.util;
  const C = window.APP_CONFIG || {};
  const CFG = C.fit || {};
  const M = window.Moves;
  const WEEK_GOAL = CFG.weekGoal || 150;       // minutes of movement a week
  const STEPS_PER_MIN = 100, KCAL_WALK = 3.5, KCAL_STRETCH = 2.5;   // rough estimates (each kind of routine has its own)
  const DAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];                  // the week starts on Saturday
  const READY = 6;                             // seconds to get ready before each move

  const GROUPS = [
    { key: 'stretch', tab: 'نرمش', title: 'نرمش و کشش', word: 'نرمش', kcal: 2.5, note: 'آرام؛ برای نرم شدن بدن و تعادل.' },
    { key: 'power', tab: 'قدرتی', title: 'قدرتی با وزن بدن', word: 'تمرین', kcal: 5, note: 'بدون وسیله؛ برای قوی شدن پاها، دست‌ها و شکم.' },
    { key: 'cardio', tab: 'هوازی', title: 'هوازی', word: 'تمرین', kcal: 6.5, note: 'پرجنب‌وجوش؛ برای قلب و نفس.' },
  ];
  const NIGHT = { key: 'sleep', tab: 'قبل از خواب', title: 'قبل از خواب', word: 'نرمش', kcal: 2 };

  // A routine runs: warm → list (as many rounds as it says) → cool.
  // An entry is the name of a move, or [move, seconds] to change how long it runs.
  const LEVELS = [
    { key: 'l1', g: 'stretch', n: '۱', title: 'نشسته روی صندلی', note: 'آسان', c: '#2a9d6a',
      need: 'یک صندلی محکم و بدون چرخ لازم است.',
      list: ['breathe', 'neckTilt', 'neckTurn', 'shrug', 'sideReach', 'kneeExt', 'ankle', 'sitMarch', 'hamstring'] },
    { key: 'l2', g: 'stretch', n: '۲', title: 'ایستاده، با کمک صندلی', note: 'متوسط', c: '#e99a23',
      need: 'یک صندلی محکم کنار خود بگذارید تا آن را بگیرید.',
      list: ['march', 'heelRaise', 'sideLeg', 'backLeg', 'squat', 'sitStand', 'calf', 'sideBend', 'shoulder', 'breatheUp'] },
    { key: 'l3', g: 'stretch', n: '۳', title: 'تعادل و قدرت', note: 'کامل‌تر', c: '#d3405c',
      need: 'یک صندلی محکم و یک دیوار خالی لازم است.',
      list: ['march', 'armCircles', 'wallPush', 'squat', 'sitStand', 'heelRaise', 'oneLeg', 'sideLeg', 'backLeg', 'calf', 'hamstring', 'sideBend', 'shoulder', 'breatheUp'] },
    { key: 'l4', g: 'stretch', n: '۴', title: 'کشش روی زمین', note: 'با زیرانداز', c: '#7b4bd6',
      need: 'یک زیرانداز یا فرش نرم لازم است.',
      list: ['breatheUp', 'sideBend', 'foldStand', 'seatedFold', 'kneeHug', 'bridge', 'cobra', 'childPose'] },

    { key: 's1', g: 'power', n: '۱', title: 'شروع', note: 'مبتدی', c: '#2a9d6a', rest: 8,
      need: 'یک صندلی محکم، یک دیوار خالی و یک زیرانداز لازم است.',
      warm: ['marchFree'], list: ['sitStand', 'wallPush', 'calfRaise', 'bridge', 'birdDog', ['wallSit', 20]], cool: ['breatheUp'] },
    { key: 's2', g: 'power', n: '۲', title: 'قوی‌تر', note: 'متوسط', c: '#e99a23', rest: 10, rounds: 2,
      need: 'یک صندلی محکم که به دیوار تکیه دارد، و یک زیرانداز لازم است.',
      warm: ['marchFree', 'armCircles'], list: ['fullSquat', 'inclinePush', 'lunge', 'standCrunch', 'bridge', ['plank', 20], 'superman'], cool: ['foldStand', 'breatheUp'] },
    { key: 's3', g: 'power', n: '۳', title: 'پیشرفته', note: 'سخت', c: '#d3405c', rest: 12, rounds: 2,
      need: 'یک صندلی محکم که به دیوار تکیه دارد، یک دیوار خالی و یک زیرانداز لازم است.',
      warm: ['marchFree', 'armCircles'], list: ['fullSquat', 'kneePush', 'lunge', 'chairDip', ['plank', 30], 'crunch', 'sideLunge', ['wallSit', 30]],
      cool: ['cobra', 'childPose', 'breatheUp'] },
    { key: 's4', g: 'power', n: '۴', title: 'خیلی پیشرفته', note: 'خیلی سخت', c: '#7b4bd6', rest: 15, rounds: 3,
      need: 'یک صندلی محکم که به دیوار تکیه دارد، یک دیوار خالی و یک زیرانداز لازم است.',
      warm: ['stepJack', 'armCircles'], list: ['sumoSquat', 'pushUp', 'lunge', 'climber', 'chairDip', 'legRaise', ['plank', 45], ['wallSit', 45]],
      cool: ['foldStand', 'cobra', 'childPose', 'breatheUp'] },

    { key: 'c1', g: 'cardio', n: '۱', title: 'آرام', note: 'بدون پرش', c: '#2a9d6a', rest: 8, rounds: 2,
      need: 'کمی جای خالی و یک کفش راحت لازم است.',
      list: ['marchFree', 'sideStep', 'stepJack', 'punches'], cool: ['breatheUp'] },
    { key: 'c2', g: 'cardio', n: '۲', title: 'تند', note: 'با پرش', c: '#e99a23', rest: 10, rounds: 2,
      need: 'کمی جای خالی و یک کفش راحت لازم است.',
      warm: ['marchFree'], list: ['highKnees', 'sideStep', 'jack', 'punches', 'buttKick'], cool: ['foldStand', 'breatheUp'] },
    { key: 'c3', g: 'cardio', n: '۳', title: 'خیلی تند', note: 'نفس‌گیر', c: '#d3405c', rest: 15, rounds: 3,
      need: 'کمی جای خالی، یک کفش راحت و یک زیرانداز لازم است.',
      warm: ['marchFree', 'stepJack'], list: ['jack', 'highKnees', 'climber', 'buttKick', 'punches', 'fullSquat'], cool: ['foldStand', 'breatheUp'] },

    // Opened from the sleep section, not listed here.
    { key: 'z1', g: 'sleep', n: '🌙', title: 'نرمش آرام قبل از خواب', note: 'خیلی آرام', c: '#4b5fb5',
      need: 'لبه‌ی تخت یا یک صندلی محکم. دو حرکت آخر را می‌توانید روی تخت انجام دهید.',
      list: ['neckTilt', 'shrug', 'sideReach', 'hamstring', 'kneeHug', 'childPose', 'breathe'] },
  ];
  const groupOf = (lv) => GROUPS.find((g) => g.key === lv.g) || NIGHT;
  const restOf = (lv) => lv.rest || READY;
  const entry = (e) => (Array.isArray(e) ? { id: e[0], secs: e[1] } : { id: e, secs: M.EX[e].secs });
  // Every move of a routine, in the order it is done.
  function seq(lv) {
    const out = [], rounds = lv.rounds || 1;
    (lv.warm || []).forEach((e) => out.push(Object.assign(entry(e), { part: 'warm' })));
    for (let r = 1; r <= rounds; r++) lv.list.forEach((e) => out.push(Object.assign(entry(e), { part: 'main', round: r })));
    (lv.cool || []).forEach((e) => out.push(Object.assign(entry(e), { part: 'cool' })));
    return out;
  }
  const minutesOf = (lv) => Math.max(1, Math.round(seq(lv).reduce((sum, x) => sum + x.secs + restOf(lv), 0) / 60));
  const summary = (lv) => `${fa(seq(lv).length)} حرکت${lv.rounds > 1 ? '، ' + fa(lv.rounds) + ' دور' : ''}، حدود ${fa(minutesOf(lv))} دقیقه`;
  const num = (n) => fa(String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '٬'));
  const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

  // ── What is remembered ─────────────────────────────────────
  // days: { '2026-12-08': { w: minutes walked, s: steps typed in, x: minutes of routines, c: their calories, n: routines } }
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
      kcal: t.w * KCAL_WALK + (t.c || t.x * KCAL_STRETCH),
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
  let opening = null, cameFrom = null;         // a routine another section asked for, and where to go back to

  function clear() {
    clearInterval(ticker);
    ticker = null;
    figs.forEach((f) => f.stop());
    figs = [];
    if (player) { player = null; keepAwake(false); }
  }
  function mount(r) {
    root = r;
    const li = opening == null ? -1 : LEVELS.findIndex((lv) => lv.key === opening);
    opening = null;
    if (li >= 0) renderLevel(li); else { cameFrom = null; renderHome(); }
  }
  // Leaving a routine: back to this section's first page, or to the section that opened it.
  function leave() { if (cameFrom) { const to = cameFrom; cameFrom = null; App.go(to); } else renderHome(); }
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
            ${w.days.map((x) => `<span class="wd ${x.mins ? 'on' : ''} ${x.today ? 'now' : ''} ${x.future ? 'future' : ''}"><i>${x.mins ? '✓' : ''}</i>${x.label}</span>`).join('')}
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

        <h2 class="section-title">تمرین‌ها</h2>
        <div class="seg">
          ${GROUPS.map((g) => `<button data-g="${g.key}">${g.tab}</button>`).join('')}
        </div>
        <p class="seg-note"></p>
        <div class="opts lv-list"></div>
        <div class="fit-links">
          <button class="chip lib">📖 همه‌ی حرکت‌ها</button>
          <button class="chip remind">⏰ یادآور روزانه</button>
        </div>
        <details class="howto">
          <summary>چند نکته‌ی مهم</summary>
          <p>آرام و بدون عجله حرکت کنید و نفس را حبس نکنید.</p>
          <p>اگر درد، سرگیجه یا تنگی نفس داشتید، همان لحظه بایستید و استراحت کنید.</p>
          <p>اگر بیماری قلبی، فشار خون بالا یا درد مفصل دارید، اول با پزشک‌تان مشورت کنید.</p>
          <p>از سطح ۱ شروع کنید و هر وقت آسان شد، یک سطح بالاتر بروید. تمرین‌های قدرتی را یک روز در میان انجام دهید تا بدن استراحت کند.</p>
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
    // The three kinds of routine, one shown at a time.
    const showGroup = (key) => {
      const g = GROUPS.find((x) => x.key === key) || GROUPS[0];
      store.set(pkey('fit-tab'), g.key);
      scr.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.g === g.key));
      scr.querySelector('.seg-note').textContent = g.note;
      scr.querySelector('.lv-list').innerHTML = LEVELS.map((lv, i) => (lv.g !== g.key ? '' : `<button class="opt" data-lv="${i}" style="--c:${lv.c}">
        <span class="lv">${lv.n}</span>
        <span class="opt-text"><b>${lv.title}</b><small>${lv.note} — ${summary(lv)}</small></span>
        ${d.done[lv.key] ? `<span class="rec">انجام‌شده<b>${fa(d.done[lv.key])}</b>بار</span>` : ''}
      </button>`)).join('');
      scr.querySelectorAll('[data-lv]').forEach((b) => { b.onclick = () => { Sound.tap(); renderLevel(+b.dataset.lv); }; });
    };
    scr.querySelectorAll('.seg button').forEach((b) => { b.onclick = () => { Sound.tap(); showGroup(b.dataset.g); }; });
    showGroup(store.get(pkey('fit-tab'), 'stretch'));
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
    const lv = LEVELS[li], g = groupOf(lv);
    const row = (e) => {
      const x = entry(e);
      return `<button class="ex-row" data-id="${x.id}"><span class="mini">${M.still(x.id)}</span><b>${M.EX[x.id].name}</b><small>${fa(x.secs)} ثانیه</small></button>`;
    };
    const part = (title, list) => (list && list.length ? (title ? `<h3 class="part">${title}</h3>` : '') + list.map(row).join('') : '');
    const parts = lv.warm || lv.cool || lv.rounds > 1;
    root.innerHTML = '';
    const scr = el(`<section class="screen fit">
      ${topbar(lv.g === 'sleep' ? g.tab : g.tab + ' ' + lv.n, `<button class="chip back">${cameFrom === 'sleep' ? 'خواب' : 'ورزش'}</button>`)}
      <div class="pad">
        <p class="lead"><b>${lv.title}</b><br>${summary(lv)}</p>
        <div class="safety">🪑 ${lv.need}<br>🌿 آرام شروع کنید. اگر درد یا سرگیجه داشتید، بایستید و استراحت کنید.</div>
        <div class="ex-list">
          ${part('گرم کردن', lv.warm)}
          ${part(parts ? 'حرکت‌های اصلی' + (lv.rounds > 1 ? ' — ' + fa(lv.rounds) + ' دور' : '') : '', lv.list)}
          ${part('سرد کردن', lv.cool)}
        </div>
        <div class="start-bar"><button class="btn primary go">▶ شروع ${g.word}</button></div>
      </div>
    </section>`);
    scr.querySelector('.back').onclick = () => { Sound.tap(); leave(); };
    scr.querySelectorAll('.ex-row').forEach((b) => { b.onclick = () => { Sound.tap(); preview(b.dataset.id); }; });
    scr.querySelector('.go').onclick = () => { Sound.good(); play(li); };
    root.appendChild(scr);
    window.scrollTo(0, 0);
  }

  function renderLibrary() {
    clear();
    root.innerHTML = '';
    // Each move is listed once, under the first kind of routine that uses it.
    const seen = {};
    const groups = GROUPS.map((g) => {
      const ids = [];
      LEVELS.filter((lv) => lv.g === g.key).forEach((lv) => seq(lv).forEach((x) => { if (!seen[x.id]) { seen[x.id] = 1; ids.push(x.id); } }));
      return { g, ids };
    });
    const scr = el(`<section class="screen fit">
      ${topbar('حرکت‌ها', '<button class="chip back">ورزش</button>')}
      <div class="pad">
        <p class="lead">روی هر حرکت بزنید تا آن را ببینید.</p>
        ${groups.map((x) => `<h2 class="section-title">${x.g.title}</h2>
        <div class="lib-grid">
          ${x.ids.map((id) => `<button class="lib-card" data-id="${id}"><span class="mini">${M.still(id)}</span>${M.EX[id].name}</button>`).join('')}
        </div>`).join('')}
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
    const lv = LEVELS[li], g = groupOf(lv), steps = seq(lv), last = steps.length - 1, rest = restOf(lv);
    const P = player = { i: 0, phase: 'ready', left: 0, paused: false, skipped: 0, done: 0, doneSecs: 0, flipped: false, fig: null, sec: 0, at: performance.now() };
    keepAwake(true);
    root.innerHTML = '';
    const scr = el(`<section class="screen fit player">
      ${topbar(lv.g === 'sleep' ? g.tab : g.tab + ' ' + lv.n, '<button class="chip quit">پایان</button>')}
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
    const ex = () => M.EX[steps[P.i].id];
    const secs = () => steps[P.i].secs;

    function paint() {
      const total = (P.phase === 'ready' ? rest : secs()) * 1000;
      ring.style.setProperty('--p', Math.max(0, Math.min(1, P.left / total)));
      ring.classList.toggle('ready', P.phase === 'ready');
      ring.classList.toggle('paused', P.paused);
      q('.count-ring b').textContent = P.paused ? '▶' : fa(Math.max(0, Math.ceil(P.left / 1000)));
      q('.count small').textContent = P.paused ? 'ادامه' : 'مکث';
      q('.phase').textContent = P.paused ? 'مکث' : P.phase === 'ready' ? (P.i && rest >= 10 ? 'استراحت…' : 'آماده شوید…') : 'همین‌طور ادامه بدهید';
    }
    function show() {
      if (P.fig) { P.fig.stop(); figs = figs.filter((f) => f !== P.fig); }
      P.fig = M.mount(box, steps[P.i].id);
      P.fig.pause(P.paused);
      figs.push(P.fig);
      P.phase = 'ready';
      P.left = rest * 1000;
      P.flipped = false;
      P.sec = rest + 1;
      note.classList.remove('show');
      q('.ex-name').textContent = ex().name;
      q('.ex-text').textContent = ex().text;
      const st = steps[P.i];
      q('.pos').innerHTML = `حرکت <b>${fa(P.i + 1)}</b> از <b>${fa(steps.length)}</b>` +
        (st.part === 'warm' ? ' · گرم کردن' : st.part === 'cool' ? ' · سرد کردن' : lv.rounds > 1 ? ` · دور <b>${fa(st.round)}</b>` : '');
      q('.progress i').style.width = Math.round(100 * P.i / steps.length) + '%';
      paint();
    }
    function next() { if (P.i < last) { P.i++; show(); } else finish(); }

    function finish() {
      const mins = Math.max(1, Math.round(P.doneSecs / 60)), done = P.done, skipped = P.skipped;
      clear();
      if (done < 2) { toast('این بار ثبت نشد'); return renderLevel(li); }
      const name = lv.g === 'sleep' ? lv.title : `${g.title}، سطح ${lv.n}`;
      const d = data(), k = dayKey(), t = dayOf(d, k);
      t.c = (t.c || (t.x || 0) * KCAL_STRETCH) + mins * g.kcal;
      t.x += mins;
      t.n += 1;
      d.days[k] = t;
      d.done[lv.key] = (d.done[lv.key] || 0) + 1;
      save(d);
      q('.progress i').style.width = '100%';
      reward({
        game: 'fit', praise: 'fitPraise',
        stars: skipped === 0 ? 3 : skipped <= 2 ? 2 : 1,
        stats: [['حرکت', fa(done)], ['دقیقه', fa(mins)], ['کالری (تقریبی)', num(mins * g.kcal)]],
        share: sp(`${g.word} «${name}» را تمام کردم! 💪`, `با هم ${g.word} «${name}» را تمام کردیم! 💪`),
        nextLabel: 'باشه',
        onNext: leave,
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
      if (P.phase === 'go' && ex().sides && !P.flipped && P.left <= secs() * 500) {
        P.flipped = true;
        P.fig.flip(true);
        note.classList.add('show');
        Sound.soft();
        setTimeout(() => note.classList.remove('show'), 4500);
      }
      if (P.left <= 0) {
        if (P.phase === 'ready') {
          P.phase = 'go';
          P.left = secs() * 1000;
          Sound.good();
        } else {
          P.done++;
          P.doneSecs += secs();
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
        const spent = secs() - P.left / 1000;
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
        t.c = (t.c || (t.x || 0) * KCAL_STRETCH) + mins * g.kcal;
        t.x += mins;
        d.days[k] = t;
        save(d);
        toast(`${fa(mins)} دقیقه ${g.word} ثبت شد`, 'good');
      }
      leave();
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
    // Opens one routine straight away; `from` is the section to return to afterwards.
    open(key, from) { opening = key; cameFrom = from || null; App.go('fit'); },
    art: () => M.still('walk', 0),
  };
  App.games.fit = { mount, unmount };
})();
