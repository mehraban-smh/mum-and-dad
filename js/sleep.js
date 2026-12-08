/* خواب آرام — things to do in the last minutes before bed: slow breathing led
 * by a circle that grows and shrinks (and a soft sound, so it works with the
 * eyes closed), letting the body go slack part by part, a gentle stretch, a
 * few habits for good sleep, a bedtime reminder, and a note of how each night
 * went. The screens are dark on purpose. */
(function () {
  'use strict';
  const { el, esc, fa, sp, store, clock, pick, Sound, Voice, Buddy, topbar, toast, pkey, photo, dayKey, textsFor, voicesFor, fillName } = App.util;
  const C = window.APP_CONFIG || {};

  // in / hold / out / wait, in seconds
  const PATTERNS = [
    { key: '46', n: '۱', title: 'نفس آرام', sub: 'دم ۴ ثانیه، بازدم ۶ ثانیه', note: 'ساده؛ برای شروع', c: '#3f9fb5', steps: [4, 0, 6, 0] },
    { key: '478', n: '۲', title: 'نفس ۴ – ۷ – ۸', sub: 'دم ۴، نگه داشتن ۷، بازدم ۸', note: 'برای خواب', c: '#5a6fd6', steps: [4, 7, 8, 0] },
    { key: 'box', n: '۳', title: 'نفس مربعی', sub: 'دم ۴، مکث ۴، بازدم ۴، مکث ۴', note: 'برای آرام کردن فکر', c: '#8a63d2', steps: [4, 4, 4, 4] },
  ];
  const PHASE = [
    ['دم', 'آرام از بینی نفس بکشید'],
    ['نگه دارید', 'نفس را نگه دارید'],
    ['بازدم', 'آرام از دهان بیرون بدهید'],
    ['مکث', 'کمی صبر کنید'],
  ];
  const PARTS = [
    ['پاها', 'انگشت‌های پا را جمع کنید و کف پاها را سفت کنید.'],
    ['ساق‌ها', 'پنجه‌ها را به طرف خودتان بکشید تا ساق‌ها سفت شوند.'],
    ['ران‌ها', 'ران‌ها را محکم سفت کنید.'],
    ['شکم', 'شکم را تو بدهید و سفت نگه دارید.'],
    ['دست‌ها', 'دست‌ها را محکم مشت کنید.'],
    ['بازوها', 'آرنج‌ها را خم کنید و بازوها را سفت کنید.'],
    ['شانه‌ها', 'شانه‌ها را به طرف گوش‌ها بالا ببرید.'],
    ['صورت', 'چشم‌ها را محکم ببندید و صورت را جمع کنید.'],
  ];
  const TENSE = 6, RELEASE = 14, LEAD = 8, TAIL = 14;
  const TIPS = [
    'هر شب تقریباً سر یک ساعت بخوابید و هر صبح سر یک ساعت بیدار شوید.',
    'از عصر به بعد چای پررنگ، قهوه و نوشابه نخورید؛ دم‌نوش بابونه یا گل‌گاوزبان بهتر است.',
    'شام را سبک و دست‌کم دو ساعت قبل از خواب بخورید.',
    'یک ساعت قبل از خواب، تلویزیون و گوشی را کنار بگذارید و نور خانه را کم کنید.',
    'اتاق خواب خنک، تاریک و ساکت باشد.',
    'خواب بعدازظهر را کوتاه نگه دارید؛ حدود نیم ساعت.',
    'پیاده‌روی و نرمشِ روز، خواب شب را عمیق‌تر می‌کند.',
    'اگر بعد از بیست دقیقه خواب‌تان نبرد، بلند شوید، کار آرامی بکنید و وقتی خواب‌آلود شدید برگردید.',
  ];
  const DAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
  const FEEL = { 3: ['😴', 'خوب'], 2: ['😐', 'معمولی'], 1: ['😣', 'بد'] };
  const STARS = Array.from({ length: 26 }, (_, i) =>
    `<i style="left:${(i * 37 + 11) % 100}%;top:${(i * 53 + 7) % 100}%;--d:${(i % 7) * 0.6}s;--z:${1 + (i % 3)}px"></i>`).join('');

  // ── What is remembered ─────────────────────────────────────
  // nights: { '2026-12-08': 3 | 2 | 1 } (how the night before that morning went) · calm: minutes spent here per day
  function data() {
    const d = store.get(pkey('sleep'), null) || {};
    d.nights = d.nights || {};
    d.calm = d.calm || {};
    return d;
  }
  function save(d) {
    ['nights', 'calm'].forEach((k) => {
      const keys = Object.keys(d[k]).sort();
      while (keys.length > 70) delete d[k][keys.shift()];
    });
    store.set(pkey('sleep'), d);
  }
  function addCalm(mins) {
    if (mins < 1) return;
    const d = data(), k = dayKey();
    d.calm[k] = (d.calm[k] || 0) + mins;
    save(d);
  }
  function lastNights() {
    const d = data(), out = [], now = new Date(), since = (now.getDay() + 1) % 7;
    for (let i = 0; i < 7; i++) {
      const dt = new Date(now);
      dt.setDate(now.getDate() - since + i);
      out.push({ label: DAYS[i], q: d.nights[dayKey(dt)] || 0, today: i === since, future: i > since });
    }
    return out;
  }

  // ── Screen state ───────────────────────────────────────────
  let root = null, timer = null, wake = null, running = null, breath = null;

  function clear() {
    clearInterval(timer);
    timer = null;
    if (breath) { breath.stop(); breath = null; }
    if (running) { running = null; keepAwake(false); }
  }
  function mount(r) { root = r; renderHome(); }
  function unmount() { clear(); }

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
    if (!document.hidden && running && !running.paused) keepAwake(true);
  });

  function sheet(html) {
    const s = el(`<div class="sheet"><div class="sheet-card">${html}<button class="btn ghost close">بستن</button></div></div>`);
    s.addEventListener('click', (e) => { if (e.target === s) s.remove(); });
    s.querySelector('.close').onclick = () => s.remove();
    document.body.appendChild(s);
    return s;
  }

  // The sound of a slow breath: a hush that swells on the way in and fades on
  // the way out, so the eyes can stay closed. Made on the phone, no sound file.
  function makeBreath() {
    Sound.ensure();
    const ctx = Sound.ctx;
    if (!ctx) return null;
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; ch[i] = last * 4.5; }
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    return {
      // level: 0..1, how full the lungs are · moving: 1 breathing in, -1 out, 0 still
      set(level, moving) {
        const t = ctx.currentTime;
        const air = 4 * level * (1 - level);          // strongest in the middle of the breath
        gain.gain.setTargetAtTime(moving ? 0.03 + (moving > 0 ? 0.17 : 0.13) * air : 0, t, 0.15);
        filter.frequency.setTargetAtTime(moving > 0 ? 520 + 900 * level : 360 + 520 * level, t, 0.15);
      },
      quiet() { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08); },
      stop() { try { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); src.stop(ctx.currentTime + 0.4); } catch (e) { /* already stopped */ } },
    };
  }

  // ── Home of the section ────────────────────────────────────
  function renderHome() {
    clear();
    Buddy.watch(false);
    const d = data(), today = dayKey(), nights = lastNights();
    const good = nights.filter((n) => n.q === 3).length;
    root.innerHTML = '';
    const scr = el(`<section class="screen sleep">
      ${topbar('خواب آرام')}
      <div class="stars">${STARS}</div>
      <div class="pad">
        <div class="night-hero">
          <div class="moon"></div>
          <div>
            <h2>${sp('یک شب آرام', 'یک شب آرام')}</h2>
            <p>${sp('چند دقیقه قبل از خواب، بدن و فکرت را آرام کن.', 'چند دقیقه قبل از خواب، بدن و فکرتان را آرام کنید.')}</p>
          </div>
        </div>

        <div class="nlog">
          <b class="nlog-q">${d.nights[today] ? 'خواب این هفته' : sp('دیشب چطور خوابیدی؟', 'دیشب چطور خوابیدید؟')}</b>
          ${d.nights[today] ? '' : `<div class="feel">
            ${[3, 2, 1].map((q) => `<button data-q="${q}"><span>${FEEL[q][0]}</span>${FEEL[q][1]}</button>`).join('')}
          </div>`}
          <div class="nights">
            ${nights.map((n) => `<span class="nd q${n.q} ${n.today ? 'now' : ''} ${n.future ? 'future' : ''}"><i>${n.q ? FEEL[n.q][0] : ''}</i>${n.label}</span>`).join('')}
          </div>
          ${good ? `<small>این هفته ${fa(good)} شب خوب خوابیده‌${sp('ای', 'اید')} 🌙</small>` : ''}
        </div>

        <h2 class="section-title">نفس آرام</h2>
        <div class="opts">
          ${PATTERNS.map((p, i) => `<button class="opt" data-pat="${i}" style="--i:${i};--c:${p.c}">
            <span class="lv">${p.n}</span>
            <span class="opt-text"><b>${p.title}</b><small>${p.note} — ${p.sub}</small></span>
          </button>`).join('')}
        </div>

        <h2 class="section-title">آرام کردن بدن</h2>
        <div class="opts">
          <button class="opt relax" style="--i:3;--c:#2f8f83">
            <span class="lv">🫧</span>
            <span class="opt-text"><b>شل کردن عضله‌ها</b><small>از پا تا سر، حدود ${fa(Math.round((LEAD + PARTS.length * (TENSE + RELEASE) + TAIL) / 60))} دقیقه؛ در تخت</small></span>
          </button>
          ${App.fit && App.fit.open ? `<button class="opt stretch" style="--i:4;--c:#4b5fb5">
            <span class="lv">🧘</span>
            <span class="opt-text"><b>نرمش آرام قبل از خواب</b><small>هفت حرکت آرام، حدود ۵ دقیقه</small></span>
          </button>` : ''}
        </div>

        <div class="fit-links">
          <button class="chip remind">🌙 یادآور وقت خواب</button>
        </div>
        <details class="howto">
          <summary>عادت‌هایی برای خواب بهتر</summary>
          ${TIPS.map((t) => `<p>• ${t}</p>`).join('')}
          <p class="doctor">اگر چند هفته است بد می‌خوابید، خروپف شدید دارید یا روزها خیلی خواب‌آلودید، با پزشک‌تان صحبت کنید.</p>
        </details>
      </div>
    </section>`);

    scr.querySelectorAll('.feel button').forEach((b) => {
      b.onclick = () => {
        Sound.good();
        const x = data();
        x.nights[dayKey()] = +b.dataset.q;
        save(x);
        renderHome();
        Buddy.say(+b.dataset.q === 3 ? 'sleptWell' : 'sleptBad', { force: true, ms: 4200 });
      };
    });
    scr.querySelectorAll('[data-pat]').forEach((b) => { b.onclick = () => { Sound.tap(); openBreathSheet(PATTERNS[+b.dataset.pat]); }; });
    scr.querySelector('.relax').onclick = () => { Sound.tap(); playRelax(); };
    const st = scr.querySelector('.stretch');
    if (st) st.onclick = () => { Sound.tap(); App.fit.open('z1', 'sleep'); };
    scr.querySelector('.remind').onclick = () => { Sound.tap(); openRemindSheet(); };
    root.appendChild(scr);
    window.scrollTo(0, 0);
  }

  function openBreathSheet(pat) {
    const s = sheet(`
      <h2>${pat.title}</h2>
      <p>${pat.sub}. راحت بنشینید یا دراز بکشید. دایره که بزرگ می‌شود نفس بکشید و وقتی کوچک می‌شود، بیرون بدهید. چند دقیقه؟</p>
      <div class="mins">
        ${[2, 3, 5].map((m) => `<button class="min-btn" data-m="${m}"><b>${fa(m)}</b>دقیقه</button>`).join('')}
      </div>`);
    s.querySelectorAll('.min-btn').forEach((b) => { b.onclick = () => { s.remove(); Sound.soft(); playBreath(pat, +b.dataset.m); }; });
  }

  // A daily alarm, kept by the phone's own calendar (the app cannot ring by itself).
  function openRemindSheet() {
    const times = [['2130', '۹:۳۰'], ['2200', '۱۰'], ['2230', '۱۰:۳۰'], ['2300', '۱۱']];
    const s = sheet(`
      <h2>یادآور وقت خواب</h2>
      <p>ساعتی را انتخاب کنید که می‌خواهید کم‌کم آماده‌ی خواب شوید. تقویم گوشی باز می‌شود؛ آنجا دکمه‌ی «Add» را بزنید. از آن به بعد گوشی هر شب همان ساعت یادتان می‌اندازد.</p>
      <div class="mins four">
        ${times.map((t) => `<a class="min-btn" href="cal/sleep-${t[0]}.ics"><b>${t[1]}</b>شب</a>`).join('')}
      </div>`);
    s.querySelectorAll('a').forEach((a) => { a.onclick = () => { setTimeout(() => s.remove(), 300); }; });
  }

  // ── The stage both sessions share ──────────────────────────
  function stage(title) {
    root.innerHTML = '';
    const soundOn = store.get('sleep-sound', true);
    const scr = el(`<section class="screen sleep session">
      ${topbar(title, '<button class="chip quit">پایان</button>')}
      <div class="stars">${STARS}</div>
      <div class="pad">
        <div class="statbar"><span class="pos"></span><span class="left"></span></div>
        <div class="progress"><i></i></div>
        <div class="orb-wrap"><div class="orb"><b></b><span></span></div></div>
        <h2 class="s-title"></h2>
        <p class="s-text"></p>
        <div class="ctrl">
          <button class="tool sound">${soundOn ? '🔊 صدا' : '🔇 بی‌صدا'}</button>
          <button class="tool pause">⏸ مکث</button>
        </div>
      </div>
    </section>`);
    root.appendChild(scr);
    window.scrollTo(0, 0);
    return scr;
  }

  // The last screen of a session: good night, and put the phone away.
  function goodNight(mins) {
    clear();
    addCalm(mins);
    const text = pick(textsFor('goodnight'), pkey('gn')) || sp('شب بخیر {name}. خوب بخوابی 🌙', 'شب بخیر {name}. خوب بخوابید 🌙');
    const voice = pick(voicesFor('goodnight'), pkey('gnv'));
    root.innerHTML = '';
    const scr = el(`<section class="screen sleep bye">
      <div class="stars">${STARS}</div>
      <div class="pad">
        <div class="moon big"></div>
        <div class="bye-card">
          ${photo()}
          <p>${esc(fillName(text))}</p>
          <small>${esc(C.from || '')}</small>
          ${voice ? '<button class="voice-btn">▶ پیام صوتی</button>' : ''}
        </div>
        <p class="bye-note">حالا گوشی را کنار بگذارید و چشم‌ها را ببندید.</p>
        <button class="btn ghost done">تمام</button>
      </div>
    </section>`);
    const vb = scr.querySelector('.voice-btn');
    if (vb) vb.onclick = () => Voice.play(voice, vb);
    scr.querySelector('.done').onclick = () => { Sound.tap(); renderHome(); };
    root.appendChild(scr);
    window.scrollTo(0, 0);
    if (voice) setTimeout(() => Voice.play(voice, vb), 600);
  }

  // What the buttons of a session do, the same for both kinds.
  function wire(scr, S, onSound) {
    const q = (sel) => scr.querySelector(sel);
    q('.pause').onclick = () => {
      S.paused = !S.paused;
      q('.pause').textContent = S.paused ? '▶ ادامه' : '⏸ مکث';
      keepAwake(!S.paused);
      if (S.paused && breath) breath.quiet();
      Sound.tap();
    };
    q('.sound').onclick = () => {
      const on = !store.get('sleep-sound', true);
      store.set('sleep-sound', on);
      q('.sound').textContent = on ? '🔊 صدا' : '🔇 بی‌صدا';
      onSound(on);
    };
    q('.quit').onclick = () => {
      Sound.tap();
      const mins = Math.round(S.spent / 60000);
      if (mins >= 1) goodNight(mins);
      else { clear(); renderHome(); }
    };
  }

  // ── Slow breathing ─────────────────────────────────────────
  function playBreath(pat, minutes) {
    clear();
    const total = minutes * 60000, cycle = pat.steps.reduce((a, b) => a + b, 0) * 1000;
    const S = running = { paused: false, spent: 0, at: performance.now(), lead: 3500, last: -1 };
    keepAwake(true);
    const scr = stage('نفس آرام');
    const q = (sel) => scr.querySelector(sel);
    const orb = q('.orb');
    if (store.get('sleep-sound', true)) breath = makeBreath();
    wire(scr, S, (on) => {
      if (on && !breath) breath = makeBreath();
      if (!on && breath) { breath.stop(); breath = null; }
    });
    q('.s-title').textContent = 'آماده شوید…';
    q('.s-text').textContent = 'شانه‌ها را رها کنید. دایره که بزرگ شد، نفس بکشید.';
    q('.pos').textContent = pat.steps.filter((x) => x).map((x) => fa(x)).join(' – ');

    const tick = () => {
      if (running !== S) return;
      const now = performance.now(), dt = Math.min(250, now - S.at);
      S.at = now;
      if (S.paused || document.hidden) return;
      if (S.lead > 0) {
        S.lead -= dt;
        orb.style.setProperty('--s', 0.56);
        q('.orb b').textContent = fa(Math.max(1, Math.ceil(S.lead / 1000)));
        q('.orb span').textContent = '';
        q('.left').textContent = clock(total / 1000);
        return;
      }
      S.spent += dt;
      // Stop at the end of a whole breath, not in the middle of one.
      if (S.spent >= total && S.spent % cycle < dt + 1) return goodNight(minutes);
      let t = (S.spent % cycle) / 1000, ph = 0;
      while (ph < 3 && t >= pat.steps[ph]) { t -= pat.steps[ph]; ph++; }
      const len = pat.steps[ph] || 1, u = Math.min(1, t / len), ease = u * u * (3 - 2 * u);
      const level = ph === 0 ? ease : ph === 1 ? 1 : ph === 2 ? 1 - ease : 0;
      orb.style.setProperty('--s', 0.56 + 0.44 * level);
      orb.classList.toggle('hold', ph === 1 || ph === 3);
      q('.orb b').textContent = fa(Math.max(1, Math.ceil(len - t)));
      if (ph !== S.last) {
        S.last = ph;
        q('.orb span').textContent = PHASE[ph][0];
        q('.s-title').textContent = PHASE[ph][0];
        q('.s-text').textContent = PHASE[ph][1];
        if (navigator.vibrate && ph !== 3) navigator.vibrate(ph === 1 ? 25 : 12);
      }
      if (breath) breath.set(level, ph === 0 ? 1 : ph === 2 ? -1 : 0);
      q('.left').textContent = clock(Math.max(0, total - S.spent) / 1000);
      q('.progress i').style.width = Math.min(100, 100 * S.spent / total) + '%';
    };
    timer = setInterval(tick, 50);
  }

  // ── Letting the body go slack, part by part ────────────────
  function playRelax() {
    clear();
    const steps = [{ kind: 'lead', secs: LEAD }];
    PARTS.forEach((p, i) => {
      steps.push({ kind: 'tense', secs: TENSE, part: p, i });
      steps.push({ kind: 'release', secs: RELEASE, part: p, i });
    });
    steps.push({ kind: 'tail', secs: TAIL });
    const total = steps.reduce((a, s) => a + s.secs, 0) * 1000;
    const S = running = { paused: false, spent: 0, at: performance.now(), last: -1 };
    keepAwake(true);
    const scr = stage('آرامش بدن');
    const q = (sel) => scr.querySelector(sel);
    const orb = q('.orb');
    let chime = store.get('sleep-sound', true);
    wire(scr, S, (on) => { chime = on; });
    const ring = (kind) => {
      if (!chime) return;
      if (kind === 'tense') { Sound.pluck(392, { dur: 0.5, vol: 0.07, type: 'sine' }); Sound.pluck(523.25, { dur: 0.7, vol: 0.07, type: 'sine', delay: 0.22 }); }
      else Sound.pluck(261.63, { dur: 1.6, vol: 0.08, type: 'sine' });
    };

    const tick = () => {
      if (running !== S) return;
      const now = performance.now(), dt = Math.min(250, now - S.at);
      S.at = now;
      if (S.paused || document.hidden) return;
      S.spent += dt;
      if (S.spent >= total) return goodNight(Math.round(total / 60000));
      let t = S.spent / 1000, i = 0;
      while (i < steps.length - 1 && t >= steps[i].secs) { t -= steps[i].secs; i++; }
      const st = steps[i], u = Math.min(1, t / st.secs);
      const squeeze = st.kind === 'tense' ? Math.min(1, u * 4) : st.kind === 'release' ? Math.max(0, 1 - u * 2.5) : 0;
      orb.style.setProperty('--s', 0.95 - 0.33 * squeeze);
      orb.classList.toggle('tense', st.kind === 'tense');
      q('.orb b').textContent = fa(Math.max(1, Math.ceil(st.secs - t)));
      if (i !== S.last) {
        S.last = i;
        if (st.kind === 'lead') {
          q('.orb span').textContent = '';
          q('.s-title').textContent = 'راحت دراز بکشید';
          q('.s-text').textContent = 'هر بار یک قسمت از بدن را چند ثانیه سفت می‌کنید و بعد رها می‌کنید. با صدای زنگ، نوبت عوض می‌شود؛ می‌توانید چشم‌ها را ببندید.';
          q('.pos').textContent = '';
        } else if (st.kind === 'tail') {
          q('.orb span').textContent = 'آرام';
          q('.s-title').textContent = 'همه‌ی بدن شل و سنگین است';
          q('.s-text').textContent = 'چند نفس آرام بکشید و بگذارید بدن در تخت فرو برود.';
          ring('release');
        } else {
          q('.orb span').textContent = st.kind === 'tense' ? 'سفت' : 'رها';
          q('.s-title').textContent = st.part[0];
          q('.s-text').textContent = st.kind === 'tense' ? st.part[1] : 'حالا رها کنید. بگذارید شل، گرم و سنگین شود.';
          q('.pos').innerHTML = `قسمت <b>${fa(st.i + 1)}</b> از <b>${fa(PARTS.length)}</b>`;
          ring(st.kind);
          if (navigator.vibrate) navigator.vibrate(st.kind === 'tense' ? [20, 60, 20] : 30);
        }
      }
      q('.left').textContent = clock(Math.max(0, total - S.spent) / 1000);
      q('.progress i').style.width = Math.min(100, 100 * S.spent / total) + '%';
    };
    timer = setInterval(tick, 50);
  }

  // What the home screen needs to know.
  App.sleep = {
    // Late evening or the small hours: the home screen offers this section first.
    night() { const h = new Date().getHours(); return h >= 21 || h < 4; },
    calmToday: () => data().calm[dayKey()] || 0,
    asked: () => !!data().nights[dayKey()],
  };
  App.games.sleep = { mount, unmount };
})();
