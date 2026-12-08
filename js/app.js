/* باغ یاد — core: storage, sounds, effects, voice notes, the talking companion,
 * stars and daily goals, players, home screen, win screen, sending messages. */
(function () {
  'use strict';

  const C = window.APP_CONFIG || {};
  const PLACEHOLDER = 'media/placeholder.svg';
  const GAMES = ['sudoku', 'words', 'memory'];
  const GOALS = GAMES.concat('fit');          // today's goal: one round of each game, and some exercise
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Small helpers ──────────────────────────────────────────
  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const fa = (n) => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[d]);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // 125 seconds -> "۲:۰۵"
  const clock = (secs) => fa(Math.floor(secs / 60) + ':' + String(Math.floor(secs % 60)).padStart(2, '0'));

  const store = {
    get(key, def) {
      try {
        const v = localStorage.getItem('bagh:' + key);
        return v == null ? def : JSON.parse(v);
      } catch (e) { return def; }
    },
    set(key, val) {
      try { localStorage.setItem('bagh:' + key, JSON.stringify(val)); } catch (e) { /* storage full or blocked */ }
    },
  };

  // Pick a random item, avoiding the one shown last time.
  function pick(list, key) {
    if (!list || !list.length) return null;
    if (list.length === 1) return list[0];
    const last = store.get('last:' + key, -1);
    let i;
    do { i = Math.floor(Math.random() * list.length); } while (i === last);
    store.set('last:' + key, i);
    return list[i];
  }

  // ── Sounds: soft bell notes, generated (no files) ──────────
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
  const Sound = {
    ctx: null,
    on: store.get('sound', true),
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    pluck(freq, o) {
      if (!this.on) return;
      this.ensure();
      const ctx = this.ctx;
      if (!ctx) return;
      o = o || {};
      const dur = o.dur || 0.35, vol = o.vol || 0.13;
      const t = ctx.currentTime + (o.delay || 0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(ctx.destination);
      const o1 = ctx.createOscillator();
      o1.type = o.type || 'triangle';
      o1.frequency.value = freq;
      o1.connect(g);
      o1.start(t); o1.stop(t + dur + 0.05);
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.type = 'sine';
      o2.frequency.value = freq * 2;
      g2.gain.value = 0.3;
      o2.connect(g2).connect(g);
      o2.start(t); o2.stop(t + dur + 0.05);
    },
    note(i, o) { this.pluck(SCALE[Math.max(0, Math.min(SCALE.length - 1, i))], o); },
    tap() { this.pluck(880, { dur: 0.08, vol: 0.05, type: 'sine' }); },
    flip() { this.pluck(392, { dur: 0.12, vol: 0.07, type: 'sine' }); },
    good() { this.note(2, { vol: 0.12 }); this.note(4, { delay: 0.09, vol: 0.12 }); },
    great() { [0, 2, 4, 5].forEach((n, i) => this.note(n, { delay: i * 0.08 })); },
    soft() { this.pluck(196, { dur: 0.22, vol: 0.08, type: 'sine' }); },
    star(i) { this.note(4 + i, { dur: 0.6, vol: 0.16 }); },
    win() { [0, 2, 4, 5, 4, 5, 7].forEach((n, i) => this.note(n, { delay: i * 0.11, dur: 0.5 })); },
  };

  // ── Effects: sparkles, hearts and confetti on a canvas ─────
  const FX_COLORS = ['#eeb23e', '#12a19a', '#d3405c', '#f8d77b', '#3350b4', '#ffffff'];
  const FX = {
    cv: null, c: null, parts: [], raf: 0, last: 0, dpr: 1,
    ensure() {
      if (this.cv) return;
      this.cv = document.createElement('canvas');
      this.cv.className = 'fx';
      document.body.appendChild(this.cv);
      this.c = this.cv.getContext('2d');
      const fit = () => {
        this.dpr = Math.min(2, window.devicePixelRatio || 1);
        this.cv.width = window.innerWidth * this.dpr;
        this.cv.height = window.innerHeight * this.dpr;
      };
      fit();
      window.addEventListener('resize', fit);
    },
    add(p) {
      this.parts.push(p);
      if (!this.raf) {
        this.last = performance.now();
        this.raf = requestAnimationFrame((t) => this.tick(t));
      }
    },
    burst(x, y, o) {
      this.ensure();
      o = o || {};
      let n = o.count || 14;
      if (reducedMotion) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (o.power || 220) * (0.35 + Math.random() * 0.85);
        this.add({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up == null ? 90 : o.up),
          g: o.gravity == null ? 520 : o.gravity,
          size: (o.size || 9) * (0.6 + Math.random() * 0.8),
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 10,
          color: rand(o.colors || FX_COLORS), shape: o.emoji ? 'emoji' : rand(o.shapes || ['star', 'star', 'dot']),
          emoji: o.emoji, life: 0, max: (o.life || 0.9) * (0.7 + Math.random() * 0.6),
        });
      }
    },
    burstAt(node, o) {
      if (!node) return;
      const r = node.getBoundingClientRect();
      this.burst(r.left + r.width / 2, r.top + r.height / 2, o);
    },
    clear() { this.parts = []; this.cleared = performance.now(); },
    confetti(ms) {
      this.ensure();
      const born = performance.now(), end = born + (ms || 2000);
      const spawn = () => {
        if (born < (this.cleared || 0)) return;
        for (let i = 0; i < (reducedMotion ? 1 : 5); i++) {
          this.add({
            x: Math.random() * window.innerWidth, y: -20,
            vx: (Math.random() - 0.5) * 140, vy: 120 + Math.random() * 220, g: 110,
            size: 7 + Math.random() * 7, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
            color: rand(FX_COLORS), shape: rand(['rect', 'rect', 'star', 'dot']), life: 0, max: 3.4,
          });
        }
        if (performance.now() < end) setTimeout(spawn, 70);
      };
      spawn();
    },
    tick(t) {
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      const c = this.c, W = window.innerWidth, H = window.innerHeight;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      this.parts = this.parts.filter((p) => (p.life += dt) < p.max && p.y < H + 40);
      for (const p of this.parts) {
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.vx *= 0.985;
        c.globalAlpha = Math.max(0, Math.min(1, (1 - p.life / p.max) * 2.4));
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        const s = p.size;
        if (p.shape === 'emoji') {
          c.font = (s * 2.6) + 'px serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(p.emoji, 0, 0);
        } else if (p.shape === 'rect') {
          c.fillRect(-s / 2, -s / 3, s, s * 0.66);
        } else if (p.shape === 'dot') {
          c.beginPath(); c.arc(0, 0, s / 2.4, 0, 6.29); c.fill();
        } else {
          c.beginPath();
          for (let k = 0; k < 8; k++) {
            const rr = k % 2 ? s * 0.38 : s;
            const a = (k * Math.PI) / 4;
            c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          c.closePath(); c.fill();
        }
        c.restore();
      }
      c.globalAlpha = 1;
      if (this.parts.length) this.raf = requestAnimationFrame((tt) => this.tick(tt));
      else { this.raf = 0; c.clearRect(0, 0, W, H); }
    },
  };

  // ── Voice notes (your recordings) ──────────────────────────
  const Voice = {
    blobs: {}, a: null, btn: null, playing: false,
    preload(urls) {
      urls.forEach((u) => {
        fetch(u).then((r) => (r.ok ? r.blob() : null)).then((b) => {
          if (b) this.blobs[u] = URL.createObjectURL(b);
        }).catch(() => {});
      });
    },
    play(url, btn) {
      this.stop();
      if (!url) return false;
      if (!this.a) { this.a = new Audio(); this.a.onended = () => this.stop(); }
      this.a.src = this.blobs[url] || url;
      this.btn = btn || null;
      if (btn) btn.classList.add('playing');
      this.playing = true;
      this.a.play().catch(() => this.stop());
      return true;
    },
    stop() {
      if (this.a && this.playing) this.a.pause();
      this.playing = false;
      if (this.btn) { this.btn.classList.remove('playing'); this.btn = null; }
    },
  };

  // ── Players ────────────────────────────────────────────────
  const PROFILES = C.profiles || {
    mom: { label: 'مامان', call: 'مامان جان', emoji: '🌷' },
    dad: { label: 'بابا', call: 'بابا جان', emoji: '🌳' },
    both: { label: 'با هم', call: 'مامان و بابا جان', emoji: '💞' },
  };
  const who = () => App.profile || 'mom';
  const prof = () => PROFILES[who()];
  const pkey = (name) => name + ':' + who();
  const sp = (one, both) => (who() === 'both' ? both : one);   // singular / plural wording
  const fillName = (t) => String(t || '').replace(/\{name\}/g, prof().call);
  function textsFor(group) {
    const t = (C[group] && C[group].text) || {};
    return (who() === 'both' ? t.both : t.one) || [];
  }
  function voicesFor(group) {
    const v = (C[group] && C[group].voice) || {};
    return v[who()] || [];
  }
  function allVoiceUrls() {
    const out = new Set();
    ['greetings', 'praise', 'fitPraise', 'goodnight'].forEach((g) => {
      const v = (C[g] && C[g].voice) || {};
      Object.keys(v).forEach((k) => (v[k] || []).forEach((u) => out.add(u)));
    });
    return [...out];
  }
  // Your photo is checked once at start; until it is found, a placeholder is shown.
  let photoSrc = PLACEHOLDER;
  function findPhoto() {
    if (!C.childPhoto) return;
    const probe = new Image();
    probe.onload = () => {
      photoSrc = C.childPhoto;
      document.querySelectorAll('img.photo').forEach((i) => { i.src = photoSrc; });
    };
    probe.src = C.childPhoto;
  }
  function photo(cls) {
    return `<img class="photo ${cls || ''}" src="${esc(photoSrc)}" alt="" draggable="false">`;
  }

  // ── The companion: your photo "talks" during games ─────────
  const Buddy = {
    node: null, hideTimer: null, idleTimer: null, lastAt: 0, lastTouch: Date.now(),
    lines(cat) {
      const b = (C.buddy || {})[cat];
      if (!b) return [];
      return (who() === 'both' ? (b.both || b.one) : b.one) || [];
    },
    // opts: chance (0..1), gap (ms since the last bubble), force
    say(cat, o) {
      const list = this.lines(cat);
      if (!list.length) return false;
      return this.text(fillName(pick(list, 'buddy:' + cat)), o);
    },
    text(text, o) {
      o = o || {};
      const now = Date.now();
      if (!o.force) {
        if (now - this.lastAt < (o.gap == null ? 4500 : o.gap)) return false;
        if (o.chance != null && Math.random() > o.chance) return false;
      }
      if (!this.node) {
        this.node = el(`<div class="buddy" role="status">${photo()}<div class="buddy-text"></div></div>`);
        document.body.appendChild(this.node);
      }
      this.node.querySelector('.buddy-text').textContent = text;
      this.node.classList.remove('show');
      void this.node.offsetWidth;
      this.node.classList.add('show');
      clearTimeout(this.hideTimer);
      this.hideTimer = setTimeout(() => this.hide(), o.ms || 3200);
      this.lastAt = now;
      return true;
    },
    hide() { if (this.node) this.node.classList.remove('show'); },
    touch() { this.lastTouch = Date.now(); },
    // While a game is open: if nothing is touched for a while, offer help.
    watch(on) {
      clearInterval(this.idleTimer);
      this.lastTouch = Date.now();
      if (!on) return;
      this.idleTimer = setInterval(() => {
        if (document.hidden || document.querySelector('.overlay, .sheet')) return;
        if (Date.now() - this.lastTouch > 30000) {
          this.say('stuck', { force: true, ms: 4500 });
          this.lastTouch = Date.now() + 25000;
        }
      }, 4000);
    },
  };

  // ── Stars, daily goal, days in a row, records ──────────────
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const dayGap = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
  const Progress = {
    stars() { return store.get(pkey('stars'), 0); },
    day() {
      const d = store.get(pkey('day'), null);
      return d && d.date === dayKey() ? d : { date: dayKey(), done: {} };
    },
    doneToday() { const d = this.day(); return GOALS.filter((g) => d.done[g]).length; },
    streak() {
      const s = store.get(pkey('streak'), null);
      return s && dayGap(s.last, dayKey()) <= 1 ? s.count : 0;
    },
    finish(game, stars) {
      store.set(pkey('stars'), this.stars() + stars);
      const d = this.day();
      const before = GOALS.every((g) => d.done[g]);
      d.done[game] = (d.done[game] || 0) + 1;
      store.set(pkey('day'), d);
      const s = store.get(pkey('streak'), null);
      let count = 1;
      if (s) {
        const gap = dayGap(s.last, dayKey());
        count = gap === 0 ? s.count : gap === 1 ? s.count + 1 : 1;
      }
      store.set(pkey('streak'), { last: dayKey(), count });
      return { dailyDone: !before && GOALS.every((g) => d.done[g]), streak: count };
    },
    best(key) { return store.get(pkey('rec:' + key), null); },
    // Saves the value if it is better; returns true only when an older record was beaten.
    record(key, value, lowerIsBetter) {
      const old = this.best(key);
      if (old == null || (lowerIsBetter ? value < old : value > old)) {
        store.set(pkey('rec:' + key), value);
        return old != null;
      }
      return false;
    },
  };

  // ── Date and time ──────────────────────────────────────────
  function timeGreeting() {
    const h = new Date().getHours();
    if (h >= 5 && h < 11) return 'صبح بخیر';
    if (h >= 11 && h < 15) return 'ظهر بخیر';
    if (h >= 15 && h < 19) return 'عصر بخیر';
    return 'شب بخیر';
  }
  function persianParts() {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric',
    }).formatToParts(new Date());
    const num = (t) => parseInt((parts.find((p) => p.type === t) || {}).value, 10);
    return { m: num('month'), d: num('day'), y: num('year') };
  }
  const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  const WEEKDAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
  function todayFa() {
    try {
      const p = persianParts();
      return `${WEEKDAYS[new Date().getDay()]} ${fa(p.d)} ${MONTHS[p.m - 1]}`;
    } catch (e) { return ''; }
  }
  // A special line on special days.
  function occasion() {
    try {
      const p = persianParts();
      if (p.m === 9 && p.d === 30) return ['🍉', 'شب یلدا مبارک! کاش امشب کنارتون بودم.'];
      if (p.m === 1 && p.d === 13) return ['🌿', 'سیزده‌به‌در خوش بگذره!'];
      if (p.m === 1 && p.d < 13) return ['🌱', 'عیدتون مبارک! سال خیلی خوبی داشته باشید.'];
      if (p.m === 12 && p.d >= 25) return ['🐟', 'بوی عید میاد! پیشاپیش عیدتون مبارک.'];
    } catch (e) { /* no Persian calendar on this device */ }
    return null;
  }

  // ── Shared UI pieces ───────────────────────────────────────
  const ICON = {
    home: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/></svg>',
    go: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    star: '<path d="M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z"/>',
  };

  function topbar(title, extra) {
    return `<header class="topbar">
      <button class="tb-btn" onclick="App.go('home')">${ICON.home} خانه</button>
      <h1>${esc(title)}</h1>
      <div class="tb-extra">${extra || ''}</div>
    </header>`;
  }

  let toastTimer = null;
  function toast(msg, kind) {
    let t = document.querySelector('.toast');
    if (!t) { t = el('<div class="toast"></div>'); document.body.appendChild(t); }
    t.textContent = msg;
    t.className = 'toast ' + (kind || '');
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
  }

  function closeOverlays() {
    document.querySelectorAll('.overlay, .sheet').forEach((o) => o.remove());
  }

  // ── Sending a message to you ───────────────────────────────
  // Opens the phone's own share menu, so they can pick any messenger they use.
  async function share(text) {
    if (navigator.share) {
      try { await navigator.share({ text }); } catch (e) { /* closed without sending */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('متن کپی شد؛ حالا در پیام‌رسان بچسبانید');
    } catch (e) { toast('این دستگاه نمی‌تواند پیام بفرستد'); }
  }

  function openSendSheet() {
    const msgs = [
      ['❤️', sp('دلم برات تنگ شده ❤️', 'دلمون برات تنگ شده ❤️')],
      ['🎉', sp('امروز بازی کردم و خیلی خوش گذشت! 🎉', 'امروز با هم بازی کردیم و خیلی خوش گذشت! 🎉')],
      ['☎️', 'هر وقت تونستی یه زنگ بزن ☎️'],
      Progress.stars()
        ? ['⭐', sp('تا حالا ', 'تا حالا با هم ') + fa(Progress.stars()) + sp(' ستاره جمع کردم! ⭐', ' ستاره جمع کردیم! ⭐')]
        : ['👋', 'سلام عزیزم! حالت چطوره؟ 👋'],
    ];
    const s = el(`<div class="sheet">
      <div class="sheet-card">
        <h2>${sp('چی برام می‌فرستی؟', 'چی برام می‌فرستید؟')}</h2>
        <p>یکی را انتخاب کنید؛ بعد پیام‌رسان و اسم من را بزنید.</p>
        ${msgs.map((m, i) => `<button class="msg-btn" data-i="${i}">${esc(m[1])}</button>`).join('')}
        <button class="btn ghost close">بستن</button>
      </div>
    </div>`);
    s.addEventListener('click', (e) => { if (e.target === s) s.remove(); });
    s.querySelector('.close').onclick = () => s.remove();
    s.querySelectorAll('.msg-btn').forEach((b) => {
      b.onclick = () => { Sound.tap(); s.remove(); share(msgs[+b.dataset.i][1]); };
    });
    document.body.appendChild(s);
  }

  // ── Win screen ─────────────────────────────────────────────
  // Called by every game when it is finished, directly from a tap (so iPhone
  // lets the voice note play). opts: game, stars (1-3), stats [[label, value]],
  // record (bool), share (text), nextLabel, onNext, praise (which praise list to use).
  function reward(opts) {
    opts = opts || {};
    const stars = Math.max(1, Math.min(3, opts.stars || 1));
    const res = Progress.finish(opts.game, stars);
    // Exercise has its own praise ("fitPraise"); anything missing falls back to the games' praise.
    const group = opts.praise && textsFor(opts.praise).length ? opts.praise : 'praise';
    const text = fillName(pick(textsFor(group), pkey(group)) || 'آفرین!');
    const voices = voicesFor(group).length ? voicesFor(group) : voicesFor('praise');
    const voice = pick(voices, pkey(group + 'v'));
    Buddy.hide();
    if (voice) Voice.play(voice);
    else {
      Sound.win();
      for (let i = 0; i < stars; i++) setTimeout(() => Sound.star(i), 1500 + i * 300);
    }
    setTimeout(() => FX.confetti(2200), 500);

    const starHtml = [0, 1, 2].map((i) => `
      <span class="star ${i < stars ? 'on' : ''}" style="--i:${i}">
        <svg viewBox="0 0 24 24" fill="#d9d3c0">${ICON.star}</svg>
        <svg class="fill" viewBox="0 0 24 24" fill="#eeb23e" stroke="#c98d17" stroke-width="0.8" stroke-linejoin="round">${ICON.star}</svg>
      </span>`).join('');
    const stats = (opts.stats || []).map((s) =>
      `<div class="stat"><b class="${s[2] ? 'ltr' : ''}">${esc(s[1])}</b>${esc(s[0])}</div>`).join('');

    const o = el(`<div class="overlay">
      <div class="win">
        <div class="win-top"><div class="rays"></div><div class="avatar">${photo()}</div></div>
        <div class="stars">${starHtml}</div>
        <div class="win-body">
          <h2>${esc(text)}</h2>
          <div class="from">${esc(C.from)}</div>
          ${stats ? `<div class="stat-row">${stats}</div>` : ''}
          ${opts.record ? `<div class="ribbon">🏆 ${sp('رکورد خودت رو شکستی!', 'رکورد خودتون رو شکستید!')}</div>` : ''}
          ${res.dailyDone ? `<div class="ribbon day">🎯 ${sp('هدف امروز کامل شد!', 'هدف امروزتون کامل شد!')}</div>` : ''}
          ${voice ? '<button class="btn ghost replay">▶ دوباره گوش بده</button>' : ''}
          <button class="btn primary next">${esc(opts.nextLabel || 'بازی بعدی')}</button>
          <div class="row">
            <button class="btn rose send-it">📨 برام بفرست</button>
            <button class="btn ghost home">${ICON.home} خانه</button>
          </div>
        </div>
      </div>
    </div>`);
    const replay = o.querySelector('.replay');
    if (replay) replay.onclick = () => Voice.play(voice, replay);
    o.querySelector('.next').onclick = () => { Sound.tap(); Voice.stop(); o.remove(); if (opts.onNext) opts.onNext(); };
    o.querySelector('.home').onclick = () => { Sound.tap(); Voice.stop(); o.remove(); App.go('home'); };
    o.querySelector('.send-it').onclick = () => {
      Sound.tap();
      share((opts.share || sp('یک بازی را تمام کردم!', 'یک بازی را تمام کردیم!')) + ' ' + '⭐'.repeat(stars));
    };
    document.body.appendChild(o);
    return res;
  }

  // ── Screens ────────────────────────────────────────────────
  function renderWho(root) {
    const s = el(`<section class="screen who">
      <div class="who-head">
        <div class="avatar">${photo()}</div>
        <h1>کی بازی می‌کنه؟</h1>
      </div>
      <div class="who-list">
        ${['mom', 'dad', 'both'].map((k, i) => `
          <button class="who-btn ${App.profile === k ? 'current' : ''}" data-k="${k}" style="--i:${i}">
            <span class="emoji">${PROFILES[k].emoji}</span><span>${esc(PROFILES[k].label)}</span>
            ${App.profile === k ? '<span class="tick">✓</span>' : ''}
          </button>`).join('')}
      </div>
    </section>`);
    s.querySelectorAll('.who-btn').forEach((b) => {
      b.onclick = () => {
        Sound.good();
        FX.burstAt(b, { count: 16 });
        App.profile = b.dataset.k;
        store.set('profile', App.profile);
        setTimeout(() => App.go('home'), 220);
      };
    });
    root.appendChild(s);
  }

  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent); }
  function isStandalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  const ART = {
    sleep: `<svg class="art" viewBox="0 0 96 96">
      <path d="M62 14a34 34 0 1 0 22 50 28 28 0 0 1-22-50z" fill="#fff3c4"/>
      <path d="M62 14a34 34 0 1 0 22 50 28 28 0 0 1-22-50z" fill="none" stroke="#f1c75b" stroke-width="3"/>
      <g fill="#fff"><path d="M74 24l2.2 5 5 2.2-5 2.2-2.2 5-2.2-5-5-2.2 5-2.2z"/><circle cx="86" cy="46" r="2.4"/><circle cx="60" cy="40" r="1.8"/></g>
      <g fill="#f1c75b" font-size="15" font-weight="800"><text x="38" y="58">z</text><text x="48" y="48" font-size="11">z</text></g>
    </svg>`,
    sudoku: `<svg class="art" viewBox="0 0 96 96"><g transform="rotate(-8 48 48)">
      <rect x="9" y="9" width="78" height="78" rx="15" fill="#fff"/>
      <path d="M35 11v74M61 11v74M11 35h74M11 61h74" stroke="#f3d39b" stroke-width="2.5"/>
      <g font-size="23" text-anchor="middle">
        <text x="22" y="30" fill="#1c2b63">۵</text><text x="74" y="30" fill="#eeb23e">۷</text>
        <text x="48" y="56" fill="#d3405c">۳</text>
        <text x="22" y="82" fill="#12a19a">۱</text><text x="74" y="82" fill="#1c2b63">۹</text>
      </g></g></svg>`,
    words: `<svg class="art" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="42" fill="#fff" fill-opacity=".2"/>
      <circle cx="48" cy="48" r="42" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>
      <path d="M48 24 24 64h48" fill="none" stroke="#f8d77b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <g font-size="21" text-anchor="middle">
        <circle cx="48" cy="24" r="16" fill="#fff"/><text x="48" y="32" fill="#0b7f7b">ی</text>
        <circle cx="24" cy="64" r="16" fill="#fff"/><text x="24" y="72" fill="#0b7f7b">ا</text>
        <circle cx="72" cy="64" r="16" fill="#fdefc9"/><text x="72" y="72" fill="#a8700a">د</text>
      </g></svg>`,
    memory: `<svg class="art" viewBox="0 0 96 96">
      <g transform="rotate(-13 34 52)"><rect x="10" y="20" width="46" height="62" rx="10" fill="#1c2b63" stroke="#eeb23e" stroke-width="3"/>
        <path d="M33 37l4.5 9.5L47 51l-9.5 4.5L33 65l-4.5-9.5L19 51l9.500-4.500z" fill="#eeb23e"/></g>
      <g transform="rotate(9 64 48)"><rect x="42" y="14" width="46" height="62" rx="10" fill="#fff"/>
        <text x="65" y="56" font-size="30" text-anchor="middle">🌹</text></g></svg>`,
  };

  function renderHome(root) {
    const p = prof();
    const greetings = textsFor('greetings');
    const voice = pick(voicesFor('greetings'), pkey('greetv'));
    const big = document.documentElement.classList.contains('big');
    const showInstall = isIOS() && !isStandalone() && !store.get('hideInstall', false);
    const day = Progress.day();
    const done = Progress.doneToday();
    const streak = Progress.streak();
    const occ = occasion();
    const wordsState = store.get(pkey('words'), null);
    const solved = store.get(pkey('sudoku-solved'), 0);
    const NAMES = { sudoku: 'سودوکو', words: 'واژه‌چین', memory: 'جفت‌ها', fit: 'ورزش' };
    const all = GOALS.length;
    const fit = App.fit ? App.fit.today() : { mins: 0 };
    const walking = App.fit && App.fit.walking();
    const night = !walking && App.sleep && App.sleep.night() && !App.sleep.calmToday();   // late: offer the sleep section first

    const s = el(`<section class="screen home">
      <div class="hero">
        <div class="hero-top">
          <button class="pill who-chip">${p.emoji} ${esc(p.label)} ▾</button>
          <div class="hero-stats">
            ${streak > 1 ? `<span class="pill hstat">🔥 <b>${fa(streak)}</b> روز</span>` : ''}
            <span class="pill hstat">⭐ <b>${fa(Progress.stars())}</b></span>
          </div>
        </div>
        <div class="hero-main">
          <button class="avatar" aria-label="پیام بعدی">${photo()}</button>
          <div class="hero-text">
            <div class="date">${esc(todayFa())}</div>
            <h1>${timeGreeting()} ${esc(p.call)}!</h1>
          </div>
        </div>
        <div class="bubble">
          <span class="msg">${esc(fillName(pick(greetings, pkey('greet')) || ''))}</span>
          <div class="bubble-foot">
            <span class="from">${esc(C.from)}</span>
            ${voice ? '<button class="voice-btn">▶ پیام صوتی</button>' : ''}
          </div>
        </div>
        <div class="hero-hint">👆 برای پیام بعدی، روی عکس بزنید</div>
      </div>

      <div class="pad">
        ${showInstall ? `<div class="install">
          <p>برای اینکه این برنامه روی صفحه‌ی گوشی بیاید: پایین صفحه دکمه‌ی اشتراک‌گذاری (مربع با فلش ⬆️) را بزنید و <b>Add to Home Screen</b> را انتخاب کنید.</p>
          <button class="close-install" aria-label="بستن">✕</button>
        </div>` : ''}

        ${occ ? `<div class="occasion"><span>${occ[0]}</span>${esc(occ[1])}</div>` : ''}

        <div class="today">
          <div class="ring ${done === all ? 'full' : ''}" style="--p:${done / all}"><b>${done === all ? '🏆' : fa(done) + '/' + fa(all)}</b></div>
          <div class="today-text">
            <b>${done === all ? 'هدف امروز کامل شد!' : 'هدف امروز'}</b>
            <small>${done === all ? sp('آفرین! فردا دوباره می‌بینمت.', 'آفرین! فردا دوباره می‌بینمتون.') : 'از هر بازی یک دست، و کمی ورزش'}</small>
            <div class="goals">
              ${GOALS.map((g) => `<span class="goal ${day.done[g] ? 'done' : ''}">${day.done[g] ? '✓ ' : ''}${NAMES[g]}</span>`).join('')}
            </div>
          </div>
        </div>

        ${night ? `<div class="ask night">
          ${photo()}
          <div class="ask-text">
            <b>${sp('دیروقته {name}؛ قبل از خواب چند نفس آرام بکشیم؟ 🌙', 'دیروقته {name}؛ قبل از خواب چند نفس آرام بکشیم؟ 🌙').replace('{name}', esc(p.call))}</b>
            <div class="ask-btns"><button class="chip yes" data-go="sleep">بریم 🌙</button></div>
          </div>
        </div>` : App.fit && !day.done.fit ? `<div class="ask">
          ${photo()}
          <div class="ask-text">
            <b>${walking ? sp('پیاده‌روی خوش می‌گذره؟ 🚶', 'پیاده‌روی خوش می‌گذره؟ 🚶') : sp('امروز پیاده‌روی کردی؟', 'امروز پیاده‌روی کردید؟')}</b>
            <div class="ask-btns">
              ${walking ? '<button class="chip yes" data-go="fit">برگشتم</button>'
                : '<button class="chip yes ask-yes">بله 👍</button><button class="chip" data-go="fit">بریم ورزش</button>'}
            </div>
          </div>
        </div>` : ''}

        <h2 class="section-title">بازی‌ها</h2>
        <div class="games">
          <button class="tile t-sudoku" data-go="sudoku" style="--i:0">
            ${ART.sudoku}
            <span class="tile-text"><b>سودوکو</b><small>${solved ? fa(solved) + ' جدول حل‌شده' : 'جدول اعداد'}</small></span>
            <span class="go">${ICON.go}</span>
            ${day.done.sudoku ? '<span class="done-tag">✓ امروز</span>' : ''}
          </button>
          <button class="tile t-words" data-go="words" style="--i:1">
            ${ART.words}
            <span class="tile-text"><b>واژه‌چین</b><small>${wordsState ? 'مرحله‌ی ' + fa((wordsState.level || 0) + 1) : 'با حروف، کلمه بسازید'}</small></span>
            <span class="go">${ICON.go}</span>
            ${day.done.words ? '<span class="done-tag">✓ امروز</span>' : ''}
          </button>
          <button class="tile t-memory" data-go="memory" style="--i:2">
            ${ART.memory}
            <span class="tile-text"><b>جفت‌ها</b><small>جفت‌ها را پیدا کنید</small></span>
            <span class="go">${ICON.go}</span>
            ${day.done.memory ? '<span class="done-tag">✓ امروز</span>' : ''}
          </button>
        </div>

        ${App.fit ? `<h2 class="section-title">ورزش</h2>
        <button class="tile t-fit" data-go="fit" style="--i:3">
          <span class="art fit-art">${App.fit.art()}</span>
          <span class="tile-text"><b>ورزش</b><small>${fit.mins ? 'امروز ' + fa(fit.mins) + ' دقیقه' : 'نرمش، قدرتی، هوازی'}</small></span>
          <span class="go">${ICON.go}</span>
          ${day.done.fit ? '<span class="done-tag">✓ امروز</span>' : ''}
        </button>` : ''}

        ${App.sleep ? `<h2 class="section-title">شب</h2>
        <button class="tile t-sleep" data-go="sleep" style="--i:4">
          ${ART.sleep}
          <span class="tile-text"><b>خواب آرام</b><small>نفس آرام و شل کردن بدن، قبل از خواب</small></span>
          <span class="go">${ICON.go}</span>
        </button>` : ''}

        <button class="send">
          <span class="ico">💌</span>
          <span><b>یه پیام برام بفرست</b><small>${sp('خیلی خوشحال می‌شم ازت خبر بگیرم', 'خیلی خوشحال می‌شم ازتون خبر بگیرم')}</small></span>
        </button>

        <div class="settings">
          <button class="chip set-sound">${Sound.on ? '🔊 صدای بازی: روشن' : '🔇 صدای بازی: خاموش'}</button>
          <button class="chip set-size">${big ? 'نوشته‌ی معمولی' : 'نوشته‌ی درشت‌تر'}</button>
        </div>
      </div>
    </section>`);

    // Tapping your photo: it wiggles, hearts fly, and you "say" something new.
    const avatar = s.querySelector('.avatar');
    const bubble = s.querySelector('.bubble');
    const msgEl = s.querySelector('.msg');
    let turn = 0;
    avatar.onclick = () => {
      const pool = turn++ % 2 === 0 ? Buddy.lines('photo') : greetings;
      const line = pick(pool.length ? pool : greetings, pkey('photo-msg'));
      if (line) msgEl.textContent = fillName(line);
      avatar.classList.remove('wiggle'); bubble.classList.remove('pop');
      void avatar.offsetWidth;
      avatar.classList.add('wiggle'); bubble.classList.add('pop');
      Sound.good();
      FX.burstAt(avatar, { emoji: rand(['❤️', '💛', '💙']), count: 7, power: 170, up: 190, gravity: 260, size: 8, life: 1.3 });
    };

    s.querySelector('.who-chip').onclick = () => { Sound.tap(); App.go('who'); };
    s.querySelectorAll('[data-go]').forEach((b) => {
      b.onclick = () => { Sound.tap(); setTimeout(() => App.go(b.dataset.go), 110); };
    });
    s.querySelector('.send').onclick = () => { Sound.tap(); openSendSheet(); };
    const askYes = s.querySelector('.ask-yes');
    if (askYes) askYes.onclick = () => { Sound.tap(); App.fit.ask(); };
    const vb = s.querySelector('.voice-btn');
    if (vb) vb.onclick = () => Voice.play(voice, vb);
    const ci = s.querySelector('.close-install');
    if (ci) ci.onclick = () => { store.set('hideInstall', true); ci.parentElement.remove(); };
    s.querySelector('.set-sound').onclick = (e) => {
      Sound.on = !Sound.on;
      store.set('sound', Sound.on);
      e.currentTarget.textContent = Sound.on ? '🔊 صدای بازی: روشن' : '🔇 صدای بازی: خاموش';
      Sound.good();
    };
    s.querySelector('.set-size').onclick = () => {
      const now = !document.documentElement.classList.contains('big');
      document.documentElement.classList.toggle('big', now);
      store.set('big', now);
      App.route();
    };
    root.appendChild(s);
  }

  // ── App shell ──────────────────────────────────────────────
  const App = {
    profile: store.get('profile', null),
    games: {},
    current: null,
    root: null,
    util: { el, esc, fa, clock, rand, sp, store, shuffle, pick, Sound, Voice, FX, Buddy, Progress, reward, topbar, toast, pkey, photo, who, ICON, dayKey, share, textsFor, voicesFor, fillName },

    start() {
      this.root = document.getElementById('app');
      document.documentElement.classList.toggle('big', !!store.get('big', false));
      // First touch unlocks sound on iPhone; every touch tells the companion they are busy.
      document.addEventListener('pointerdown', () => { Sound.ensure(); Buddy.touch(); }, { passive: true });
      document.addEventListener('touchstart', () => {}, { passive: true });   // makes :active styles work on iPhone
      window.addEventListener('hashchange', () => this.route());
      Voice.preload(allVoiceUrls());
      findPhoto();
      (C.familyPhotos || []).forEach((u) => fetch(u).catch(() => {}));
      this.route();
      registerServiceWorker();
    },

    go(name) {
      if (location.hash === '#' + name) this.route();
      else location.hash = name;
    },

    route() {
      const name = location.hash.slice(1) || 'home';
      if (this.current && this.current.unmount) this.current.unmount();
      this.current = null;
      Voice.stop();
      Buddy.hide();
      Buddy.watch(false);
      FX.clear();
      closeOverlays();
      this.root.innerHTML = '';
      window.scrollTo(0, 0);
      if (!this.profile || name === 'who') return renderWho(this.root);
      const game = this.games[name];
      if (game) { this.current = game; return game.mount(this.root); }
      renderHome(this.root);
    },
  };

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    // Keep development simple: no offline cache on this computer unless asked with ?sw
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (local && !/[?&]sw\b/.test(location.search)) return;
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  window.App = App;
})();
