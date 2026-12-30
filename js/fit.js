/* ورزش — walking (a timer or "I already walked"), and routines in three kinds
 * (stretching, strength with body weight, and getting the heart going), each in
 * several levels, shown move by move with a countdown. Everything is kept on
 * the phone, per player: minutes and steps per day, this week's total, a year of
 * history with charts, and badges. During a walk the phone's motion sensor counts
 * steps for as long as the app stays on screen. */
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
    { key: 'l1', g: 'stretch', n: '۱', title: 'نشسته روی صندلی', note: 'آسان', c: '#3fe08a',
      need: 'یک صندلی محکم و بدون چرخ لازم است.',
      list: ['breathe', 'neckTilt', 'neckTurn', 'shrug', 'sideReach', 'kneeExt', 'ankle', 'sitMarch', 'hamstring'] },
    { key: 'l2', g: 'stretch', n: '۲', title: 'ایستاده، با کمک صندلی', note: 'متوسط', c: '#ffd93b',
      need: 'یک صندلی محکم کنار خود بگذارید تا آن را بگیرید.',
      list: ['march', 'heelRaise', 'sideLeg', 'backLeg', 'squat', 'sitStand', 'calf', 'sideBend', 'shoulder', 'breatheUp'] },
    { key: 'l3', g: 'stretch', n: '۳', title: 'تعادل و قدرت', note: 'کامل‌تر', c: '#ff4d6a',
      need: 'یک صندلی محکم و یک دیوار خالی لازم است.',
      list: ['march', 'armCircles', 'wallPush', 'squat', 'sitStand', 'heelRaise', 'oneLeg', 'sideLeg', 'backLeg', 'calf', 'hamstring', 'sideBend', 'shoulder', 'breatheUp'] },
    { key: 'l4', g: 'stretch', n: '۴', title: 'کشش روی زمین', note: 'با زیرانداز', c: '#9a6bff',
      need: 'یک زیرانداز یا فرش نرم لازم است.',
      list: ['breatheUp', 'sideBend', 'foldStand', 'seatedFold', 'kneeHug', 'bridge', 'cobra', 'childPose'] },

    { key: 's1', g: 'power', n: '۱', title: 'شروع', note: 'مبتدی', c: '#3fe08a', rest: 8,
      need: 'یک صندلی محکم، یک دیوار خالی و یک زیرانداز لازم است.',
      warm: ['marchFree'], list: ['sitStand', 'wallPush', 'calfRaise', 'bridge', 'birdDog', ['wallSit', 20]], cool: ['breatheUp'] },
    { key: 's2', g: 'power', n: '۲', title: 'قوی‌تر', note: 'متوسط', c: '#ffd93b', rest: 10, rounds: 2,
      need: 'یک صندلی محکم که به دیوار تکیه دارد، و یک زیرانداز لازم است.',
      warm: ['marchFree', 'armCircles'], list: ['fullSquat', 'inclinePush', 'lunge', 'standCrunch', 'bridge', ['plank', 20], 'superman'], cool: ['foldStand', 'breatheUp'] },
    { key: 's3', g: 'power', n: '۳', title: 'پیشرفته', note: 'سخت', c: '#ff4d6a', rest: 12, rounds: 2,
      need: 'یک صندلی محکم که به دیوار تکیه دارد، یک دیوار خالی و یک زیرانداز لازم است.',
      warm: ['marchFree', 'armCircles'], list: ['fullSquat', 'kneePush', 'lunge', 'chairDip', ['plank', 30], 'crunch', 'sideLunge', ['wallSit', 30]],
      cool: ['cobra', 'childPose', 'breatheUp'] },
    { key: 's4', g: 'power', n: '۴', title: 'خیلی پیشرفته', note: 'خیلی سخت', c: '#9a6bff', rest: 15, rounds: 3,
      need: 'یک صندلی محکم که به دیوار تکیه دارد، یک دیوار خالی و یک زیرانداز لازم است.',
      warm: ['stepJack', 'armCircles'], list: ['sumoSquat', 'pushUp', 'lunge', 'climber', 'chairDip', 'legRaise', ['plank', 45], ['wallSit', 45]],
      cool: ['foldStand', 'cobra', 'childPose', 'breatheUp'] },

    { key: 'c1', g: 'cardio', n: '۱', title: 'آرام', note: 'بدون پرش', c: '#3fe08a', rest: 8, rounds: 2,
      need: 'کمی جای خالی و یک کفش راحت لازم است.',
      list: ['marchFree', 'sideStep', 'stepJack', 'punches'], cool: ['breatheUp'] },
    { key: 'c2', g: 'cardio', n: '۲', title: 'تند', note: 'با پرش', c: '#ffd93b', rest: 10, rounds: 2,
      need: 'کمی جای خالی و یک کفش راحت لازم است.',
      warm: ['marchFree'], list: ['highKnees', 'sideStep', 'jack', 'punches', 'buttKick'], cool: ['foldStand', 'breatheUp'] },
    { key: 'c3', g: 'cardio', n: '۳', title: 'خیلی تند', note: 'نفس‌گیر', c: '#ff4d6a', rest: 15, rounds: 3,
      need: 'کمی جای خالی، یک کفش راحت و یک زیرانداز لازم است.',
      warm: ['marchFree', 'stepJack'], list: ['jack', 'highKnees', 'climber', 'buttKick', 'punches', 'fullSquat'], cool: ['foldStand', 'breatheUp'] },

    // Opened from the sleep section, not listed here.
    { key: 'z1', g: 'sleep', n: '🌙', title: 'نرمش آرام قبل از خواب', note: 'خیلی آرام', c: '#7f8cff',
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
    while (keys.length > 400) delete d.days[keys.shift()];
    store.set(pkey('fit'), d);
  }
  // w: minutes walked, s: steps typed in from the phone, k: steps counted live, kw: the walking minutes those cover
  const dayOf = (d, key) => Object.assign({ w: 0, s: 0, x: 0, n: 0, k: 0, kw: 0 }, d.days[key]);
  const stepsOf = (t) => t.s || Math.round((t.k || 0) + Math.max(0, t.w - (t.kw || 0)) * STEPS_PER_MIN);
  const stepGoal = (d) => d.stepGoal || CFG.stepGoal || 6000;
  const walkGoal = (d) => d.goal || CFG.walkGoal || 20;

  function today() {
    const t = dayOf(data(), dayKey());
    return {
      w: t.w, x: t.x, mins: t.w + t.x,
      steps: stepsOf(t), counted: !!t.s || (t.k > 0 && t.kw >= t.w),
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

  // ── History, records and badges ────────────────────────────
  const KINDS = { l: 'stretch', s: 'power', c: 'cardio' };
  function stats() {
    const d = data(), keys = Object.keys(d.days).sort();
    const S = { mins: 0, activeDays: 0, bestRun: 0, run: 0, bestWeek: 0, bestSteps: 0, bestDay: 0, routines: 0, kinds: 0, top: false };
    let run = 0, prev = null;
    const weeks = {};
    keys.forEach((k) => {
      const t = dayOf(d, k), m = t.w + t.x;
      S.bestSteps = Math.max(S.bestSteps, stepsOf(t));
      if (!m) return;
      S.mins += m; S.activeDays++; S.bestDay = Math.max(S.bestDay, m);
      const dt = new Date(k + 'T12:00:00');
      run = prev && Math.round((dt - prev) / 86400000) === 1 ? run + 1 : 1;
      prev = dt;
      S.bestRun = Math.max(S.bestRun, run);
      const sat = new Date(dt); sat.setDate(dt.getDate() - (dt.getDay() + 1) % 7);
      const wk = dayKey(sat);
      weeks[wk] = (weeks[wk] || 0) + m;
    });
    // days in a row, counting back from today (or from yesterday, if today is still empty)
    const day = new Date();
    if (!(dayOf(d, dayKey(day)).w + dayOf(d, dayKey(day)).x)) day.setDate(day.getDate() - 1);
    for (;;) {
      const t = dayOf(d, dayKey(day));
      if (!(t.w + t.x)) break;
      S.run++;
      day.setDate(day.getDate() - 1);
    }
    Object.keys(weeks).forEach((k) => { S.bestWeek = Math.max(S.bestWeek, weeks[k]); });
    const kinds = {};
    Object.keys(d.done).forEach((k) => {
      S.routines += d.done[k];
      if (KINDS[k[0]]) kinds[KINDS[k[0]]] = 1;
      if (k[1] === '4') S.top = true;
    });
    S.kinds = Object.keys(kinds).length;
    S.weeks = weeks;
    return S;
  }
  const BADGES = [
    { k: 'first', e: '🌱', t: 'شروع شد', n: 'اولین تمرین یا پیاده‌روی', ok: (S) => S.activeDays >= 1 },
    { k: 's3', e: '🔥', t: 'سه روز پشت هم', n: '۳ روز پشت سر هم حرکت', ok: (S) => S.bestRun >= 3 },
    { k: 's7', e: '⚡', t: 'هفته‌ی بی‌وقفه', n: '۷ روز پشت سر هم', ok: (S) => S.bestRun >= 7 },
    { k: 's30', e: '👑', t: 'یک ماه تمام', n: '۳۰ روز پشت سر هم', ok: (S) => S.bestRun >= 30 },
    { k: 'w150', e: '🏅', t: 'هفته‌ی ۱۵۰', n: '۱۵۰ دقیقه در یک هفته', ok: (S) => S.bestWeek >= 150 },
    { k: 'st6', e: '👟', t: 'شش هزار قدم', n: '۶٬۰۰۰ قدم در یک روز', ok: (S) => S.bestSteps >= 6000 },
    { k: 'st10', e: '🚀', t: 'ده هزار قدم', n: '۱۰٬۰۰۰ قدم در یک روز', ok: (S) => S.bestSteps >= 10000 },
    { k: 'r10', e: '💪', t: 'ده تمرین', n: '۱۰ تمرین کامل', ok: (S) => S.routines >= 10 },
    { k: 'r50', e: '🏆', t: 'پنجاه تمرین', n: '۵۰ تمرین کامل', ok: (S) => S.routines >= 50 },
    { k: 'mix', e: '🎯', t: 'همه‌فن‌حریف', n: 'نرمش، قدرتی و هوازی؛ هر سه', ok: (S) => S.kinds >= 3 },
    { k: 'h10', e: '⏱', t: 'ده ساعت حرکت', n: '۶۰۰ دقیقه در مجموع', ok: (S) => S.mins >= 600 },
    { k: 'top', e: '🦾', t: 'سطح آخر', n: 'یک تمرین سطح ۴', ok: (S) => S.top },
  ];
  // Badges earned since the last look (they are remembered, so each is announced once).
  function newBadges() {
    const d = data(), S = stats(), had = d.badges || [];
    const now = BADGES.filter((b) => b.ok(S)).map((b) => b.k);
    const fresh = now.filter((k) => had.indexOf(k) < 0);
    if (fresh.length) { d.badges = had.concat(fresh); save(d); }
    return BADGES.filter((b) => fresh.indexOf(b.k) >= 0);
  }

  // ── Live step counter ──────────────────────────────────────
  // Counts steps from the phone's motion sensor while a walk is running and the
  // app is on screen. A web app cannot count in the background or read the
  // phone's own step count, so with the phone locked only the time is kept.
  const Ped = {
    on: false, seen: false, steps: 0, secs: 0, g: 9.8, h: 0, above: false, lastStep: 0, lastAt: 0, handler: null,
    // iPhone asks for permission once, and only straight from a tap.
    async ask() {
      try {
        if (typeof DeviceMotionEvent === 'undefined') return false;
        if (typeof DeviceMotionEvent.requestPermission === 'function') return (await DeviceMotionEvent.requestPermission()) === 'granted';
        return true;
      } catch (e) { return false; }
    },
    start(steps, secs) {
      if (this.on) return;
      this.on = true; this.seen = false; this.steps = steps || 0; this.secs = secs || 0; this.h = 0; this.above = false;
      this.handler = (e) => this.feed(e);
      window.addEventListener('devicemotion', this.handler);
    },
    stop() {
      if (!this.on) return;
      this.on = false;
      window.removeEventListener('devicemotion', this.handler);
    },
    feed(e) {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      const now = performance.now();
      const m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
      if (!this.seen) { this.seen = true; this.g = m; this.lastAt = now; return; }
      const dt = Math.min(0.2, (now - this.lastAt) / 1000);
      this.lastAt = now;
      this.secs += dt;
      this.g += (m - this.g) * Math.min(1, dt * 1.2);               // slow: follows gravity
      this.h += ((m - this.g) - this.h) * Math.min(1, dt * 14);     // fast: the bounce of each step
      if (!this.above && this.h > 1.1) {
        this.above = true;
        if (now - this.lastStep > 300) { this.steps++; this.lastStep = now; }
      } else if (this.above && this.h < 0.3) this.above = false;
    },
  };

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
    if (!document.hidden && ((player && !player.paused) || Ped.on)) keepAwake(true);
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
    const d = data(), s = today(), w = week(), goal = walkGoal(d), sGoal = stepGoal(d);
    const elapsed = () => Math.max(0, (Date.now() - d.walk) / 1000);
    const top = Math.max(30, ...w.days.map((x) => x.mins));
    root.innerHTML = '';
    const scr = el(`<section class="screen fit">
      ${topbar('ورزش', '<button class="chip stats">📊 آمار</button>')}
      <div class="pad">
        <div class="ft-today">
          <button class="ft-ring ${s.steps >= sGoal ? 'full' : ''}" style="--p:${Math.min(1, s.steps / sGoal)}" aria-label="ثبت قدم‌های امروز">
            <span><b>${num(s.steps)}</b><small>${s.counted ? 'قدم' : 'قدم (تقریبی)'}</small><em>از ${num(sGoal)}</em></span>
          </button>
          <div class="ft-side">
            <div class="ft-stat"><b>${fa(s.mins)}</b><small>دقیقه امروز</small></div>
            <div class="ft-stat"><b>${num(s.kcal)}</b><small>کالری (تقریبی)</small></div>
            <button class="chip ft-enter">✍️ ثبت قدم‌ها</button>
          </div>
        </div>

        <div class="week">
          <div class="week-head"><b>این هفته</b><span><b>${fa(w.total)}</b> از ${fa(WEEK_GOAL)} دقیقه</span></div>
          <div class="progress"><i style="width:${Math.min(100, Math.round(100 * w.total / WEEK_GOAL))}%"></i></div>
          <div class="ft-bars">
            ${w.days.map((x) => `<span class="ft-bar ${x.mins ? 'on' : ''} ${x.today ? 'now' : ''} ${x.future ? 'future' : ''}">
              <b>${x.mins ? fa(x.mins) : ''}</b><i style="--v:${x.mins ? Math.max(0.08, x.mins / top).toFixed(3) : 0}"></i><em>${x.label}</em></span>`).join('')}
          </div>
        </div>

        ${d.walk ? `<div class="walk live">
          <div class="walk-fig"></div>
          <div class="walk-text">
            <small>در حال پیاده‌روی…</small>
            <div class="walk-clock">${clock(elapsed())}</div>
            <div class="ft-live"><b>${num(Ped.on ? Ped.steps : d.walkSteps || 0)}</b> قدم</div>
          </div>
          <p class="walk-note"></p>
          <button class="chip ft-count">👟 شمارش قدم را روشن کن</button>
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
          <p>قدم‌ها: وقتی «شروع» پیاده‌روی را می‌زنید و صفحه روشن می‌ماند، برنامه قدم‌ها را می‌شمارد. در بقیه‌ی وقت‌ها هر دقیقه حدود ۱۰۰ قدم حساب می‌شود، مگر اینکه عدد گوشی را خودتان بنویسید. کالری هم تقریبی است.</p>
        </details>
      </div>
    </section>`);

    scr.querySelector('.stats').onclick = () => { Sound.tap(); renderStats(); };
    scr.querySelector('.ft-ring').onclick = () => { Sound.tap(); openStepsSheet(); };
    scr.querySelector('.ft-enter').onclick = () => { Sound.tap(); openStepsSheet(); };
    if (d.walk) {
      figs.push(M.mount(scr.querySelector('.walk-fig'), 'walk'));
      const clockEl = scr.querySelector('.walk-clock'), liveEl = scr.querySelector('.ft-live b');
      const noteEl = scr.querySelector('.walk-note'), countBtn = scr.querySelector('.ft-count');
      // After a reload the sensor may still be allowed: listen again, and carry on from the saved count.
      if (!Ped.on) Ped.start(d.walkSteps || 0, d.walkSecs || 0);
      let n = 0;
      const tick = () => {
        clockEl.textContent = clock(elapsed());
        liveEl.textContent = num(Ped.steps);
        const live = Ped.on && Ped.seen;
        countBtn.hidden = live || n < 2;
        noteEl.textContent = live
          ? 'تا وقتی این صفحه روشن است، قدم‌ها شمرده می‌شود. اگر گوشی قفل شود، فقط زمان حساب می‌شود.'
          : 'می‌توانید گوشی را قفل کنید و در جیب بگذارید؛ زمان حساب می‌شود.';
        if (live) keepAwake(true);
        if (live && n % 5 === 0) { const x = data(); if (x.walk) { x.walkSteps = Ped.steps; x.walkSecs = Ped.secs; save(x); } }
        n++;
      };
      tick();
      ticker = setInterval(tick, 1000);
      countBtn.onclick = async () => {
        Sound.tap();
        const ok = await Ped.ask();
        if (!ok) return toast('این گوشی اجازه‌ی شمارش قدم نداد');
        Ped.stop();
        Ped.start(Ped.steps, Ped.secs);
      };
      scr.querySelector('.stop').onclick = () => { Sound.tap(); finishWalk(); };
      scr.querySelector('.cancel').onclick = () => {
        Sound.tap();
        Ped.stop(); keepAwake(false);
        const x = data(); x.walk = null; x.walkSteps = 0; x.walkSecs = 0; save(x);
        renderHome();
      };
    } else {
      scr.querySelector('.start').onclick = async () => {
        Sound.good();
        const ok = await Ped.ask();       // must be the first thing after the tap, or the iPhone will not ask
        const x = data();
        x.walk = Date.now(); x.walkSteps = 0; x.walkSecs = 0;
        save(x);
        Ped.stop();
        if (ok) Ped.start(0, 0);
        renderHome();
        Buddy.say('walk', { force: true, ms: 4200 });
      };
      scr.querySelector('.log').onclick = () => { Sound.tap(); openLogSheet({ after: renderHome }); };
      scr.querySelector('.walk-goal').onclick = () => { Sound.tap(); openGoalSheet(); };
    }
    // A badge earned since the last visit is announced once.
    const fresh = newBadges();
    if (fresh.length) {
      setTimeout(() => {
        if (!scr.isConnected || document.querySelector('.overlay')) return;
        toast(`نشان تازه: ${fresh[0].e} ${fresh[0].t}`, 'good');
        Sound.great();
        FX.burstAt(scr.querySelector('.stats'), { count: 22 });
      }, 700);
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
    const counted = Ped.on ? Ped.steps : d.walkSteps || 0, cSecs = Ped.on ? Ped.secs : d.walkSecs || 0;
    Ped.stop();
    keepAwake(false);
    d.walk = null; d.walkSteps = 0; d.walkSecs = 0;
    save(d);
    renderHome();
    if (secs < 60) return toast('خیلی کوتاه بود؛ ثبت نشد');
    if (secs > 3 * 3600) {
      return openLogSheet({ note: 'زمان‌سنج خیلی وقت روشن مانده بود. خودتان بگویید چند دقیقه پیاده‌روی کردید.', after: renderHome });
    }
    // Steps counted while the screen was on; the rest of the walk is filled in at the same pace.
    let steps = 0;
    if (counted >= 30 && cSecs >= 30) {
      const pace = Math.min(140, Math.max(60, counted / cSecs * 60));
      steps = Math.round(counted + Math.max(0, secs - cSecs) / 60 * pace);
    }
    logWalk(Math.round(secs / 60), steps, renderHome, true);
  }

  // steps: a number typed in from the phone (it becomes the day's total), or, when
  // `live` is set, what the step counter measured on this walk (it is added).
  function logWalk(mins, steps, after, live) {
    const d = data(), k = dayKey(), t = dayOf(d, k);
    t.w += mins;
    if (steps && live) { t.k += steps; t.kw += mins; }
    else if (steps) t.s = steps;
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

  // Today's steps, copied from the phone's own counter, and the daily steps goal.
  function openStepsSheet() {
    const d = data(), goal = stepGoal(d), t = dayOf(d, dayKey());
    const s = sheet(`
      <h2>قدم‌های امروز</h2>
      <p>عددی که گوشی یا ساعت شمرده را بنویس. در آیفون: برنامه‌ی Health (قلب صورتی) ← Steps.</p>
      <label class="steps">
        <input type="text" inputmode="numeric" maxlength="6" placeholder="مثلاً ۶۵۰۰" autocomplete="off" value="${t.s ? fa(t.s) : ''}">
      </label>
      <button class="btn primary save">ثبت</button>
      <p class="ft-sub">هدف هر روز</p>
      <div class="mins four">
        ${[4000, 6000, 8000, 10000].map((g) => `<button class="min-btn ${g === goal ? 'on' : ''}" data-g="${g}"><b>${fa(g / 1000)}</b>هزار</button>`).join('')}
      </div>`);
    s.querySelectorAll('[data-g]').forEach((b) => {
      b.onclick = () => {
        Sound.tap();
        const x = data(); x.stepGoal = +b.dataset.g; save(x);
        s.querySelectorAll('[data-g]').forEach((o) => o.classList.toggle('on', o === b));
      };
    });
    s.querySelector('.save').onclick = () => {
      const typed = parseInt(latin(s.querySelector('input').value).replace(/\D/g, ''), 10);
      if (!(typed >= 1 && typed <= 99999)) { s.remove(); return renderHome(); }
      const x = data(), k = dayKey(), day = dayOf(x, k), g = stepGoal(x);
      day.s = typed;
      const hit = typed >= g && !day.sg;       // reaching the goal is celebrated once a day
      if (hit) day.sg = 1;
      x.days[k] = day;
      save(x);
      s.remove();
      if (!hit) { Sound.good(); toast('ثبت شد', 'good'); return renderHome(); }
      reward({
        game: 'fit', praise: 'fitPraise', stars: 3,
        stats: [['قدم', num(typed)], ['هدف', num(g)]],
        share: sp(`امروز ${num(typed)} قدم راه رفتم! 👟`, `امروز ${num(typed)} قدم راه رفتیم! 👟`),
        nextLabel: 'باشه', onNext: renderHome,
      });
    };
    s.querySelector('.close').addEventListener('click', () => renderHome());
  }

  // ── Charts, records and badges ─────────────────────────────
  function renderStats() {
    clear();
    const d = data(), S = stats(), sGoal = stepGoal(d), now = new Date();
    // the last eight weeks, oldest first (weeks start on Saturday)
    const sat = new Date(now); sat.setDate(now.getDate() - (now.getDay() + 1) % 7);
    const weeks = [];
    for (let i = 7; i >= 0; i--) {
      const w = new Date(sat); w.setDate(sat.getDate() - i * 7);
      weeks.push({ mins: S.weeks[dayKey(w)] || 0, now: i === 0 });
    }
    const wTop = Math.max(WEEK_GOAL, ...weeks.map((w) => w.mins));
    // steps of the last seven days
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(now); dt.setDate(now.getDate() - i);
      days.push({ steps: stepsOf(dayOf(d, dayKey(dt))), label: DAYS[(dt.getDay() + 1) % 7], now: i === 0 });
    }
    const sTop = Math.max(sGoal, ...days.map((x) => x.steps));
    // five weeks of days, as a calendar
    const cells = [];
    for (let i = 0; i < 35; i++) {
      const dt = new Date(sat); dt.setDate(sat.getDate() - 28 + i);
      const t = dayOf(d, dayKey(dt)), m = t.w + t.x;
      let n = dt.getDate();
      try { n = parseInt(new Intl.DateTimeFormat('en-US-u-ca-persian', { day: 'numeric' }).format(dt), 10) || n; } catch (e) { /* no Persian calendar here */ }
      cells.push({ lv: !m ? 0 : m < 15 ? 1 : m < 30 ? 2 : 3, future: dt > now, today: dayKey(dt) === dayKey(now), n });
    }
    root.innerHTML = '';
    const scr = el(`<section class="screen fit">
      ${topbar('آمار', '<button class="chip back">ورزش</button>')}
      <div class="pad">
        <div class="ft-totals">
          <div class="ft-tot"><b>${fa(S.run)}</b><small>روز پشت هم 🔥</small></div>
          <div class="ft-tot"><b>${fa(S.bestRun)}</b><small>بهترین رکورد</small></div>
          <div class="ft-tot"><b>${num(S.mins)}</b><small>دقیقه حرکت</small></div>
          <div class="ft-tot"><b>${fa(S.routines)}</b><small>تمرین کامل</small></div>
        </div>

        <div class="week">
          <div class="week-head"><b>هشت هفته‌ی اخیر</b><span>هدف: ${fa(WEEK_GOAL)} دقیقه</span></div>
          <div class="ft-bars tall" style="--goal:${(WEEK_GOAL / wTop).toFixed(3)}">
            ${weeks.map((w) => `<span class="ft-bar ${w.mins ? 'on' : ''} ${w.now ? 'now' : ''} ${w.mins >= WEEK_GOAL ? 'hit' : ''}">
              <b>${w.mins ? fa(w.mins) : ''}</b><i style="--v:${w.mins ? Math.max(0.06, w.mins / wTop).toFixed(3) : 0}"></i><em>${w.now ? 'این هفته' : ''}</em></span>`).join('')}
          </div>
        </div>

        <div class="week">
          <div class="week-head"><b>قدم‌ها</b><span>هدف: ${num(sGoal)} در روز</span></div>
          <div class="ft-bars tall steps" style="--goal:${(sGoal / sTop).toFixed(3)}">
            ${days.map((x) => `<span class="ft-bar ${x.steps ? 'on' : ''} ${x.now ? 'now' : ''} ${x.steps >= sGoal ? 'hit' : ''}">
              <b>${x.steps ? fa((x.steps / 1000).toFixed(1)).replace('.', '٫') : ''}</b><i style="--v:${x.steps ? Math.max(0.06, x.steps / sTop).toFixed(3) : 0}"></i><em>${x.label}</em></span>`).join('')}
          </div>
          <small class="ft-foot">عددها به هزار قدم</small>
        </div>

        <div class="week">
          <div class="week-head"><b>پنج هفته‌ی اخیر</b><span>هر خانه یک روز</span></div>
          <div class="ft-cal">
            ${DAYS.map((x) => `<em>${x}</em>`).join('')}
            ${cells.map((c) => `<i class="lv${c.lv} ${c.future ? 'future' : ''} ${c.today ? 'today' : ''}">${fa(c.n)}</i>`).join('')}
          </div>
        </div>

        <h2 class="section-title">نشان‌ها</h2>
        <div class="ft-badges">
          ${BADGES.map((b) => `<div class="ft-badge ${b.ok(S) ? 'on' : ''}"><span>${b.e}</span><b>${b.t}</b><small>${b.n}</small></div>`).join('')}
        </div>
      </div>
    </section>`);
    scr.querySelector('.back').onclick = () => { Sound.tap(); renderHome(); };
    root.appendChild(scr);
    window.scrollTo(0, 0);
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
