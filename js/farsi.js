/* خواندن و نوشتن — Persian reading and writing for an adult who starts from the letters.
 * A map of lessons (one letter or sound each), a lesson player that mixes eight kinds of
 * exercise, handwriting on a canvas checked against the real letter shape, a review round
 * and a free writing pad. Almost no text on screen: symbols, pictures, demonstrations, sound.
 * Sound: a recorded clip (window.FA_CLIPS[id]) → the phone's Persian voice → pictures only. */
(function () {
  'use strict';
  const { el, esc, fa, rand, shuffle, pick, store, pkey, sp, Sound, FX, Buddy, Voice, reward, topbar, toast, dayKey } = App.util;
  const Speech = App.util.Speech || null;
  const LS = window.FA_LESSONS || [];
  const J = '\u200D';
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX_STEPS = 16;

  // ── Saved progress (per player) ────────────────────────────
  // { v, done: { lessonId: { s: stars, n: times, d: day } }, open: all lessons unlocked,
  //   miss: { itemKey: times missed }, demo: { exerciseType: 1 }, rev: { n, d }, pad: { c: colour } }
  let st = null;
  function load() {
    const s = store.get(pkey('farsi'), null) || {};
    st = { v: 1, done: s.done || {}, open: !!s.open, miss: s.miss || {}, demo: s.demo || {}, rev: s.rev || { n: 0, d: '' }, pad: s.pad || { c: 0 } };
  }
  const save = () => store.set(pkey('farsi'), st);
  const isDone = (i) => !!(st.done[LS[i].id]);
  const unlocked = (i) => st.open || i === 0 || isDone(i - 1);
  function nextIdx() {
    const i = LS.findIndex((_, k) => !isDone(k));
    return i < 0 ? LS.length - 1 : i;
  }
  const doneIdx = () => LS.map((_, i) => i).filter(isDone);

  // ── Sound: clip, then the phone's voice, then nothing ──────
  const Au = {
    clip(id) { const m = window.FA_CLIPS; return (m && id && m[id]) || null; },
    tts() { try { return !!(Speech && Speech.has && Speech.has('fa')); } catch (e) { return false; } },
    can(id) { return !!this.clip(id) || this.tts(); },
    any() { return this.tts() || !!(window.FA_CLIPS && Object.keys(window.FA_CLIPS).length); },
    say(id, text, btn) {
      this.stop();
      const url = this.clip(id);
      if (url) return Voice.play(url, btn) !== false;
      if (text && this.tts()) {
        try { return Speech.say(text, { lang: 'fa', rate: 0.85 }) !== false; } catch (e) { return false; }
      }
      return false;
    },
    stop() {
      Voice.stop();
      if (Speech && Speech.stop) { try { Speech.stop(); } catch (e) { /* no voice on this phone */ } }
    },
  };
  const cap = { can: (id) => Au.can(id) };

  // ── Building a lesson ──────────────────────────────────────
  // Everything here is plain data (no screen), so a script can test every lesson.
  const sample = (a, n) => shuffle(a.slice()).slice(0, n);
  function poolUpTo(li) {
    const out = [];
    for (let i = 0; i <= li && i < LS.length; i++) out.push(...LS[i].words);
    return out;
  }
  const letterLessons = () => LS.filter((l) => l.kind === 'letter');
  const marksTaught = (li) => LS.slice(0, li + 1).filter((l) => l.kind === 'letter' && l.hit.mark).map((l) => l.hit.mark);
  // Plain consonants (one shape family each) known by lesson li, then the ones still to come.
  function basesAround(li) {
    const seen = new Set(), known = [], later = [];
    LS.forEach((l, i) => {
      if (l.kind !== 'letter' || !l.base || seen.has(l.base)) return;
      seen.add(l.base);
      (i <= li ? known : later).push(l.base);
    });
    return { known, later };
  }
  const formsOf = (c) => (LS.NOJOIN.includes(c) ? [c, J + c] : [c, c + J, J + c, J + c + J]);

  // The right word plus others whose word and picture cannot be mistaken for it.
  function wordOptions(w, li, n) {
    const pics = new Set([w.e]), words = new Set([w.w]), out = [w];
    for (const x of shuffle(poolUpTo(li))) {
      if (out.length >= n) break;
      if (pics.has(x.e) || words.has(x.w)) continue;
      pics.add(x.e); words.add(x.w); out.push(x);
    }
    return shuffle(out);
  }

  const S = {
    meet: (L) => ({ type: 'meet', key: 'l:' + L.id, id: L.id }),
    write: (text, from, word) => ({ type: 'write', key: 'wr:' + text, text, from: from || null, word: !!word }),
    // A tray of letter shapes: touch every one that is this lesson's letter.
    soup(L, li) {
      const hit = L.hit, { known, later } = basesAround(li);
      const others = known.concat(later).filter((c) => !(hit.chars && hit.chars.includes(c)));
      let yes = [], no = [];
      if (hit.seq) return null;
      if (hit.mark) {
        const carriers = ['ا'].concat(known.concat(later).filter((c) => c !== 'ا').slice(0, Math.max(5, known.length - 1)));
        const marks = marksTaught(li).filter((m) => m !== hit.mark);
        yes = sample(carriers, 4).map((c) => c + hit.mark);
        no = sample(carriers, 5).map((c, k) => (marks.length && k % 2 ? c + rand(marks) : c));
        if (!yes.includes('ا' + hit.mark)) yes[0] = 'ا' + hit.mark;
      } else {
        const mine = [];
        [...hit.chars].forEach((c) => formsOf(c).forEach((f) => mine.push(f)));
        (L.forms || []).forEach((f) => { if (!mine.includes(f)) mine.push(f); });
        yes = sample(mine, Math.min(4, mine.length));
        if (yes.length < 3) yes.push(rand(mine));
        no = sample(others, 5).map((c) => rand(formsOf(c)));
      }
      no = no.filter((t) => !yes.includes(t));
      if (yes.length < 2 || no.length < 2) return null;
      const tiles = shuffle(yes.map((t) => ({ t, hit: true })).concat(no.map((t) => ({ t, hit: false }))));
      return { type: 'find', mode: 'soup', key: 'l:' + L.id, id: L.id, tiles };
    },
    // Real words: touch the letter wherever it is, in whatever shape.
    find(L, li, from) {
      const pool = (from || poolUpTo(li)).filter((w) => LS.hits(w, L.hit).length);
      if (!pool.length) return null;
      const mine = pool.filter((w) => w.li === L.n - 1), rest = pool.filter((w) => w.li !== L.n - 1);
      const words = sample(mine, 2).concat(sample(rest, 3)).slice(0, 3);
      const other = sample(poolUpTo(li).filter((w) => !LS.hits(w, L.hit).length), 1);
      const list = shuffle(words.slice(0, other.length ? 2 : 3).concat(other))
        .map((w) => ({ w: w.w, groups: LS.hits(w, L.hit) }));
      if (!list.some((x) => x.groups.length)) return null;
      return { type: 'find', mode: 'words', key: 'l:' + L.id, id: L.id, words: list };
    },
    hearl(L, li) {
      const all = letterLessons().filter((x) => x !== L && x.ch !== L.ch && x.tts.sound !== L.tts.sound && (!x.base || x.base !== L.base));
      const known = all.filter((x) => x.n - 1 <= li), later = all.filter((x) => x.n - 1 > li);
      const others = sample(known, 3).concat(sample(later, 3)).slice(0, 3);
      if (others.length < 1) return null;
      const opts = shuffle([L].concat(others)).map((x) => ({ label: x.ch, ok: x === L }));
      return { type: 'hearl', key: 'l:' + L.id, id: L.id, opts };
    },
    hearw(w, li) {
      const o = wordOptions(w, li, 4);
      if (o.length < 2) return null;
      return { type: 'hearw', key: 'w:' + w.w, word: w.w, opts: o.map((x) => ({ label: x.w, ok: x === w })) };
    },
    p2w(w, li) {
      const o = wordOptions(w, li, 4);
      if (o.length < 2) return null;
      return { type: 'p2w', key: 'w:' + w.w, word: w.w, opts: o.map((x) => ({ label: x.w, ok: x === w })) };
    },
    w2p(w, li) {
      const o = wordOptions(w, li, 4);
      if (o.length < 2) return null;
      return { type: 'w2p', key: 'w:' + w.w, word: w.w, opts: o.map((x) => ({ label: x.e, ok: x === w })) };
    },
    // Letter tiles: touch them in order to spell the word.
    build(w, li, hard) {
      const need = LS.units(w.w).map((u) => u.t);
      if (need.length < 2) return null;
      let extra = [];
      if (hard) {
        const have = new Set(LS.units(w.w).map((u) => u.b));
        extra = sample(basesAround(li).known.filter((c) => !have.has(c)), 2);
      }
      let tiles = shuffle(need.concat(extra));
      for (let k = 0; k < 6 && tiles.slice(0, need.length).join() === need.join(); k++) tiles = shuffle(tiles);
      return { type: hard ? 'dict' : 'build', key: 'w:' + w.w, word: w.w, need, tiles };
    },
    dict: (w, li) => S.build(w, li, true),
    sent(s, li) {
      const raw = s.t.split(/\s+/);                       // the words as written, with their punctuation
      const toks = LS.tokens(s.t).map((t, k) => {
        const x = LS.word(t) || { id: '', e: '' };
        // «زَنگِ» and «ظَرف‌ها» show the picture of «زَنگ» and «ظَرف»
        const root = LS.word(t.replace(/\u200C\u0647\u0627$/, '').replace(/(\u06CC)?\u0650$/, '')) || {};
        return { t, show: raw[k] || t, id: x.id, e: x.e || root.e || '' };
      });
      const avoid = new Set([s.e].concat(toks.map((t) => t.e).filter(Boolean)));
      const others = [];
      for (const w of shuffle(poolUpTo(li))) {
        if (others.length >= 3) break;
        if (avoid.has(w.e)) continue;
        avoid.add(w.e); others.push(w.e);
      }
      if (others.length < 1) return null;
      const opts = shuffle([{ label: s.e, ok: true }].concat(others.map((e) => ({ label: e, ok: false }))));
      return { type: 'sent', key: 's:' + s.id, sid: s.id, text: s.t, toks, opts };
    },
  };
  // The shortest word of a list, for writing a whole word by hand.
  function shortWord(list) {
    const ok = list.filter((w) => { const n = LS.units(w.w).length; return n >= 2 && n <= 4 && !w.w.includes('\u200C'); });
    return ok.sort((a, b) => LS.units(a.w).length - LS.units(b.w).length)[0] || null;
  }
  // Drop what could not be made, a step that repeats the one before it, and the optional ones past the limit.
  function tidy(steps) {
    const out = steps.filter(Boolean).filter((s, i, a) => !(i && a[i - 1].type === s.type && a[i - 1].key === s.key));
    for (let i = out.length - 1; i >= 0 && out.length > MAX_STEPS; i--) if (out[i].opt) out.splice(i, 1);
    return out.slice(0, MAX_STEPS);
  }
  const opt = (s) => { if (s) s.opt = true; return s; };

  function buildLesson(li, c) {
    const L = LS[li];
    if (L.kind === 'num') return buildNumbers(L, c);
    const pool = poolUpTo(li);
    const mine = shuffle(L.words.slice());
    const older = shuffle(pool.filter((x) => x.li !== li));
    const words = mine.length ? mine : older;          // a letter with no words of its own practises older ones
    const w = (k) => words[k % words.length];
    const hear = c.can(L.clip.sound);
    const ss = sample(L.sent, 2);
    const steps = [S.meet(L), S.write(L.write[0], L.from), S.soup(L, li) || S.find(L, li)];
    if (hear) steps.push(S.hearl(L, li));
    if (L.write[1]) steps.push(S.write(L.write[1], L.from));
    if (words.length) {
      steps.push(S.p2w(w(0), li), S.build(w(0), li), S.w2p(w(1), li));
      if (mine.length) steps.push(S.find(L, li));
      if (c.can(w(2).id)) steps.push(S.hearw(w(2), li));
      steps.push(S.build(w(1), li));
      if (ss[0]) steps.push(S.sent(ss[0], li));
      steps.push(opt(S.p2w(w(2), li)), S.dict(w(0), li));
      const sw = li >= 5 ? shortWord(mine) : null;
      if (sw) steps.push(S.write(LS.plain(sw.w), null, true));
      if (ss[1]) steps.push(S.sent(ss[1], li));
      steps.push(opt(S.w2p(older.length ? older[0] : w(3), li)), S.dict(w(1), li));
    }
    if (L.write[2]) steps.push(opt(S.write(L.write[2], L.from)));
    let out = tidy(steps);
    if (out.length < 8) {
      // the very first letters have no words yet: look at the letter a second time instead
      const other = L.forms.filter((f) => !L.write.includes(f));
      out = tidy(out.concat([S.soup(L, li), other.length ? S.write(other[0], L.from) : null,
        hear ? S.hearl(L, li) : null, S.write(L.write[0], L.from), S.soup(L, li)]));
    }
    return out;
  }

  // Numbers ۰ to ۹: look, write, count, match, put in order.
  const COUNTABLE = ['🍎', '⭐', '🐟', '🌹', '⚽', '🔑'];
  function numOpts(n) {
    const near = [n - 2, n - 1, n + 1, n + 2, n + 3, n - 3].filter((x) => x >= 0 && x <= 9);
    return shuffle([n].concat(sample(near, 3)));
  }
  function buildNumbers(L, c) {
    const D = L.digits, hear = c.can(D[1].id);
    const digit = (n) => D[n];
    const wr = (n) => S.write(digit(n).d, digit(n).from);
    const count = (n) => ({ type: 'count', key: 'n:' + n, n, pic: rand(COUNTABLE), opts: numOpts(n).map((x) => ({ label: digit(x).d, ok: x === n })) });
    const npic = (n) => {
      const pic = rand(COUNTABLE);
      return { type: 'npic', key: 'n:' + n, n, d: digit(n).d, opts: numOpts(n).filter((x) => x > 0).map((x) => ({ label: pic, times: x, ok: x === n })) };
    };
    const hearn = (n) => ({ type: 'hearn', key: 'n:' + n, n, id: digit(n).id, opts: numOpts(n).map((x) => ({ label: digit(x).d, ok: x === n })) });
    const order = () => {
      const need = sample(D, 5).sort((a, b) => a.n - b.n).map((x) => x.d);
      let tiles = shuffle(need.slice());
      for (let k = 0; k < 6 && tiles.join() === need.join(); k++) tiles = shuffle(tiles);
      return { type: 'order', key: 'n:order', need, tiles };
    };
    const lo = sample([0, 1, 2, 3, 4], 5), hi = sample([5, 6, 7, 8, 9], 5);
    const pos = (a) => a.filter((x) => x > 0);
    const steps = [
      { type: 'nmeet', key: 'n:meet0', digits: D.slice(0, 5) },
      wr(lo[0]), count(pos(lo)[0]), npic(pos(lo)[1]), hear ? hearn(lo[2]) : null, wr(lo[1]),
      { type: 'nmeet', key: 'n:meet5', digits: D.slice(5) },
      wr(hi[0]), count(hi[1]), npic(hi[2]), hear ? hearn(hi[3]) : null, wr(hi[1]),
      order(), count(hi[4]), opt(wr(lo[3])), opt(npic(hi[0])),
    ];
    return tidy(steps);
  }

  // A mixed round over the lessons already finished. Items missed before come up more often.
  function buildReview(idx, c, miss) {
    miss = miss || {};
    const lessons = idx.map((i) => LS[i]);
    const letters = lessons.filter((l) => l.kind === 'letter');
    if (!letters.length) return [];
    const top = Math.max.apply(null, idx);
    const pool = [];
    lessons.forEach((l) => pool.push(...l.words));
    const ranked = (list, keyOf) => {
      const bag = [], out = [];
      list.forEach((x) => { for (let k = 1 + 2 * Math.min(3, miss[keyOf(x)] || 0); k > 0; k--) bag.push(x); });
      shuffle(bag).forEach((x) => { if (!out.includes(x)) out.push(x); });
      return out;
    };
    const ls = ranked(letters, (l) => 'l:' + l.id), ws = ranked(pool, (x) => 'w:' + x.w);
    const l = (k) => ls[k % ls.length], w = (k) => ws[k % ws.length];
    const sents = shuffle(lessons.reduce((a, x) => a.concat(x.sent), []));
    const steps = [S.find(l(0), top, pool) || S.soup(l(0), top)];
    if (ws.length >= 2) steps.push(S.p2w(w(0), top), S.build(w(0), top), S.w2p(w(1), top));
    if (c.can(l(1).clip.sound)) steps.push(S.hearl(l(1), top));
    steps.push(S.write(rand(l(1).write), l(1).from));
    if (ws.length >= 2) {
      if (c.can(w(2).id)) steps.push(S.hearw(w(2), top));
      if (sents[0]) steps.push(S.sent(sents[0], top));
      steps.push(S.dict(w(1), top), S.p2w(w(3), top), S.build(w(2), top));
      if (sents[1]) steps.push(S.sent(sents[1], top));
      const sw = top >= 5 ? shortWord(ws.slice(0, 12)) : null;
      if (sw) steps.push(S.write(LS.plain(sw.w), null, true));
      steps.push(opt(S.w2p(w(4), top)), S.dict(w(3), top));
    } else {
      steps.push(S.soup(l(1), top), S.write(rand(l(0).write), l(0).from), S.soup(l(2), top));
    }
    const num = lessons.find((x) => x.kind === 'num');
    if (num) steps.splice(4, 0, buildNumbers(num, c).find((s) => s.type === 'count'));
    return tidy(steps).slice(0, 14);
  }

  // ── Handwriting: how well does the ink match the letter? ───
  // Both pictures are reduced to a G×G grid of 0/1. Plain arrays in, numbers out.
  const G = 96;
  const RULE = {
    tol: 5,          // ink this close to the letter still counts as "on" it (cells; 5% of the pad)
    reach: 2,        // the ink covers this much around itself
    cover: 0.6,      // at least this much of the letter must be covered
    spill: 0.32,     // at most this much of the ink may be off the letter
    part: 0.34,      // every separate part (a dot, a mark) must be covered this much
    minPart: 5,      // specks smaller than this are not parts
    star3: [0.82, 0.14], star2: [0.7, 0.24],
  };
  function grow(src, r) {
    const a = new Uint8Array(G * G), b = new Uint8Array(G * G);
    for (let y = 0; y < G; y++) {
      for (let x = 0; x < G; x++) {
        let v = 0;
        for (let k = Math.max(0, x - r); k <= Math.min(G - 1, x + r) && !v; k++) v = src[y * G + k];
        a[y * G + x] = v;
      }
    }
    for (let y = 0; y < G; y++) {
      for (let x = 0; x < G; x++) {
        let v = 0;
        for (let k = Math.max(0, y - r); k <= Math.min(G - 1, y + r) && !v; k++) v = a[k * G + x];
        b[y * G + x] = v;
      }
    }
    return b;
  }
  // The separate pieces of a shape (a body, its dots), each as its own grid.
  function parts(mask) {
    const label = new Int32Array(G * G), list = [];
    for (let s = 0; s < G * G; s++) {
      if (!mask[s] || label[s]) continue;
      const id = list.length + 1, cells = [s], p = { area: 0, x0: G, y0: G, x1: 0, y1: 0, cells };
      label[s] = id;
      for (let h = 0; h < cells.length; h++) {
        const i = cells[h], x = i % G, y = (i - x) / G;
        p.area++; p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx, yy = y + dy, j = yy * G + xx;
            if (xx < 0 || yy < 0 || xx >= G || yy >= G || !mask[j] || label[j]) continue;
            label[j] = id; cells.push(j);
          }
        }
      }
      list.push(p);
    }
    return list;
  }
  function scoreInk(mask, ink) {
    let m = 0, n = 0, hit = 0, off = 0;
    const near = grow(mask, RULE.tol), fat = grow(ink, RULE.reach);
    for (let i = 0; i < G * G; i++) {
      if (mask[i]) { m++; if (fat[i]) hit++; }
      if (ink[i]) { n++; if (!near[i]) off++; }
    }
    const cover = m ? hit / m : 0, spill = n ? off / n : 0;
    const ps = parts(mask).filter((p) => p.area >= RULE.minPart).map((p) => {
      let c = 0;
      p.cells.forEach((i) => { if (fat[i]) c++; });
      return { area: p.area, cover: c / p.area };
    });
    const missing = ps.filter((p) => p.cover < RULE.part).length;
    const enough = n >= m * 0.2;
    const ok = !!m && enough && cover >= RULE.cover && spill <= RULE.spill && !missing;
    const stars = !ok ? 0 : cover >= RULE.star3[0] && spill <= RULE.star3[1] ? 3 : cover >= RULE.star2[0] && spill <= RULE.star2[1] ? 2 : 1;
    const why = ok ? '' : spill > RULE.spill ? 'spill' : 'cover';
    return { ok, stars, cover, spill, parts: ps, missing, why };
  }
  // ── "Show me": a rough pen path, worked out from the letter shape itself ──
  // The shape is thinned to a one-cell line (Zhang–Suen), then walked from where a hand would start.
  function thin(src) {
    const im = src.slice();
    const at = (x, y) => (x < 0 || y < 0 || x >= G || y >= G ? 0 : im[y * G + x]);
    let changed = true, guard = 0;
    while (changed && guard++ < 80) {
      changed = false;
      for (let pass = 0; pass < 2; pass++) {
        const kill = [];
        for (let y = 0; y < G; y++) {
          for (let x = 0; x < G; x++) {
            if (!im[y * G + x]) continue;
            const p2 = at(x, y - 1), p3 = at(x + 1, y - 1), p4 = at(x + 1, y), p5 = at(x + 1, y + 1),
              p6 = at(x, y + 1), p7 = at(x - 1, y + 1), p8 = at(x - 1, y), p9 = at(x - 1, y - 1);
            const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
            if (b < 2 || b > 6) continue;
            const ring = [p2, p3, p4, p5, p6, p7, p8, p9, p2];
            let a = 0;
            for (let k = 0; k < 8; k++) if (!ring[k] && ring[k + 1]) a++;
            if (a !== 1) continue;
            if (pass === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue;
            kill.push(y * G + x);
          }
        }
        if (kill.length) { changed = true; kill.forEach((i) => { im[i] = 0; }); }
      }
    }
    return im;
  }
  const dotOf = (p) => ({ dot: true, pts: [[(p.x0 + p.x1 + 1) / 2 / G, (p.y0 + p.y1 + 1) / 2 / G]] });
  function trace(skel, p, from) {
    const px = p.cells.filter((i) => skel[i]);
    if (px.length < 4) return [dotOf(p)];
    const xy = (i) => [i % G, Math.floor(i / G)];
    const set = new Set(px);
    const around = (i) => {
      const c = xy(i), out = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = c[0] + dx, yy = c[1] + dy;
          if ((!dx && !dy) || xx < 0 || yy < 0 || xx >= G || yy >= G) continue;
          if (set.has(yy * G + xx)) out.push(yy * G + xx);
        }
      }
      return out;
    };
    const touch = (a, b) => { const A = xy(a), B = xy(b); return Math.abs(A[0] - B[0]) <= 1 && Math.abs(A[1] - B[1]) <= 1; };
    // Persian is written from the right and from the top; a tall thin stroke starts at its top;
    // the ج family starts at the left of its roof.
    const w = Math.max(1, p.x1 - p.x0), h = Math.max(1, p.y1 - p.y0), tall = h > 1.7 * w;
    let start = px[0], best = -1e9;
    px.forEach((i) => {
      const c = xy(i), u = (c[0] - p.x0) / w, v = (c[1] - p.y0) / h;
      const s = (from === 'left' ? -u - 0.8 * v : tall ? -v : u - 0.8 * v) + (around(i).length === 1 ? 0.35 : 0);
      if (s > best) { best = s; start = i; }
    });
    const seen = new Set([start]), paths = [], forks = [];
    let cur = [start], at = start, dir = [0, 0];
    for (let guard = 0; guard < px.length * 4; guard++) {
      const next = around(at).filter((j) => !seen.has(j));
      if (next.length) {
        const a = xy(at);
        const lean = (j) => { const c = xy(j), dx = c[0] - a[0], dy = c[1] - a[1]; return dx * dir[0] + dy * dir[1] - (dx && dy ? 0.1 : 0); };
        next.sort((m, n) => lean(n) - lean(m));
        const to = next[0], c = xy(to);
        if (next.length > 1) forks.push(at);          // come back here for the other branch
        dir = [dir[0] * 0.6 + (c[0] - a[0]), dir[1] * 0.6 + (c[1] - a[1])];
        seen.add(to); cur.push(to); at = to;
        continue;
      }
      if (cur.length > 1) paths.push(cur);
      cur = [];
      let back = null;
      while (forks.length && back == null) {
        const f = forks.pop();
        if (around(f).some((j) => !seen.has(j))) back = f;
      }
      if (back == null) break;
      cur = [back]; at = back; dir = [0, 0];
    }
    if (cur.length > 1) paths.push(cur);
    if (!paths.length) return [dotOf(p)];
    const first = paths[0];
    if (first.length > 8 && touch(first[0], first[first.length - 1])) first.push(first[0]);   // close a ring (ه)
    return paths.filter((q, k) => k === 0 || q.length >= 4)
      .map((q) => ({ dot: false, pts: q.map((i) => { const c = xy(i); return [(c[0] + 0.5) / G, (c[1] + 0.5) / G]; }) }));
  }
  // Bodies from right to left, then the dots and marks from right to left.
  function strokePlan(mask, from) {
    const ps = parts(mask).filter((p) => p.area >= 3);
    if (!ps.length) return [];
    const big = Math.max.apply(null, ps.map((p) => p.area));
    const byRight = (a, b) => b.x1 - a.x1;
    const list = ps.filter((p) => p.area >= big * 0.22).sort(byRight).concat(ps.filter((p) => p.area < big * 0.22).sort(byRight));
    const out = [];
    list.forEach((p) => {
      if (p.x1 - p.x0 < G * 0.09 && p.y1 - p.y0 < G * 0.09) { out.push(dotOf(p)); return; }
      const one = new Uint8Array(G * G);
      p.cells.forEach((i) => { one[i] = 1; });
      trace(thin(one), p, from).forEach((s) => out.push(s));
    });
    return out;
  }

  // ── Screen plumbing ────────────────────────────────────────
  let root = null, P = null;
  let timers = [], cleanups = [];
  function later(fn, ms) {
    const t = setTimeout(() => { timers = timers.filter((x) => x !== t); fn(); }, ms);
    timers.push(t);
    return t;
  }
  // Every timer, listener, animation and sound of the screen (or step) being left.
  function stopAll() {
    timers.forEach(clearTimeout);
    timers = [];
    cleanups.splice(0).forEach((f) => { try { f(); } catch (e) { /* already gone */ } });
    Au.stop();
    if (typeof document !== 'undefined') document.querySelectorAll('.fa-hand, .fa-sheet').forEach((n) => n.remove());
  }
  function mount(r) { root = r; load(); renderHome(); }
  function unmount() { stopAll(); P = null; root = null; }

  function cssVar(name, def) {
    try { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || def; } catch (e) { return def; }
  }
  const textFont = () => cssVar('--text', "'Vazirmatn', Tahoma, sans-serif");
  let fontWait = null;
  function fontReady() {
    if (fontWait) return fontWait;
    const load = document.fonts && document.fonts.load
      ? document.fonts.load('700 64px ' + textFont(), 'بابا').catch(() => {}) : Promise.resolve();
    fontWait = Promise.race([load, new Promise((r) => setTimeout(r, 1800))]);
    return fontWait;
  }
  function pop(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }
  // A word as separate letters that still look joined; the letters of `groups` get a class.
  function wordHtml(word, groups, cls) {
    const on = {};
    (groups || []).forEach((g, gi) => g.forEach((i) => { on[i] = gi; }));
    return '<span class="fa-w">' + LS.pieces(word).map((p, i) =>
      `<span class="fa-u${on[i] != null ? ' ' + (cls || 'hit') : ''}" data-i="${i}"${on[i] != null ? ` data-g="${on[i]}"` : ''}>${esc(p)}</span>`).join('') + '</span>';
  }
  const sayWord = (w, btn) => (w ? Au.say(w.id, w.w, btn) : false);
  // A picture; one made of several emoji (🌲🌲🌲) is marked so it stays on one line, smaller.
  const many = (e) => {
    if (/\u200D/.test(e)) return false;                       // one joined emoji
    const cps = [...String(e)].filter((c) => c !== '\uFE0F' && c !== '\u20E3');
    const flag = cps.filter((c) => c >= '\u{1F1E6}' && c <= '\u{1F1FF}').length;   // a flag is two code points
    return cps.length - flag / 2 > 1;
  };
  const pic = (e, cls) => `<span class="${cls}${many(e) ? ' many' : ''}">${e}</span>`;
  // ── The writing pad ────────────────────────────────────────
  // Three stacked canvases: the faint letter to follow, the "show me" pen, the learner's ink.
  function setFont(ctx, px, fam) {
    ctx.font = '700 ' + px + 'px ' + fam;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    try { ctx.direction = 'ltr'; } catch (e) { /* old browser: the default is fine */ }
  }
  // Where to draw a piece of text so that its ink sits in the middle of a square of side W.
  function layoutGlyph(text, W) {
    const F = 120, fam = textFont();
    const c = document.createElement('canvas'), x = c.getContext('2d');
    setFont(x, F, fam);
    c.width = Math.ceil(x.measureText(text).width) + F * 2;
    c.height = F * 3;
    setFont(x, F, fam);
    x.fillText(text, F, F * 1.9);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let yy = 0; yy < c.height; yy++) {
      for (let xx = 0; xx < c.width; xx++) {
        if (d[(yy * c.width + xx) * 4 + 3] < 40) continue;
        if (xx < x0) x0 = xx;
        if (xx > x1) x1 = xx;
        if (yy < y0) y0 = yy;
        if (yy > y1) y1 = yy;
      }
    }
    if (x1 < 0) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const k = Math.min((W * 0.76) / bw, (W * 0.62) / bh, (W * 0.95) / F);
    return { size: F * k, x: W / 2 - (x0 + bw / 2 - F) * k, y: W / 2 - (y0 + bh / 2 - F * 1.9) * k, fam };
  }
  function toGrid(canvas, level) {
    const c = document.createElement('canvas');
    c.width = c.height = G;
    const x = c.getContext('2d');
    x.drawImage(canvas, 0, 0, G, G);
    const d = x.getImageData(0, 0, G, G).data, g = new Uint8Array(G * G);
    for (let i = 0; i < G * G; i++) g[i] = d[i * 4 + 3] > level ? 1 : 0;
    return g;
  }
  function drawLine(ctx, pts, col, width, S) {
    if (!pts.length) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = width;
    ctx.beginPath();
    if (pts.length === 1) { ctx.arc(pts[0][0] * S, pts[0][1] * S, width / 2, 0, 6.3); ctx.fill(); return; }
    ctx.moveTo(pts[0][0] * S, pts[0][1] * S);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * S, pts[i][1] * S);
    ctx.stroke();
  }

  // o: text (the letter or word to follow, or '' for a blank pad), from, color, onInk(), onLift()
  let lastPad = null;
  function makePad(host, o) {
    o = o || {};
    const node = el('<div class="fa-pad"><canvas class="fa-pad-guide"></canvas><canvas class="fa-pad-demo"></canvas><canvas class="fa-pad-ink"></canvas></div>');
    host.appendChild(node);
    const cv = node.querySelectorAll('canvas'), gC = cv[0], dC = cv[1], iC = cv[2];
    const g = gC.getContext('2d'), d = dC.getContext('2d'), k = iC.getContext('2d');
    let W = 0, dpr = 1, text = o.text || '', from = o.from || null, lay = null, mask = null, plan = null;
    let strokes = [], cur = null, color = o.color || cssVar('--cyan', '#4fe3ff');
    let raf = 0, hold = 0, idle = 0, dead = false, won = false, ready = false;
    const pen = () => W * 0.085 * dpr;

    function size() {
      W = Math.max(120, Math.round(node.clientWidth));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      for (let i = 0; i < 3; i++) cv[i].width = cv[i].height = Math.round(W * dpr);
    }
    function glyph(ctx, fill) {
      setFont(ctx, lay.size * dpr, lay.fam);
      ctx.fillStyle = fill;
      ctx.fillText(text, lay.x * dpr, lay.y * dpr);
    }
    function guide() {
      g.clearRect(0, 0, gC.width, gC.height);
      lay = null; mask = null; plan = null;
      if (!text) return;
      lay = layoutGlyph(text, W);
      if (!lay) return;
      const m = document.createElement('canvas');
      m.width = m.height = gC.width;
      glyph(m.getContext('2d'), '#000');
      mask = toGrid(m, 60);
      plan = strokePlan(mask, from);
      glyph(g, 'rgba(255,255,255,0.15)');
      g.setLineDash([5 * dpr, 6 * dpr]);
      g.lineWidth = 1.5 * dpr;
      g.strokeStyle = 'rgba(255,255,255,0.42)';
      g.strokeText(text, lay.x * dpr, lay.y * dpr);
      g.setLineDash([]);
      if (plan.length) {            // a dot where the pen starts
        const p = plan[0].pts[0];
        g.fillStyle = cssVar('--lime', '#b6ff3a');
        g.beginPath(); g.arc(p[0] * gC.width, p[1] * gC.width, pen() * 0.3, 0, 6.3); g.fill();
      }
    }
    function ink(pts, col) {
      k.shadowColor = col; k.shadowBlur = 10 * dpr;
      drawLine(k, pts, col, pen(), iC.width);
    }
    function redraw(col) {
      k.clearRect(0, 0, iC.width, iC.height);
      strokes.forEach((s) => ink(s.pts, col || s.c));
    }
    const at = (e) => { const r = iC.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    function down(e) {
      if (won || dead || !ready) return;
      e.preventDefault();
      stopShow();
      clearTimeout(idle);
      cur = { c: color, pts: [at(e)] };
      strokes.push(cur);
      try { iC.setPointerCapture(e.pointerId); } catch (err) { /* not needed everywhere */ }
      ink(cur.pts, color);
      if (o.onInk) o.onInk();
    }
    function move(e) {
      if (!cur) return;
      e.preventDefault();
      const p = at(e), q = cur.pts[cur.pts.length - 1];
      if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 0.004) return;
      cur.pts.push(p);
      ink([q, p], cur.c);
    }
    function up() {
      if (!cur) return;
      cur = null;
      clearTimeout(idle);
      if (o.onLift) idle = setTimeout(() => { if (!dead && !cur && !won) o.onLift(); }, 1100);
    }
    iC.addEventListener('pointerdown', down);
    iC.addEventListener('pointermove', move);
    iC.addEventListener('pointerup', up);
    iC.addEventListener('pointercancel', up);

    // The ink again, small and without glow, for the check.
    function inkGrid() {
      const c = document.createElement('canvas');
      c.width = c.height = G;
      const x = c.getContext('2d');
      strokes.forEach((s) => drawLine(x, s.pts, '#000', 0.085 * G, G));
      return toGrid(c, 90);
    }
    function stopShow() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(hold);
      d.clearRect(0, 0, dC.width, dC.height);
      node.classList.remove('showing', 'missing');
    }
    // Draws the letter stroke by stroke with a moving pen.
    function show(done) {
      stopShow();
      if (!plan || !plan.length) { if (done) done(); return; }
      const S = dC.width, col = cssVar('--yellow', '#ffd93b');
      const segs = plan.map((s) => {
        const pts = s.pts.filter((_, i) => i % 2 === 0 || i === s.pts.length - 1);
        let len = 0.05;
        for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        return { dot: s.dot, pts, len };
      });
      const total = segs.reduce((a, s) => a + s.len, 0);
      const T = reduced ? 1 : Math.max(1300, Math.min(4500, total * 2400));
      const t0 = performance.now();
      node.classList.add('showing');
      const frame = (now) => {
        if (dead) return;
        const f = Math.min(1, (now - t0) / T);
        let left = f * total, head = null;
        d.clearRect(0, 0, S, S);
        for (let i = 0; i < segs.length && left > 0; i++) {
          const s = segs[i], part = Math.min(1, left / s.len);
          left -= s.len;
          const pts = s.dot ? s.pts : s.pts.slice(0, Math.max(2, Math.ceil(s.pts.length * part)));
          drawLine(d, pts, col, pen() * (s.dot ? 1 : 0.8), S);
          head = pts[pts.length - 1];
        }
        if (head && f < 1) drawLine(d, [head], '#fff', pen() * 1.1, S);
        if (f < 1) { raf = requestAnimationFrame(frame); return; }
        raf = 0;
        hold = setTimeout(() => { stopShow(); if (done && !dead) done(); }, reduced ? 1600 : 800);
      };
      raf = requestAnimationFrame(frame);
    }
    // Shows in red the parts of the letter that the ink has not reached.
    function flashMissing() {
      stopShow();
      if (!lay) return;
      d.save();
      glyph(d, cssVar('--red', '#ff4d6a'));
      d.globalCompositeOperation = 'destination-out';
      strokes.forEach((s) => drawLine(d, s.pts, '#000', pen() * 1.5, dC.width));
      d.restore();
      node.classList.add('missing');
      hold = setTimeout(stopShow, 1700);
    }
    function build() { size(); guide(); redraw(); }
    const onResize = () => { if (!dead && ready && Math.round(node.clientWidth) !== W) build(); };
    window.addEventListener('resize', onResize);
    fontReady().then(() => { if (dead) return; ready = true; build(); if (o.onReady) o.onReady(); });

    const api = {
      node,
      plan: () => plan,
      setText(t, f) { text = t || ''; from = f || null; won = false; strokes = []; node.classList.remove('ok'); if (ready) build(); },
      setColor(c) { color = c; },
      clear() { stopShow(); strokes = []; cur = null; won = false; node.classList.remove('ok'); redraw(); },
      undo() { strokes.pop(); redraw(); },
      hasInk: () => strokes.length > 0,
      hasGuide: () => !!mask,
      score: () => (mask ? scoreInk(mask, inkGrid()) : null),
      show, flashMissing,
      win() { won = true; stopShow(); redraw(cssVar('--lime', '#b6ff3a')); node.classList.add('ok'); },
      destroy() { dead = true; stopShow(); clearTimeout(idle); window.removeEventListener('resize', onResize); },
    };
    lastPad = api;
    return api;
  }
  // ── Home: progress, the next lesson, review, free writing, the map ──
  const PALETTE = ['pink', 'cyan', 'lime', 'yellow', 'orange', 'purple'];
  function renderHome() {
    if (!root) return;
    stopAll();
    P = null;
    Buddy.watch(false);
    root.innerHTML = '';
    const total = LS.length, done = doneIdx().length, ni = nextIdx(), N = LS[ni], all = done === total;
    const stars = Object.keys(st.done).reduce((a, k) => a + (st.done[k].s || 0), 0);
    const nodes = LS.map((L, i) => {
      const d = st.done[L.id];
      const state = d ? 'done' : !unlocked(i) ? 'lock' : i === ni ? 'cur' : 'open';
      const c = PALETTE[i % PALETTE.length];
      return `<button class="fa-node ${state}${[...L.ch].length > 2 ? ' wide' : ''}" data-i="${i}" style="--c:var(--${c});--cd:var(--${c}-d);--i:${i % 16}" aria-label="درس ${fa(i + 1)}">
        <b>${esc(L.ch)}</b>
        <span class="fa-st">${d ? '★'.repeat(d.s) + '☆'.repeat(3 - d.s) : state === 'lock' ? '🔒' : fa(i + 1)}</span>
      </button>`;
    }).join('');
    const s = el(`<section class="screen fa-screen fa-home">
      ${topbar('خواندن و نوشتن')}
      <div class="pad">
        <div class="fa-hero">
          <div class="fa-ring" style="--p:${done / total}"><b>${fa(done)}</b><small>از ${fa(total)}</small></div>
          <div class="fa-hero-text">
            <b>${all ? 'همه‌ی درس‌ها تمام شد!' : done ? 'ادامه بدهیم؟' : 'از اولین حرف شروع کنیم'}</b>
            <small>⭐ ${fa(stars)} ستاره${st.rev.n ? ' · 🔁 ' + fa(st.rev.n) + ' مرور' : ''}</small>
          </div>
        </div>
        <button class="btn primary fa-go"><span class="fa-go-ch">${esc(N.ch)}</span><span>${all ? 'یک بار دیگر' : 'درسِ ' + fa(ni + 1)}</span><span class="fa-go-arrow">▶</span></button>
        <div class="fa-modes">
          <button class="fa-mode fa-review${done < 2 ? ' off' : ''}"><span>🔁</span><b>مرور</b></button>
          <button class="fa-mode fa-free"><span>✍️</span><b>نوشتن آزاد</b></button>
        </div>
        <p class="fa-note" hidden>🔇 صدا هنوز آماده نیست؛ فعلاً با عکس‌ها پیش می‌رویم.</p>
        <h2 class="section-title">درس‌ها</h2>
        <div class="fa-map">${nodes}</div>
        <button class="chip fa-unlock">${st.open ? '🔒 قفل کردن درس‌ها' : '🔓 باز کردن همه‌ی درس‌ها'}</button>
      </div>
    </section>`);
    s.querySelector('.fa-go').onclick = () => { Sound.good(); startLesson(ni); };
    s.querySelectorAll('.fa-node').forEach((b) => {
      b.onclick = () => {
        const i = +b.dataset.i;
        if (!unlocked(i)) { Sound.soft(); pop(b, 'no'); toast('اول درس‌های قبلی'); return; }
        Sound.tap();
        startLesson(i);
      };
    });
    s.querySelector('.fa-review').onclick = () => {
      if (doneIdx().length < 2) { Sound.soft(); toast('بعد از دو درس باز می‌شود'); return; }
      Sound.tap();
      startReview();
    };
    s.querySelector('.fa-free').onclick = () => { Sound.tap(); renderFree(); };
    s.querySelector('.fa-unlock').onclick = () => { Sound.tap(); openUnlock(); };
    root.appendChild(s);
    window.scrollTo(0, 0);
    const note = s.querySelector('.fa-note');
    const check = () => { note.hidden = Au.any(); };
    check();
    later(check, 1500);                     // phone voices are listed a moment after the page opens
  }

  // Someone who already knows some letters can open every lesson and start anywhere.
  function openUnlock() {
    const sh = el(`<div class="sheet fa-sheet"><div class="sheet-card">
      <h2>${st.open ? 'قفل کردن درس‌ها' : 'باز کردن همه‌ی درس‌ها'}</h2>
      <p>${st.open ? 'درس‌ها دوباره یکی‌یکی و به ترتیب باز می‌شوند.' : 'برای کسی که بعضی حرف‌ها را بلد است: همه‌ی درس‌ها باز می‌شوند و می‌شود از هر جا شروع کرد.'}</p>
      <button class="btn primary yes">${st.open ? 'قفل کن' : 'باز کن'}</button>
      <button class="btn ghost close">بستن</button>
    </div></div>`);
    sh.addEventListener('click', (e) => { if (e.target === sh) sh.remove(); });
    sh.querySelector('.close').onclick = () => sh.remove();
    sh.querySelector('.yes').onclick = () => { st.open = !st.open; save(); sh.remove(); Sound.good(); renderHome(); };
    document.body.appendChild(sh);
  }

  // ── The lesson player ──────────────────────────────────────
  // 👂 listen · ✍️ write · 👁 read · 👆 touch
  const ICO = {
    meet: '👁 👂', write: '✍️', writew: '✍️', find: '👁 👆', hearl: '👂 👆', hearw: '👂 👆', p2w: '👁 👆', w2p: '👁 👆',
    build: '👆', sent: '👁', dict: '👂 👆', dictp: '👁 👆', nmeet: '👁 👂', count: '👁 👆', npic: '👁 👆', hearn: '👂 👆', order: '👆',
  };
  const NO_SCORE = { meet: 1, nmeet: 1 };
  const NO_DEMO = { meet: 1, nmeet: 1, write: 1 };
  // with no sound on this phone, the two 'look and listen' screens only say 'look'
  const QUIET = { meet: ['👁', 'این حرف و شکل‌هایش را ببینید.'], nmeet: ['👁', 'این عددها را ببینید.'] };
  function askKey(step) {
    if (step.type === 'write') return step.word ? 'writew' : 'write';
    if (step.type === 'dict') return Au.can((LS.word(step.word) || {}).id) ? 'dict' : 'dictp';
    return step.type;
  }

  function startLesson(li) {
    if (!root) return;
    P = { li, review: false, L: LS[li], steps: buildLesson(li, cap), i: 0, right: 0, counted: 0, lock: false };
    renderPlayer();
  }
  function startReview() {
    if (!root) return;
    const idx = doneIdx();
    P = { li: Math.max.apply(null, idx), review: true, L: null, steps: buildReview(idx, cap, st.miss), i: 0, right: 0, counted: 0, lock: false };
    if (!P.steps.length) { P = null; return renderHome(); }
    renderPlayer();
  }
  function renderPlayer() {
    stopAll();
    root.innerHTML = '';
    const title = P.review ? 'مرور' : P.L.kind === 'num' ? 'عددها' : 'درسِ ' + fa(P.li + 1);      // a lone letter looks lost up there
    const s = el(`<section class="screen fa-screen fa-play">
      ${topbar(title, '<button class="chip back">✕ بستن</button>')}
      <div class="pad">
        <div class="fa-bar"><div class="progress"><i></i></div><b class="fa-count"></b></div>
        <div class="fa-ask"></div>
        <div class="fa-stage"></div>
        <div class="fa-foot"></div>
      </div>
    </section>`);
    s.querySelector('.back').onclick = () => { Sound.tap(); renderHome(); };
    root.appendChild(s);
    P.el = { bar: s.querySelector('.progress i'), count: s.querySelector('.fa-count'), ask: s.querySelector('.fa-ask'), stage: s.querySelector('.fa-stage'), foot: s.querySelector('.fa-foot') };
    window.scrollTo(0, 0);
    showStep();
  }
  function drawAsk(step) {
    const key = askKey(step), quiet = !Au.any() && QUIET[key], ask = P.el.ask;
    const text = quiet ? quiet[1] : LS.instr[key] || '';
    ask.innerHTML = `<span class="fa-ico">${quiet ? quiet[0] : ICO[key] || '👆'}</span><p>${esc(text)}</p>${Au.can('i-' + key) ? '<button class="fa-say" aria-label="شنیدن راهنما">🔊</button>' : ''}`;
    const b = ask.querySelector('.fa-say');
    if (b) b.onclick = () => { Au.say('i-' + key, text, b); };
    return key;
  }
  function showStep() {
    if (!root || !P) return;
    stopAll();
    const step = P.steps[P.i], E = P.el;
    if (!step) return finishLesson();
    P.lock = false;
    E.bar.style.width = Math.round((100 * P.i) / P.steps.length) + '%';
    E.count.textContent = fa(P.i + 1) + ' / ' + fa(P.steps.length);
    E.stage.innerHTML = '';
    E.foot.innerHTML = '';
    E.stage.className = 'fa-stage';
    if (!NO_DEMO[step.type] && !st.demo[step.type] && !step.retry) return showDemo(step);
    drawAsk(step);
    R[step.type](step, E.stage, { demo: false, foot: E.foot, done: (ok, o) => answered(step, ok, o) });
  }
  // A step is over. A miss is not punished: the right answer stays on screen and the item returns later.
  function answered(step, ok, o) {
    if (!P || P.lock) return;
    P.lock = true;
    o = o || {};
    const go = () => { if (!P) return; P.i++; showStep(); };
    if (NO_SCORE[step.type]) { Sound.tap(); return go(); }
    if (!step.retry) { P.counted++; if (ok) P.right++; }
    if (ok) {
      if (st.miss[step.key]) { st.miss[step.key]--; if (!st.miss[step.key]) delete st.miss[step.key]; save(); }
    } else {
      st.miss[step.key] = Math.min(9, (st.miss[step.key] || 0) + 1);
      save();
      if (!step.retry) {
        const again = Object.assign({}, step, { retry: true });
        if (again.opts) again.opts = shuffle(again.opts.slice());
        if (again.tiles) again.tiles = shuffle(again.tiles.slice());
        P.steps.push(again);
      }
    }
    const foot = P.el.foot, last = P.i >= P.steps.length - 1;
    if (ok) {
      Sound.great();
      FX.burstAt(o.at || P.el.stage, { count: 16 });
      if (last) {
        // the last tap opens the win screen itself, so the phone lets its sound play
        foot.innerHTML = '<div class="fa-fb ok"><span>✓ آفرین!</span><button class="btn gold fa-next">پایان 🎉</button></div>';
        foot.querySelector('.fa-next').onclick = go;
      } else {
        foot.innerHTML = '<div class="fa-fb ok solo"><span>✓ ' + rand(['آفرین!', 'عالی!', 'درست!', 'ایول!']) + '</span></div>';
        later(go, o.wait || 1000);
      }
    } else {
      Sound.soft();
      foot.innerHTML = '<div class="fa-fb no"><span>👀 ' + (o.note || 'جوابِ درست سبز شد') + '</span><button class="btn primary fa-next">ادامه ←</button></div>';
      foot.querySelector('.fa-next').onclick = () => { Sound.tap(); go(); };
    }
  }
  function finishLesson() {
    const acc = P.counted ? P.right / P.counted : 1;
    const stars = acc >= 0.85 ? 3 : acc >= 0.6 ? 2 : 1;
    const review = P.review, li = P.li, L = P.L;
    const stats = [['درست', fa(P.right) + ' از ' + fa(P.counted)]];
    let share, nextLabel, onNext;
    if (review) {
      st.rev = { n: (st.rev.n || 0) + 1, d: dayKey() };
      share = sp('یک دور مرورِ خواندن و نوشتن را تمام کردم!', 'با هم یک دور مرورِ خواندن و نوشتن را تمام کردیم!');
      nextLabel = 'یک دور دیگر';
      onNext = startReview;
    } else {
      const old = st.done[L.id] || { s: 0, n: 0 }, last = li + 1 >= LS.length;
      st.done[L.id] = { s: Math.max(old.s || 0, stars), n: (old.n || 0) + 1, d: dayKey() };
      const what = L.kind === 'num' ? 'عددهای ۰ تا ۹' : 'حرفِ «' + L.ch + '»';
      stats.push([L.kind === 'num' ? 'عدد' : 'حرف', L.kind === 'num' ? '۰ تا ۹' : L.ch]);
      share = sp('امروز ' + what + ' را در خواندن و نوشتن یاد گرفتم!', 'امروز با هم ' + what + ' را در خواندن و نوشتن یاد گرفتیم!');
      nextLabel = last ? 'دیدن همه‌ی درس‌ها' : 'درسِ بعد';
      onNext = last ? renderHome : () => startLesson(li + 1);
    }
    save();
    renderHome();
    reward({ game: 'farsi', stars, stats, share, nextLabel, onNext });
  }
  // ── The exercises ──────────────────────────────────────────
  // Each draws itself into `stage`, calls ctx.done(ok) once, and returns { next() }: the thing a
  // finger should touch next (the demonstration hand follows it).
  const R = {};
  const speaker = (cls) => `<button class="fa-speak ${cls || ''}" aria-label="شنیدن">🔊</button>`;
  const nextBtn = (foot, label, fn) => {
    foot.innerHTML = `<button class="btn primary fa-next wide">${label}</button>`;
    foot.querySelector('.fa-next').onclick = fn;
  };

  // 1. Meet the letter: its sound, its shapes, and where it sits in real words.
  R.meet = (step, stage, ctx) => {
    const L = LS.find((x) => x.id === step.id), hear = Au.can(L.clip.sound);
    const ex = sample(L.words, 3);
    const posOf = L.forms.length === 4 && L.id !== 'e' ? [0, 1, 2, 3]
      : L.forms.length === 2 && L.shapes && L.shapes.nojoin && L.forms[0] === L.base ? [3, 2] : [];
    const node = el(`<div class="fa-meet">
      <button class="fa-letter" aria-label="شنیدن صدا"><b>${esc(L.ch)}</b>${hear ? '<span>🔊</span>' : ''}</button>
      ${L.name && Au.can(L.clip.name) ? `<button class="chip fa-name">🔊 اسمش: ${esc(L.name)}</button>` : ''}
      <div class="fa-forms">${L.forms.map((f, k) => `<span class="fa-form" style="--i:${k}"><b>${esc(f)}</b>${posOf[k] != null ? `<span class="fa-pos p${posOf[k]}"><i></i><i></i><i></i></span>` : ''}</span>`).join('')}</div>
      ${L.shapes && L.shapes.nojoin ? '<p class="fa-tip">✂️ به حرفِ بعدی نمی‌چسبد</p>' : ''}
      <div class="fa-examples">${ex.map((w, k) => `<button class="fa-ex" data-k="${k}" style="--i:${k}">${pic(w.e, 'fa-pic')}${wordHtml(w.w, LS.hits(w, L.hit))}</button>`).join('')}</div>
    </div>`);
    stage.appendChild(node);
    const big = node.querySelector('.fa-letter');
    const say = () => { pop(big, 'pop'); Au.say(L.clip.sound, L.tts.sound); };
    big.onclick = () => { Sound.tap(); say(); };
    const nm = node.querySelector('.fa-name');
    if (nm) nm.onclick = () => { Au.say(L.clip.name, L.tts.name, nm); };
    node.querySelectorAll('.fa-ex').forEach((b) => {
      b.onclick = () => { pop(b, 'pop'); if (!sayWord(ex[+b.dataset.k])) Sound.tap(); };
    });
    later(say, 450);
    nextBtn(ctx.foot, 'فهمیدم ←', () => ctx.done(true));
    return { next: () => null };
  };
  R.nmeet = (step, stage, ctx) => {
    const node = el(`<div class="fa-nums">${step.digits.map((d, k) => `<button class="fa-num" data-k="${k}" style="--i:${k}"><b>${d.d}</b><span class="fa-pips">${'<i></i>'.repeat(d.n)}</span></button>`).join('')}</div>`);
    stage.appendChild(node);
    node.querySelectorAll('.fa-num').forEach((b) => {
      b.onclick = () => { const d = step.digits[+b.dataset.k]; pop(b, 'pop'); if (!Au.say(d.id, d.name)) Sound.note(d.n); };
    });
    nextBtn(ctx.foot, 'فهمیدم ←', () => ctx.done(true));
    return { next: () => null };
  };

  // 2. Write it with a finger over the faint letter.
  R.write = (step, stage, ctx) => {
    const node = el(`<div class="fa-write">
      <div class="fa-pad-host"></div>
      <div class="tools">
        <button class="tool fa-show">▶ نشانم بده</button>
        <button class="tool fa-clear">↺ پاک کن</button>
        <button class="tool primary fa-ok">✓ تمام</button>
      </div>
    </div>`);
    stage.appendChild(node);
    const clearBtn = node.querySelector('.fa-clear');
    let tries = 0, over = false;
    const win = () => {
      if (over) return;
      over = true;
      pad.win();
      ctx.done(true, { at: pad.node, wait: 1300 });
    };
    const pad = makePad(node.querySelector('.fa-pad-host'), {
      text: step.text, from: step.from,
      onLift: () => { const r = pad.score(); if (r && r.ok) win(); },
      onReady: () => {
        P.shown = P.shown || {};
        if (step.retry || P.shown[step.text]) return;
        P.shown[step.text] = 1;                       // a new shape is always demonstrated once
        later(() => pad.show(), st.demo.write ? 450 : 1900);
      },
    });
    cleanups.push(pad.destroy);
    if (!st.demo.write) { st.demo.write = 1; save(); later(() => Au.say('i-write', LS.instr.write), 300); }
    node.querySelector('.fa-show').onclick = () => { Sound.tap(); pad.show(); };
    clearBtn.onclick = () => { if (over) return; Sound.tap(); pad.clear(); };
    node.querySelector('.fa-ok').onclick = () => {
      if (over) return;
      if (!pad.hasInk()) { Sound.soft(); pop(pad.node, 'no'); return; }
      const r = pad.score();
      if (!r || r.ok) return win();                   // no shape to compare with on this phone: accept
      tries++;
      Sound.soft();
      pop(pad.node, 'no');
      if (r.why === 'spill') pop(clearBtn, 'pulse'); else pad.flashMissing();
      const msg = r.why === 'spill' ? 'از حرف بیرون زده؛ پاک کنید و دوباره' : 'جاهای قرمز مانده';
      ctx.foot.innerHTML = `<div class="fa-fb hint"><span>${msg}</span>${tries >= 2 ? '<button class="btn ghost fa-skip">بعداً ←</button>' : ''}</div>`;
      const skip = ctx.foot.querySelector('.fa-skip');
      if (skip) skip.onclick = () => { if (over) return; over = true; Sound.tap(); P.lock = false; answeredSkip(step); };
    };
    return { next: () => null };
  };
  // Leaving a writing step for later: it counts as a miss and comes back at the end.
  function answeredSkip(step) {
    if (!step.retry) { P.counted++; P.steps.push(Object.assign({}, step, { retry: true })); }
    st.miss[step.key] = Math.min(9, (st.miss[step.key] || 0) + 1);
    save();
    P.i++;
    showStep();
  }

  // 3. Find the letter: among loose shapes, or inside words.
  R.find = (step, stage, ctx) => {
    const L = LS.find((x) => x.id === step.id), soup = step.mode === 'soup';
    const total = soup ? step.tiles.filter((t) => t.hit).length : step.words.reduce((a, w) => a + w.groups.length, 0);
    const body = soup
      ? `<div class="fa-soup">${step.tiles.map((t, k) => `<button class="fa-tile" data-k="${k}"${t.hit ? ' data-hit="1"' : ''} style="--i:${k}">${esc(t.t)}</button>`).join('')}</div>`
      : `<div class="fa-words">${step.words.map((w, k) => `<div class="fa-fw" style="--i:${k}">${wordHtml(w.w, w.groups, 'aim')}</div>`).join('')}</div>`;
    // a vowel mark is shown on its own line too, so it is clear the mark is what to look for, on any letter
    const target = L.hit && L.hit.mark && L.forms.length > 1 ? L.forms.slice(0, soup ? 2 : 4).join(' ') : L.ch;
    const node = el(`<div class="fa-find">
      <div class="fa-target"><b>${esc(target)}</b><span class="fa-pips big">${'<i></i>'.repeat(total)}</span></div>
      ${body}
    </div>`);
    stage.appendChild(node);
    const pips = [...node.querySelectorAll('.fa-pips i')];
    let left = total, wrong = 0, over = false;
    const good = (list) => {
      list.forEach((n) => { n.classList.add('got'); });
      pips[total - left].classList.add('on');
      left--;
      Sound.note(total - left);
      FX.burstAt(list[0], { count: 6, power: 120, size: 6 });
      if (!left) { over = true; ctx.done(wrong <= 1, { at: node.querySelector('.fa-target'), note: 'همه را پیدا کردید؛ یک بار دیگر می‌آید' }); }
    };
    const bad = (n) => { wrong++; pop(n, 'no'); Sound.soft(); };
    if (soup) {
      node.querySelectorAll('.fa-tile').forEach((b) => {
        b.onclick = () => {
          if (over || b.classList.contains('got')) return;
          if (step.tiles[+b.dataset.k].hit) good([b]); else bad(b);
        };
      });
    } else {
      node.querySelectorAll('.fa-fw').forEach((box) => {
        box.onclick = (e) => {
          if (over) return;
          const us = [...box.querySelectorAll('.fa-u')];
          let u = e.target.closest ? e.target.closest('.fa-u') : null;
          if ((e.clientX || e.clientY) && (!u || u.dataset.g == null)) {
            // a fingertip is wider than a thin letter: a wanted letter right beside the touch wins
            const near = us.filter((x) => x.dataset.g != null && !x.classList.contains('got')).map((x) => {
              const r = x.getBoundingClientRect();
              return [x, e.clientX < r.left ? r.left - e.clientX : e.clientX > r.right ? e.clientX - r.right : 0];
            }).sort((a, b) => a[1] - b[1])[0];
            if (near && near[1] <= 12) u = near[0];
          }
          if (!u || u.classList.contains('got')) return;
          if (u.dataset.g != null) good(us.filter((x) => x.dataset.g === u.dataset.g)); else bad(u);
        };
      });
    }
    return { next: () => (over ? null : node.querySelector(soup ? '.fa-tile:not(.got)[data-hit]' : '.fa-u[data-g]:not(.got)')) };
  };
  // One question, a few big answers. Used by exercises 4, 5, 7 and the number ones.
  function choice(stage, ctx, o) {
    const node = el(`<div class="fa-q">${o.top}
      <div class="fa-opts ${o.cls || ''}">${o.opts.map((x, k) => `<button class="fa-o" data-k="${k}" style="--i:${k}">${x.html}</button>`).join('')}</div>
    </div>`);
    stage.appendChild(node);
    const btns = [...node.querySelectorAll('.fa-o')];
    let over = false;
    btns.forEach((b, k) => {
      b.onclick = () => {
        if (over) return;
        over = true;
        const ok = !!o.opts[k].ok;
        btns.forEach((x, j) => x.classList.add(o.opts[j].ok ? 'ok' : j === k ? 'no' : 'dim'));
        if (o.after) o.after(ok);
        ctx.done(ok, { at: b });
      };
    });
    return { node, right: () => (over ? null : btns[o.opts.findIndex((x) => x.ok)]) };
  }
  // A question that starts with a sound: the speaker plays it (by itself at the start).
  function heard(stage, ctx, o, play) {
    const c = choice(stage, ctx, Object.assign({ top: `<div class="fa-top">${speaker('big')}</div>` }, o));
    const sp = c.node.querySelector('.fa-speak');
    let played = false;
    sp.onclick = () => { played = true; pop(sp, 'pop'); play(sp); };
    if (!ctx.demo) later(() => sp.click(), 450);
    return { next: () => (ctx.demo && !played ? sp : c.right()) };
  }
  const letterOpts = (opts) => opts.map((x) => ({ html: `<span class="fa-ol">${esc(x.label)}</span>`, ok: x.ok }));
  const wordOpts = (opts) => opts.map((x) => ({ html: `<span class="fa-ow">${esc(x.label)}</span>`, ok: x.ok }));
  const picOpts = (opts) => opts.map((x) => ({ html: pic(x.label, 'fa-oe'), ok: x.ok }));

  // 4. Listen and pick the letter, the word or the number.
  R.hearl = (step, stage, ctx) => {
    const L = LS.find((x) => x.id === step.id);
    return heard(stage, ctx, { opts: letterOpts(step.opts), cls: 'letters' }, (b) => Au.say(L.clip.sound, L.tts.sound, b));
  };
  R.hearw = (step, stage, ctx) => {
    const w = LS.word(step.word);
    return heard(stage, ctx, { opts: wordOpts(step.opts), cls: 'words' }, (b) => sayWord(w, b));
  };
  R.hearn = (step, stage, ctx) => {
    const d = LS.find((x) => x.kind === 'num').digits[step.n];
    return heard(stage, ctx, { opts: letterOpts(step.opts), cls: 'letters' }, (b) => Au.say(d.id, d.name, b));
  };

  // 5. Picture ↔ word. After the answer the word is said aloud, when there is sound.
  R.p2w = (step, stage, ctx) => {
    const w = LS.word(step.word);
    const c = choice(stage, ctx, { top: `<div class="fa-top">${pic(w.e, 'fa-pic big')}</div>`, opts: wordOpts(step.opts), cls: 'words', after: () => sayWord(w) });
    return { next: c.right };
  };
  R.w2p = (step, stage, ctx) => {
    const w = LS.word(step.word);
    const c = choice(stage, ctx, { top: `<div class="fa-top"><span class="fa-read">${esc(w.w)}</span></div>`, opts: picOpts(step.opts), cls: 'pics', after: () => sayWord(w) });
    return { next: c.right };
  };
  R.count = (step, stage, ctx) => {
    const heap = Array.from({ length: step.n }, (_, k) => `<span style="--i:${k}">${step.pic}</span>`).join('');
    const c = choice(stage, ctx, { top: `<div class="fa-top"><div class="fa-heap">${heap}</div></div>`, opts: letterOpts(step.opts), cls: 'letters' });
    return { next: c.right };
  };
  R.npic = (step, stage, ctx) => {
    const opts = step.opts.map((x) => ({ html: `<span class="fa-heap small">${Array.from({ length: x.times }, () => `<span>${x.label}</span>`).join('')}</span>`, ok: x.ok }));
    const c = choice(stage, ctx, { top: `<div class="fa-top"><span class="fa-read digit">${step.d}</span></div>`, opts, cls: 'pics' });
    return { next: c.right };
  };

  // 7. Read a sentence: touch a word to hear it and see its picture, then pick the picture that fits.
  R.sent = (step, stage, ctx) => {
    const all = Au.can(step.sid);
    const top = `<div class="fa-top"><div class="fa-sent">
      <div class="fa-line">${step.toks.map((t, k) => `<button class="fa-tok" data-k="${k}">${esc(t.show)}</button>`).join(' ')}</div>
      ${all ? speaker('small') : ''}
    </div></div>`;
    const c = choice(stage, ctx, { top, opts: picOpts(step.opts), cls: 'pics', after: () => { if (all) Au.say(step.sid, step.text); } });
    let shown = false;
    c.node.querySelectorAll('.fa-tok').forEach((b) => {
      b.onclick = () => {
        const t = step.toks[+b.dataset.k];
        shown = true;
        pop(b, 'pop');
        if (!Au.say(t.id, t.t)) Sound.tap();
        if (!t.e) return;
        const old = b.querySelector('.fa-bub');
        if (old) old.remove();
        const bub = el(pic(t.e, 'fa-bub'));
        b.appendChild(bub);
        later(() => bub.remove(), 1800);
      };
    });
    const sp = c.node.querySelector('.fa-speak');
    if (sp) sp.onclick = () => { pop(sp, 'pop'); Au.say(step.sid, step.text, sp); };
    const withPic = c.node.querySelector('.fa-tok[data-k="' + Math.max(0, step.toks.findIndex((t) => t.e)) + '"]');
    return { next: () => (ctx.demo && !shown ? withPic : c.right()) };
  };

  // 6 and 8. Letter tiles: touch them in order. `need` is what to spell, `tiles` what is on the table.
  function tileGame(stage, ctx, o) {
    const node = el(`<div class="fa-build">${o.top}
      <div class="fa-slot"><b class="fa-made"></b><span class="fa-gaps">${'<i></i>'.repeat(o.need.length)}</span></div>
      <div class="fa-tiles">${o.tiles.map((t, k) => `<button class="fa-t" data-k="${k}" style="--i:${k}">${esc(t)}</button>`).join('')}</div>
    </div>`);
    stage.appendChild(node);
    const made = node.querySelector('.fa-made'), slot = node.querySelector('.fa-slot');
    const gaps = [...node.querySelectorAll('.fa-gaps i')], tiles = [...node.querySelectorAll('.fa-t')];
    let pos = 0, wrong = 0, here = 0, over = false;
    const want = () => tiles.find((b) => !b.classList.contains('used') && o.tiles[+b.dataset.k] === o.need[pos]) || null;
    tiles.forEach((b) => {
      b.onclick = () => {
        if (over || b.classList.contains('used')) return;
        if (o.tiles[+b.dataset.k] !== o.need[pos]) {
          wrong++; here++;
          pop(b, 'no');
          Sound.soft();
          if (here >= 2 && want()) pop(want(), 'hint');     // stuck twice on one place: the right tile lights up
          return;
        }
        b.classList.add('used');
        tiles.forEach((x) => x.classList.remove('hint'));
        gaps[pos].classList.add('on');
        pos++; here = 0;
        made.textContent = o.need.slice(0, pos).join(o.sep || '');
        pop(made, 'pop');
        Sound.note(Math.min(9, pos));
        if (pos < o.need.length) return;
        over = true;
        slot.classList.add('ok');
        if (o.after) o.after();
        ctx.done(wrong === 0, { at: slot, wait: 1300, note: 'کلمه ساخته شد؛ یک بار دیگر می‌آید' });
      };
    });
    return { node, next: () => (over ? null : want()) };
  }
  R.build = (step, stage, ctx) => {
    const w = LS.word(step.word), can = Au.can(w.id);
    const g = tileGame(stage, ctx, {
      top: `<div class="fa-top">${pic(w.e, 'fa-pic big')}<span class="fa-model">${esc(w.w)}</span>${can ? speaker('small') : ''}</div>`,
      need: step.need, tiles: step.tiles, after: () => sayWord(w),
    });
    const sp = g.node.querySelector('.fa-speak');
    if (sp) sp.onclick = () => { pop(sp, 'pop'); sayWord(w, sp); };
    return g;
  };
  // Dictation: the word is only heard (or, with no sound, only pictured) and there are two extra tiles.
  R.dict = (step, stage, ctx) => {
    const w = LS.word(step.word), can = Au.can(w.id);
    const g = tileGame(stage, ctx, {
      top: `<div class="fa-top">${can ? speaker('big') : `${pic(w.e, 'fa-pic big')}`}</div>`,
      need: step.need, tiles: step.tiles,
      after: () => { if (can) g.node.querySelector('.fa-top').insertAdjacentHTML('beforeend', pic(w.e, 'fa-pic')); sayWord(w); },
    });
    const sp = g.node.querySelector('.fa-speak');
    let played = false;
    if (sp) {
      sp.onclick = () => { played = true; pop(sp, 'pop'); sayWord(w, sp); };
      if (!ctx.demo) later(() => sp.click(), 450);
    }
    return { next: () => (ctx.demo && sp && !played ? sp : g.next()) };
  };
  R.order = (step, stage, ctx) => tileGame(stage, ctx, { top: '<div class="fa-top"><span class="fa-arrow">۰ ← ۹</span></div>', need: step.need, tiles: step.tiles, sep: ' ' });
  // ── A demonstration before each new kind of exercise ───────
  // The same exercise with another item is drawn and a hand works through it; then it is their turn.
  function demoStep(step) {
    const li = P.li, L = step.id ? LS.find((x) => x.id === step.id) : null;
    const others = poolUpTo(li).filter((x) => x.w !== step.word);
    const w = others.length ? rand(others) : LS.word(step.word);
    const num = LS.find((x) => x.kind === 'num');
    let d = null;
    if (step.type === 'find') d = S.soup(L, li) || S.find(L, li);
    else if (step.type === 'hearl') {
      const o = letterLessons().filter((x) => x !== L && x.n - 1 <= li && Au.can(x.clip.sound));
      d = S.hearl(o.length ? rand(o) : L, li);
    } else if (step.type === 'hearw') d = S.hearw(w && Au.can(w.id) ? w : LS.word(step.word), li);
    else if (step.type === 'p2w' || step.type === 'w2p' || step.type === 'build' || step.type === 'dict') d = w ? S[step.type](w, li) : null;
    else if (step.type === 'sent') {
      const all = [];
      LS.slice(0, li + 1).forEach((x) => all.push(...x.sent));
      const o = all.filter((x) => x.id !== step.sid);
      d = o.length ? S.sent(rand(o), li) : null;
    } else if (num) d = buildNumbers(num, cap).find((x) => x.type === step.type && (x.key !== step.key || x.type === 'order'));
    return d || step;
  }
  function showDemo(step) {
    const E = P.el, d = demoStep(step);
    const key = drawAsk(d);
    E.stage.classList.add('demoing');
    E.stage.appendChild(el('<div class="fa-demo-tag">👀 اول نگاه کنید</div>'));
    const box = el('<div class="fa-demo"></div>');
    E.stage.appendChild(box);
    let finished = false, turns = 0;
    const api = R[d.type](d, box, { demo: true, foot: document.createElement('div'), done: () => { finished = true; } });
    const hand = el('<div class="fa-hand"><span>👆</span></div>');
    document.body.appendChild(hand);
    E.foot.innerHTML = '<div class="fa-demo-foot"><button class="chip fa-again">↻ دوباره ببینم</button><button class="btn primary fa-start">نوبتِ شما ▶</button></div>';
    const start = E.foot.querySelector('.fa-start');
    start.onclick = () => { Sound.good(); st.demo[step.type] = 1; save(); showStep(); };
    E.foot.querySelector('.fa-again').onclick = () => { Sound.tap(); showStep(); };
    const end = () => { hand.classList.remove('show'); pop(start, 'pulse'); };
    const tick = () => {
      const t = finished || turns++ > 12 ? null : api.next();
      if (!t) return end();
      if (t.scrollIntoView) t.scrollIntoView({ block: 'nearest' });
      const r = t.getBoundingClientRect();
      hand.style.transform = `translate(${Math.round(r.left + r.width / 2 - 12)}px, ${Math.round(r.top + r.height / 2 - 2)}px)`;
      hand.classList.add('show');
      later(() => {
        pop(hand, 'tap');
        later(() => { t.click(); later(tick, 750); }, 240);
      }, reduced ? 300 : 720);
    };
    const spoke = Au.say('i-' + key, LS.instr[key]);
    later(tick, spoke ? 2300 : 700);
  }

  // ── Free writing: a blank pad, or any learned letter or word to follow ──
  function renderFree() {
    if (!root) return;
    stopAll();
    root.innerHTML = '';
    const ni = nextIdx(), guides = [{ t: '', from: null }];
    const add = (t, from) => { if (!guides.some((x) => x.t === t)) guides.push({ t, from: from || null }); };
    LS.forEach((L, i) => {
      if (!isDone(i) && i !== ni) return;
      if (L.kind === 'num') L.digits.forEach((d) => add(d.d, d.from));
      else L.write.forEach((t) => add(t, L.from));
    });
    const words = [];
    LS.forEach((L, i) => {
      if (isDone(i)) L.words.forEach((x) => { if (LS.units(x.w).length <= 4 && !x.w.includes('\u200C')) words.push(LS.plain(x.w)); });
    });
    sample(words, 10).forEach((t) => add(t, null));
    const COLS = ['cyan', 'pink', 'lime', 'yellow'];
    const s = el(`<section class="screen fa-screen fa-freepad">
      ${topbar('نوشتن آزاد', '<button class="chip back">درس‌ها</button>')}
      <div class="pad">
        <div class="fa-guides">${guides.map((g, k) => `<button class="fa-g${k ? '' : ' on'}" data-k="${k}">${g.t ? esc(g.t) : '▢'}</button>`).join('')}</div>
        <div class="fa-pad-host"></div>
        <div class="fa-colors">${COLS.map((c, k) => `<button class="fa-col${k === (st.pad.c || 0) ? ' on' : ''}" data-k="${k}" style="--c:var(--${c})" aria-label="رنگ قلم"></button>`).join('')}</div>
        <div class="tools">
          <button class="tool fa-show">▶ نشانم بده</button>
          <button class="tool fa-undo">↶ یکی عقب</button>
          <button class="tool fa-clear">↺ پاک کن</button>
        </div>
      </div>
    </section>`);
    root.appendChild(s);
    window.scrollTo(0, 0);
    let cheered = false;
    const colorOf = (k) => cssVar('--' + COLS[k], '#4fe3ff');
    const pad = makePad(s.querySelector('.fa-pad-host'), {
      text: '', color: colorOf(st.pad.c || 0),
      onLift: () => {
        const r = pad.score();
        if (!r || !r.ok || cheered) return;
        cheered = true;                               // the guide is well covered: a small cheer, no lock
        Sound.good();
        pop(pad.node, 'flash');
        FX.burstAt(pad.node, { count: 14 });
      },
    });
    cleanups.push(pad.destroy);
    const showBtn = s.querySelector('.fa-show');
    showBtn.disabled = true;
    s.querySelector('.back').onclick = () => { Sound.tap(); renderHome(); };
    s.querySelectorAll('.fa-g').forEach((b) => {
      b.onclick = () => {
        const g = guides[+b.dataset.k];
        Sound.tap();
        s.querySelectorAll('.fa-g').forEach((x) => x.classList.toggle('on', x === b));
        cheered = false;
        pad.setText(g.t, g.from);
        showBtn.disabled = !g.t;
      };
    });
    s.querySelectorAll('.fa-col').forEach((b) => {
      b.onclick = () => {
        Sound.tap();
        st.pad.c = +b.dataset.k;
        save();
        s.querySelectorAll('.fa-col').forEach((x) => x.classList.toggle('on', x === b));
        pad.setColor(colorOf(st.pad.c));
      };
    });
    showBtn.onclick = () => { Sound.tap(); pad.show(); };
    s.querySelector('.fa-undo').onclick = () => { Sound.tap(); pad.undo(); };
    s.querySelector('.fa-clear').onclick = () => { Sound.tap(); cheered = false; pad.clear(); };
  }

  // One short line for the home-screen tile. Reads storage only.
  function stats() {
    try {
      const s = store.get(pkey('farsi'), null);
      if (!s || !LS.length) return { sub: '' };
      const done = s.done || {};
      const i = LS.findIndex((L) => !done[L.id]);
      if (i < 0) return { sub: 'همه‌ی ' + fa(LS.length) + ' درس تمام شد' };
      return { sub: 'درس ' + fa(i + 1) + ' از ' + fa(LS.length) };
    } catch (e) { return { sub: '' }; }
  }

  App.games.farsi = {
    mount, unmount, stats,
    // for the test scripts
    _t: {
      G, RULE, S, buildLesson, buildReview, buildNumbers, scoreInk, strokePlan, thin, parts, grow,
      ui: { home: renderHome, lesson: startLesson, review: startReview, free: renderFree, state: () => P, pad: () => lastPad, show: (i) => { P.i = i; showStep(); } },
    },
  };
})();
