/* جفت‌ها — memory card game. Uses your family photos first, then pictures.
 * Cards are dealt, flip in 3D, sparkle on a match, and each round earns stars. */
(function () {
  'use strict';
  const { el, esc, fa, sp, store, shuffle, Sound, FX, Buddy, Progress, reward, topbar, pkey } = App.util;
  const C = window.APP_CONFIG || {};

  const SIZES = {
    s: { pairs: 6,  cols: 3, label: '۶ جفت',  note: 'آسان — ۱۲ کارت',  c: '#2a9d6a', n: '۶' },
    m: { pairs: 8,  cols: 4, label: '۸ جفت',  note: 'متوسط — ۱۶ کارت', c: '#e99a23', n: '۸' },
    l: { pairs: 10, cols: 4, label: '۱۰ جفت', note: 'سخت — ۲۰ کارت',   c: '#d3405c', n: '۱۰' },
  };
  const PICTURES = ['🍉', '🌹', '🍎', '🫖', '🍇', '🌙', '🐟', '🌻', '🍊', '🕊️', '🧿', '⭐', '🍒', '🐦', '🌷', '🍋'];
  const BACK = '<svg viewBox="0 0 40 40"><g fill="#eeb23e"><rect x="9" y="9" width="22" height="22" rx="2"/><rect x="9" y="9" width="22" height="22" rx="2" transform="rotate(45 20 20)"/></g><circle cx="20" cy="20" r="6" fill="#1c2b63"/></svg>';

  let root = null, sizeKey = 's', size = null, deck = [], cards = [];
  let open = [], matched = new Set(), moves = 0, lock = false, run = 0, timer = null;
  let movesEl = null, pairsEl = null, barEl = null;

  function mount(r) { root = r; renderMenu(); }
  function unmount() { clearTimeout(timer); }

  function renderMenu() {
    unmount();
    Buddy.watch(false);
    root.innerHTML = '';
    const played = store.get(pkey('memory-done'), 0);
    const s = el(`<section class="screen">
      ${topbar('جفت‌ها')}
      <div class="pad">
        <p class="lead">${played ? `تا حالا ${fa(played)} بار همه‌ی جفت‌ها را پیدا کرده‌اید 👏` : 'چند کارت؟'}</p>
        <div class="opts">
          ${Object.keys(SIZES).map((k, i) => {
            const best = Progress.best('memory:' + k);
            return `<button class="opt" data-size="${k}" style="--i:${i};--c:${SIZES[k].c}">
              <span class="lv">${SIZES[k].n}</span>
              <span class="opt-text"><b>${SIZES[k].label}</b><small>${SIZES[k].note}</small></span>
              ${best != null ? `<span class="rec">🏆 رکورد<b>${fa(best)}</b>حرکت</span>` : ''}
            </button>`;
          }).join('')}
        </div>
        <details class="howto">
          <summary>چطور بازی می‌شود؟</summary>
          <p>همه‌ی کارت‌ها برگشته‌اند. دو کارت را برگردانید؛ اگر یکی بودند، باز می‌مانند. اگر نه، دوباره برمی‌گردند — سعی کنید یادتان بماند هر عکس کجا بود.</p>
          <p>با حرکت‌های کمتر، ستاره‌ی بیشتری می‌گیرید ⭐</p>
        </details>
      </div>
    </section>`);
    s.querySelectorAll('[data-size]').forEach((b) => {
      b.onclick = () => { Sound.tap(); start(b.dataset.size); };
    });
    root.appendChild(s);
  }

  function faces(n) {
    const photos = shuffle((C.familyPhotos || []).slice()).slice(0, n)
      .map((src) => `<img src="${esc(src)}" alt="" draggable="false">`);
    const pics = shuffle(PICTURES.slice()).slice(0, n - photos.length);
    return photos.concat(pics);
  }

  function start(key) {
    unmount();
    sizeKey = key;
    size = SIZES[key];
    const f = faces(size.pairs);
    deck = shuffle(f.flatMap((_, k) => [k, k]));
    open = []; matched = new Set(); moves = 0; lock = false; run = 0;
    root.innerHTML = '';
    const s = el(`<section class="screen memory">
      ${topbar('جفت‌ها', '<button class="chip again">از نو</button>')}
      <div class="pad">
        <div class="statbar"><span class="pairs"></span><span class="moves"></span></div>
        <div class="progress"><i></i></div>
        <div class="mem-grid" style="grid-template-columns: repeat(${size.cols}, 1fr)">
          ${deck.map((k, i) => `
            <button class="mcard" data-i="${i}" style="--i:${i}" aria-label="کارت">
              <span class="inner"><span class="face back">${BACK}</span><span class="face front">${f[k]}</span></span>
            </button>`).join('')}
        </div>
      </div>
    </section>`);
    movesEl = s.querySelector('.moves');
    pairsEl = s.querySelector('.pairs');
    barEl = s.querySelector('.progress i');
    cards = [...s.querySelectorAll('.mcard')];
    cards.forEach((c) => { c.onclick = () => flip(+c.dataset.i); });
    s.querySelector('.again').onclick = () => { Sound.tap(); start(key); };
    root.appendChild(s);
    paintStats();
    cards.forEach((_, i) => setTimeout(() => Sound.pluck(300 + i * 18, { dur: 0.06, vol: 0.03, type: 'sine' }), i * 35));
    Buddy.watch(true);
    setTimeout(() => Buddy.say('start', { chance: 0.6 }), 900);
  }

  function paintStats() {
    const found = matched.size / 2;
    pairsEl.innerHTML = `<b>${fa(found)}</b> از <b>${fa(size.pairs)}</b> جفت`;
    movesEl.innerHTML = `<b>${fa(moves)}</b> حرکت`;
    barEl.style.width = Math.round(100 * found / size.pairs) + '%';
  }

  function flip(i) {
    if (lock || open.includes(i) || matched.has(i)) return;
    cards[i].classList.remove('miss');
    cards[i].classList.add('open');
    open.push(i);
    Sound.flip();
    if (open.length < 2) return;
    moves++;
    const [a, b] = open;
    if (deck[a] === deck[b]) {
      matched.add(a); matched.add(b);
      open = [];
      run++;
      cards[a].classList.add('matched');
      cards[b].classList.add('matched');
      paintStats();
      setTimeout(() => {
        FX.burstAt(cards[a], { count: 10, power: 150, size: 7 });
        FX.burstAt(cards[b], { count: 10, power: 150, size: 7 });
      }, 300);
      const left = size.pairs - matched.size / 2;
      if (!left) { win(); return; }
      Sound.great();
      if (run >= 2) Buddy.say('great', { gap: 3000 });
      else if (left === 1) Buddy.say('almost', { gap: 3000 });
      else Buddy.say('good', { chance: 0.4, gap: 7000 });
    } else {
      run = 0;
      lock = true;
      paintStats();
      cards[a].classList.add('miss');
      cards[b].classList.add('miss');
      timer = setTimeout(() => {
        cards[a].classList.remove('open', 'miss');
        cards[b].classList.remove('open', 'miss');
        open = [];
        lock = false;
      }, 1250);
    }
  }

  function win() {
    Buddy.watch(false);
    store.set(pkey('memory-done'), store.get(pkey('memory-done'), 0) + 1);
    const stars = moves <= size.pairs * 2 ? 3 : moves <= size.pairs * 3 ? 2 : 1;
    const record = Progress.record('memory:' + sizeKey, moves, true);
    const key = sizeKey;
    reward({
      game: 'memory', stars, record,
      stats: [['کارت', fa(size.pairs * 2)], ['حرکت', fa(moves)]],
      share: sp(`در بازی جفت‌ها، ${fa(size.pairs)} جفت را با ${fa(moves)} حرکت پیدا کردم!`,
        `در بازی جفت‌ها، با هم ${fa(size.pairs)} جفت را با ${fa(moves)} حرکت پیدا کردیم!`),
      nextLabel: 'یک دست دیگر',
      onNext: () => start(key),
    });
  }

  App.games.memory = { mount, unmount };
})();
