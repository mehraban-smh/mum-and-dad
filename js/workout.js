/* تمرین با ریتم — the screen a routine runs on.
 * Cue tiles ride down a neon lane and reach the line exactly on the beat; Mike does
 * the move in time with them; the music builds from level to level. Everything
 * (tiles, Mike, lights, sound) reads one beat clock, the one in beat.js. */
(function () {
  'use strict';
  const { el, fa, sp, store, Sound, FX, toast, pkey, mascot, rand } = App.util;
  const M = window.Moves, Beat = window.Beat;

  // ── What is called out for each exercise ───────────────────
  // One name per frame of the exercise (see moves.js): the tile shown when Mike moves
  // into that frame's pose. '' is a move with no tile (the way back); '~' is a frame he
  // only passes through. A single word instead of a list is a pose that is simply held.
  const LR = ['', 'راست', '', 'چپ'], RL = ['', 'چپ', '', 'راست'], UP = ['پایین', 'بالا'], DOWN = ['بالا', 'پایین'];
  const CALL = {
    breathe: ['بازدم', 'دم'], breatheUp: ['بازدم', 'دم'],
    neckTilt: RL, neckTurn: RL, sideReach: RL, sideBend: RL,
    shrug: ['رها', 'بالا'], kneeExt: LR, ankle: ['', 'پنجه', '', 'پاشنه'], sitMarch: LR, march: LR, marchFree: LR,
    hamstring: ['برگرد', 'بکش'], calf: ['شل کن', 'بکش'], shoulder: ['شل کن', 'بکش'], kneeHug: ['شل کن', 'بکش'],
    heelRaise: UP, calfRaise: UP, sideLeg: UP, bridge: UP, superman: UP, crunch: UP, cobra: UP,
    backLeg: ['برگرد', 'عقب'], oneLeg: ['پایین', 'پا بالا'],
    squat: DOWN, fullSquat: DOWN, sumoSquat: DOWN, inclinePush: DOWN, kneePush: DOWN, pushUp: DOWN, chairDip: DOWN,
    sitStand: ['بشین', '~', 'پاشو', '~'], legRaise: ['پایین', '~', 'بالا', '~'],
    armCircles: ['بچرخ', '~', '~', '~'], foldStand: ['بالا', 'خم شو'], seatedFold: ['برگرد', 'خم شو'], childPose: ['برگرد', 'خم شو'],
    wallPush: ['عقب', 'جلو'], lunge: LR, sideLunge: LR, birdDog: LR, standCrunch: LR, stepJack: LR,
    sideStep: ['', '~', 'راست', '~', '', '~', 'چپ', '~'], jack: ['بسته', '~', 'باز', '~'],
    climber: ['راست', 'چپ'], highKnees: ['زانو', 'زانو'], buttKick: ['پاشنه', 'پاشنه'], punches: ['مشت', 'مشت'],
    wallSit: 'بمون', plank: 'نگه‌دار',
  };
  const BOTH = { climber: 1, highKnees: 1, buttKick: 1, punches: 1 };           // both frames are the work
  // These may end on a held pose («نگه‌دار») in the harder routines.
  const FIN = { squat: 1, fullSquat: 1, sumoSquat: 1, bridge: 1, heelRaise: 1, calfRaise: 1, superman: 1, crunch: 1, sideLeg: 1, backLeg: 1, wallPush: 1 };

  // Levels of a routine: 0 warming up · 1-4 · 5 the last, hardest move · 6 cooling down
  const LV_NAME = ['گرم کردن', 'مرحله ۱', 'مرحله ۲', 'مرحله ۳', 'مرحله ۴', 'غولِ آخر', 'سرد کردن'];
  const LV_COL = ['#4fe3ff', '#3fe08a', '#ffd93b', '#ff8a3d', '#ff4fd8', '#ff4d6a', '#9a6bff'];
  const HYPE = ['عالی!', 'دمت گرم!', 'همینه!', 'ترکوندی!', 'ایول!', 'کم نیار!', 'آفرین!'];
  const INK = '#160a33';
  const ROLE = {
    a: { fill: '#ff4fd8', top: '#ff9be9', edge: '#b81f98' },
    b: { fill: '#35d6f5', top: '#9af1ff', edge: '#1593b3' },
    hold: { fill: '#ffd93b', top: '#fff0a0', edge: '#c4860a' },
    swap: { fill: '#b6ff3a', top: '#e0ffa0', edge: '#6aa80f', ink: INK },
    count: { fill: '#efeaff', top: '#ffffff', edge: '#8f84c9', ink: INK },
    rest: { fill: '#5b49d6', top: '#8a79f5', edge: '#3525a0' },
  };
  const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const blend = (a, b, u) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * u)).join(',')})`;
  const ease = (u) => u * u * (3 - 2 * u);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // ── From an exercise to beats ──────────────────────────────
  // One round of an exercise, as steps that each start on a beat: how long the step
  // lasts (T), how much of that is the movement (M), and which pose it ends in.
  function cycleOf(ex, spb) {
    const B = spb * 1000, lab = CALL[ex.id] || [], n = ex.poses.length, steps = [];
    let path = [];
    for (let j = 1; j <= n; j++) {
      const i = j % n, l = lab[i] || '';
      path.push(i);
      if (l === '~' && j < n) continue;
      const moveMs = path.reduce((s, k) => s + (ex.poses[k].d || 600), 0), raw = (moveMs + (ex.poses[i].hold || 0)) / B;
      const T = raw < 0.6 ? 0.5 : Math.max(1, Math.round(raw));
      const Mv = T <= 1 ? T : Math.min(T, Math.max(0.5, Math.round(moveMs / B * 2) / 2));
      steps.push({ path, to: i, label: l === '~' ? '' : l, T, M: Mv, raw });
      path = [];
    }
    let total = steps.reduce((s, x) => s + x.T, 0);
    if (total > 2 && total % 2) {                   // an even number of beats, so every round starts on a strong beat
      let best = steps[0];
      steps.forEach((x) => { if (x.raw - x.T > best.raw - best.T) best = x; });
      best.T += 1; total += 1;
    }
    const named = steps.filter((x) => x.label);
    named.forEach((x, i) => { x.role = i % 2 ? 'b' : 'a'; x.work = !!BOTH[ex.id] || x.to !== 0 || named.length === 1; });
    return { steps, beats: total };
  }
  function quicken(cyc) {                           // the same round at about double speed
    const steps = cyc.steps.map((s) => { const T = Math.max(1, Math.ceil(s.T / 2)); return Object.assign({}, s, { T, M: Math.min(T, s.M) }); });
    let total = steps.reduce((s, x) => s + x.T, 0);
    if (total % 2) { steps[steps.length - 1].T += 1; total += 1; }
    return { steps, beats: total };
  }
  // One exercise for N beats. hard: 0 as drawn · 1 ends on a held pose · 2 also speeds up near the end
  function chart(ex, N, spb, hard) {
    const call = CALL[ex.id];
    if (typeof call === 'string') return { long: true, shift: 0, steps: [{ b: 0, T: N, M: 0, to: 0, path: [0], label: call, long: true, flip: false }] };
    const cyc = cycleOf(ex, spb);
    const quick = cyc.steps.every((s) => s.T <= 1);
    const fast = hard >= 2 && cyc.beats >= 4 && cyc.steps.every((s) => s.T >= 2) ? quicken(cyc) : null;
    const last = cyc.steps.filter((s) => s.work).pop();
    const fin = hard >= 1 && FIN[ex.id] && last ? (spb < 0.56 ? 8 : 4) : 0;
    const tail = fin ? Math.ceil(last.M) + fin : 0;
    const out = [];
    function span(b0, b1, flip) {
      const keep = b1 - b0 > tail + cyc.beats ? tail : 0, room = b1 - b0 - keep, groups = [];
      let used = 0;
      const slow = fast ? Math.max(cyc.beats, Math.floor(room * 0.6 / cyc.beats) * cyc.beats) : room;
      while (used + cyc.beats <= slow) { groups.push(cyc.steps); used += cyc.beats; }
      const nSlow = groups.length;
      if (fast) while (used + fast.beats <= room) { groups.push(fast.steps); used += fast.beats; }
      if (!groups.length) { groups.push(cyc.steps); used = cyc.beats; }
      let left = Math.max(0, room - used);
      const each = fast ? 0 : Math.floor(left / groups.length);       // spare beats lengthen every hold a little
      left -= each * groups.length;
      let b = b0;
      groups.forEach((g, gi) => {
        let wi = -1;
        g.forEach((s, i) => { if (s.work) wi = i; });
        g.forEach((s, i) => {
          const extra = i === wi ? each + (gi === groups.length - 1 && !keep ? left : 0) : 0;
          const st = Object.assign({}, s, { b, T: s.T + extra, flip, rep: !!s.work });
          if (fast && gi === nSlow && i === 0) st.shout = 'تندتر!';
          out.push(st);
          b += st.T;
        });
      });
      if (keep && b1 - b >= 2) out.push(Object.assign({}, last, { b, T: b1 - b, label: 'نگه‌دار', role: 'hold', fin: true, flip, rep: false, shout: 'نگه‌دار!' }));
    }
    if (ex.sides) {
      const sw = spb < 0.62 ? 4 : 2, half = Math.floor((N - sw) / 2);
      span(0, half, false);
      out.push({ b: half, T: sw, M: Math.min(1, sw), to: 0, path: [0], label: 'طرف دیگر', swap: true, flip: true, rep: false });
      span(half + sw, N, true);
    } else span(0, N, false);
    return { long: false, shift: quick ? cyc.steps[0].M : 0, steps: out };
  }

  // The whole routine: its parts, every tile, the sounds and the plan for the music.
  // o: { steps: [{ id, secs, part, round }], rest, hard, soft, calm }
  function build(o, spb) {
    const list = o.steps, mains = list.filter((s) => s.part === 'main').length, boss = o.hard >= 1 && mains >= 4;
    const q4 = (beats, min) => Math.max(min, Math.round(beats / 4) * 4);
    const secs = [], tiles = [], cues = [], plan = [], shouts = [];
    let b = 0, mi = 0, n = 0, prev = -1;
    list.forEach((s, i) => {
      const ex = M.EX[s.id], R = q4((i ? o.rest : Math.max(o.rest, 8)) / spb, 8), N = q4(s.secs / spb, 16);
      let lv = 6;
      if (o.calm) lv = 6;
      else if (s.part === 'warm') lv = 0;
      else if (s.part !== 'cool') { lv = boss && mi === mains - 1 ? 5 : 1 + Math.min(3, Math.floor(4 * mi / mains)); mi++; }
      const ch = chart(ex, N, spb, s.part === 'main' ? o.hard : 0);
      const sec = { i, ex, id: s.id, part: s.part, round: s.round, b0: b, b1: b + R, b2: b + R + N, lv, steps: ch.steps, shift: ch.shift, long: ch.long, up: lv !== prev, reps: 0, spent: 0, k: 0 };
      secs.push(sec);
      const E = o.calm ? 1 : o.soft ? [1, 1, 2, 2, 3, 3, 1][lv] : [1, 2, 3, 3, 4, 4, 1][lv];
      const drop = o.calm || lv === 6 ? null : o.soft ? (sec.up ? 'small' : null) : (sec.up ? 'big' : 'small');
      plan.push({ b: sec.b0, e: o.calm ? (i ? 1 : 0) : Math.max(0, E - 1), muffle: !o.calm && i > 0 });
      plan.push({ b: sec.b1, e: E, lift: lv === 5 ? 2 : 0, drop });

      tiles.push({ b: sec.b0, T: R - 4, label: i ? 'استراحت' : 'آماده', role: 'rest', rib: true, si: i, wait: true });
      [3, 2, 1].forEach((k) => { tiles.push({ b: sec.b1 - k, T: 0, label: fa(k), role: 'count', si: i, small: true }); cues.push({ b: sec.b1 - k, k: 'cnt' }); });
      cues.push({ b: sec.b1, k: 'go' });
      ch.steps.forEach((st) => {
        if (st.shout) shouts.push({ b: sec.b1 + st.b, t: st.shout });
        if (!st.label) return;
        const rib = !!st.long || st.T - st.M >= 2 || st.T >= 4;
        tiles.push({ b: sec.b1 + st.b, T: rib ? st.T : 0, label: st.label, role: st.swap ? 'swap' : rib ? 'hold' : st.role, rib, si: i, rep: !!st.rep, swap: !!st.swap, flip: !!st.flip });
        cues.push(rib && st.T <= 8 ? { b: sec.b1 + st.b, k: 'hold', d: st.T } : { b: sec.b1 + st.b, k: 'tap', n: n++ });
      });
      cues.push({ b: sec.b2, k: i === list.length - 1 ? 'win' : 'done' });
      sec.total = ch.steps.filter((st) => st.label && st.rep).length;

      if (!o.calm) {
        if (i === 0) shouts.push({ b: sec.b1, t: 'برو!', big: true, lv });
        else if (sec.up) shouts.push({ b: sec.b1, t: LV_NAME[lv] + (lv === 5 ? '!' : ''), big: true, lv });
        if (ch.long && N >= 24) { shouts.push({ b: sec.b1 + N / 2, t: 'نصفش رفت!' }); shouts.push({ b: sec.b2 - 8, t: 'چیزی نمونده!' }); }
        if (i === list.length - 1) shouts.push({ b: sec.b2, t: 'تمام!', big: true, lv });
        else if (i === Math.floor((list.length - 1) / 2)) shouts.push({ b: sec.b2, t: 'نصف راه رفت!' });
        else if (!o.soft || i % 2) shouts.push({ b: sec.b2, t: HYPE[(i * 3 + list.length) % HYPE.length] });
      }
      prev = lv;
      b = sec.b2;
    });
    shouts.sort((x, y) => x.b - y.b);
    cues.sort((x, y) => x.b - y.b);
    return { secs, tiles, cues, plan, shouts, total: b, ahead: clamp(Math.round(2.9 / spb), 4, 8) };
  }

  // Where Mike is, x beats into a move.
  function poseOf(sec, x, ms) {
    const ex = sec.ex, st = sec.steps;
    if (sec.long) { sec.flipNow = false; return M.poseAt(ex, ms); }
    x += sec.shift;
    let k = Math.min(sec.k || 0, st.length - 1);
    while (k > 0 && st[k].b > x) k--;
    while (k < st.length - 1 && st[k + 1].b <= x) k++;
    sec.k = k;
    const s = st[k], from = k ? ex.poses[st[k - 1].to] : ex.poses[0], t = x - s.b;
    sec.flipNow = !!s.flip && t >= 0;
    if (t <= 0) return from;
    if (t >= s.M) return ex.poses[s.to];
    const many = s.path.length > 1, ds = s.path.map((i) => ex.poses[i].d || 600), sum = ds.reduce((a, d) => a + d, 0);
    let u = (many ? ease(t / s.M) : t / s.M) * sum, a = from;
    for (let j = 0; j < s.path.length; j++) {
      const p = ex.poses[s.path[j]];
      if (u <= ds[j] || j === s.path.length - 1) { const w = Math.min(1, u / ds[j]); return M.mix(a, p, many ? w : ease(w)); }
      u -= ds[j]; a = p;
    }
    return ex.poses[s.to];
  }

  // ── The stage: sky, sun, lane, tiles, sparks ───────────────
  function Stage(cv) {
    const c = cv.getContext('2d');
    const G = {}, th = [79, 227, 255], parts = [], rings = [], stars = [];
    let W = 0, H = 0, dpr = 1, sprites = {}, glows = {}, lite = false, flash = 0, lanePulse = 0, sparkAt = 0;
    for (let i = 0; i < 30; i++) stars.push([Math.random(), Math.random(), 0.6 + Math.random() * 1.2, Math.random() * 6.3]);
    const KP = 4.6;                                 // how strongly things shrink with distance
    const scaleAt = (u) => 1 / (1 + KP * Math.max(-0.12, u));
    const yAt = (s) => G.van + (G.hit - G.van) * s;

    function size(g, light) {
      lite = !!light;
      dpr = Math.min(lite ? 1.25 : 2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(G, g);
      G.cx = W / 2;
      G.van = G.laneTop - (G.hit - G.laneTop) * 0.22;        // the point the lane runs away to (hidden behind the stage)
      G.half = W * 0.43;                                      // half the lane's width at the line
      G.tw = Math.min(W * 0.6, 250); G.th = G.tw * 0.4;
      sprites = {}; glows = {};
    }
    function sprite(text, role, small) {
      const key = role + '|' + text + (small ? '|s' : '');
      if (sprites[key]) return sprites[key];
      const w = G.tw * (small ? 0.5 : 1), h = G.th, pad = 8, col = ROLE[role] || ROLE.a;
      const s = document.createElement('canvas'), x = s.getContext('2d'), k = dpr;
      s.width = Math.ceil((w + pad * 2) * k); s.height = Math.ceil((h + pad * 2 + 8) * k);
      x.scale(k, k); x.translate(pad, pad);
      const r = h * 0.3, pw = h * 0.24, ph = h * 0.16, bh = h - ph;
      const shape = () => {
        x.beginPath();
        x.moveTo(r, 0); x.lineTo(w - r, 0); x.quadraticCurveTo(w, 0, w, r); x.lineTo(w, bh - r); x.quadraticCurveTo(w, bh, w - r, bh);
        x.lineTo(w / 2 + pw, bh); x.lineTo(w / 2, bh + ph); x.lineTo(w / 2 - pw, bh);
        x.lineTo(r, bh); x.quadraticCurveTo(0, bh, 0, bh - r); x.lineTo(0, r); x.quadraticCurveTo(0, 0, r, 0);
        x.closePath();
      };
      x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = INK;
      x.save(); x.translate(0, 6); shape(); x.stroke(); x.fillStyle = col.edge; x.fill(); x.restore();     // the chunky underside
      shape(); x.stroke();
      const g = x.createLinearGradient(0, 0, 0, bh);
      g.addColorStop(0, col.top); g.addColorStop(1, col.fill);
      x.fillStyle = g; x.fill();
      x.globalAlpha = 0.3; x.fillStyle = '#fff';
      x.beginPath(); x.ellipse(w / 2, bh * 0.2, w * 0.4, bh * 0.1, 0, 0, 6.3); x.fill();
      x.globalAlpha = 1;
      let px = bh * 0.7;
      const font = () => { x.font = `400 ${px}px Lalezar, Vazirmatn, sans-serif`; };
      font();
      while (x.measureText(text).width > w * 0.84 && px > 10) { px -= 2; font(); }
      const m = x.measureText(text), up = m.actualBoundingBoxAscent || px * 0.7, dn = m.actualBoundingBoxDescent || px * 0.2;
      const ty = bh / 2 + (up - dn) / 2;
      x.textAlign = 'center';
      if (!col.ink) { x.lineWidth = Math.max(4, px * 0.2); x.strokeText(text, w / 2, ty); }
      x.fillStyle = col.ink || '#fff'; x.fillText(text, w / 2, ty);
      return (sprites[key] = { cv: s, w: w + pad * 2, h: h + pad * 2 + 8, ax: pad + w / 2, ay: pad + h });
    }
    function glow(hex) {                            // a soft pool of light, drawn once per colour
      if (glows[hex]) return glows[hex];
      const s = document.createElement('canvas'), x = s.getContext('2d');
      s.width = s.height = 128;
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64), q = rgb(hex).join(',');
      g.addColorStop(0, `rgba(${q},0.9)`); g.addColorStop(0.4, `rgba(${q},0.35)`); g.addColorStop(1, `rgba(${q},0)`);
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      return (glows[hex] = s);
    }
    function burst(x, y, hex, n, power) {
      n = lite ? Math.ceil(n / 2) : n;
      for (let i = 0; i < n && parts.length < 110; i++) {
        const a = -Math.PI * Math.random(), sp2 = (power || 260) * (0.3 + Math.random());
        parts.push({ x, y, vx: Math.cos(a) * sp2, vy: Math.sin(a) * sp2 * 0.9, g: 620, life: 0, max: 0.45 + Math.random() * 0.5, col: i % 3 ? hex : '#fff', s: 2.5 + Math.random() * 4, rot: Math.random() * 6.3 });
      }
    }
    function line(x1, y1, x2, y2, col, w) {         // a neon tube: a soft wide line under a bright thin one
      c.strokeStyle = col; c.lineCap = 'round';
      c.globalAlpha = 0.16; c.lineWidth = w * 4; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.globalAlpha = 0.4; c.lineWidth = w * 2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.globalAlpha = 1; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }
    const tileHex = (role) => (ROLE[role] || ROLE.a).fill;

    // v: { rgb, paused, calm, energy, ahead, tiles, from, spb }
    function draw(b, dt, v) {
      const g = G, cx = g.cx, L = v.ahead;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = 0; i < 3; i++) th[i] += (v.rgb[i] - th[i]) * Math.min(1, dt * 4);
      const tc = (a) => `rgba(${th[0] | 0},${th[1] | 0},${th[2] | 0},${a})`;
      const ph = ((b % 1) + 1) % 1, kick = v.paused ? 0 : Math.exp(-ph * 4.5) * (v.calm ? 0.4 : 1);
      const amp = v.calm ? 0.25 : 0.35 + v.energy * 0.16;

      // sky
      let gr = c.createLinearGradient(0, 0, 0, g.floor);
      gr.addColorStop(0, '#060316'); gr.addColorStop(0.5, blend([17, 10, 46], th, 0.14)); gr.addColorStop(1, blend([26, 14, 66], th, 0.46 + kick * 0.06));
      c.fillStyle = gr; c.fillRect(0, 0, W, g.floor + 2);
      c.fillStyle = '#fff';
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        c.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(b * 0.5 + s[3]));
        c.fillRect(s[0] * W, g.top + s[1] * (g.floor - g.top) * 0.7, s[2], s[2]);
      }
      c.globalAlpha = 1;
      // the bars that jump with the music, left and right of the sun
      const bw = W * 0.04, n = 7;
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < n; i++) {
          const val = 0.14 + amp * (0.25 + 0.75 * Math.abs(Math.sin(b * Math.PI * (0.5 + (i % 3) * 0.5) + i * 1.9 + side))) * (0.45 + 0.55 * kick);
          const hgt = Math.min(1, val) * g.figH * 0.62, x = cx + side * (W * 0.5 - (i + 0.35) * bw * 1.42) - bw / 2;
          c.fillStyle = tc(0.3); c.fillRect(x, g.floor - hgt, bw, hgt);
          c.fillStyle = tc(0.95); c.fillRect(x, g.floor - hgt, bw, 3);
        }
      }
      // the sun behind Mike: bright, so his dark outline reads clearly
      const sr = g.sunR * (1 + 0.035 * kick), sy = g.floor - g.figH * 0.5;
      gr = c.createRadialGradient(cx, sy, 0, cx, sy, sr);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.42, blend(th, [255, 255, 255], 0.62)); gr.addColorStop(0.72, tc(0.62)); gr.addColorStop(1, tc(0));
      c.fillStyle = gr; c.beginPath(); c.arc(cx, sy, sr, 0, 6.3); c.fill();

      // the ground and the lane
      gr = c.createLinearGradient(0, g.floor, 0, H);
      gr.addColorStop(0, blend([13, 8, 38], th, 0.1)); gr.addColorStop(1, '#170f44');
      c.fillStyle = gr; c.fillRect(0, g.floor, W, H - g.floor);
      const halfAt = (y) => g.half * (y - g.van) / (g.hit - g.van);
      const xl = (y) => cx - halfAt(y), xr = (y) => cx + halfAt(y);
      c.beginPath(); c.moveTo(xl(g.laneTop), g.laneTop); c.lineTo(xr(g.laneTop), g.laneTop); c.lineTo(xr(H), H); c.lineTo(xl(H), H); c.closePath();
      gr = c.createLinearGradient(0, g.laneTop, 0, H);
      gr.addColorStop(0, tc(0.05)); gr.addColorStop(1, tc(0.16 + lanePulse * 0.1));
      c.fillStyle = gr; c.fill();
      c.save(); c.clip();
      const first = Math.ceil(b - 1.2);              // one line across the lane for every beat, rushing towards us
      for (let k = first; k <= b + L; k++) {
        const s = scaleAt((k - b) / L), y = yAt(s);
        if (y > H + 4 || y < g.laneTop) continue;
        c.globalAlpha = Math.min(1, s * 1.5) * (k % 4 === 0 ? 0.42 : 0.16);
        c.fillStyle = '#fff'; c.fillRect(0, y - s * 1.2, W, Math.max(1, s * 2.4));
      }
      c.restore(); c.globalAlpha = 1;
      line(xl(g.laneTop), g.laneTop, xl(H), H, '#ff4fd8', 3 + lanePulse * 2);
      line(xr(g.laneTop), g.laneTop, xr(H), H, '#4fe3ff', 3 + lanePulse * 2);
      // the floor line and the disc Mike stands on
      line(0, g.floor, W, g.floor, tc(1), 2.5);
      c.fillStyle = '#0a061f'; c.beginPath(); c.ellipse(cx, g.floor + 3, g.figW * 0.58, 11, 0, 0, 6.3); c.fill();
      c.strokeStyle = tc(1); c.lineWidth = 3; c.stroke();
      c.globalAlpha = 0.3; c.lineWidth = 9; c.stroke(); c.globalAlpha = 1;

      // the line the tiles land on, and the empty slot waiting for them
      const hl = halfAt(g.hit);
      c.globalAlpha = 0.5 + 0.5 * kick;
      c.drawImage(glow('#ffffff'), cx - hl, g.hit - 26, hl * 2, 52);
      c.globalAlpha = 1;
      c.strokeStyle = '#fff'; c.lineWidth = 3 + kick * 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(cx - hl + 6, g.hit); c.lineTo(cx + hl - 6, g.hit); c.stroke();

      // tiles, the farthest first
      const tl = v.tiles;
      let end = v.from;
      while (end < tl.length && tl[end].b - b <= L) end++;
      for (let i = end - 1; i >= v.from; i--) {
        const t = tl[i], tau = t.b - b, hex = tileHex(t.role);
        if (tau > L || t.wait) continue;                 // (a rest is counted down on the card, not on the lane)
        const held = t.rib && tau <= 0 && tau + t.T > 0;
        if (t.rib && tau + t.T > 0) {                // the ribbon behind a held pose: as long as the hold itself
          const s0 = held ? 1 : scaleAt(tau / L), s1 = scaleAt(Math.min(L, tau + t.T) / L);
          const y0 = yAt(s0), y1 = yAt(s1), w0 = g.tw * 0.36 * s0, w1 = g.tw * 0.36 * s1;
          c.beginPath(); c.moveTo(cx - w0, y0); c.lineTo(cx + w0, y0); c.lineTo(cx + w1, y1); c.lineTo(cx - w1, y1); c.closePath();
          c.globalAlpha = t.wait ? 0.3 : held ? 0.62 + 0.2 * Math.sin(b * Math.PI * 4) : 0.5;
          c.fillStyle = hex; c.fill();
          c.globalAlpha = t.wait ? 0.5 : 0.95; c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, 2.5 * s0); c.stroke();
          c.globalAlpha = 1;
        }
        if (tau > 0) {
          const u = tau / L, s = scaleAt(u), y = yAt(s);
          const label = t.label, spx = sprite(label, t.role, t.small);
          c.globalAlpha = clamp((1 - u) * 6, 0, 1) * (t.wait ? 0.75 : 1);
          if (!lite && s > 0.45 && !t.wait) { c.globalAlpha *= 0.55; c.drawImage(glow(hex), cx - g.tw * 0.8 * s, y - g.th * 1.1 * s, g.tw * 1.6 * s, g.th * 1.5 * s); c.globalAlpha /= 0.55; }
          c.drawImage(spx.cv, cx - spx.ax * s, y - spx.ay * s, spx.w * s, spx.h * s);
          c.globalAlpha = 1;
        } else if (held) {                           // sitting on the line, counting down
          const leftB = tau + t.T, num = t.T > 12 || t.wait ? Math.ceil(leftB * v.spb) : Math.ceil(leftB);
          const spx = sprite(t.label + ' ' + fa(num), t.role), s = 1 + (t.wait ? 0 : 0.05 * kick);
          if (!t.wait) { c.globalAlpha = 0.75; c.drawImage(glow(hex), cx - g.tw * 0.9, g.hit - g.th * 1.3, g.tw * 1.8, g.th * 1.9); }
          c.globalAlpha = t.wait ? 0.85 : 1;
          c.drawImage(spx.cv, cx - spx.ax * s, g.hit - spx.ay * s, spx.w * s, spx.h * s);
          c.globalAlpha = 1;
          if (!t.wait && !v.paused && (sparkAt += dt) > (lite ? 0.09 : 0.04)) { sparkAt = 0; burst(cx + (Math.random() - 0.5) * g.tw * 0.7, g.hit - g.th * 0.3, hex, 2, 300); }
        } else if (tau > -0.45 && !t.rib) {          // just landed: it swells and fades
          const p = -tau / 0.45, spx = sprite(t.label, t.role, t.small), s = 1 + p * 0.45;
          c.globalAlpha = (1 - p) * (1 - p);
          c.drawImage(spx.cv, cx - spx.ax * s, g.hit - spx.ay * s + p * 6, spx.w * s, spx.h * s);
          c.globalAlpha = 1;
        }
      }

      // rings and sparks
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life += dt;
        const p = r.life / 0.42;
        if (p >= 1) { rings.splice(i, 1); continue; }
        c.globalAlpha = (1 - p) * 0.9; c.strokeStyle = r.col; c.lineWidth = 5 * (1 - p) + 1;
        c.beginPath();
        if (r.floor) c.ellipse(cx, g.floor + 3, g.figW * (0.58 + p * 0.34), 11 + p * 16, 0, 0, 6.3);     // the disc under Mike answers too
        else c.ellipse(cx, g.hit - g.th * 0.3, g.tw * (0.5 + p * 0.55), g.th * (0.55 + p * 0.6), 0, 0, 6.3);
        c.stroke();
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        if (p.life >= p.max) { parts.splice(i, 1); continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        c.globalAlpha = clamp((1 - p.life / p.max) * 2, 0, 1);
        c.fillStyle = p.col;
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot + p.life * 9); c.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); c.restore();
      }
      c.globalAlpha = 1;
      if (flash > 0.01) { c.globalAlpha = flash * 0.42; c.fillStyle = tc(1); c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      flash *= Math.pow(0.004, dt);
      lanePulse *= Math.pow(0.01, dt);
    }
    return {
      size, draw, G,
      hit(role, strong) {
        const hex = tileHex(role);
        lanePulse = 1;
        rings.push({ life: 0, col: hex });
        rings.push({ life: 0, col: hex, floor: true });
        burst(G.cx, G.hit - G.th * 0.4, hex, strong ? 22 : 12, strong ? 380 : 260);
      },
      flash(v) { flash = Math.max(flash, v == null ? 1 : v); },
      confetti() { for (let i = 0; i < 5; i++) burst(W * (0.15 + 0.175 * i), G.floor, LV_COL[(i + 1) % LV_COL.length], 16, 520); },
      clearSprites() { sprites = {}; },
    };
  }

  // ── The player ─────────────────────────────────────────────
  const IC = {
    x: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    note: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M9 4.5v10.2a3.6 3.6 0 1 0 2.4 3.4V8.6l6-1.5v5.6a3.6 3.6 0 1 0 2.4 3.4V2z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><rect x="4" y="5" width="3.4" height="14" rx="1.4"/><path d="M20 5.8v12.4a1 1 0 0 1-1.6.8L9.6 12.8a1 1 0 0 1 0-1.6L18.4 5a1 1 0 0 1 1.6.8z"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><rect x="16.6" y="5" width="3.4" height="14" rx="1.4"/><path d="M4 5.8v12.4a1 1 0 0 0 1.6.8l8.8-6.2a1 1 0 0 0 0-1.6L5.6 5A1 1 0 0 0 4 5.8z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.8"/><rect x="14" y="4" width="5" height="16" rx="1.8"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M7 4.6v14.8a1 1 0 0 0 1.5.9l12-7.4a1 1 0 0 0 0-1.8l-12-7.4A1 1 0 0 0 7 4.6z"/></svg>',
  };
  const SPEEDS = [0.8, 0.88, 0.94, 1, 1.06, 1.12, 1.2];
  let live = null;                                  // the routine on screen now, if any

  // o: { root, key, title, steps, rest, bpm, style, hard, onDone(result), onQuit(result) }
  // result: { done, skipped, secs, reps, feel }
  function play(o) {
    stop();
    const calm = o.style === 'night', soft = calm || o.style === 'chill';
    const spb0 = 60 / o.bpm;
    const song = build({ steps: o.steps, rest: o.rest, hard: o.hard || 0, soft, calm }, spb0);
    const speeds = store.get(pkey('fit-speed'), {}) || {};
    let speed = SPEEDS.indexOf(speeds[o.key]) >= 0 ? speeds[o.key] : 1;
    const P = live = {
      song, si: -1, ti: 0, from: 0, hi: 0, phase: '', paused: false, ended: false, reps: 0, secs: 0, raf: 0, last: performance.now(),
      wake: null, fig: null, frames: 0, slow: 0, lite: false, flip: false, shake: 0, blinkAt: Math.random() * 3000,
      hitAt: -99, holdTo: -99, heat: 0.5,
    };
    const root = o.root;
    root.innerHTML = '';
    const scr = el(`<section class="screen wk${calm ? ' calm' : ''}">
      <canvas class="wk-cv"></canvas>
      <div class="wk-fig"></div>
      <div class="wk-hud">
        <div class="wk-bar">
          <button class="wk-ib wk-x" aria-label="مکث و بستن">${IC.x}</button>
          <div class="wk-plate"><b></b><small></small></div>
          <button class="wk-ib wk-note" aria-label="آهنگ">${IC.note}</button>
        </div>
        <div class="wk-segs">${song.secs.map((s) => `<i style="flex:${s.b2 - s.b1};--c:${LV_COL[s.lv]}"><u></u></i>`).join('')}</div>
      </div>
      <div class="wk-lv"></div>
      <div class="wk-mus"></div>
      <div class="wk-reps"><b>۰</b><small>تکرار</small></div>
      <div class="wk-card"><i></i><small></small><b></b><p></p><em></em></div>
      <div class="wk-shout"></div>
      <div class="wk-pal">${mascot('cheer', 'happy')}</div>
      <div class="wk-ctrl">
        <button class="wk-sp slower" aria-label="آرام‌تر"><b>🐢</b><small>آرام‌تر</small></button>
        <button class="wk-cb prev" aria-label="قبلی">${IC.prev}</button>
        <button class="wk-cb main" aria-label="مکث">${IC.pause}</button>
        <button class="wk-cb next" aria-label="بعدی">${IC.next}</button>
        <button class="wk-sp faster" aria-label="تندتر"><b>🐇</b><small>تندتر</small></button>
      </div>
      <div class="wk-pause" hidden>
        <div class="wk-sheet">
          <h2>مکث</h2>
          <p class="wk-where"></p>
          <button class="btn primary go">${IC.play} ادامه</button>
          <button class="btn ghost again">از اولِ همین حرکت</button>
          <button class="btn ghost quit">پایان تمرین</button>
        </div>
      </div>
      <div class="wk-end" hidden>
        <div class="wk-sheet">
          <h2>تمام شد!</h2>
          <p>${sp('چطور بود؟', 'چطور بود؟')}</p>
          <div class="wk-feel">
            <button data-f="easy"><b>😎</b><span>آسون بود</span></button>
            <button data-f="ok"><b>💪</b><span>خوب بود</span></button>
            <button data-f="hard"><b>🥵</b><span>نفسم برید</span></button>
          </div>
        </div>
      </div>
    </section>`);
    root.appendChild(scr);
    window.scrollTo(0, 0);
    const q = (s) => scr.querySelector(s);
    const cv = q('.wk-cv'), figBox = q('.wk-fig'), card = q('.wk-card'), shoutEl = q('.wk-shout'), pal = q('.wk-pal');
    const stage = Stage(cv);
    P.scr = scr; P.stage = stage;
    const segs = Array.from(scr.querySelectorAll('.wk-segs u'));

    function layout() {
      const box = scr.getBoundingClientRect(), top = q('.wk-hud').getBoundingClientRect().bottom - box.top;
      const ctrl = q('.wk-ctrl').getBoundingClientRect().top - box.top, H = box.height, W = box.width;
      const hit = ctrl - Math.max(14, H * 0.02);
      const floor = Math.round(top + (hit - top) * clamp(0.5 + (H - 640) / 2400, 0.5, 0.58));     // a tall phone gives Mike more room
      const figH = Math.min(floor - top - 6, W * 0.94), figW = figH * 170 / 198;
      stage.size({ top, hit, floor, laneTop: floor + 12, figH, figW, sunR: figH * 0.6 }, P.lite);
      figBox.style.cssText = `left:${(W - figW) / 2}px;top:${floor - figH * 0.972}px;width:${figW}px;height:${figH}px`;
      card.style.top = (floor + 16) + 'px';
      card.style.maxHeight = Math.max(90, hit - floor - 24) + 'px';
      shoutEl.style.top = (floor + (hit - floor) * 0.36) + 'px';
      q('.wk-lv').style.top = q('.wk-reps').style.top = (top + 8) + 'px';
      q('.wk-mus').style.top = (top + 14 + q('.wk-lv').offsetHeight) + 'px';
    }
    const onSize = () => { if (live === P) layout(); };
    window.addEventListener('resize', onSize);
    // the top bar grows a little when the display font arrives or a long name wraps
    const watch = window.ResizeObserver ? new ResizeObserver(onSize) : null;
    if (watch) watch.observe(q('.wk-hud'));

    async function awake(on) {
      try {
        if (on) { if (!P.wake && navigator.wakeLock) { P.wake = await navigator.wakeLock.request('screen'); P.wake.addEventListener('release', () => { P.wake = null; }); } }
        else if (P.wake) { const w = P.wake; P.wake = null; await w.release(); }
      } catch (e) { P.wake = null; }
    }

    function shout(t, big, lv) {
      shoutEl.innerHTML = `<b>${t}</b>`;
      shoutEl.className = 'wk-shout';
      void shoutEl.offsetWidth;
      shoutEl.className = 'wk-shout on' + (big ? ' big' : '');
      shoutEl.style.setProperty('--c', lv != null ? LV_COL[lv] : '#ffd93b');
      if (big && !calm) {
        stage.flash(lv === 5 ? 1 : 0.7);
        stage.confetti();
        P.shake = lv === 5 ? 0.5 : 0.28;
        pal.className = 'wk-pal';
        void pal.offsetWidth;
        pal.className = 'wk-pal on';
      }
    }
    function hud() {
      const sec = song.secs[P.si], ex = sec.ex, n = song.secs.length;
      scr.style.setProperty('--lv', LV_COL[sec.lv]);
      q('.wk-plate b').textContent = ex.name;
      q('.wk-plate').classList.toggle('long', ex.name.length > 15);
      q('.wk-plate small').textContent = `حرکت ${fa(sec.i + 1)} از ${fa(n)}` + (sec.part === 'main' && sec.round && o.rounds > 1 ? ` · دور ${fa(sec.round)}` : '');
      q('.wk-lv').textContent = calm ? 'آرام' : LV_NAME[sec.lv];
      q('.wk-reps b').textContent = fa(sec.reps);
      q('.wk-reps small').textContent = sec.total ? `از ${fa(sec.total)} تکرار` : '';
      q('.wk-reps').classList.toggle('none', !sec.total);
      scr.classList.toggle('boss', sec.lv === 5);
      card.querySelector('small').textContent = sec.i ? 'حرکتِ بعدی' : 'شروع با';
      card.querySelector('b').textContent = ex.name;
      card.querySelector('p').textContent = ex.text;
      // the muscles this move works: lit on Mike, and named
      const mus = ex.mus.names, musEl = q('.wk-mus');
      P.cool = calm || sec.part === 'cool';
      musEl.innerHTML = mus.map((t) => `<i>${t}</i>`).join('');
      musEl.classList.toggle('cool', P.cool);
      card.querySelector('em').textContent = mus.length ? 'عضله‌ها: ' + mus.join(' · ') : '';
      card.classList.toggle('cool', P.cool);
      segs.forEach((u, i) => { u.style.width = i < P.si ? '100%' : '0%'; });
    }
    function enter(si) {
      P.si = si;
      const sec = song.secs[si];
      sec.k = 0;
      P.fig = M.puppet(figBox, sec.id);
      P.flip = false;
      figBox.style.scale = sec.ex.prop === 'mat' ? '1.2' : '';      // moves on the floor are low and long: shown larger
      figBox.classList.remove('pop');
      void figBox.offsetWidth;
      figBox.classList.add('pop');
      P.phase = '';
      hud();
    }
    // Everything that happened since the last look at the clock.
    function events(b, dt) {
      while (P.si < song.secs.length - 1 && b >= song.secs[P.si].b2) { song.secs[P.si].done = !song.secs[P.si].skip; enter(P.si + 1); }
      const sec = song.secs[P.si];
      if (b >= song.total) { sec.done = !sec.skip; return finish(); }
      const phase = b < sec.b1 - 4 ? 'rest' : b < sec.b1 ? 'count' : 'move';
      if (phase !== P.phase) {
        P.phase = phase;
        scr.dataset.phase = phase;
      }
      if (phase !== 'move') {                        // seconds until the move starts
        const left = Math.max(1, Math.ceil((sec.b1 - b) * 60 / Beat.bpm));
        if (left !== P.left) { P.left = left; card.querySelector('i').textContent = fa(left); }
      }
      if (phase === 'move') { P.secs += dt; sec.spent += dt; segs[P.si].style.width = (100 * (b - sec.b1) / (sec.b2 - sec.b1)).toFixed(1) + '%'; }
      const tl = song.tiles;
      while (P.ti < tl.length && tl[P.ti].b <= b) {
        const t = tl[P.ti++];
        if (t.wait) continue;
        if (b - t.b < 0.6) stage.hit(t.role, t.rib || t.swap);       // (a tile from long ago gets no fireworks)
        if (t.role !== 'count' && !t.swap) { P.hitAt = t.b; if (t.rib) P.holdTo = t.b + t.T; }
        if (t.rep) { const s = song.secs[t.si]; s.reps++; P.reps++; const r = q('.wk-reps'); r.querySelector('b').textContent = fa(s.reps); r.classList.remove('tick'); void r.offsetWidth; r.classList.add('tick'); }
        if (t.swap && b - t.b < 0.7) shout('🔄 طرف دیگر');
      }
      while (P.from < tl.length && tl[P.from].b + (tl[P.from].T || 0) + 0.5 < b) P.from++;
      const sh = song.shouts;
      while (P.hi < sh.length && sh[P.hi].b <= b) { const s = sh[P.hi++]; if (b - s.b < 0.7) shout(s.t, s.big, s.lv); }
    }
    function mike(b, now) {
      const sec = song.secs[P.si], ex = sec.ex, x = b - sec.b1, spb = 60 / Beat.bpm;
      let pose;
      const into = -sec.shift - x;                   // beats until he starts
      if (into > 0) {                                // before the move: he shows it once, then gets ready
        const demo = M.poseAt(ex, Math.max(0, b - sec.b0) * spb0 * 1000);
        pose = into > 2 ? demo : M.mix(demo, ex.poses[0], ease(1 - into / 2));
        sec.flipNow = false;
      } else pose = poseOf(sec, x, Math.max(0, b - sec.b0) * spb0 * 1000);
      if (sec.flipNow !== P.flip) { P.flip = sec.flipNow; P.fig.flip(P.flip); }
      if (!calm && !P.paused) {                      // a small nod on every beat, so he looks like he hears the music
        const ph = ((b % 1) + 1) % 1;
        pose = Object.assign({}, pose, { h: pose.h - 2.4 * Math.exp(-ph * 5) });
      }
      // the working muscles flare as each tile lands and burn steadily through a hold
      if (!P.paused) {
        P.heat = into > 0 ? 0.5 + 0.18 * Math.sin(b * Math.PI)
          : b < P.holdTo ? 0.84 + 0.16 * Math.sin(b * Math.PI * 2)
            : 0.4 + 0.6 * Math.exp(-Math.max(0, b - P.hitAt) * 1.3);
      }
      P.fig.show(pose, (now + P.blinkAt) % 4300 < 150, P.heat, P.cool);
    }
    function view() {
      const sec = song.secs[P.si];
      return { rgb: rgb(LV_COL[sec.lv]), paused: P.paused, calm, energy: P.phase === 'move' ? Math.min(4, sec.lv === 6 ? 1 : sec.lv === 5 ? 4 : sec.lv) : 0.5, ahead: song.ahead, tiles: song.tiles, from: P.from, spb: 60 / Beat.bpm };
    }
    function tick(now) {
      if (live !== P) return;
      P.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - P.last) / 1000);
      P.last = now;
      if (document.hidden && !P.paused && !P.ended) pause();
      Beat.pump();
      const b = Beat.now();
      if (!P.paused && !P.ended) events(b, dt);
      if (live !== P) return;
      stage.draw(b, dt, view());
      mike(Math.min(b, song.total - 0.001), now);
      if (P.shake > 0.01) { P.shake *= Math.pow(0.002, dt); cv.style.transform = `translate(${(Math.random() - 0.5) * 14 * P.shake}px, ${(Math.random() - 0.5) * 14 * P.shake}px)`; }
      else if (cv.style.transform) cv.style.transform = '';
      // a phone that cannot keep up gets a lighter picture
      if (!P.lite && !P.paused && ++P.frames > 20 && P.frames <= 140) {
        if (dt > 0.045) P.slow++;
        if (P.frames === 140 && P.slow > 60) { P.lite = true; scr.classList.add('lite'); layout(); }
      }
    }

    function pause() {
      if (P.paused || P.ended) return;
      P.paused = true;
      Beat.pause();
      awake(false);
      const sec = song.secs[P.si];
      q('.wk-where').textContent = `${sec.ex.name} — حرکت ${fa(sec.i + 1)} از ${fa(song.secs.length)}`;
      q('.wk-pause').hidden = false;
      q('.wk-cb.main').innerHTML = IC.play;
    }
    function resume() {
      if (!P.paused) return;
      P.paused = false;
      q('.wk-pause').hidden = true;
      q('.wk-cb.main').innerHTML = IC.pause;
      Beat.resume();
      awake(true);
    }
    // Jump to a part of the routine. `lead`: how many beats before its first move to land.
    function jump(si, lead) {
      const sec = song.secs[si], to = Math.max(sec.b0, sec.b1 - lead);
      Beat.seek(to);
      const tl = song.tiles, sh = song.shouts;
      P.ti = 0; while (P.ti < tl.length && tl[P.ti].b < to) P.ti++;
      P.from = 0; while (P.from < tl.length && tl[P.from].b + (tl[P.from].T || 0) + 0.5 < to) P.from++;
      P.hi = 0; while (P.hi < sh.length && sh[P.hi].b < to) P.hi++;
      P.hitAt = P.holdTo = -99;
      for (let i = si; i < song.secs.length; i++) { const s = song.secs[i]; if (i > si || to <= s.b1) { s.reps = 0; } }
      enter(si);
    }
    function result() {
      const done = song.secs.filter((s) => s.done).length, skipped = song.secs.filter((s) => s.skip && !s.done).length;
      return { done, skipped, secs: P.secs, reps: P.reps };
    }
    function finish() {
      if (P.ended) return;
      P.ended = true;
      scr.dataset.phase = 'end';
      segs.forEach((u) => { u.style.width = '100%'; });
      awake(false);
      Beat.stop(2.6);
      if (!calm) { stage.confetti(); FX.confetti(1600); }
      setTimeout(() => { if (live === P) q('.wk-end').hidden = false; }, calm ? 500 : 1100);
    }

    q('.wk-cb.main').onclick = () => { Sound.tap(); if (P.paused) resume(); else pause(); };
    q('.wk-x').onclick = () => { Sound.tap(); pause(); };
    q('.wk-pause .go').onclick = () => { Sound.tap(); resume(); };
    q('.wk-pause .again').onclick = () => { Sound.tap(); jump(P.si, 4); resume(); };
    q('.wk-pause .quit').onclick = () => { Sound.tap(); const r = result(); stop(); o.onQuit(r); };
    q('.wk-cb.next').onclick = () => {
      Sound.tap();
      if (P.ended) return;
      const sec = song.secs[P.si], b = Beat.now();
      if (!sec.done) { if (b >= sec.b1 && (sec.b2 - b) * 60 / Beat.bpm <= 5) sec.done = true; else sec.skip = true; }
      if (P.si >= song.secs.length - 1) { Beat.seek(song.total); if (P.paused) resume(); return; }
      jump(P.si + 1, 999);
      if (P.paused) resume();
    };
    q('.wk-cb.prev').onclick = () => {
      Sound.tap();
      if (P.ended) return;
      const sec = song.secs[P.si], b = Beat.now();
      const back = P.si > 0 && (b - sec.b1) * 60 / Beat.bpm < 3;      // early in a move, "previous" means the move before
      const to = back ? P.si - 1 : P.si;
      song.secs[to].done = false; song.secs[to].skip = false;
      jump(to, 4);
      if (P.paused) resume();
    };
    const setSpeed = (d) => {
      const i = clamp(SPEEDS.indexOf(speed) + d, 0, SPEEDS.length - 1);
      if (SPEEDS[i] === speed) return toast(d > 0 ? 'از این تندتر نمی‌شود' : 'از این آرام‌تر نمی‌شود');
      speed = SPEEDS[i];
      const all = store.get(pkey('fit-speed'), {}) || {};
      all[o.key] = speed;
      store.set(pkey('fit-speed'), all);
      Beat.tempo(o.bpm * speed);
      toast(speed === 1 ? 'سرعت معمولی' : `سرعت ${fa(Math.round(speed * 100))}٪`, 'good');
    };
    q('.slower').onclick = () => { Sound.tap(); setSpeed(-1); };
    q('.faster').onclick = () => { Sound.tap(); setSpeed(1); };
    const noteBtn = q('.wk-note');
    const paintNote = () => noteBtn.classList.toggle('off', !Beat.music);
    noteBtn.onclick = () => { Beat.setMusic(!Beat.music); paintNote(); toast(Beat.music ? 'آهنگ روشن شد' : 'آهنگ خاموش شد'); };
    scr.querySelectorAll('.wk-feel button').forEach((btn) => {
      btn.onclick = () => {
        Sound.good();
        const f = btn.dataset.f, r = result();
        r.feel = f;
        // "easy" starts a notch faster next time, "out of breath" a notch slower
        const i = clamp(SPEEDS.indexOf(speed) + (f === 'easy' ? 1 : f === 'hard' ? -1 : 0), 0, SPEEDS.length - 1);
        const all = store.get(pkey('fit-speed'), {}) || {};
        all[o.key] = SPEEDS[i];
        store.set(pkey('fit-speed'), all);
        r.next = SPEEDS[i] > speed ? 'faster' : SPEEDS[i] < speed ? 'slower' : '';
        stop();
        o.onDone(r);
      };
    });

    P.stopAll = () => {
      cancelAnimationFrame(P.raf);
      window.removeEventListener('resize', onSize);
      if (watch) watch.disconnect();
      awake(false);
      Beat.stop();
    };
    P.t = { jump, pause, resume, finish, result, stage, layout };

    Beat.start({ bpm: o.bpm * speed, style: o.style, plan: song.plan, cues: song.cues });
    paintNote();
    awake(true);
    layout();
    enter(0);
    // The tile letters are drawn with the display font: redraw them once it has loaded.
    if (document.fonts && document.fonts.load) document.fonts.load('40px Lalezar').then(() => { if (live === P) { stage.clearSprites(); layout(); } }).catch(() => {});
    P.raf = requestAnimationFrame(tick);
  }

  function stop() {
    if (!live) return;
    const P = live;
    live = null;
    P.stopAll();
  }

  App.workout = { play, stop, get on() { return !!live; }, _t: { build, chart, cycleOf, CALL, state: () => live } };
})();
