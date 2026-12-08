/* باغ یاد — core: storage, sounds, voice notes, players, home screen, rewards. */
(function () {
  'use strict';

  const C = window.APP_CONFIG || {};
  const PLACEHOLDER = 'media/placeholder.svg';
  const FLOWERS = ['🌷', '🌸', '🌼', '🌻', '🌹', '🌺', '💐'];

  // ── Small helpers ──────────────────────────────────────────
  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const fa = (n) => String(n).replace(/[0-9]/g, (d) => FA_DIGITS[d]);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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

  // ── Sound effects (generated, no files needed) ─────────────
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
    tone(freq, dur, type, vol, delay) {
      if (!this.on) return;
      this.ensure();
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.05);
    },
    tap() { this.tone(700, 0.07, 'sine', 0.06); },
    good() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.12, i * 0.08)); },
    soft() { this.tone(260, 0.18, 'sine', 0.07); },
    win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.13, i * 0.12)); },
  };

  // ── Voice notes (your recordings) ──────────────────────────
  // Loaded into memory at start so they play instantly and offline.
  const Voice = {
    blobs: {},
    audio: null,
    btn: null,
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
      const a = new Audio(this.blobs[url] || url);
      this.audio = a;
      this.btn = btn || null;
      if (btn) btn.classList.add('playing');
      a.onended = () => this.stop();
      a.play().catch(() => this.stop());
      return true;
    },
    stop() {
      if (this.audio) { this.audio.pause(); this.audio = null; }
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
    ['greetings', 'praise'].forEach((g) => {
      const v = (C[g] && C[g].voice) || {};
      Object.keys(v).forEach((k) => (v[k] || []).forEach((u) => out.add(u)));
    });
    return [...out];
  }

  function photo(cls) {
    return `<img class="photo ${cls || ''}" src="${esc(C.childPhoto || PLACEHOLDER)}" alt="" ` +
      `onerror="this.onerror=null;this.src='${PLACEHOLDER}'">`;
  }

  // ── Garden (one flower per finished game) ──────────────────
  const flowerCount = () => store.get(pkey('flowers'), 0);
  function addFlower() {
    const n = flowerCount() + 1;
    store.set(pkey('flowers'), n);
    return n;
  }
  function gardenHtml(n) {
    if (!n) return '<p class="garden-empty">هر بازی که تمام کنید، یک گل اینجا می‌روید 🌱</p>';
    const shown = Math.min(n, 40);
    let s = '';
    for (let i = 0; i < shown; i++) s += FLOWERS[i % FLOWERS.length];
    if (n > shown) s += ' …';
    return `<div class="garden-flowers">${s}</div>`;
  }

  // ── Date and time ──────────────────────────────────────────
  function timeGreeting() {
    const h = new Date().getHours();
    if (h >= 5 && h < 11) return 'صبح بخیر';
    if (h >= 11 && h < 15) return 'ظهر بخیر';
    if (h >= 15 && h < 19) return 'عصر بخیر';
    return 'شب بخیر';
  }
  function todayFa() {
    try {
      // Built from parts so every browser shows "سه‌شنبه ۱۷ آذر ۱۴۰۵".
      const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      }).formatToParts(new Date());
      const get = (t) => (parts.find((p) => p.type === t) || {}).value || '';
      return `${get('weekday')} ${fa(get('day'))} ${get('month')} ${fa(get('year'))}`.trim();
    } catch (e) { return ''; }
  }

  // ── Shared UI pieces ───────────────────────────────────────
  function topbar(title, extra) {
    return `<header class="topbar">
      <button class="btn-home" onclick="App.go('home')">🏠 خانه</button>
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
    toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  function closeOverlay() {
    document.querySelectorAll('.overlay').forEach((o) => o.remove());
  }

  // Called by every game when it is finished. Must be called directly from a
  // tap so that iPhone allows the voice note to play.
  function reward(opts) {
    opts = opts || {};
    const n = addFlower();
    const text = fillName(pick(textsFor('praise'), pkey('praise')) || 'آفرین!');
    const voice = pick(voicesFor('praise'), pkey('praisev'));
    if (voice) Voice.play(voice); else Sound.win();
    const flower = FLOWERS[(n - 1) % FLOWERS.length];
    let rain = '';
    for (let i = 0; i < 14; i++) {
      rain += `<span style="left:${Math.round(Math.random() * 92)}%;animation-delay:${(0.5 + Math.random() * 1.4).toFixed(2)}s">${FLOWERS[i % FLOWERS.length]}</span>`;
    }
    const o = el(`<div class="overlay">
      <div class="reward card">
        <div class="rain">${rain}</div>
        ${photo()}
        <h2>${esc(text)}</h2>
        <div class="from">${esc(C.from)}</div>
        <div class="new-flower"><span class="nf">${flower}</span> یک گل تازه در باغ شما رویید</div>
        ${voice ? '<button class="btn ghost replay">▶ دوباره گوش بده</button>' : ''}
        <div class="row">
          <button class="btn primary next">${esc(opts.nextLabel || 'بازی بعدی')}</button>
          <button class="btn ghost home">🏠 خانه</button>
        </div>
      </div>
    </div>`);
    const replay = o.querySelector('.replay');
    if (replay) replay.onclick = () => Voice.play(voice, replay);
    o.querySelector('.next').onclick = () => { Voice.stop(); o.remove(); if (opts.onNext) opts.onNext(); };
    o.querySelector('.home').onclick = () => { Voice.stop(); o.remove(); App.go('home'); };
    document.body.appendChild(o);
  }

  // ── Screens ────────────────────────────────────────────────
  function renderWho(root) {
    const s = el(`<section class="screen who">
      <div class="who-head">
        ${photo()}
        <h1>کی بازی می‌کنه؟</h1>
      </div>
      <div class="who-list">
        ${['mom', 'dad', 'both'].map((k) => `
          <button class="who-btn ${App.profile === k ? 'current' : ''}" data-k="${k}">
            <span class="emoji">${PROFILES[k].emoji}</span><span>${esc(PROFILES[k].label)}</span>
          </button>`).join('')}
      </div>
    </section>`);
    s.querySelectorAll('.who-btn').forEach((b) => {
      b.onclick = () => {
        Sound.tap();
        App.profile = b.dataset.k;
        store.set('profile', App.profile);
        App.go('home');
      };
    });
    root.appendChild(s);
  }

  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent); }
  function isStandalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  function renderHome(root) {
    const p = prof();
    const msg = pick(textsFor('greetings'), pkey('greet'));
    const voice = pick(voicesFor('greetings'), pkey('greetv'));
    const n = flowerCount();
    const big = document.documentElement.classList.contains('big');
    const showInstall = isIOS() && !isStandalone() && !store.get('hideInstall', false);

    const s = el(`<section class="screen home">
      <header class="home-top">
        <button class="chip who-chip">${p.emoji} ${esc(p.label)} ▾</button>
        <div class="date">${esc(todayFa())}</div>
      </header>

      ${showInstall ? `<div class="install">
        <p>برای اینکه این برنامه روی صفحه‌ی گوشی بیاید: پایین صفحه دکمه‌ی اشتراک‌گذاری (مربع با فلش ⬆️) را بزنید و <b>Add to Home Screen</b> را انتخاب کنید.</p>
        <button class="close-install" aria-label="بستن">✕</button>
      </div>` : ''}

      <div class="hello card">
        ${photo()}
        <div class="hello-body">
          <h1>${timeGreeting()} ${esc(p.call)}!</h1>
          ${msg ? `<p>${esc(fillName(msg))}</p>` : ''}
          ${voice ? '<button class="btn voice-btn">▶ پیام صوتی</button>' : ''}
          <div class="from">${esc(C.from)}</div>
        </div>
      </div>

      <h2 class="section-title">بازی‌ها</h2>
      <div class="games">
        <button class="game-tile t-sudoku" data-go="sudoku">
          <span class="gi">۹</span>
          <span class="gt"><b>سودوکو</b><small>جدول اعداد</small></span>
          <span class="gtile-arrow">‹</span>
        </button>
        <button class="game-tile t-words" data-go="words">
          <span class="gi">الف</span>
          <span class="gt"><b>واژه‌چین</b><small>با حروف، کلمه بسازید</small></span>
          <span class="gtile-arrow">‹</span>
        </button>
        <button class="game-tile t-memory" data-go="memory">
          <span class="gi">🃏</span>
          <span class="gt"><b>جفت‌ها</b><small>کارت‌های یکسان را پیدا کنید</small></span>
          <span class="gtile-arrow">‹</span>
        </button>
      </div>

      <div class="garden card">
        <div class="garden-head"><b>باغِ ${esc(p.label === 'با هم' ? 'مامان و بابا' : p.label)}</b><span>${fa(n)} گل</span></div>
        ${gardenHtml(n)}
      </div>

      <div class="settings">
        <button class="chip set-sound">${Sound.on ? '🔊 صدای بازی: روشن' : '🔇 صدای بازی: خاموش'}</button>
        <button class="chip set-size">${big ? 'نوشته‌ی معمولی' : 'نوشته‌ی درشت‌تر'}</button>
      </div>
    </section>`);

    s.querySelector('.who-chip').onclick = () => { Sound.tap(); App.go('who'); };
    s.querySelectorAll('[data-go]').forEach((b) => {
      b.onclick = () => { Sound.tap(); App.go(b.dataset.go); };
    });
    const vb = s.querySelector('.voice-btn');
    if (vb) vb.onclick = () => Voice.play(voice, vb);
    const ci = s.querySelector('.close-install');
    if (ci) ci.onclick = () => { store.set('hideInstall', true); ci.parentElement.remove(); };
    s.querySelector('.set-sound').onclick = (e) => {
      Sound.on = !Sound.on;
      store.set('sound', Sound.on);
      e.currentTarget.textContent = Sound.on ? '🔊 صدای بازی: روشن' : '🔇 صدای بازی: خاموش';
      Sound.tap();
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
    util: { el, esc, fa, store, shuffle, pick, Sound, Voice, reward, topbar, toast, pkey, photo, who },

    start() {
      this.root = document.getElementById('app');
      document.documentElement.classList.toggle('big', !!store.get('big', false));
      // Unlock sound on the first touch (iPhone needs this).
      document.addEventListener('pointerdown', () => Sound.ensure(), { passive: true });
      window.addEventListener('hashchange', () => this.route());
      Voice.preload(allVoiceUrls());
      // Warm the offline cache with photos.
      [C.childPhoto].concat(C.familyPhotos || []).filter(Boolean)
        .forEach((u) => fetch(u).catch(() => {}));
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
      closeOverlay();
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
