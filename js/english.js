/* انگلیسی — everyday English in short lessons.
 * A map of units; each unit is a few lessons of four new items. A lesson shows a card for
 * every new item and then mixes quick exercises: listen and choose, pick the meaning, spell
 * with letter tiles, build the sentence, match pairs. A wrong answer shows the right one and
 * the item comes back later in the same lesson. Every item has a strength (0–5) and a day
 * when it is due again; "مرور" picks the weak and the due ones.
 * The words themselves are in js/english-data.js. */
(function () {
  'use strict';
  const { el, esc, fa, rand, shuffle, pick, store, pkey, sp, Sound, FX, Buddy, reward, topbar, toast, dayKey } = App.util;

  const UNITS = window.EN_UNITS || [];
  const CHAPTERS = window.EN_CHAPTERS || [];
  const LETTERS = window.EN_LETTERS || [];
  const SOUNDS = window.EN_SOUNDS || [];
  const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const PER_LESSON = 4;                 // new items in one lesson
  const GAP = [0, 1, 2, 4, 8, 16];      // days until an item of strength 0..5 is due again
  const REVIEW_SIZE = 10;               // items in one review round
  const MAX_EXTRA = 6;                  // repeats added to one round because of wrong answers
  const MAX_MISS = 3;                   // wrong taps before a spelling shows itself
  const CH_COLORS = ['pink', 'cyan', 'orange', 'purple'];
  const SND = '<svg class="en-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 9.500h3.200l4.800-4v13l-4.800-4H3.500z" fill="currentColor"/><path d="M15 9.200a4 4 0 0 1 0 5.600M17.600 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>';

  // Every item, with its place: a.u unit, a.i index in the unit, a.k key in saved progress.
  const ALL = [], BY_KEY = {};
  UNITS.forEach((u, ui) => {
    u.items.forEach((a, i) => {
      a.u = ui; a.i = i; a.k = a.en; a.phrase = /\s/.test(a.en);
      ALL.push(a); BY_KEY[a.k] = a;
    });
  });

  // A unit of 12 items is three lessons of four; other sizes are split as evenly as possible.
  function lessonRanges(n) {
    const k = Math.max(1, Math.round(n / PER_LESSON));
    const base = Math.floor(n / k), more = n % k, out = [];
    for (let i = 0, from = 0; i < k; i++) {
      const len = base + (i < more ? 1 : 0);
      out.push([from, from + len]);
      from += len;
    }
    return out;
  }
  const RANGES = UNITS.map((u) => lessonRanges(u.items.length));
  const lessonItems = (ui, li) => UNITS[ui].items.slice(RANGES[ui][li][0], RANGES[ui][li][1]);

  // ── Saved progress (one per player) ────────────────────────
  // { v, items: { "<en>": { s: strength 0..5, d: day it is due, t: day it last grew } },
  //   lessons: { "<unit id>": [stars of each lesson] }, note: voice note shown, rounds: n }
  let S = null;
  function load() {
    const s = store.get(pkey('english'), null) || {};
    S = { v: 1, items: s.items || {}, lessons: s.lessons || {}, note: !!s.note, rounds: s.rounds || 0 };
  }
  const save = () => store.set(pkey('english'), S);
  function today() {
    const p = dayKey().split('-').map(Number);
    return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
  }
  const learned = (a) => !!S.items[a.k];
  const strength = (a) => (S.items[a.k] ? S.items[a.k].s : 0);

  // After a round: right every time → one step stronger (once a day) and due later;
  // wrong at least once → one step weaker and due again soon.
  function grade(a, ok, t) {
    const r = S.items[a.k];
    if (!r) { S.items[a.k] = ok ? { s: 1, d: t + GAP[1], t: t } : { s: 0, d: t, t: 0 }; return; }
    if (ok) {
      if (r.t !== t) { r.s = Math.min(5, r.s + 1); r.t = t; }
      r.d = t + GAP[r.s];
    } else {
      r.s = Math.max(0, r.s - 1);
      r.d = t + (r.s ? 1 : 0);
    }
  }

  function lessonStars(ui) {
    const got = S.lessons[UNITS[ui].id] || [];
    return RANGES[ui].map((_, i) => got[i] || 0);
  }
  const unitDone = (ui) => lessonStars(ui).every(Boolean);
  function unitStars(ui) {
    const a = lessonStars(ui);
    return a.every(Boolean) ? Math.max(1, Math.round(a.reduce((x, y) => x + y, 0) / a.length)) : 0;
  }
  // Finished units stay open; so do the next two that are not finished.
  function openUnits() {
    const open = new Set();
    let free = 2;
    UNITS.forEach((_, i) => {
      if (unitDone(i)) open.add(i);
      else if (free > 0) { open.add(i); free--; }
    });
    return open;
  }
  // Learned items, the ones that need practice first: due before not due, then the weakest.
  function reviewPool(t, from) {
    const list = (from || ALL).filter(learned).map((a) => ({ a: a, r: S.items[a.k], x: Math.random() }));
    list.sort((p, q) => (Number(q.r.d <= t) - Number(p.r.d <= t)) || (p.r.s - q.r.s) || (p.r.d - q.r.d) || (p.x - q.x));
    return list.map((p) => p.a);
  }

  // ── Making exercises (no screen here, so it can be tested on its own) ──
  const norm = (s) => String(s).toLowerCase().replace(/[\u200c\u064b-\u0652]/g, '').replace(/\s+/g, ' ').trim();
  // Two items that must not sit side by side as choices: same text, same meaning, or one group.
  function clash(a, b) {
    return a === b || norm(a.en) === norm(b.en) || norm(a.fa) === norm(b.fa) || (!!a.g && a.g === b.g);
  }
  // Wrong choices for an item: from its own unit first (words with words, phrases with phrases).
  function distractors(a, n) {
    const unit = UNITS[a.u].items;
    const tiers = [
      unit.filter((b) => b.phrase === a.phrase),
      unit,
      ALL.filter((b) => Math.abs(b.u - a.u) <= 2 && b.phrase === a.phrase),
      ALL,
    ];
    const out = [];
    for (const tier of tiers) {
      for (const b of shuffle(tier.slice())) {
        if (out.length >= n) return out;
        if (clash(a, b) || out.some((c) => clash(c, b))) continue;
        out.push(b);
      }
    }
    return out;
  }
  // "Hello, how are you?" → Hello · how · are · you
  const tokens = (text) => text.split(/\s+/).map((w) => w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '')).filter(Boolean);
  const FILLERS = ['the', 'is', 'you', 'my', 'and', 'not', 'very', 'it', 'we', 'at'];
  function wordDecoys(a, answer, n) {
    if (n <= 0) return [];
    const have = new Set(answer.map((w) => w.toLowerCase()));
    const pool = [];
    UNITS[a.u].items.forEach((b) => { if (b !== a) tokens(b.en + ' ' + b.ex.en).forEach((w) => pool.push(w)); });
    const out = [];
    for (const w of shuffle(pool).concat(FILLERS)) {
      if (out.length >= n) break;
      if (w.length < 2 || w !== w.toLowerCase() || have.has(w)) continue;   // no names, nothing twice
      have.add(w);
      out.push(w);
    }
    return out;
  }
  function letterDecoys(word, n) {
    const have = new Set(word.toLowerCase());
    return shuffle([...'aeioutnsrlmdhcpgbkyw'].filter((c) => !have.has(c))).slice(0, n);
  }
  // Shuffled tiles that do not happen to sit in the right order already.
  function mix(answer, extra) {
    let tiles = answer.concat(extra);
    for (let n = 0; n < 8; n++) {
      tiles = shuffle(tiles.slice());
      if (answer.length < 2 || tiles.filter((t) => answer.includes(t)).join('\n') !== answer.join('\n')) break;
    }
    return tiles;
  }
  // Spelling: letter tiles for a word, word tiles for a phrase.
  function spellSpec(a) {
    if (a.phrase) {
      const answer = tokens(a.en);
      return { mode: 'words', answer: answer, tiles: mix(answer, wordDecoys(a, answer, 5 - answer.length)) };
    }
    const shape = [...a.en];
    const answer = shape.filter((c) => /[A-Za-z]/.test(c));
    const n = answer.length <= 3 ? 3 : answer.length <= 5 ? 2 : answer.length <= 8 ? 1 : 0;
    return { mode: 'letters', shape: shape, answer: answer, tiles: mix(answer, letterDecoys(a.en, n)) };
  }
  function sentenceSpec(a) {
    const answer = tokens(a.ex.en);
    if (answer.length < 3 || answer.length > 9) return null;
    return { mode: 'words', answer: answer, tiles: mix(answer, wordDecoys(a, answer, 5 - answer.length)) };
  }
  // type: card · listen · listenEn · en2fa · fa2en · spell · sentence   (match is made by makeMatch)
  function make(type, a) {
    if (type === 'card') return { type: type, item: a };
    if (type === 'spell') return Object.assign({ type: type, item: a }, spellSpec(a));
    if (type === 'sentence') {
      const s = sentenceSpec(a);
      return s ? Object.assign({ type: type, item: a }, s) : make('spell', a);
    }
    return { type: type, item: a, options: shuffle([a].concat(distractors(a, 3))) };
  }
  function makeMatch(list) {
    const set = [];
    list.forEach((b) => { if (set.length < 5 && !set.some((c) => clash(c, b))) set.push(b); });
    return set.length >= 3 ? { type: 'match', items: set } : null;
  }

  function buildLesson(ui, li) {
    const items = lessonItems(ui, li);
    const t = today();
    const q = [];
    const flip = Math.random() < 0.5 ? 1 : 0;
    // Meet two, try them straight away; then the next two.
    for (let p = 0; p < items.length; p += 2) {
      const pair = items.slice(p, p + 2);
      pair.forEach((a) => { if (strength(a) < 3) q.push(make('card', a)); });
      pair.forEach((a, j) => q.push(make((p / 2 + j + flip) % 2 ? 'listen' : 'en2fa', a)));
    }
    // All of them together, with something from before.
    const old = reviewPool(t).filter((a) => !items.includes(a));
    const m = makeMatch(items.concat(old.slice(0, 6)));
    if (m) q.push(m);
    if (old.length) q.push(make(rand(['en2fa', 'fa2en', 'listen']), old[0]));
    // Then write each one and find it again; the same item never comes twice in a row.
    const write = items.map((a, j) => make((j + flip) % 2 ? 'sentence' : 'spell', a));
    const find = items.map((a, j) => make((j + flip) % 2 ? 'fa2en' : 'listenEn', a));
    const half = Math.ceil(items.length / 2);
    const turned = find.slice(half).concat(find.slice(0, half));
    write.forEach((w, j) => { q.push(w); q.push(turned[j]); });
    return q;
  }

  // A round on things already learned: `pool` is in the order they should be practised.
  function buildReview(pool, size) {
    const items = pool.slice(0, size || REVIEW_SIZE);
    const q = [];
    items.forEach((a, j) => {
      const s = strength(a);
      if (s === 0) q.push(make('card', a));            // forgotten: show the card again first
      const kinds = s <= 1 ? ['en2fa', 'listen'] : s <= 3 ? ['fa2en', 'listenEn', 'spell'] : ['spell', 'sentence', 'fa2en'];
      q.push(make(kinds[j % kinds.length], a));
    });
    const m = makeMatch(shuffle(items.slice()));
    if (m) q.push(m);
    items.slice(0, 4).forEach((a, j) => q.push(make(j % 2 ? 'sentence' : 'spell', a)));   // the weakest once more
    return q;
  }

  // ── Speaking: the phone's own voice, through App.util.Speech ──
  const speech = () => App.util.Speech;
  function voiceOn() {
    const s = speech();
    if (!s || typeof s.say !== 'function') return false;
    try { return typeof s.has !== 'function' || !!s.has('en'); } catch (e) { return false; }
  }
  function say(text, slow) {
    const s = speech();
    if (!s || typeof s.say !== 'function') return false;
    try { return s.say(text, { lang: 'en', rate: slow ? 0.6 : 0.9 }) !== false; } catch (e) { return false; }
  }
  function hush() {
    const s = speech();
    if (s && typeof s.stop === 'function') { try { s.stop(); } catch (e) { /* nothing was playing */ } }
  }
  // Any button with data-say speaks when it is tapped.
  function onSay(e) {
    const b = e.target.closest ? e.target.closest('[data-say]') : null;
    if (!b) return;
    say(b.dataset.say, b.dataset.slow === '1');
    b.classList.remove('en-ping');
    void b.offsetWidth;
    b.classList.add('en-ping');
  }
  // Shown once, the first time a screen that speaks opens on a phone with no English voice.
  function voiceNote() {
    if (voiceOn() || S.note) return '';
    S.note = true;
    save();
    return '<p class="en-note">🔇 این گوشی صدای انگلیسی نداره؛ همه‌چی بدون صدا هم کار می‌کنه.</p>';
  }

  // ── Screen state ───────────────────────────────────────────
  let root = null, ses = null, sheet = null;
  const timers = new Set();
  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  function closeSheet() { if (sheet) { sheet.remove(); sheet = null; } }
  function openSheet(node) {
    closeSheet();
    sheet = node;
    node.addEventListener('click', (e) => { if (e.target === node) closeSheet(); else onSay(e); });
    const x = node.querySelector('.close');
    if (x) x.onclick = () => { Sound.tap(); closeSheet(); };
    document.body.appendChild(node);
  }
  // Saves what was answered so far, so a round left half-way still counts for its items.
  function commit() {
    if (!ses || ses.saved) return;
    ses.saved = true;
    const t = today();
    Object.keys(ses.res).forEach((k) => { if (BY_KEY[k]) grade(BY_KEY[k], ses.res[k], t); });
    save();
  }
  function leave() {
    timers.forEach(clearTimeout);
    timers.clear();
    hush();
    commit();
    ses = null;
    closeSheet();
    document.querySelectorAll('.en-fly').forEach((n) => n.remove());
  }

  function mount(r) {
    root = r;
    load();
    renderHome();
  }
  function unmount() { leave(); }

  // ── Small pieces of HTML ───────────────────────────────────
  const size = (text) => (text.length <= 7 ? 'xl' : text.length <= 14 ? 'lg' : text.length <= 22 ? 'md' : 'sm');
  const faSize = (text) => (text.length <= 10 ? '' : text.length <= 20 ? ' mid' : ' long');
  // The sentence, with the item inside it marked.
  function mark(sentence, part) {
    const core = part.replace(/[?!.]+$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp('(^|[^A-Za-z])(' + core + ')(?![A-Za-z])', 'i').exec(sentence);
    if (!m) return esc(sentence);
    const at = m.index + m[1].length;
    return esc(sentence.slice(0, at)) + '<mark>' + esc(m[2]) + '</mark>' + esc(sentence.slice(at + m[2].length));
  }
  function cardHtml(a, tag) {
    return `<div class="en-card">
      ${tag ? `<span class="en-tag">${esc(tag)}</span>` : ''}
      ${a.emoji ? `<div class="en-card-emoji">${esc(a.emoji)}</div>` : ''}
      <b class="en-en en-card-en ${size(a.en)}">${esc(a.en)}</b>
      <div class="en-card-say">${esc(a.say)}</div>
      <div class="en-card-btns">
        <button class="en-snd en-snd-big" data-say="${esc(a.en)}" aria-label="پخش صدا">${SND}</button>
        <button class="en-slow" data-say="${esc(a.en)}" data-slow="1">🐢 آهسته</button>
      </div>
      <div class="en-card-fa">${esc(a.fa)}</div>
      <button class="en-ex" data-say="${esc(a.ex.en)}">
        <span class="en-en">${mark(a.ex.en, a.en)}</span>
        <span class="en-ex-fa">${esc(a.ex.fa)}</span>
        <span class="en-snd en-snd-mini">${SND}</span>
      </button>
    </div>`;
  }
  const strHtml = (s) => `<span class="en-str" data-s="${s}" aria-label="قدرت ${fa(s)} از ۵">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= s ? 'on' : ''}"></i>`).join('')}</span>`;

  // ── Section home: the map of units ─────────────────────────
  function nodeHtml(i, p, open, cur) {
    const u = UNITS[i], st = lessonStars(i), done = st.every(Boolean), got = st.filter(Boolean).length;
    const state = done ? 'done' : !open.has(i) ? 'locked' : i === cur ? 'cur' : 'open';
    const stars = unitStars(i);
    const sub = done ? `<span class="en-node-stars">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></span>`
      : state === 'locked' ? '' : `<span class="en-node-pips">${st.map((x) => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>`;
    return `<button class="en-node ${state}" data-u="${i}" style="left:${Math.round(p[0])}px;top:${p[1]}px" aria-label="${esc(u.title)}">
      <span class="en-node-ico">${state === 'locked' ? '🔒' : esc(u.emoji)}</span>
      <span class="en-node-n">${fa(i + 1)}</span>
      ${state === 'cur' ? `<span class="en-node-go ${p[0] < 150 ? 'r' : 'l'}">${got ? 'ادامه' : 'شروع'}</span>` : ''}
      <span class="en-node-cap"><b>${esc(u.title)}</b>${sub}</span>
    </button>`;
  }

  function renderHome() {
    leave();
    root.innerHTML = '';
    const t = today();
    const known = ALL.filter(learned);
    const due = known.filter((a) => S.items[a.k].d <= t).length;
    const strong = known.filter((a) => S.items[a.k].s >= 4).length;
    const open = openUnits();
    const cur = UNITS.findIndex((_, i) => open.has(i) && !unitDone(i));
    const groups = [];
    UNITS.forEach((u, i) => { const c = u.ch || 0; (groups[c] = groups[c] || []).push(i); });
    const STEP = 146, TOP = 58;
    const maps = groups.map((list, c) => {
      const col = CH_COLORS[c % CH_COLORS.length];
      const pts = list.map((i, k) => [150 + 88 * Math.sin(i * 1.2 + 0.5), TOP + k * STEP]);
      const H = TOP + (list.length - 1) * STEP + 104;
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1]}`;
      for (let k = 1; k < pts.length; k++) {
        const my = (pts[k - 1][1] + pts[k][1]) / 2;
        d += ` C${pts[k - 1][0].toFixed(1)} ${my} ${pts[k][0].toFixed(1)} ${my} ${pts[k][0].toFixed(1)} ${pts[k][1]}`;
      }
      return `<div class="en-chap" style="--c:var(--${col});--d:var(--${col}-d)">
        <div class="en-chap-head"><span>فصل ${fa(c + 1)}</span><b>${esc(CHAPTERS[c] || '')}</b><i>${fa(list.filter(unitDone).length)} از ${fa(list.length)}</i></div>
        <div class="en-map" style="height:${H}px">
          <svg viewBox="0 0 300 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>
          ${list.map((i, k) => nodeHtml(i, pts[k], open, cur)).join('')}
        </div>
      </div>`;
    }).join('');

    const s = el(`<section class="screen en-home">
      ${topbar('انگلیسی')}
      <div class="pad">
        <div class="en-hero">
          <div class="en-ring" style="--p:${ALL.length ? known.length / ALL.length : 0}"><span><b>${fa(known.length)}</b><small>واژه</small></span></div>
          <div class="en-hero-text">
            <b>${sp('لندن منتظرته ✈️', 'لندن منتظرتونه ✈️')}</b>
            <small>${known.length
              ? `${fa(known.length)} از ${fa(ALL.length)} واژه و جمله · ${fa(strong)} تا قوی 💪`
              : sp('هر درس فقط چند دقیقه‌ست. بزن بریم!', 'هر درس فقط چند دقیقه‌ست. بزنید بریم!')}</small>
          </div>
        </div>
        <div class="en-quick">
          <button class="en-q en-q-review${due ? ' hot' : ''}"><span class="en-q-ico">🔁</span><b>مرور</b><small>${due ? fa(due) + ' تا آماده' : known.length ? 'همه تازه‌ان' : 'بعد از درس اول'}</small></button>
          <button class="en-q en-q-words"><span class="en-q-ico">📒</span><b>واژه‌های من</b><small>${fa(known.length)} تا</small></button>
          <button class="en-q en-q-abc"><span class="en-q-ico">🔤</span><b>الفبا و صداها</b><small>A تا Z</small></button>
        </div>
        ${maps}
      </div>
    </section>`);

    s.querySelectorAll('.en-node').forEach((b) => {
      b.onclick = () => {
        const i = +b.dataset.u;
        if (!open.has(i)) {
          Sound.soft();
          toast(sp('اول درس‌های قبلی رو تموم کن 🔒', 'اول درس‌های قبلی رو تموم کنید 🔒'));
          return;
        }
        Sound.tap();
        openUnit(i);
      };
    });
    s.querySelector('.en-q-review').onclick = () => {
      if (!known.length) { Sound.soft(); toast(sp('اول یه درس رو تموم کن', 'اول یه درس رو تموم کنید')); return; }
      Sound.tap();
      startReview();
    };
    s.querySelector('.en-q-words').onclick = () => { Sound.tap(); renderWords('all'); };
    s.querySelector('.en-q-abc').onclick = () => { Sound.tap(); renderAbc('abc', 0); };
    root.appendChild(s);
    window.scrollTo(0, 0);
    const node = cur >= 2 ? s.querySelector('.en-node.cur') : null;
    if (node && node.scrollIntoView) later(() => node.scrollIntoView({ block: 'center' }), 60);
  }

  // A unit's lessons, in a sheet.
  function openUnit(ui) {
    const u = UNITS[ui], st = lessonStars(ui), done = st.every(Boolean);
    const next = st.findIndex((x) => !x);
    const rows = RANGES[ui].map((_, li) => {
      const state = st[li] ? 'done' : li === next ? 'next' : 'locked';
      const words = lessonItems(ui, li).map((a) => a.en).join(' · ');
      return `<button class="en-lrow ${state}" data-l="${li}">
        <span class="en-lrow-n">${fa(li + 1)}</span>
        <span class="en-lrow-w en-en">${esc(words)}</span>
        <span class="en-lrow-s">${st[li] ? '★'.repeat(st[li]) : state === 'next' ? '▶' : '🔒'}</span>
      </button>`;
    }).join('');
    const sh = el(`<div class="sheet en-sheet"><div class="sheet-card">
      <div class="en-sheet-emoji">${esc(u.emoji)}</div>
      <h2>${esc(u.title)}</h2>
      <p>${fa(u.items.length)} واژه و جمله · ${fa(st.length)} درس کوتاه</p>
      <div class="en-lrows">${rows}</div>
      <button class="btn en-btn en-btn-go en-start">${done ? 'یه دور تمرین 🔁' : next ? `ادامه · درس ${fa(next + 1)}` : sp('بزن بریم!', 'بزنید بریم!')}</button>
      <button class="btn ghost close">بستن</button>
    </div></div>`);
    sh.querySelectorAll('.en-lrow').forEach((b) => {
      b.onclick = () => {
        const li = +b.dataset.l;
        if (!st[li] && li !== next) {
          Sound.soft();
          toast(sp('اول درس قبلی رو تموم کن', 'اول درس قبلی رو تموم کنید'));
          return;
        }
        Sound.good();
        startLesson(ui, li);
      };
    });
    sh.querySelector('.en-start').onclick = () => {
      Sound.good();
      if (done) startPractice(ui); else startLesson(ui, next);
    };
    openSheet(sh);
  }

  // ── A round: a lesson, a review, or practice of one unit ───
  function startLesson(ui, li) {
    const fresh = lessonItems(ui, li).filter((a) => !learned(a)).length;
    openSession({ kind: 'lesson', ui: ui, li: li, title: UNITS[ui].title, fresh: fresh, q: buildLesson(ui, li) });
  }
  function startReview() {
    openSession({ kind: 'review', title: 'مرور', fresh: 0, q: buildReview(reviewPool(today())) });
  }
  function startPractice(ui) {
    openSession({ kind: 'practice', ui: ui, title: UNITS[ui].title, fresh: 0, q: buildReview(reviewPool(today(), UNITS[ui].items), 8) });
  }

  function openSession(o) {
    leave();
    ses = Object.assign({ idx: 0, asked: 0, right: 0, combo: 0, best: 0, extra: 0, res: {}, again: {}, lock: false, saved: false }, o);
    root.innerHTML = '';
    const note = voiceNote();
    const scr = el(`<section class="screen en-lesson${voiceOn() ? '' : ' en-mute'}">
      ${topbar(ses.title, '<button class="chip back">بستن</button>')}
      <div class="en-bar"><div class="progress"><i></i></div><span class="en-combo"></span></div>
      ${note}
      <div class="pad en-stage"></div>
      <div class="en-foot"></div>
    </section>`);
    ses.stage = scr.querySelector('.en-stage');
    ses.foot = scr.querySelector('.en-foot');
    ses.bar = scr.querySelector('.progress i');
    ses.comboEl = scr.querySelector('.en-combo');
    scr.addEventListener('click', onSay);
    scr.querySelector('.back').onclick = () => { Sound.tap(); renderHome(); };
    root.appendChild(scr);
    show();
  }

  const INS = {
    listen: () => sp('گوش کن؛ معنی‌ش کدومه؟', 'گوش کنید؛ معنی‌ش کدومه؟'),
    listenEn: () => sp('گوش کن؛ کدوم رو شنیدی؟', 'گوش کنید؛ کدوم رو شنیدید؟'),
    en2fa: () => 'معنی‌ش کدومه؟',
    fa2en: () => 'انگلیسی‌ش کدومه؟',
    letters: () => sp('با حرف‌ها بنویسش', 'با حرف‌ها بنویسیدش'),
    words: () => sp('کلمه‌ها رو به ترتیب بزن', 'کلمه‌ها رو به ترتیب بزنید'),
    sentence: () => sp('جمله رو به انگلیسی بساز', 'جمله رو به انگلیسی بسازید'),
    match: () => sp('هر کدوم رو به معنی‌ش وصل کن', 'هر کدوم رو به معنی‌ش وصل کنید'),
  };
  const YES = {
    one: ['ایول!', 'همینه!', 'خودشه!', 'دمت گرم!', 'زدی تو خال!', 'عالی!', 'باریکلا!', 'آفرین!'],
    both: ['ایول!', 'همینه!', 'خودشه!', 'دمتون گرم!', 'زدید تو خال!', 'عالی!', 'باریکلا!', 'آفرین!'],
  };
  const NOPE = ['نشد! جواب اینه:', 'این یکی نه؛ جواب:', 'اشکال نداره، جواب اینه:', 'نزدیک بود! جواب:'];

  function paintBar(done) {
    ses.bar.style.width = Math.round(100 * done / ses.q.length) + '%';
  }
  function paintCombo(pop) {
    const c = ses.comboEl;
    c.textContent = ses.combo >= 2 ? '🔥 ' + fa(ses.combo) : '';
    c.classList.toggle('on', ses.combo >= 2);
    if (pop && ses.combo >= 2) {
      c.classList.remove('pop');
      void c.offsetWidth;
      c.classList.add('pop');
    }
  }

  function show() {
    const ex = ses.q[ses.idx];
    ses.lock = false;
    ses.foot.innerHTML = '';
    paintBar(ses.idx);
    const st = ses.stage;
    st.className = 'pad en-stage';
    void st.offsetWidth;
    st.classList.add('en-in');
    window.scrollTo(0, 0);
    if (ex.type === 'card') drawCard(ex);
    else if (ex.type === 'match') drawMatch(ex);
    else if (ex.type === 'spell' || ex.type === 'sentence') drawBuild(ex);
    else drawChoice(ex);
  }

  function next() {
    if (!ses) return;
    Sound.tap();
    ses.idx++;
    if (ses.idx >= ses.q.length) finish();
    else show();
  }

  // A wrong answer: the item comes back a little later in the same round.
  function again(ex, a) {
    if (ses.extra >= MAX_EXTRA || (ses.again[a.k] || 0) >= 2) return;
    ses.again[a.k] = (ses.again[a.k] || 0) + 1;
    ses.extra++;
    const retry = make(ex.type === 'match' ? 'en2fa' : ex.type, a);
    ses.q.splice(Math.min(ses.q.length, ses.idx + 3), 0, retry);
  }

  // Every exercise ends here. o.wrong: for match, the keys of the items that were mixed up.
  function settle(ok, ex, o) {
    ses.lock = true;
    ses.asked++;
    const items = ex.type === 'match' ? ex.items : [ex.item];
    const bad = ex.type === 'match' ? ((o && o.wrong) || []) : ok ? [] : [ex.item.k];
    items.forEach((a) => { if (ses.res[a.k] !== false) ses.res[a.k] = !bad.includes(a.k); });
    if (ok) {
      ses.right++;
      ses.combo++;
      ses.best = Math.max(ses.best, ses.combo);
      if (ses.combo % 5 === 0) {
        Sound.great();
        FX.burstAt(ses.comboEl, { count: 16, power: 170 });
        Buddy.say('great', { gap: 8000 });
      } else Sound.good();
    } else {
      ses.combo = 0;
      Sound.soft();
    }
    bad.forEach((k) => again(ex, BY_KEY[k]));
    paintCombo(ok);
    paintBar(ses.idx + 1);
    feedback(ok, ex);
  }

  function feedback(ok, ex) {
    const a = ex.item;
    const who = sp('one', 'both');
    let title, ans = '';
    if (ex.type === 'match') {
      title = ok ? pick(YES[who], 'en-yes') : sp('چند تا قاطی شد؛ دوباره میان سراغت 😉', 'چند تا قاطی شد؛ دوباره میان سراغتون 😉');
    } else {
      title = ok ? pick(YES[who], 'en-yes') : pick(NOPE, 'en-no');
      const en = ex.type === 'sentence' ? a.ex.en : a.en, mean = ex.type === 'sentence' ? a.ex.fa : a.fa;
      ans = `<div class="en-fb-ans">
        <button class="en-snd" data-say="${esc(en)}" aria-label="پخش صدا">${SND}</button>
        <span class="en-fb-text"><b class="en-en">${esc(en)}</b><span>${esc(mean)}</span></span>
      </div>`;
    }
    const last = ses.idx >= ses.q.length - 1;
    ses.foot.innerHTML = `<div class="en-fb ${ok ? 'good' : 'bad'}">
      <div class="en-fb-top"><b>${esc(title)}</b>${ok && ses.combo >= 3 ? `<span class="en-fb-combo">🔥 ${fa(ses.combo)} تا پشت هم</span>` : ''}</div>
      ${ans}
      <button class="btn en-btn ${ok ? 'en-btn-good' : 'en-btn-bad'} en-next">${last ? 'تمام! 🎉' : 'ادامه'}</button>
    </div>`;
    ses.foot.querySelector('.en-next').onclick = next;
  }

  // ── Exercise: the card of a new item ───────────────────────
  function drawCard(ex) {
    const a = ex.item;
    ses.stage.innerHTML = cardHtml(a, learned(a) ? 'یادآوری' : 'تازه ✨');
    ses.foot.innerHTML = `<button class="btn en-btn en-btn-go en-next">${sp('گرفتم، بعدی', 'گرفتیم، بعدی')}</button>`;
    ses.foot.querySelector('.en-next').onclick = next;
    say(a.en);
  }

  // ── Exercise: choose one of four ───────────────────────────
  function drawChoice(ex) {
    const a = ex.item;
    // With no English voice, a listening exercise becomes a reading one with the same choices.
    const type = voiceOn() ? ex.type : ex.type === 'listen' ? 'en2fa' : ex.type === 'listenEn' ? 'fa2en' : ex.type;
    const hear = type === 'listen' || type === 'listenEn';
    const en = type === 'fa2en' || type === 'listenEn';          // the choices are in English
    const ask = hear
      ? `<div class="en-ask en-ask-hear">
          <button class="en-snd en-snd-big en-snd-huge" data-say="${esc(a.en)}" aria-label="دوباره پخش کن">${SND}</button>
          <button class="en-slow" data-say="${esc(a.en)}" data-slow="1">🐢 آهسته</button>
        </div>`
      : en
        ? `<div class="en-ask">${a.emoji ? `<span class="en-ask-emoji">${esc(a.emoji)}</span>` : ''}<b class="en-ask-fa${faSize(a.fa)}">${esc(a.fa)}</b></div>`
        : `<div class="en-ask"><button class="en-ask-en" data-say="${esc(a.en)}"><b class="en-en ${size(a.en)}">${esc(a.en)}</b><span class="en-snd en-snd-mini">${SND}</span></button></div>`;
    ses.stage.innerHTML = `<p class="en-ins">${esc(INS[type]())}</p>
      ${ask}
      <div class="en-opts">${ex.options.map((o, i) =>
        `<button class="en-opt${en ? ' en-en' : ''}" data-i="${i}" style="--i:${i}">${esc(en ? o.en : o.fa)}</button>`).join('')}</div>`;
    const btns = [...ses.stage.querySelectorAll('.en-opt')];
    btns.forEach((b) => {
      b.onclick = () => {
        if (ses.lock) return;
        const ok = ex.options[+b.dataset.i] === a;
        btns.forEach((x) => {
          x.classList.add(ex.options[+x.dataset.i] === a ? 'right' : x === b ? 'wrong' : 'dim');
          x.disabled = true;
        });
        if (ok) FX.burstAt(b, { count: 10, power: 150, size: 7 });
        if (!hear) say(a.en);
        settle(ok, ex);
      };
    });
    if (hear) say(a.en);
  }

  // ── Exercise: build a word from letters, or a phrase or sentence from words ──
  // A tile flies from the bank to its place.
  function fly(from, to, text) {
    const land = () => to.classList.add('in');
    if (reducedMotion || !from.animate) { land(); return; }
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'en-fly en-en';
    f.textContent = text;
    f.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
    document.body.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const sc = Math.max(0.6, Math.min(1, b.width / a.width));
    const end = () => { f.remove(); land(); };
    const anim = f.animate([
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${dx}px,${dy}px) scale(${sc})` },
    ], { duration: 190, easing: 'cubic-bezier(.3,.7,.3,1)' });
    anim.onfinish = end;
    anim.oncancel = end;
    later(end, 500);
  }

  function drawBuild(ex) {
    const a = ex.item, sentence = ex.type === 'sentence', letters = ex.mode === 'letters';
    const text = sentence ? a.ex.en : a.en;
    ses.stage.innerHTML = `<p class="en-ins">${esc(INS[sentence ? 'sentence' : ex.mode]())}</p>
      <div class="en-ask en-ask-build">
        ${!sentence && a.emoji ? `<span class="en-ask-emoji">${esc(a.emoji)}</span>` : ''}
        <b class="en-ask-fa${sentence ? ' long' : faSize(a.fa)}">${esc(sentence ? a.ex.fa : a.fa)}</b>
        <button class="en-snd" data-say="${esc(text)}" aria-label="گوش بده">${SND}</button>
      </div>
      ${letters
        ? `<div class="en-slots en-en${ex.shape.length > 9 ? ' tight' : ''}">${ex.shape.map((ch) =>
            (/[A-Za-z]/.test(ch) ? '<span class="en-slot"></span>' : `<span class="en-slot fix">${esc(ch)}</span>`)).join('')}</div>`
        : '<div class="en-line en-en"></div>'}
      <div class="en-bank en-en ${letters ? 'en-bank-l' : 'en-bank-w'}">${ex.tiles.map((w, i) =>
        `<button class="en-tile" data-i="${i}" style="--i:${i}">${esc(w)}</button>`).join('')}</div>
      <button class="en-skip">${sp('بلد نیستم، نشونم بده', 'بلد نیستیم، نشونمون بده')}</button>`;
    const st = ses.stage;
    const slots = letters ? [...st.querySelectorAll('.en-slot:not(.fix)')] : null;
    const box = st.querySelector(letters ? '.en-slots' : '.en-line');
    const tiles = [...st.querySelectorAll('.en-tile')];
    const skip = st.querySelector('.en-skip');
    let pos = 0, miss = 0;

    function place(word, from) {
      let to;
      if (letters) {
        to = slots[pos];
        to.textContent = word;
        to.classList.add('on');
      } else {
        to = document.createElement('span');
        to.className = 'en-chip';
        to.textContent = word;
        box.appendChild(to);
      }
      pos++;
      if (from) fly(from, to, word); else to.classList.add('in');
    }
    function done(ok) {
      tiles.forEach((b) => { b.disabled = true; });
      skip.hidden = true;
      box.classList.add(ok ? 'won' : 'lost');
      if (ok) FX.burstAt(box, { count: 14, power: 170, size: 7 });
      // A phrase or sentence is then shown whole, with its capitals and punctuation.
      if (!letters) later(() => { box.innerHTML = `<span class="en-whole">${esc(text)}</span>`; }, 420);
      say(text);
      settle(ok, ex);
    }
    function reveal() {
      tiles.forEach((b) => b.classList.add('used'));
      while (pos < ex.answer.length) place(ex.answer[pos], null);
      done(false);
    }
    tiles.forEach((b) => {
      b.onclick = () => {
        if (ses.lock || b.classList.contains('used')) return;
        const word = ex.tiles[+b.dataset.i];
        if (word === ex.answer[pos]) {
          Sound.note(Math.min(9, pos), { dur: 0.2, vol: 0.1 });
          b.classList.add('used');
          place(word, b);
          if (pos >= ex.answer.length) done(true);
        } else {
          miss++;
          Sound.soft();
          b.classList.remove('no');
          void b.offsetWidth;
          b.classList.add('no');
          later(() => b.classList.remove('no'), 420);
          if (miss >= MAX_MISS) reveal();
        }
      };
    });
    skip.onclick = () => { if (!ses.lock) { Sound.tap(); reveal(); } };
  }

  // ── Exercise: match English with its meaning ───────────────
  function drawMatch(ex) {
    const left = shuffle(ex.items.slice()), right = shuffle(ex.items.slice());
    ses.stage.innerHTML = `<p class="en-ins">${esc(INS.match())}</p>
      <div class="en-match">
        <div class="en-mcol">${left.map((a) => `<button class="en-m en-en" data-side="en" data-k="${esc(a.k)}">${esc(a.en)}</button>`).join('')}</div>
        <div class="en-mcol">${right.map((a) => `<button class="en-m en-m-fa" data-side="fa" data-k="${esc(a.k)}">${esc(a.fa)}</button>`).join('')}</div>
      </div>`;
    const held = { en: null, fa: null };
    const wrong = new Set();
    let todo = ex.items.length, n = 0;
    ses.stage.querySelectorAll('.en-m').forEach((b) => {
      b.onclick = () => {
        if (ses.lock || b.classList.contains('done')) return;
        const side = b.dataset.side;
        const was = held[side];
        if (was) was.classList.remove('sel');
        if (was === b) { held[side] = null; return; }            // tapped again: let go of it
        held[side] = b;
        b.classList.remove('bad');
        b.classList.add('sel');
        if (side === 'en') say(b.dataset.k);
        const e = held.en, f = held.fa;
        if (!e || !f) { Sound.tap(); return; }
        held.en = held.fa = null;
        e.classList.remove('sel');
        f.classList.remove('sel');
        if (e.dataset.k === f.dataset.k) {
          e.classList.add('done');
          f.classList.add('done');
          Sound.note(2 + n++, { vol: 0.12 });
          FX.burstAt(f, { count: 6, power: 120, size: 6 });
          if (--todo === 0) settle(!wrong.size, ex, { wrong: [...wrong] });
        } else {
          wrong.add(e.dataset.k);
          Sound.soft();
          [e, f].forEach((x) => { x.classList.remove('bad'); void x.offsetWidth; x.classList.add('bad'); });
          later(() => { e.classList.remove('bad'); f.classList.remove('bad'); }, 450);
        }
      };
    });
  }

  // ── The end of a round ─────────────────────────────────────
  function finish() {
    const s = ses;
    const acc = s.asked ? s.right / s.asked : 1;
    const stars = acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1;
    commit();
    S.rounds++;
    let nextLabel = 'نقشه‌ی درس‌ها', onNext = null, share;
    const known = ALL.filter(learned).length;
    if (s.kind === 'lesson') {
      const u = UNITS[s.ui];
      const got = lessonStars(s.ui);
      got[s.li] = Math.max(got[s.li], stars);
      S.lessons[u.id] = got;
      if (s.li + 1 < got.length) {
        nextLabel = 'درس بعدی';
        onNext = () => startLesson(s.ui, s.li + 1);
      }
      share = sp(`درس «${u.title}» انگلیسی رو تموم کردم! تا حالا ${fa(known)} واژه و جمله بلدم 🇬🇧`,
        `با هم درس «${u.title}» انگلیسی رو تموم کردیم! تا حالا ${fa(known)} واژه و جمله بلدیم 🇬🇧`);
    } else {
      const n = Object.keys(s.res).length;
      if (s.kind === 'review' && ALL.some((a) => learned(a) && S.items[a.k].d <= today())) {
        nextLabel = 'یه دور دیگه';
        onNext = () => startReview();
      }
      share = sp(`امروز ${fa(n)} واژه و جمله‌ی انگلیسی رو مرور کردم 🇬🇧`, `امروز با هم ${fa(n)} واژه و جمله‌ی انگلیسی رو مرور کردیم 🇬🇧`);
    }
    save();
    renderHome();                       // the map waits behind the win screen
    reward({
      game: 'english', stars: stars,
      stats: [['درست', fa(Math.round(acc * 100)) + '٪'], ['پشت سر هم', fa(s.best)], [s.fresh ? 'واژه‌ی تازه' : 'تمرین', fa(s.fresh || s.asked)]],
      share: share,
      nextLabel: nextLabel,
      onNext: onNext || (() => {}),
    });
  }

  // ── واژه‌های من: everything learned so far ─────────────────
  function renderWords(filter) {
    leave();
    root.innerHTML = '';
    const t = today();
    const known = ALL.filter(learned);
    const weak = known.filter((a) => S.items[a.k].s <= 2 || S.items[a.k].d <= t);
    const list = filter === 'weak' ? weak : known;
    let body = '';
    if (!known.length) {
      body = `<div class="en-empty"><span>📒</span><b>هنوز خالیه!</b><p>${sp('اولین درس رو بزن تا اینجا پر بشه.', 'اولین درس رو بزنید تا اینجا پر بشه.')}</p></div>`;
    } else if (!list.length) {
      body = `<div class="en-empty"><span>💪</span><b>هیچ واژه‌ی ضعیفی نیست!</b><p>${sp('همه رو خوب بلدی.', 'همه رو خوب بلدید.')}</p></div>`;
    } else {
      UNITS.forEach((u, ui) => {
        const mine = list.filter((a) => a.u === ui);
        if (!mine.length) return;
        body += `<h2 class="section-title">${esc(u.emoji)} ${esc(u.title)}</h2><div class="en-wlist">${mine.map((a) => `
          <div class="en-w">
            <button class="en-w-main" data-k="${esc(a.k)}">
              <b class="en-en">${esc(a.en)}</b><span>${esc(a.fa)}</span>
            </button>
            ${strHtml(strength(a))}
            <button class="en-snd" data-say="${esc(a.en)}" aria-label="پخش صدا">${SND}</button>
          </div>`).join('')}</div>`;
      });
    }
    const s = el(`<section class="screen en-words${voiceOn() ? '' : ' en-mute'}">
      ${topbar('واژه‌های من', '<button class="chip back">برگشت</button>')}
      <div class="pad">
        ${voiceNote()}
        ${known.length ? `<div class="seg">
          <button data-f="all" class="${filter === 'weak' ? '' : 'on'}">همه · ${fa(known.length)}</button>
          <button data-f="weak" class="${filter === 'weak' ? 'on' : ''}">نیاز به مرور · ${fa(weak.length)}</button>
        </div>` : ''}
        ${body}
      </div>
    </section>`);
    s.addEventListener('click', onSay);
    s.querySelector('.back').onclick = () => { Sound.tap(); renderHome(); };
    s.querySelectorAll('.seg button').forEach((b) => {
      b.onclick = () => { Sound.tap(); renderWords(b.dataset.f); };
    });
    s.querySelectorAll('.en-w-main').forEach((b) => {
      b.onclick = () => {
        const a = BY_KEY[b.dataset.k];
        Sound.tap();
        openSheet(el(`<div class="sheet en-sheet${voiceOn() ? '' : ' en-mute'}"><div class="sheet-card">
          ${cardHtml(a, '')}
          <button class="btn ghost close">بستن</button>
        </div></div>`));
        say(a.en);
      };
    });
    root.appendChild(s);
    window.scrollTo(0, 0);
  }

  // ── الفبا و صداها: the letters, and letters that sound as one ──
  function renderAbc(tab, sel) {
    leave();
    root.innerHTML = '';
    const combos = tab === 'snd';
    const list = combos ? SOUNDS : LETTERS;
    const s = el(`<section class="screen en-abc${voiceOn() ? '' : ' en-mute'}">
      ${topbar('الفبا و صداها', '<button class="chip back">برگشت</button>')}
      <div class="pad">
        ${voiceNote()}
        <div class="seg">
          <button data-t="abc" class="${combos ? '' : 'on'}">حرف‌ها</button>
          <button data-t="snd" class="${combos ? 'on' : ''}">صداهای دوتایی</button>
        </div>
        <div class="en-lcard"></div>
        <div class="en-lgrid en-en${combos ? ' wide' : ''}">${list.map((x, i) =>
          `<button class="en-l" data-i="${i}">${combos ? esc(x.c) : `${esc(x.u)}<small>${esc(x.l)}</small>`}</button>`).join('')}</div>
      </div>
    </section>`);
    const card = s.querySelector('.en-lcard');
    const cells = [...s.querySelectorAll('.en-l')];
    function paint(i, speak) {
      const x = list[i];
      if (!x) return;
      const part = combos ? x.c : x.l;
      // the letter (or pair) is marked inside the example word
      const word = esc(x.ex.en).replace(new RegExp(part, 'i'), (m) => `<mark>${m}</mark>`);
      card.innerHTML = `
        <div class="en-lbig en-en">${combos ? `<b>${esc(x.c)}</b>` : `<b>${esc(x.u)}</b><b>${esc(x.l)}</b>`}</div>
        <div class="en-linfo">
          ${combos ? '' : `<button class="en-lrow2" data-say="${esc(x.u)}"><small>اسم حرف</small><b>${esc(x.name)}</b><span class="en-snd en-snd-mini">${SND}</span></button>`}
          <div class="en-lrow2"><small>صدا</small><b>${esc(x.sound)}</b></div>
        </div>
        <button class="en-ex en-lex" data-say="${esc(x.ex.en)}">
          <span class="en-lex-emoji">${esc(x.ex.emoji)}</span>
          <span class="en-en">${word}</span>
          <span class="en-ex-fa">${esc(x.ex.fa)} · ${esc(x.ex.say)}</span>
          <span class="en-snd en-snd-mini">${SND}</span>
        </button>`;
      cells.forEach((c, k) => c.classList.toggle('on', k === i));
      card.classList.remove('en-in');
      void card.offsetWidth;
      card.classList.add('en-in');
      if (speak) say(combos ? x.ex.en : x.u);
    }
    cells.forEach((c) => { c.onclick = () => { Sound.tap(); paint(+c.dataset.i, true); }; });
    s.addEventListener('click', onSay);
    s.querySelector('.back').onclick = () => { Sound.tap(); renderHome(); };
    s.querySelectorAll('.seg button').forEach((b) => {
      b.onclick = () => { Sound.tap(); renderAbc(b.dataset.t, 0); };
    });
    root.appendChild(s);
    paint(sel || 0, false);
    window.scrollTo(0, 0);
  }

  // For the app's home screen: how far this player has come.
  function stats() {
    const s = store.get(pkey('english'), null) || {};
    const items = s.items || {}, t = today();
    const keys = Object.keys(items).filter((k) => BY_KEY[k]);
    return {
      learned: keys.length,
      total: ALL.length,
      due: keys.filter((k) => items[k].d <= t).length,
      units: UNITS.filter((u, i) => RANGES[i].every((_, li) => ((s.lessons || {})[u.id] || [])[li])).length,
      unitCount: UNITS.length,
    };
  }

  App.games.english = {
    mount, unmount, stats,
    // for tests
    _t: {
      ALL, UNITS, RANGES, lessonItems, buildLesson, buildReview, reviewPool, make, makeMatch, clash, tokens, grade,
      lessonStars, unitDone, unitStars, openUnits, today,
      state: (v) => { if (v) S = v; return S; },
      load,
      // opens a round made of the given exercises (for screen tests)
      play: (q, title) => openSession({ kind: 'practice', ui: 0, title: title || 'تمرین', fresh: 0, q: q }),
    },
  };
})();
