/* جفت‌ها — memory card game. Uses your family photos first, then pictures. */
(function () {
  'use strict';
  const { el, esc, fa, store, shuffle, Sound, reward, topbar, pkey } = App.util;
  const C = window.APP_CONFIG || {};

  const SIZES = {
    s: { pairs: 6,  cols: 3, label: '۶ جفت',  note: 'آسان — ۱۲ کارت' },
    m: { pairs: 8,  cols: 4, label: '۸ جفت',  note: 'متوسط — ۱۶ کارت' },
    l: { pairs: 10, cols: 4, label: '۱۰ جفت', note: 'سخت — ۲۰ کارت' },
  };
  const PICTURES = ['🍉', '🌹', '🍎', '🫖', '🍇', '🌙', '🐟', '🌻', '🍊', '🕊️', '🧿', '⭐', '🍒', '🐦', '🌷', '🍋'];

  let root = null, size = null, deck = [], cards = [], open = [], matched = new Set(), moves = 0, lock = false, movesEl = null, timer = null;

  function mount(r) { root = r; renderMenu(); }
  function unmount() { clearTimeout(timer); }

  function renderMenu() {
    root.innerHTML = '';
    const played = store.get(pkey('memory-done'), 0);
    const s = el(`<section class="screen">
      ${topbar('جفت‌ها')}
      <p class="lead">چند کارت؟</p>
      <div class="level-list">
        ${Object.keys(SIZES).map((k) => `
          <button class="level-btn" data-size="${k}"><b>${SIZES[k].label}</b><small>${SIZES[k].note}</small></button>`).join('')}
      </div>
      ${played ? `<p class="lead">تا حالا ${fa(played)} بار همه‌ی جفت‌ها را پیدا کرده‌اید 👏</p>` : ''}
      <details class="howto">
        <summary>چطور بازی می‌شود؟</summary>
        <p>همه‌ی کارت‌ها برگشته‌اند. دو کارت را برگردانید؛ اگر یکی بودند، باز می‌مانند. اگر نه، دوباره برمی‌گردند — سعی کنید یادتان بماند هر عکس کجا بود.</p>
      </details>
    </section>`);
    s.querySelectorAll('[data-size]').forEach((b) => {
      b.onclick = () => { Sound.tap(); start(b.dataset.size); };
    });
    root.appendChild(s);
  }

  function faces(n) {
    const photos = shuffle((C.familyPhotos || []).slice()).slice(0, n)
      .map((src) => `<img src="${esc(src)}" alt="">`);
    const pics = shuffle(PICTURES.slice()).slice(0, n - photos.length);
    return photos.concat(pics);
  }

  function start(sizeKey) {
    unmount();
    size = SIZES[sizeKey];
    const f = faces(size.pairs);
    deck = shuffle(f.flatMap((_, k) => [k, k]));
    open = []; matched = new Set(); moves = 0; lock = false;
    root.innerHTML = '';
    const s = el(`<section class="screen memory">
      ${topbar('جفت‌ها', '<button class="chip again">از نو</button>')}
      <div class="mem-info"><span>${size.label}</span><span class="moves"></span></div>
      <div class="mem-grid" style="grid-template-columns: repeat(${size.cols}, 1fr)">
        ${deck.map((k, i) => `
          <button class="mcard" data-i="${i}" aria-label="کارت">
            <span class="inner"><span class="face back">✿</span><span class="face front">${f[k]}</span></span>
          </button>`).join('')}
      </div>
    </section>`);
    movesEl = s.querySelector('.moves');
    cards = [...s.querySelectorAll('.mcard')];
    cards.forEach((c) => { c.onclick = () => flip(+c.dataset.i); });
    s.querySelector('.again').onclick = () => { Sound.tap(); start(sizeKey); };
    root.appendChild(s);
    paintMoves();

    // Fewer cards fit on narrow phones when there are 20; keep them from overflowing.
    const grid = s.querySelector('.mem-grid');
    if (size.pairs >= 10) grid.style.maxWidth = '420px';
  }

  function paintMoves() { movesEl.textContent = 'تعداد حرکت: ' + fa(moves); }

  function flip(i) {
    if (lock || open.includes(i) || matched.has(i)) return;
    cards[i].classList.add('open');
    open.push(i);
    Sound.tap();
    if (open.length < 2) return;
    moves++;
    paintMoves();
    const [a, b] = open;
    if (deck[a] === deck[b]) {
      matched.add(a); matched.add(b);
      open = [];
      cards[a].classList.add('matched');
      cards[b].classList.add('matched');
      if (matched.size === deck.length) {
        store.set(pkey('memory-done'), store.get(pkey('memory-done'), 0) + 1);
        const key = Object.keys(SIZES).find((k) => SIZES[k] === size);
        reward({ nextLabel: 'یک دست دیگر', onNext: () => start(key) });
      } else {
        Sound.good();
      }
    } else {
      lock = true;
      timer = setTimeout(() => {
        cards[a].classList.remove('open');
        cards[b].classList.remove('open');
        open = [];
        lock = false;
      }, 1200);
    }
  }

  App.games.memory = { mount, unmount };
})();
