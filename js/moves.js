/* The figure that shows each exercise — Mike — and the exercises themselves.
 * A pose is a few numbers: where the hips are, how far the body leans, and
 * where the hands and feet go. The figure is redrawn smoothly between poses,
 * so the only picture file is Mike's head (media/mike/head.webp). His body is
 * drawn here: an athlete's build with every muscle on it, and the muscles an
 * exercise works light up. */
(function () {
  'use strict';
  const D = Math.PI / 180;
  const GY = 194;                              // ankle height when standing
  const TH = 38, SH = 38, UA = 27, FA = 25, TORSO = 50;
  const HIP_Y = GY - TH - SH;
  const LINE = 1.15;                           // the dark outline around every part
  const K = {
    ink: '#15110f', skin: '#fdcda9', skinFar: '#e0a57d', neck: '#f4b88f',
    body: '#efb38b', bodyFar: '#cd8f68',           // the skin between the muscles, a shade darker than the muscles themselves
    light: '#fff1e4', groove: '#c5835c',
    shorts: '#2a2937', shortsFar: '#1b1a24', band: '#f2f0ec',
    shoe: '#2d2a29', shoeFar: '#1e1c1b', sole: '#ece7df', soleFar: '#b9b3a8',
    wood: '#dba856', woodDark: '#b98229', woodLight: '#ecc98a', mat: '#12a19a', matDark: '#0b7f7b',
  };

  // x, y: hips moved from the standing spot · t: body lean (90 = lying face down, -90 = on the back)
  // h: head tilt · look: head turn (-1..1)
  // aR/aL: arm angles [upper, elbow bend] · hR/hL: or a point the hand holds
  // lR/lL: leg angles [thigh, knee bend] · kR/kL: or a point where the ankle is
  // fR/fL: foot angle · ts (tsR/tsL): how long the thigh looks when it points at the viewer
  const DEF = { x: 0, y: 0, t: 0, h: 0, look: 0, shrug: 0, ts: 1, aR: [8, 6], aL: [8, 6], lR: [0, 0], lL: [0, 0] };

  const n1 = (v) => Math.round(v * 10) / 10;
  const n2 = (v) => Math.round(v * 100) / 100;
  const pt = (a) => n1(a[0]) + ' ' + n1(a[1]);
  const add = (o, v, k) => [o[0] + v[0] * k, o[1] + v[1] * k];
  const dirx = (deg, sign) => [sign * Math.sin(deg * D), Math.cos(deg * D)];   // 0 = down, 90 = forward/outward

  // Two-part limb reaching for a point: returns [middle joint, end].
  function reach(a, target, l1, l2, bend) {
    const dx = target[0] - a[0], dy = target[1] - a[1];
    const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.01, Math.hypot(dx, dy) || 0.01));
    const base = Math.atan2(dy, dx);
    const ang = base + bend * Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
    return [[a[0] + l1 * Math.cos(ang), a[1] + l1 * Math.sin(ang)], [a[0] + d * Math.cos(base), a[1] + d * Math.sin(base)]];
  }

  function solve(p, front) {
    const hip = [100 + p.x, HIP_Y + p.y];
    const up = [Math.sin(p.t * D), -Math.cos(p.t * D)];
    const right = [Math.cos(p.t * D), Math.sin(p.t * D)];
    const neck = add(hip, up, TORSO);
    const sc = add(hip, up, TORSO - 7 + p.shrug);
    const sw = front ? 23 : 0, hw = front ? 11 : 0;
    const S = { R: add(sc, right, sw), L: add(sc, right, -sw) };
    const H = { R: [hip[0] + hw, hip[1]], L: [hip[0] - hw, hip[1]] };
    const out = { hip, up, neck, S, H, arm: {}, leg: {}, foot: {} };
    ['R', 'L'].forEach((s) => {
      const sign = front && s === 'L' ? -1 : 1;
      if (p['h' + s]) out.arm[s] = reach(S[s], p['h' + s], UA, FA, sign);
      else {
        const a = p['a' + s];
        const e = add(S[s], dirx(a[0], sign), UA);
        out.arm[s] = [e, add(e, dirx(a[0] + a[1], sign), FA)];
      }
      const th = TH * p['ts' + s];
      if (p['k' + s]) out.leg[s] = reach(H[s], p['k' + s], th, SH, -sign);
      else {
        const l = p['l' + s];
        const k = add(H[s], dirx(l[0], sign), th);
        out.leg[s] = [k, add(k, dirx(l[0] + l[1], sign), SH)];
      }
      out.foot[s] = dirx(p['f' + s], sign);
    });
    return out;
  }

  // ── Drawing ────────────────────────────────────────────────
  const seg = (pts, w, col) =>
    `<path d="M${pts.map(pt).join('L')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const bar = (x1, y1, x2, y2, w, col) => seg([[x1, y1], [x2, y2]], w, col);
  // A filled shape with the dark outline around it.
  const inked = (d, col) =>
    `<path d="${d}" fill="${K.ink}" stroke="${K.ink}" stroke-width="${2 * LINE}" stroke-linejoin="round"/><path d="${d}" fill="${col}"/>`;
  const circ = (c, r) => `M${n1(c[0] - r)} ${n1(c[1])}a${n2(r)} ${n2(r)} 0 1 0 ${n1(2 * r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n1(-2 * r)} 0Z`;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  // A smooth line from the point the pen is on (p[0]) through the rest of p.
  function flow(p) {
    if (p.length === 2) return 'L' + pt(p[1]);
    let o = '';
    for (let i = 1; i < p.length - 1; i++) o += 'Q' + pt(p[i]) + ' ' + pt(i === p.length - 2 ? p[i + 1] : mid(p[i], p[i + 1]));
    return o;
  }
  // A closed smooth shape around the points.
  function blob(p) {
    const n = p.length;
    let o = 'M' + pt(mid(p[n - 1], p[0]));
    for (let i = 0; i < n; i++) o += 'Q' + pt(p[i]) + ' ' + pt(mid(p[i], p[(i + 1) % n]));
    return o + 'Z';
  }

  // ── Mike's body: an athlete's build ────────────────────────
  // How thick each part of a limb is: [how far along it, front side, back side]
  // (seen from the front: outer side, inner side). ua/fa: upper arm, forearm · th/sh: thigh, shin.
  const BODY = {
    side: {
      ua: [[0, 8.5, 8.5], [0.22, 8.1, 8.5], [0.5, 8.8, 7.8], [0.76, 7.2, 6.3], [1, 5.4, 5.4]],
      fa: [[0, 5.6, 5.4], [0.22, 7.1, 6.3], [0.5, 5.9, 5.4], [0.8, 4.4, 4.0], [1, 3.8, 3.8]],
      th: [[0, 11.6, 12.3], [0.2, 12.8, 12.3], [0.45, 12.3, 10.8], [0.72, 10.1, 8.5], [0.9, 8.1, 7.2], [1, 7.4, 6.9]],
      sh: [[0, 7.2, 7.2], [0.14, 6.7, 9.4], [0.32, 6.3, 10.5], [0.56, 5.4, 7.6], [0.82, 4.5, 5.0], [1, 4.1, 4.6]],
      cut: [[0, 12.3, 13.0], [0.2, 13.6, 13.2], [0.42, 13.6, 12.4]],              // the leg of his shorts, a little looser than the thigh
    },
    front: {
      ua: [[0, 8.2, 5.6], [0.2, 8.6, 5.8], [0.46, 7.2, 6.6], [0.72, 6.0, 5.8], [1, 4.7, 4.7]],
      fa: [[0, 5.0, 4.8], [0.22, 6.2, 5.6], [0.5, 5.2, 4.8], [0.8, 3.9, 3.6], [1, 3.4, 3.4]],
      th: [[0, 9.6, 9.6], [0.2, 10.8, 9.6], [0.45, 10.6, 8.2], [0.74, 8.4, 7.6], [0.9, 6.8, 6.8], [1, 6.1, 6.1]],
      sh: [[0, 6.1, 6.1], [0.14, 6.8, 6.8], [0.3, 7.2, 7.7], [0.56, 5.6, 5.8], [0.82, 4.1, 4.2], [1, 3.8, 3.9]],
      cut: [[0, 10.0, 10.2], [0.2, 11.6, 10.4], [0.42, 11.8, 9.8]],
    },
  };
  // One part of a limb, from joint a to joint b. Gives its outline, a way to find a
  // point on it (t along, s across: -1 back edge .. 1 front edge) and the round joints.
  function part(a, b, prof, sgn) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const nx = dy / len * sgn, ny = -dx / len * sgn;                 // towards the front (or outer) side
    const wide = (t, k) => {
      if (t <= prof[0][0]) return prof[0][k];
      for (let i = 1; i < prof.length; i++) {
        if (t <= prof[i][0]) { const p = prof[i - 1], q = prof[i]; return p[k] + (q[k] - p[k]) * (t - p[0]) / (q[0] - p[0]); }
      }
      return prof[prof.length - 1][k];
    };
    const at = (q) => { const w = q[1] * wide(q[0], q[1] >= 0 ? 1 : 2); return [a[0] + dx * q[0] + nx * w, a[1] + dy * q[0] + ny * w]; };
    const plus = prof.map((r) => at([r[0], 1])), minus = prof.map((r) => at([r[0], -1]));
    // always drawn the same way round, so the parts of a limb join into one shape
    const one = sgn > 0 ? minus : plus, two = (sgn > 0 ? plus : minus).slice().reverse();
    const cap = (t) => { const wp = wide(t, 1), wm = wide(t, 2), c = (wp - wm) / 2; return circ([a[0] + dx * t + nx * c, a[1] + dy * t + ny * c], (wp + wm) / 2); };
    return { d: 'M' + pt(one[0]) + flow(one) + 'L' + pt(two[0]) + flow(two) + 'Z', at, cap };
  }
  // The trunk, measured from the hips: broad shoulders, a deep chest, a narrow waist.
  const half = (r) => r.concat(r.slice(1, -1).reverse().map((q) => [-q[0], q[1]]));      // the other side is the same
  const TF = half([[0, -44], [7.4, -49.4], [15, -47], [22.5, -45.2], [26.4, -40], [26.2, -32.5], [22, -23.5], [16.2, -14],
    [15.2, -7.5], [20.4, -1.5], [21.6, 4], [13, 9.8], [0, 11]]);
  const TS = [[6, -46.4], [11.5, -44.8], [18, -40.4], [20, -34], [17.4, -27], [14, -20], [12, -10], [10.6, -2], [9, 5.4], [2.4, 11.6],
    [-6, 12], [-12.8, 7.6], [-14.8, 0.5], [-12.6, -7], [-9.4, -14], [-10.6, -22.5], [-14.2, -31], [-14.8, -39.5], [-11.4, -46], [-6, -48.6]];
  const TORSO_F = blob(TF), TORSO_S = blob(TS);
  // His shorts on the trunk: the same outline from one side of the waist round to the other.
  const arc = (p, a, b) => {
    let o = 'M' + pt(mid(p[a - 1], p[a]));
    for (let i = a; i <= b; i++) o += 'Q' + pt(p[i]) + ' ' + pt(mid(p[i], p[i + 1]));
    return o + 'Z';
  };
  const SHORTS_F = arc(TF, 9, 15), SHORTS_S = arc(TS, 7, 13);
  const BAND_F = 'M' + pt(mid(TF[8], TF[9])) + 'L' + pt(mid(TF[15], TF[16])), BAND_S = 'M' + pt(mid(TS[6], TS[7])) + 'L' + pt(mid(TS[13], TS[14]));
  // (seen from the front the trunk's lower edge would draw a line across his shorts: this hides it)
  const CROTCH_F = 'M' + pt(mid(TF[10], TF[11])) + [11, 12, 13].map((i) => 'Q' + pt(TF[i]) + ' ' + pt(mid(TF[i], TF[i + 1]))).join('');
  const NAVEL = `<path d="M0 -10.6v1.5" fill="none" stroke="${K.groove}" stroke-width="1.1" stroke-linecap="round"/>`;
  const SHOE = 'M-4.6 -2C-5.7 1.2 -5.9 3.4 -5.1 4.9Q-4.7 6 -3.3 6L10.8 6Q13.2 6 13 4.3C12.7 2.6 10.7 1.8 7.9 1.2C5.4 0.6 4 -0.6 3.8 -2Z';
  const SOLE = 'M-5.4 4.4L13 4.4Q13.2 6 10.8 6L-3.3 6Q-4.7 6 -5.1 4.9Z';

  // The head is a picture; the eyes, brows and mouth are drawn on it so they can move.
  const HW = 35, HK = HW / 438, HH = 539 * HK, OV = 2.2;
  const HEAD = `<image href="media/mike/head.webp" x="${-HW / 2}" y="${n2(OV - HH)}" width="${HW}" height="${n2(HH)}"/>`;
  const fx = (x) => (x - 219) * HK, fy = (y) => (y - 539) * HK + OV;
  function face(look, blink) {
    const dx = look * 4.2, mx = fx(220) + look * 1.5, my = fy(391);
    const eye = (x) => `<ellipse cx="${n2(fx(x) + dx)}" cy="${n2(fy(299))}" rx="${n2(15.5 * HK)}" ry="${blink ? 0.3 : n2(20.5 * HK)}" fill="${K.ink}"/>`;
    const brow = (x1, x2) => `<path d="M${n2(fx(x1) + dx)} ${n2(fy(251))}L${n2(fx(x2) + dx)} ${n2(fy(257))}" stroke="${K.ink}" stroke-width="${n2(13 * HK)}" stroke-linecap="round"/>`;
    const m = (ax, ay) => n2(mx + ax) + ' ' + n2(my + ay);
    return eye(165.4) + eye(273.7) + brow(124, 182) + brow(313, 257) +
      `<path d="M${m(-2.3, 0)}Q${m(0, 0.7)} ${m(2.3, 0)}C${m(2.3, 2.3)} ${m(1.3, 2.8)} ${m(0, 2.8)}C${m(-1.3, 2.8)} ${m(-2.3, 2.3)} ${m(-2.3, 0)}Z" fill="#5e1e1d" stroke="#3f1414" stroke-width=".35"/>` +
      `<ellipse cx="${n2(mx)}" cy="${n2(my + 2.1)}" rx="1.1" ry=".55" fill="#fa6763"/>`;
  }

  function prop(kind, wide) {
    if (kind === 'sit-side') {
      return bar(66, 168, 64, 200, 6, K.woodDark) + bar(108, 168, 110, 200, 6, K.woodDark) +
        bar(62, 165, 57, 100, 7, K.wood) + bar(62, 166.5, 112, 166.5, 8, K.wood);
    }
    if (kind === 'sit-front') {
      return `<rect x="70" y="97" width="60" height="66" rx="11" fill="${K.wood}"/><rect x="77" y="104" width="46" height="46" rx="7" fill="${K.woodLight}"/>` +
        bar(72, 166, 72, 200, 6, K.woodDark) + bar(128, 166, 128, 200, 6, K.woodDark) + bar(69, 164, 131, 164, 8, K.wood);
    }
    if (kind === 'hold-side' || kind === 'hold-front') {
      const x = kind === 'hold-front' ? 146 : 132;
      return bar(x + 36, 162, x + 37, 200, 6, K.woodDark) + bar(x, 110, x, 200, 6, K.woodDark) +
        bar(x, 162, x + 38, 162, 8, K.wood) + bar(x - 5, 109, x + 5, 109, 8, K.wood);
    }
    if (kind === 'bench' || kind === 'bench-back') {             // a sturdy seat: hands go on its edge
      const x = kind === 'bench' ? 128 : 46;
      return bar(x + 5, 171, x + 4, 200, 6, K.woodDark) + bar(x + 39, 171, x + 40, 200, 6, K.woodDark) + bar(x, 167, x + 44, 167, 8, K.wood);
    }
    if (kind === 'wall' || kind === 'wall-back') {
      const x = kind === 'wall' ? 171 : 30;
      return `<rect x="${x}" y="12" width="15" height="190" rx="4" fill="#e9dfc6"/>` +
        [40, 78, 116, 154].map((y) => bar(x + 2, y, x + 13, y, 1.5, '#d6c9a8')).join('');
    }
    if (kind === 'mat') {
      const x = wide ? 6 : 24, w = wide ? 196 : 166;
      return `<rect x="${x}" y="200" width="${w}" height="5.5" rx="2.7" fill="${K.mat}"/><rect x="${x}" y="203.4" width="${w}" height="2.1" rx="1" fill="${K.matDark}"/>`;
    }
    return '';
  }

  // ── The muscles ────────────────────────────────────────────
  // Every muscle is drawn on him: the quiet ones as shapes under his skin, the ones an
  // exercise works lit from inside (see MUS below for which); a working muscle also
  // glows through his shorts. A muscle is two edges;
  // its fibres run between them. On a limb a point is [how far along, across: -1 back
  // edge .. 1 front edge] (seen from the front: inner .. outer); on the trunk it is a
  // place measured from the hips, +x being his chest side (seen from the front, one
  // half is given and the other mirrors it).
  const mu2 = (top, bot, cuts) => ({ top, bot, cuts });
  const MUSCLE = {
    side: {
      ua: {
        tri: mu2([[0.24, -0.14], [0.46, -0.06], [0.72, -0.16], [0.95, -0.5]], [[0.24, -0.9], [0.46, -1], [0.72, -0.97], [0.95, -0.85]]),
        bi: mu2([[0.32, 0.9], [0.52, 1], [0.76, 0.98], [0.96, 0.7]], [[0.32, 0.14], [0.52, 0.04], [0.76, 0.1], [0.96, 0.3]]),
        delt: mu2([[-0.2, 0.06], [-0.14, 0.92], [0.14, 1], [0.47, 0.1]], [[-0.2, -0.06], [-0.14, -0.92], [0.14, -1], [0.47, -0.12]]),
      },
      fa: { fore: mu2([[0.03, 0.82], [0.26, 1], [0.56, 0.92], [0.86, 0.6]], [[0.03, -0.82], [0.26, -1], [0.56, -0.92], [0.86, -0.6]]) },
      th: {
        ham: mu2([[0.2, -0.44], [0.45, -0.48], [0.7, -0.42], [0.95, -0.3]], [[0.2, -0.93], [0.45, -0.99], [0.7, -0.97], [0.95, -0.86]]),
        quad: [
          mu2([[0.12, 0.3], [0.4, 0.38], [0.7, 0.36], [0.95, 0.36]], [[0.12, -0.2], [0.4, -0.36], [0.7, -0.3], [0.95, 0]]),          // the outer sweep
          mu2([[0.06, 0.62], [0.3, 0.99], [0.62, 0.99], [0.94, 0.82]], [[0.06, 0.28], [0.3, 0.46], [0.62, 0.44], [0.94, 0.44]]),      // the front of the thigh
        ],
      },
      sh: {
        shin: mu2([[0.06, 0.95], [0.4, 0.98], [0.78, 0.92]], [[0.06, 0.36], [0.4, 0.32], [0.78, 0.5]]),
        calf: mu2([[0.03, -0.1], [0.24, -0.06], [0.5, -0.2], [0.78, -0.5]], [[0.03, -0.8], [0.24, -1], [0.48, -0.99], [0.78, -0.86]]),
      },
      torso: {
        obl: mu2([[8.6, -27.4], [7.4, -19], [6.2, -10], [5.2, -3]], [[-3.8, -25.6], [-3.8, -18], [-3, -10], [-1.6, -4]]),
        low: mu2([[-9, -16], [-10, -10], [-11.8, -5]], [[-4, -16], [-3.8, -10], [-4.4, -5]]),
        back: mu2([[-13.4, -40.4], [-13.6, -32], [-10.6, -23.4], [-9, -17]], [[-4.8, -39.6], [-5.2, -31], [-4.6, -23.4], [-4.4, -17.2]]),
        abs: mu2([[15.2, -27.4], [13.2, -20], [11.4, -10], [10, -1]], [[10, -28], [8.6, -20], [7.2, -10], [6.2, -1]], [0.24, 0.48, 0.72]),
        chest: mu2([[3, -42.6], [9, -44.2], [15, -42.2], [18.8, -36.8]], [[3, -38.2], [7, -31], [12.6, -28.2], [17.6, -31.4]]),
        trap: mu2([[-13.2, -41.6], [-10.8, -45.8], [-6, -48.2]], [[-5.4, -41], [-3.6, -44.2], [-0.8, -47]]),
      },
      hip: { hip: mu2([[-0.14, 0.9], [0.03, 1], [0.2, 0.96]], [[-0.14, 0.3], [0.03, 0.34], [0.2, 0.66]]) },     // on the thigh, under the shorts
      // drawn over the near leg: it wraps the hip
      over: { glute: mu2([[-4.2, -8.6], [2, -4.4], [4, 2.2], [0.8, 9.2]], [[-11, -8], [-14, -1], [-13, 5.6], [-6.4, 9.4]]) },
    },
    front: {
      ua: {
        bi: mu2([[0.32, 0.34], [0.52, 0.42], [0.76, 0.36], [0.96, 0.2]], [[0.32, -0.82], [0.52, -0.99], [0.76, -0.92], [0.96, -0.5]]),
        tri: mu2([[0.32, 0.96], [0.5, 1], [0.76, 0.96], [0.94, 0.82]], [[0.32, 0.58], [0.5, 0.56], [0.76, 0.54], [0.94, 0.6]]),
        delt: mu2([[-0.2, 0.3], [-0.12, 0.97], [0.16, 1], [0.47, 0.5]], [[-0.2, 0.1], [-0.12, -0.72], [0.16, -0.64], [0.47, 0.2]]),
      },
      fa: { fore: mu2([[0.03, 0.82], [0.26, 1], [0.56, 0.92], [0.86, 0.6]], [[0.03, -0.82], [0.26, -1], [0.56, -0.92], [0.86, -0.6]]) },
      th: {
        add: mu2([[0.08, -0.4], [0.3, -0.46], [0.62, -0.58]], [[0.08, -0.97], [0.3, -0.99], [0.62, -0.92]]),
        quad: [
          mu2([[0.12, 0.95], [0.4, 0.99], [0.7, 0.96], [0.92, 0.74]], [[0.12, 0.48], [0.4, 0.58], [0.7, 0.5], [0.92, 0.36]]),          // outer
          mu2([[0.06, 0.3], [0.34, 0.44], [0.64, 0.36], [0.92, 0.22]], [[0.06, -0.24], [0.34, -0.34], [0.64, -0.3], [0.92, -0.2]]),    // middle
          mu2([[0.64, -0.44], [0.75, -0.42], [0.86, -0.34], [0.95, -0.3]], [[0.64, -0.8], [0.75, -0.98], [0.86, -0.99], [0.95, -0.6]]),   // the teardrop over the knee
        ],
      },
      sh: {
        shin: mu2([[0.08, 0.36], [0.4, 0.34], [0.8, 0.3]], [[0.08, -0.3], [0.4, -0.3], [0.8, -0.24]]),
        calf: [
          mu2([[0.05, 0.96], [0.28, 1], [0.56, 0.9]], [[0.05, 0.5], [0.28, 0.44], [0.56, 0.62]]),
          mu2([[0.05, -0.5], [0.3, -0.42], [0.6, -0.62]], [[0.05, -0.96], [0.3, -1], [0.6, -0.9]]),
        ],
      },
      torso: {
        back: mu2([[24.6, -38], [25.2, -32], [21.8, -24.6], [18, -19]], [[21.4, -37.4], [21.6, -31.4], [19.2, -25.4], [16.6, -20.4]]),
        obl: mu2([[20.6, -27.8], [17.4, -19.6], [14.6, -10.6], [14.8, -3]], [[9.8, -28], [9.8, -20], [9, -11], [7.6, -3]]),
        abs: mu2([[8.2, -29.4], [8.4, -20], [7.6, -10], [5.8, -1]], [[0.9, -29.4], [0.9, -20], [0.9, -10], [0.9, -1]], [0.24, 0.48, 0.72]),
        chest: mu2([[1.1, -42.8], [9.5, -44.6], [18.5, -43.8], [24, -39]], [[1.1, -31], [9, -29.2], [17, -30.8], [24, -37]]),
        trap: mu2([[7, -48], [13, -47.2], [21, -45.6]], [[6.6, -45.4], [12, -44.6], [21, -44.2]]),
      },
      over: {                                                    // under the shorts
        glute: mu2([[15.6, -7], [18.4, -1.5], [19.6, 4.4]], [[11.6, -6.6], [13.6, -1.5], [14.6, 4.2]]),
        hip: mu2([[5.2, -1], [10.4, 1], [14.6, 5.2]], [[4, 4.4], [8.2, 7.2], [12, 8.4]]),
      },
    },
  };
  const HOT = { lo: [190, 28, 40], hi: [255, 92, 48], glow: '#ff2a2a', edge: '#5e0a12', shine: '#ffd9b8', help: '#f0937c' };
  const COOL = { lo: [20, 150, 172], hi: [104, 242, 255], glow: '#37e6ff', edge: '#083f52', shine: '#e2fdff', help: '#8fd3e0' };
  const QUIET = {};
  const tint = (pal, u) => 'rgb(' + pal.lo.map((v, i) => Math.round(v + (pal.hi[i] - v) * u)).join(',') + ')';
  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const fibres = (g, fs) => fs.map((f) => { const p = g.top.map((q, i) => lerp(q, g.bot[i], f)); return 'M' + pt(p[0]) + flow(p); }).join('');
  const across = (arr, c) => { const x = c * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(x)); return lerp(arr[i], arr[i + 1], x - i); };
  // The muscles of one part of the body. `at` puts a muscle's point into the picture.
  // m: { on: which muscles work (2) or help (1), h: how brightly they glow, pal }
  function flesh(defs, at, m, far, mirror) {
    let rest = '', sheen = '', cuts = '', lit = '';
    const one = (key, sh, map) => {
      const g = { top: sh.top.map(map), bot: sh.bot.map(map) }, v = m.on[key] || 0;
      const d = 'M' + pt(g.top[0]) + flow(g.top) + 'L' + pt(g.bot[g.bot.length - 1]) + flow(g.bot.slice().reverse()) + 'Z';
      const cut = sh.cuts ? sh.cuts.map((c) => 'M' + pt(across(g.top, c)) + 'L' + pt(across(g.bot, c))).join('') : '';
      if (!v) { rest += d; sheen += fibres(g, [0.2]); cuts += cut; return; }
      if (v === 1) {
        lit += `<path d="${d}" fill="${m.pal.help}"${far ? ' opacity=".6"' : ''}/><path d="${fibres(g, [0.3, 0.7])}" fill="none" stroke="${m.pal.edge}" stroke-width=".4" stroke-linecap="round" opacity=".5"/>`;
      } else {
        const u = far ? m.h * 0.5 : m.h;
        lit += `<path d="${d}" fill="none" stroke="${m.pal.glow}" stroke-width="${n1(2.4 + 2.8 * m.h)}" stroke-linejoin="round" opacity="${n2(0.22 + 0.36 * u)}"/>` +
          `<path d="${d}" fill="${tint(m.pal, u)}" stroke="${m.pal.edge}" stroke-width=".5" stroke-linejoin="round"/>` +
          `<path d="${fibres(g, [0.34, 0.54, 0.74])}" fill="none" stroke="${m.pal.edge}" stroke-width=".42" stroke-linecap="round" opacity=".55"/>` +
          `<path d="${fibres(g, [0.16])}" fill="none" stroke="${m.pal.shine}" stroke-width="${n2(0.6 + 0.5 * u)}" stroke-linecap="round" opacity="${n2(0.4 + 0.5 * u)}"/>`;
      }
      if (cut) lit += `<path d="${cut}" fill="none" stroke="${m.pal.edge}" stroke-width="1" stroke-linecap="round"/>`;
    };
    Object.keys(defs).forEach((key) => {
      (Array.isArray(defs[key]) ? defs[key] : [defs[key]]).forEach((sh) => {
        one(key, sh, at);
        if (mirror) one(key, sh, (q) => at([-q[0], q[1]]));
      });
    });
    return {
      rest: (rest ? `<path d="${rest}" fill="${far ? K.skinFar : K.skin}"/><path d="${sheen}" fill="none" stroke="${K.light}" stroke-width=".7" stroke-linecap="round" opacity="${far ? 0.25 : 0.8}"/>` : '') +
        (cuts ? `<path d="${cuts}" fill="none" stroke="${K.groove}" stroke-width="1" stroke-linecap="round"/>` : ''),
      lit,
    };
  }
  const same = (q) => q;

  // Returns the parts of one frame: everything behind the head, where the head goes,
  // the face, and what is drawn over the head. `hot`: { h: 0..1, cool } lights the working muscles.
  function draw(p, scene, blink, hot) {
    const front = scene.view === 'front', B = front ? BODY.front : BODY.side, MS = front ? MUSCLE.front : MUSCLE.side;
    const s = solve(p, front);
    const m = { on: hot && scene.mus ? scene.mus.on : QUIET, h: hot ? Math.max(0, Math.min(1, hot.h)) : 0, pal: hot && hot.cool ? COOL : HOT };
    const arm = (k, far) => {
      const sgn = front && k === 'L' ? -1 : 1, hand = s.arm[k][1];
      const up = part(s.S[k], s.arm[k][0], B.ua, sgn), low = part(s.arm[k][0], hand, B.fa, sgn);
      const f = flesh(MS.fa, low.at, m, far), u = flesh(MS.ua, up.at, m, far);
      return inked(up.d + low.d + up.cap(0) + up.cap(1) + low.cap(1), far ? K.bodyFar : K.body) + f.rest + u.rest + f.lit + u.lit +
        `<circle cx="${n1(hand[0])}" cy="${n1(hand[1])}" r="5.3" fill="${far ? K.skinFar : K.skin}" stroke="${K.ink}" stroke-width="${LINE}"/>`;
    };
    const shoe = (k, far) => {
      const f = s.foot[k], flip = front && k === 'L';
      return `<g transform="translate(${pt(s.leg[k][1])}) rotate(${n1(Math.atan2(f[1], f[0]) / D)})${flip ? ' scale(1 -1)' : ''} scale(${front ? '.86 1.14' : '1.14'})">` +
        inked(SHOE, far ? K.shoeFar : K.shoe) + `<path d="${SOLE}" fill="${far ? K.soleFar : K.sole}"/></g>`;
    };
    const leg = (k, far) => {
      const sgn = front && k === 'L' ? -1 : 1;
      const th = part(s.H[k], s.leg[k][0], B.th, sgn), sh = part(s.leg[k][0], s.leg[k][1], B.sh, sgn), cut = part(s.H[k], s.leg[k][0], B.cut, sgn);
      const a = flesh(MS.sh, sh.at, m, far), b = flesh(MS.th, th.at, m, far), c = MS.hip ? flesh(MS.hip, th.at, m, far).lit : '';
      // (the round top of the thigh is left out: his shorts cover the hip)
      return inked(th.d + sh.d + th.cap(1) + sh.cap(1), far ? K.bodyFar : K.body) + a.rest + b.rest + a.lit + b.lit +
        inked(cut.d, far ? K.shortsFar : K.shorts) + c + shoe(k, far);
    };
    const place = `<g transform="translate(${pt(s.hip)}) rotate(${n1(p.t)})">`;
    const tm = flesh(MS.torso, same, m, false, front);
    const torso = place + inked(front ? TORSO_F : TORSO_S, K.body) + tm.rest + (front ? NAVEL : '') +
      tm.lit + `<path d="${front ? SHORTS_F : SHORTS_S}" fill="${K.shorts}"/>` +
      (front ? `<path d="${CROTCH_F}" fill="none" stroke="${K.shorts}" stroke-width="3.2" stroke-linecap="round"/>` : '') +
      `<path d="${front ? BAND_F : BAND_S}" fill="none" stroke="${K.band}" stroke-width="1.6"/>` +
      (front ? flesh(MS.over, same, m, false, true).lit : '') + '</g>';
    const nk = [add(s.hip, s.up, TORSO - 9), add(s.hip, s.up, TORSO + 2)];
    const neck = seg(nk, 13 + 2 * LINE, K.ink) + seg(nk, 13, K.neck);
    const head = add(s.neck, [Math.sin((p.t + p.h) * D), -Math.cos((p.t + p.h) * D)], 24);
    const xs = [s.hip[0], s.leg.R[1][0], s.leg.L[1][0], head[0]];
    const lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
    const shadow = `<ellipse cx="${n1((lo + hi) / 2)}" cy="201.5" rx="${n1(Math.max(34, (hi - lo) / 2 + 12))}" ry="5" fill="#1c2b63" opacity=".1"/>`;
    const scenery = shadow + prop(scene.prop, !!scene.fit);
    return {
      back: scenery + (front
        ? leg('L') + leg('R') + neck + torso + arm('L') + arm('R')
        : arm('L', true) + leg('L', true) + neck + torso + leg('R') + place + flesh(MS.over, same, m).lit + '</g>'),
      head: `translate(${pt(s.neck)}) rotate(${n1(p.t + p.h)})`,
      face: face(p.look + (front ? 0 : 0.75), blink),
      top: front ? '' : arm('R'),
    };
  }

  // ── Starting positions ─────────────────────────────────────
  const SIT_F = { y: 37, ts: 0.28, kR: [112, GY], kL: [88, GY], aR: [14, -50], aL: [14, -50] };
  const SIT_S = { x: -16, y: 38, kR: [124, GY], kL: [121, GY], aR: [14, 62], aL: [12, 60] };
  const HOLD_S = { x: -8, hR: [129, 108], kR: [93, GY], kL: [90, GY] };
  const HOLD_F = { x: -8, hR: [143, 108], kR: [100.5, GY], kL: [83.5, GY] };
  const STAND_F = { lR: [8, -6], lL: [8, -6] };
  const STAND_S = { kR: [103, GY], kL: [98, GY] };
  const HIPS_S = { kR: [103, GY], kL: [98, GY], hR: [105, 113], hL: [103, 113] };                    // hands on the hips
  const WIDE_F = { kR: [140, GY], kL: [60, GY], aR: [8, -125], aL: [8, -125] };                    // feet apart, hands together
  const SUP = { x: 30, y: 71, t: -88, h: 12, kR: [166, GY], kL: [162, GY], hR: [136, 191], hL: [134, 191] };   // on the back, knees bent
  const PRONE = { x: -4, y: 71.4, kR: [20, 197], kL: [20, 197], fR: -90, fL: -90 };                  // face down
  const TOES = { kR: [36, 188], kL: [33, 188], fR: 40, fL: 40 };                                     // feet back, on the toes

  const BREATH = [
    { aR: [12, 8], aL: [12, 8], d: 3200, hold: 600 },
    { aR: [160, -14], aL: [160, -14], d: 3200, hold: 600 },
  ];
  const BEND = [
    { t: 0, d: 1300, hold: 400 },
    { t: -14, h: -5, aR: [168, -28], d: 1700, hold: 2600 },
    { t: 0, d: 1300, hold: 400 },
    { t: 14, h: 5, aL: [168, -28], d: 1700, hold: 2600 },
  ];
  const both = (a, b) => Object.assign({}, a, b);

  // secs: how long the exercise runs · sides: halfway through, the picture turns
  // over and they are asked to change sides · thumb: which pose to show in lists
  // fit: [size, shift] for moves that are wider than the picture
  const EX = {
    // ── Seated on a chair ──
    breathe: {
      name: 'نفس عمیق', secs: 32, view: 'front', prop: 'sit-front', base: SIT_F, thumb: 1,
      text: 'صاف بنشینید. دست‌ها را آرام بالا ببرید و نفس بکشید؛ با پایین آوردن دست‌ها، نفس را آرام بیرون بدهید.',
      frames: BREATH,
    },
    neckTilt: {
      name: 'خم کردن گردن', secs: 40, view: 'front', prop: 'sit-front', base: SIT_F, thumb: 1,
      text: 'سر را آرام به سمت یک شانه خم کنید و چند ثانیه نگه دارید؛ بعد به سمت شانه‌ی دیگر. شانه‌ها بالا نیایند.',
      frames: [{ h: 0, d: 1100, hold: 300 }, { h: -24, d: 1500, hold: 2400 }, { h: 0, d: 1100, hold: 300 }, { h: 24, d: 1500, hold: 2400 }],
    },
    neckTurn: {
      name: 'نگاه به چپ و راست', secs: 40, view: 'front', prop: 'sit-front', base: SIT_F, thumb: 1,
      text: 'سر را آرام بچرخانید و به یک طرف نگاه کنید، کمی مکث کنید؛ بعد به طرف دیگر.',
      frames: [{ look: 0, d: 1000, hold: 300 }, { look: -1, d: 1300, hold: 2200 }, { look: 0, d: 1000, hold: 300 }, { look: 1, d: 1300, hold: 2200 }],
    },
    shrug: {
      name: 'بالا بردن شانه‌ها', secs: 36, view: 'front', prop: 'sit-front', thumb: 1,
      base: both(SIT_F, { aR: [7, 4], aL: [7, 4] }),
      text: 'شانه‌ها را به سمت گوش‌ها بالا ببرید، کمی نگه دارید و آرام رها کنید.',
      frames: [{ shrug: 0, d: 900, hold: 900 }, { shrug: 9, d: 900, hold: 1300 }],
    },
    sideReach: {
      name: 'کشش پهلو', secs: 44, view: 'front', prop: 'sit-front', base: SIT_F, thumb: 1,
      text: 'یک دست را بالا ببرید و آرام به طرف مقابل خم شوید. چند ثانیه نگه دارید؛ بعد دست دیگر.',
      frames: BEND,
    },
    kneeExt: {
      name: 'صاف کردن زانو', secs: 44, view: 'side', prop: 'sit-side', base: SIT_S, thumb: 1,
      text: 'یک پا را آرام بالا بیاورید تا زانو صاف شود. کمی نگه دارید و پایین بیاورید؛ بعد پای دیگر.',
      frames: [{ d: 1100, hold: 400 }, { kR: [157, 161], fR: 150, d: 1500, hold: 2000 }, { d: 1100, hold: 400 }, { kL: [154, 161], fL: 150, d: 1500, hold: 2000 }],
    },
    ankle: {
      name: 'پنجه و پاشنه', secs: 40, view: 'side', prop: 'sit-side', base: SIT_S, thumb: 1,
      text: 'پاشنه‌ها روی زمین، پنجه‌ها را بالا بیاورید. بعد پنجه‌ها روی زمین، پاشنه‌ها را بالا بیاورید.',
      frames: [{ d: 700, hold: 300 }, { fR: 128, fL: 128, d: 800, hold: 1100 }, { d: 700, hold: 300 },
        { kR: [124, 187], kL: [121, 187], fR: 58, fL: 58, d: 800, hold: 1100 }],
    },
    sitMarch: {
      name: 'قدم‌زدن نشسته', secs: 40, view: 'side', prop: 'sit-side', base: SIT_S, thumb: 1,
      text: 'روی صندلی، زانوها را یکی‌یکی بالا بیاورید؛ مثل قدم زدن.',
      frames: [{ d: 500, hold: 150 }, { kR: [121, 181], d: 650, hold: 350 }, { d: 500, hold: 150 }, { kL: [118, 181], d: 650, hold: 350 }],
    },
    hamstring: {
      name: 'کشش پشت پا', secs: 44, sides: true, view: 'side', prop: 'sit-side', thumb: 1,
      base: both(SIT_S, { kR: [154, 189], fR: 140 }),
      text: 'یک پا را جلو دراز کنید، پاشنه روی زمین. با کمر صاف، آرام به جلو خم شوید و نگه دارید.',
      frames: [{ t: 0, aR: [30, 40], aL: [30, 40], d: 1500, hold: 800 }, { t: 24, h: -8, aR: [48, 22], aL: [48, 22], d: 1900, hold: 4200 }],
    },

    // ── Standing, holding a chair ──
    march: {
      name: 'درجا قدم زدن', secs: 44, view: 'side', prop: 'hold-side', base: HOLD_S, thumb: 1,
      text: 'صندلی را بگیرید و درجا قدم بزنید. زانوها را تا جایی که راحت هستید بالا بیاورید.',
      frames: [{ aL: [0, 8], d: 450, hold: 80 }, { kR: [116, 176], aL: [-22, 14], d: 520, hold: 260 },
        { aL: [0, 8], d: 450, hold: 80 }, { kL: [113, 176], aL: [24, 22], d: 520, hold: 260 }],
    },
    heelRaise: {
      name: 'ایستادن روی پنجه', secs: 40, view: 'side', prop: 'hold-side', base: HOLD_S, thumb: 1,
      text: 'صندلی را بگیرید. آرام روی پنجه‌ی پا بلند شوید، کمی بمانید و آرام پایین بیایید.',
      frames: [{ d: 900, hold: 500 }, { y: -7, kR: [93, 187], kL: [90, 187], fR: 58, fL: 58, d: 900, hold: 1400 }],
    },
    sideLeg: {
      name: 'پا به پهلو', secs: 44, sides: true, view: 'front', prop: 'hold-front', base: HOLD_F, thumb: 1,
      text: 'صندلی را بگیرید. یک پا را صاف و آرام به پهلو بالا ببرید و برگردانید. بدن صاف بماند.',
      frames: [{ d: 900, hold: 400 }, { kL: [45, 181], t: 4, d: 1100, hold: 1300 }],
    },
    backLeg: {
      name: 'پا به عقب', secs: 44, sides: true, view: 'side', prop: 'hold-side', base: HOLD_S, thumb: 1,
      text: 'صندلی را بگیرید. یک پا را صاف به عقب ببرید، بدون خم کردن کمر؛ و برگردانید.',
      frames: [{ d: 900, hold: 400 }, { kR: [49, 180], fR: 55, t: 8, d: 1100, hold: 1300 }],
    },
    squat: {
      name: 'نیم‌نشست', secs: 40, view: 'side', prop: 'hold-side', base: HOLD_S, thumb: 1,
      text: 'صندلی را بگیرید. آرام زانوها را کمی خم کنید، انگار می‌خواهید بنشینید؛ بعد بلند شوید.',
      frames: [{ d: 1000, hold: 400 }, { x: -14, y: 15, t: 17, d: 1200, hold: 1000 }],
    },
    sitStand: {
      name: 'نشستن و برخاستن', secs: 44, view: 'side', prop: 'sit-side', thumb: 2,
      base: { x: -16, y: 38, kR: [117, GY], kL: [114, GY], aR: [62, 25], aL: [58, 25] },
      text: 'از روی صندلی آرام بلند شوید و دوباره آرام بنشینید. اگر لازم بود از دست‌ها کمک بگیرید.',
      frames: [{ t: 0, d: 900, hold: 700 }, { t: 30, x: -10, y: 36, d: 700, hold: 100 },
        { x: 12, y: 0, t: 0, aR: [10, 8], aL: [10, 8], d: 1100, hold: 900 }, { t: 30, x: -8, y: 34, d: 1000, hold: 100 }],
    },
    calf: {
      name: 'کشش ساق پا', secs: 44, sides: true, view: 'side', prop: 'hold-side', thumb: 1,
      base: { x: -8, y: 8, t: 14, hR: [129, 108], hL: [128, 109], kR: [106, GY], kL: [60, GY] },
      text: 'دست‌ها روی صندلی. یک پا را عقب بگذارید، پاشنه روی زمین، و زانوی جلو را کمی خم کنید. نگه دارید.',
      frames: [{ d: 1200, hold: 800 }, { x: -4, y: 9, t: 17, d: 1400, hold: 3000 }],
    },
    oneLeg: {
      name: 'ایستادن روی یک پا', secs: 40, sides: true, view: 'front', prop: 'hold-front', base: HOLD_F, thumb: 1,
      text: 'صندلی را بگیرید. یک پا را کمی از زمین بلند کنید و تعادل‌تان را نگه دارید.',
      frames: [{ d: 1000, hold: 500 }, { kL: [82, 170], tsL: 0.45, fL: 30, d: 1100, hold: 4000 }],
    },

    // ── Standing free ──
    sideBend: {
      name: 'کشش پهلو، ایستاده', secs: 44, view: 'front', base: STAND_F, thumb: 1,
      text: 'پاها کمی باز. یک دست را بالا ببرید و آرام به طرف مقابل خم شوید؛ بعد طرف دیگر.',
      frames: BEND,
    },
    shoulder: {
      name: 'کشش شانه', secs: 44, sides: true, view: 'front', base: STAND_F, thumb: 1,
      text: 'یک دست را از جلوی سینه رد کنید و با دست دیگر آرام به طرف بدن بکشید. نگه دارید.',
      frames: [{ d: 1200, hold: 500 }, { aR: [-78, -8], aL: [30, -150], d: 1500, hold: 5000 }],
    },
    armCircles: {
      name: 'چرخش دست‌ها', secs: 36, view: 'front', base: STAND_F, thumb: 1,
      text: 'دست‌ها را به دو طرف باز کنید و دایره‌های کوچک بکشید. نفس را حبس نکنید.',
      frames: [{ aR: [78, -8], aL: [78, -8], d: 330 }, { aR: [90, 8], aL: [90, 8], d: 330 },
        { aR: [102, -8], aL: [102, -8], d: 330 }, { aR: [90, -22], aL: [90, -22], d: 330 }],
    },
    breatheUp: {
      name: 'نفس عمیق، ایستاده', secs: 32, view: 'front', base: STAND_F, thumb: 1,
      text: 'بایستید. با بالا بردن دست‌ها نفس بکشید و با پایین آوردن، آرام بیرون بدهید.',
      frames: BREATH,
    },
    foldStand: {
      name: 'خم شدن به جلو، ایستاده', secs: 40, view: 'side', base: STAND_S, thumb: 1,
      text: 'بایستید، زانوها کمی خم. آرام از کمر به جلو خم شوید و بگذارید دست‌ها و سر آویزان شوند. آرام برگردید.',
      frames: [{ t: 0, h: 0, aR: [6, 8], aL: [4, 8], d: 1600, hold: 700 }, { x: -14, y: 2, t: 82, h: 18, aR: [6, 4], aL: [2, 4], d: 2000, hold: 4000 }],
    },

    // ── Strength: legs ──
    wallPush: {
      name: 'شنا روی دیوار', secs: 40, view: 'side', prop: 'wall', thumb: 1,
      base: { kR: [112, GY], kL: [108, GY], hR: [168, 84], hL: [168, 86] },
      text: 'رو به دیوار بایستید، کف دست‌ها روی دیوار. آرنج‌ها را خم کنید و به دیوار نزدیک شوید؛ بعد فشار دهید و برگردید.',
      frames: [{ x: 15, y: 1, t: 9, d: 1200, hold: 500 }, { x: 23, y: 2, t: 21, d: 1300, hold: 700 }],
    },
    fullSquat: {
      name: 'اسکوات', secs: 40, view: 'side', base: STAND_S, thumb: 1,
      text: 'پاها به اندازه‌ی شانه باز. باسن را عقب بدهید و آرام پایین بروید، انگار می‌خواهید روی صندلی بنشینید؛ بعد بلند شوید. دست‌ها جلو، کمر صاف.',
      frames: [{ aR: [14, 10], aL: [10, 10], d: 1000, hold: 300 }, { x: -20, y: 30, t: 30, aR: [84, 4], aL: [80, 4], d: 1200, hold: 500 }],
    },
    sumoSquat: {
      name: 'اسکوات پا باز', secs: 40, view: 'front', base: WIDE_F, thumb: 1,
      text: 'پاها را بازتر از شانه بگذارید، پنجه‌ها کمی رو به بیرون. آرام پایین بروید و بلند شوید. زانوها هم‌جهت پنجه‌ها بمانند.',
      frames: [{ y: 12, d: 1000, hold: 300 }, { y: 32, ts: 0.75, d: 1200, hold: 600 }],
    },
    lunge: {
      name: 'لانژ', secs: 44, view: 'side', base: HIPS_S, thumb: 1,
      text: 'یک قدم بلند به جلو بردارید و هر دو زانو را خم کنید تا زانوی عقب به زمین نزدیک شود. با فشار پای جلو برگردید؛ بعد پای دیگر.',
      frames: [{ d: 900, hold: 250 },
        { x: 4, y: 26, kR: [136, GY], kL: [62, 188], fL: 40, hR: [109, 139], hL: [107, 139], d: 1000, hold: 700 },
        { d: 900, hold: 250 },
        { x: 4, y: 26, kL: [136, GY], kR: [62, 188], fR: 40, hR: [109, 139], hL: [107, 139], d: 1000, hold: 700 }],
    },
    sideLunge: {
      name: 'لانژ به پهلو', secs: 44, view: 'front', base: WIDE_F, thumb: 1,
      text: 'پاها باز. وزن را روی یک پا ببرید و همان زانو را خم کنید؛ پای دیگر صاف بماند. برگردید و طرف دیگر.',
      frames: [{ y: 12, d: 900, hold: 250 }, { x: 18, y: 22, t: 5, tsR: 0.6, d: 1000, hold: 800 },
        { y: 12, d: 900, hold: 250 }, { x: -18, y: 22, t: -5, tsL: 0.6, d: 1000, hold: 800 }],
    },
    wallSit: {
      name: 'نشستن کنار دیوار', secs: 30, view: 'side', prop: 'wall-back', thumb: 0,
      base: { x: -40, kR: [98, GY], kL: [94, GY], hR: [88, 149], hL: [85, 149] },
      text: 'پشت را به دیوار تکیه دهید و پایین بروید تا زانوها خم شوند، انگار روی صندلی نشسته‌اید. همان‌جا بمانید و آرام نفس بکشید.',
      frames: [{ y: 38, d: 1500, hold: 300 }, { y: 37, shrug: 1.5, d: 1500, hold: 300 }],
    },
    calfRaise: {
      name: 'ایستادن روی پنجه، بدون کمک', secs: 40, view: 'side', base: HIPS_S, thumb: 1,
      text: 'دست‌ها به کمر. آرام روی پنجه‌ی پا بلند شوید، کمی بمانید و آرام پایین بیایید.',
      frames: [{ d: 900, hold: 400 }, { y: -7, kR: [103, 187], kL: [98, 187], fR: 58, fL: 58, hR: [105, 106], hL: [103, 106], d: 900, hold: 1200 }],
    },

    // ── Strength: arms and chest ──
    inclinePush: {
      name: 'شنا با تکیه به صندلی', secs: 40, view: 'side', prop: 'bench', thumb: 1, fit: [0.93, -4],
      base: { kR: [50, 188], kL: [47, 188], fR: 40, fL: 40, hR: [142, 159], hL: [139, 159], h: -30 },
      text: 'صندلی را به دیوار تکیه دهید تا سُر نخورد. دست‌ها روی لبه‌ی صندلی، پاها عقب، بدن صاف. آرنج‌ها را خم کنید و پایین بروید؛ بعد فشار دهید و بالا بیایید.',
      frames: [{ x: 8.2, y: 21.1, t: 50, d: 1100, hold: 400 }, { x: 15.8, y: 32, t: 60, d: 1200, hold: 500 }],
    },
    kneePush: {
      name: 'شنا روی زانو', secs: 40, view: 'side', prop: 'mat', thumb: 1, fit: [0.94, -3],
      base: { kR: [36, 183], kL: [33, 181], fR: -110, fL: -110, hR: [138, 196], hL: [135, 196], h: -35 },
      text: 'زانوها روی زمین، دست‌ها کمی بازتر از شانه. بدن از زانو تا سر صاف. سینه را به زمین نزدیک کنید و بالا بیایید.',
      frames: [{ x: 2.3, y: 54, t: 52.8, d: 1100, hold: 400 }, { x: 6.7, y: 61.5, t: 66, d: 1200, hold: 500 }],
    },
    pushUp: {
      name: 'شنای کامل', secs: 40, view: 'side', prop: 'mat', thumb: 0, fit: [0.86, -6],
      base: both(TOES, { hR: [147, 196], hL: [144, 196], h: -40 }),
      text: 'روی دست‌ها و پنجه‌ی پا. بدن مثل یک تخته صاف. آرنج‌ها را خم کنید تا سینه به زمین نزدیک شود؛ بعد بالا بیایید.',
      frames: [{ x: 7.1, y: 43.1, t: 69.3, d: 1100, hold: 400 }, { x: 11.6, y: 62.3, t: 84.2, d: 1200, hold: 400 }],
    },
    chairDip: {
      name: 'دیپ پشت بازو با صندلی', secs: 36, view: 'side', prop: 'bench-back', thumb: 1,
      base: { t: -5, kR: [140, GY], kL: [136, GY], hR: [86, 159], hL: [84, 159] },
      text: 'صندلی را به دیوار تکیه دهید. لبه‌ی آن بنشینید، دست‌ها کنار باسن. باسن را جلو بیاورید و با خم کردن آرنج‌ها پایین بروید؛ بعد با فشار دست‌ها بالا بیایید.',
      frames: [{ x: -2, y: 34, d: 1000, hold: 400 }, { x: 0, y: 52, d: 1100, hold: 500 }],
    },

    // ── Strength: tummy and back ──
    plank: {
      name: 'پلانک', secs: 30, view: 'side', prop: 'mat', thumb: 0, fit: [0.88, -5],
      base: both(TOES, { x: 11, t: 80.8, h: -50, aR: [0, 90], aL: [-4, 94] }),
      text: 'روی ساعدها و پنجه‌ی پا بمانید. بدن صاف، شکم سفت؛ باسن نه بالا برود و نه پایین بیفتد. آرام نفس بکشید.',
      frames: [{ y: 57.8, d: 1600, hold: 200 }, { y: 56.6, d: 1600, hold: 200 }],
    },
    climber: {
      name: 'کوهنوردی', secs: 30, view: 'side', prop: 'mat', thumb: 0, fit: [0.86, -6],
      base: both(TOES, { x: 7.1, y: 42, t: 68.5, h: -40, hR: [147, 196], hL: [144, 196] }),
      text: 'در حالت شنا بمانید و زانوها را یکی‌یکی و تند به طرف سینه بیاورید.',
      frames: [{ kR: [102, 186], fR: 60, d: 380, hold: 70 }, { kL: [99, 186], fL: 60, d: 380, hold: 70 }],
    },
    bridge: {
      name: 'پل باسن', secs: 40, view: 'side', prop: 'mat', base: SUP, thumb: 1,
      text: 'به پشت بخوابید، زانوها خم و کف پاها روی زمین. باسن را بالا ببرید تا بدن صاف شود؛ کمی نگه دارید و آرام پایین بیایید.',
      frames: [{ d: 1100, hold: 400 }, { x: 25.1, y: 50, t: -117.7, h: 41.7, d: 1200, hold: 1500 }],
    },
    birdDog: {
      name: 'دست و پای مخالف', secs: 44, view: 'side', prop: 'mat', thumb: 1, fit: [0.88, 0],
      base: { x: -4, y: 39, t: 78, h: -50, kR: [58, 197], kL: [55, 197], fR: -90, fL: -90, hR: [144, 196], hL: [141, 196] },
      text: 'چهار دست و پا شوید. یک دست و پای مخالفش را هم‌زمان صاف کنید و کمی نگه دارید؛ بعد طرف دیگر. کمر صاف بماند.',
      frames: [{ d: 1000, hold: 300 }, { hR: [189, 140], kL: [22, 160], fL: -20, d: 1200, hold: 1800 },
        { d: 1000, hold: 300 }, { hL: [186, 140], kR: [22, 160], fR: -20, d: 1200, hold: 1800 }],
    },
    superman: {
      name: 'سوپرمن', secs: 36, view: 'side', prop: 'mat', base: PRONE, thumb: 1, fit: [0.84, 4],
      text: 'روی شکم بخوابید، دست‌ها جلو. دست‌ها، سینه و پاها را با هم کمی از زمین بلند کنید، نگه دارید و آرام پایین بیاورید.',
      frames: [{ t: 90, h: -55, hR: [189, 192], hL: [187, 192], d: 1100, hold: 500 },
        { t: 80, h: -45, hR: [187, 170], hL: [184, 172], kR: [22, 183], kL: [22, 186], d: 1200, hold: 1500 }],
    },
    crunch: {
      name: 'دراز و نشست کوتاه', secs: 40, view: 'side', prop: 'mat', base: SUP, thumb: 1,
      text: 'به پشت بخوابید، زانوها خم. شانه‌ها را کمی از زمین بلند کنید و دست‌ها را به طرف زانوها ببرید؛ آرام برگردید. گردن را نکشید.',
      frames: [{ d: 1000, hold: 400 }, { t: -66, h: 6, hR: [141, 166], hL: [139, 168], d: 1000, hold: 800 }],
    },
    legRaise: {
      name: 'بالا آوردن پاها', secs: 36, view: 'side', prop: 'mat', thumb: 2, fit: [0.86, 0],
      base: { x: 8, y: 71, t: -88, h: 12, hR: [114, 191], hL: [112, 191] },
      text: 'به پشت بخوابید، دست‌ها کنار بدن. پاها را با هم بالا بیاورید و آرام پایین ببرید، بدون اینکه به زمین بخورند. اگر کمرتان اذیت شد، زانوها را خم کنید.',
      frames: [{ kR: [184, 193], kL: [184, 191], fR: 175, fL: 175, d: 900, hold: 300 },
        { kR: [162, 135], kL: [160, 134], fR: 220, fL: 220, d: 800 },
        { kR: [118, 114], kL: [115, 114], fR: 265, fL: 265, d: 800, hold: 500 },
        { kR: [162, 135], kL: [160, 134], fR: 220, fL: 220, d: 800 }],
    },
    standCrunch: {
      name: 'زانو به آرنج، ایستاده', secs: 40, view: 'front', thumb: 1,
      base: { kR: [115, GY], kL: [85, GY], aR: [120, 110], aL: [120, 110] },
      text: 'دست‌ها پشت سر. یک زانو را از پهلو بالا بیاورید و آرنج همان طرف را به آن نزدیک کنید؛ بعد طرف دیگر.',
      frames: [{ d: 600, hold: 150 }, { t: 14, kR: [116, 146], tsR: 0.5, fR: 40, aR: [70, 140], d: 700, hold: 400 },
        { d: 600, hold: 150 }, { t: -14, kL: [84, 146], tsL: 0.5, fL: 40, aL: [70, 140], d: 700, hold: 400 }],
    },

    // ── Getting the heart going ──
    marchFree: {
      name: 'درجا قدم زدن، بدون کمک', secs: 40, view: 'side', base: STAND_S, thumb: 1,
      text: 'درجا قدم بزنید و دست‌ها را همراه پاها تاب بدهید. زانوها را خوب بالا بیاورید.',
      frames: [{ aR: [0, 10], aL: [0, 10], d: 420, hold: 60 }, { kR: [118, 174], aR: [-26, 22], aL: [34, 40], d: 480, hold: 220 },
        { aR: [0, 10], aL: [0, 10], d: 420, hold: 60 }, { kL: [114, 174], aL: [-26, 22], aR: [34, 40], d: 480, hold: 220 }],
    },
    sideStep: {
      name: 'قدم به پهلو', secs: 40, view: 'front', thumb: 1,
      base: { aR: [12, 10], aL: [12, 10] },
      text: 'دو قدم به راست بروید، دو قدم به چپ. زانوها نرم، و دست‌ها همراه بدن.',
      frames: [
        { x: 0, y: 0, kR: [115, GY], kL: [85, GY], d: 380, hold: 60 },
        { x: 9, y: 3, kR: [134, GY], kL: [85, GY], aR: [38, -10], aL: [38, -10], d: 380 },
        { x: 19, y: 0, kR: [134, GY], kL: [104, GY], d: 380, hold: 120 },
        { x: 9, y: 3, kR: [134, GY], kL: [85, GY], aR: [38, -10], aL: [38, -10], d: 380 },
        { x: 0, y: 0, kR: [115, GY], kL: [85, GY], d: 380, hold: 60 },
        { x: -9, y: 3, kR: [115, GY], kL: [66, GY], aR: [38, -10], aL: [38, -10], d: 380 },
        { x: -19, y: 0, kR: [96, GY], kL: [66, GY], d: 380, hold: 120 },
        { x: -9, y: 3, kR: [115, GY], kL: [66, GY], aR: [38, -10], aL: [38, -10], d: 380 },
      ],
    },
    stepJack: {
      name: 'پروانه‌ی آرام', secs: 36, view: 'front', thumb: 1,
      base: { kR: [115, GY], kL: [85, GY] },
      text: 'یک پا را به پهلو بگذارید و هم‌زمان دست‌ها را بالای سر ببرید؛ برگردید و پای دیگر. بدون پرش.',
      frames: [{ aR: [12, 6], aL: [12, 6], d: 420, hold: 80 }, { x: 6, y: 2, kR: [138, GY], aR: [150, -12], aL: [150, -12], d: 460, hold: 160 },
        { aR: [12, 6], aL: [12, 6], d: 420, hold: 80 }, { x: -6, y: 2, kL: [62, GY], aR: [150, -12], aL: [150, -12], d: 460, hold: 160 }],
    },
    jack: {
      name: 'پروانه', secs: 30, view: 'front', thumb: 2,
      text: 'با یک پرش پاها را باز کنید و دست‌ها را بالای سر ببرید؛ با پرش بعدی برگردید.',
      frames: [{ y: 0, kR: [112, GY], kL: [88, GY], aR: [12, 6], aL: [12, 6], d: 170, hold: 60 },
        { y: -4, kR: [126, 189], kL: [74, 189], aR: [85, -6], aL: [85, -6], d: 170 },
        { y: 6, kR: [138, GY], kL: [62, GY], aR: [152, -12], aL: [152, -12], d: 170, hold: 60 },
        { y: -4, kR: [126, 189], kL: [74, 189], aR: [85, -6], aL: [85, -6], d: 170 }],
    },
    highKnees: {
      name: 'زانو بلند', secs: 30, view: 'side', base: STAND_S, thumb: 0,
      text: 'درجا و تند بدوید و زانوها را تا کمر بالا بیاورید. دست‌ها را هم حرکت بدهید.',
      frames: [{ y: -3, kR: [120, 160], fR: 65, aR: [-34, 70], aL: [44, 80], d: 300, hold: 50 },
        { y: -3, kL: [117, 160], fL: 65, aL: [-34, 70], aR: [44, 80], d: 300, hold: 50 }],
    },
    buttKick: {
      name: 'پاشنه به پشت', secs: 30, view: 'side', base: STAND_S, thumb: 0,
      text: 'درجا بدوید و هر بار پاشنه را به پشت ران نزدیک کنید.',
      frames: [{ kR: [76, 136], fR: -50, aR: [30, 70], aL: [-24, 60], d: 320, hold: 50 },
        { kL: [74, 136], fL: -50, aL: [30, 70], aR: [-24, 60], d: 320, hold: 50 }],
    },
    punches: {
      name: 'مشت‌زنی', secs: 36, view: 'side', thumb: 0,
      base: { y: 5, kR: [112, GY], kL: [90, GY] },
      text: 'زانوها کمی خم، مشت‌ها جلوی صورت. یکی‌یکی و تند به جلو مشت بزنید.',
      frames: [{ t: 6, aR: [86, 4], aL: [18, 132], d: 240, hold: 140 }, { t: 0, aR: [18, 132], aL: [86, 4], d: 240, hold: 140 }],
    },

    // ── Stretching on the floor ──
    kneeHug: {
      name: 'زانو به سینه', secs: 44, sides: true, view: 'side', prop: 'mat', base: SUP, thumb: 1,
      text: 'به پشت بخوابید. یک زانو را با دو دست آرام به طرف سینه بکشید و نگه دارید.',
      frames: [{ d: 1300, hold: 500 }, { kR: [143, 171], fR: 150, hR: [110, 160], hL: [108, 161], d: 1500, hold: 4500 }],
    },
    cobra: {
      name: 'کشش شکم و کمر', secs: 40, view: 'side', prop: 'mat', thumb: 1, fit: [0.84, 4],
      base: both(PRONE, { hR: [128, 196], hL: [126, 196] }),
      text: 'روی شکم بخوابید، کف دست‌ها کنار سینه. با فشار دست‌ها سینه را آرام بالا بیاورید؛ لگن روی زمین بماند. نگه دارید.',
      frames: [{ t: 88, h: -50, d: 1400, hold: 600 }, { t: 55, h: -35, d: 1700, hold: 3500 }],
    },
    seatedFold: {
      name: 'خم شدن نشسته', secs: 44, view: 'side', prop: 'mat', thumb: 1,
      base: { x: -40, y: 78.5, kR: [136, 195], kL: [136, 193], fR: 172, fL: 172 },
      text: 'روی زمین بنشینید، پاها دراز. با کمر صاف آرام به جلو خم شوید و دست‌ها را به طرف پنجه‌ها ببرید. نگه دارید.',
      frames: [{ t: 4, h: 0, hR: [98, 184], hL: [96, 184], d: 1500, hold: 700 }, { t: 42, h: -6, hR: [128, 181], hL: [126, 181], d: 1900, hold: 4200 }],
    },
    childPose: {
      name: 'کشش کمر، روی پاشنه‌ها', secs: 44, view: 'side', prop: 'mat', thumb: 1,
      base: { x: -34, y: 60, kR: [62, 197], kL: [60, 197], fR: -90, fL: -90 },
      text: 'روی زانوها بنشینید و باسن را روی پاشنه‌ها بگذارید. آرام به جلو خم شوید تا پیشانی به زمین نزدیک شود. شل کنید و نفس بکشید.',
      frames: [{ t: 8, h: 0, aR: [20, 50], aL: [18, 50], d: 1500, hold: 700 }, { t: 86, h: 14, aR: [-72, -8], aL: [-70, -8], d: 2000, hold: 4500 }],
    },

    walk: {
      name: 'پیاده‌روی', secs: 0, view: 'side', thumb: 0, base: {},
      text: '',
      frames: [
        { kR: [114, GY], kL: [84, 191], fL: 70, aR: [-24, 16], aL: [26, 24], y: 1.5, d: 360 },
        { kR: [101, GY], kL: [104, 181], fL: 95, aR: [0, 10], aL: [4, 14], y: 0, d: 360 },
        { kR: [84, 191], fR: 70, kL: [114, GY], aR: [26, 24], aL: [-24, 16], y: 1.5, d: 360 },
        { kR: [104, 181], fR: 95, kL: [101, GY], aR: [4, 14], aL: [0, 10], y: 0, d: 360 },
      ],
    },
  };

  // Fill in everything a frame leaves out, once.
  Object.keys(EX).forEach((id) => {
    const ex = EX[id];
    const foot = ex.view === 'front' ? 84 : 90;
    ex.id = id;
    ex.poses = ex.frames.map((f) => {
      const p = Object.assign({ fR: foot, fL: foot }, DEF, ex.base, f);
      if (p.tsR == null) p.tsR = p.ts;
      if (p.tsL == null) p.tsL = p.ts;
      return p;
    });
    ex.cycle = ex.frames.reduce((sum, f) => sum + (f.d || 600) + (f.hold || 0), 0);
  });

  // Which muscles each exercise uses: the main ones, then (after the bar) the helpers.
  const MUS_NAME = {
    quad: 'جلوی ران', ham: 'پشت ران', add: 'داخل ران', glute: 'باسن', calf: 'ساق پا', shin: 'جلوی ساق', hip: 'لگن',
    abs: 'شکم', obl: 'پهلو', chest: 'سینه', back: 'پشت', low: 'کمر',
    delt: 'شانه', bi: 'جلو بازو', tri: 'پشت بازو', fore: 'ساعد', neck: 'گردن', trap: 'سرشانه',
  };
  const MUS = {
    breathe: 'chest | abs', breatheUp: 'chest | abs delt', neckTilt: 'neck trap', neckTurn: 'neck trap', shrug: 'trap | delt',
    sideReach: 'obl | delt', sideBend: 'obl', kneeExt: 'quad', ankle: 'calf shin', sitMarch: 'hip | quad abs', hamstring: 'ham',
    march: 'hip quad | calf', marchFree: 'hip quad | calf delt', heelRaise: 'calf', calfRaise: 'calf', calf: 'calf',
    sideLeg: 'glute | obl', backLeg: 'glute | ham low', oneLeg: 'glute calf | abs',
    squat: 'quad glute | ham', fullSquat: 'quad glute | ham abs', sumoSquat: 'quad add glute', sitStand: 'quad glute', wallSit: 'quad | glute',
    lunge: 'quad glute | ham calf', sideLunge: 'quad add glute', shoulder: 'delt | back', armCircles: 'delt | trap',
    foldStand: 'ham low', seatedFold: 'ham low', childPose: 'low back', kneeHug: 'low glute', cobra: 'abs | low',
    wallPush: 'chest tri | delt', inclinePush: 'chest tri | delt abs', kneePush: 'chest tri | delt abs', pushUp: 'chest tri | delt abs',
    chairDip: 'tri | delt chest', plank: 'abs | delt quad low', climber: 'abs hip | delt quad', bridge: 'glute ham | low',
    birdDog: 'low glute | delt abs', superman: 'low glute | back ham', crunch: 'abs', legRaise: 'abs hip', standCrunch: 'abs obl | hip',
    sideStep: 'glute quad | calf', stepJack: 'delt glute | calf', jack: 'delt calf | quad glute',
    highKnees: 'hip quad | calf abs', buttKick: 'ham | calf', punches: 'delt tri | abs chest', walk: 'quad calf | glute',
  };
  Object.keys(EX).forEach((id) => {
    const parts = (MUS[id] || '').split('|').map((t) => t.trim().split(/\s+/).filter(Boolean)), on = {};
    (parts[1] || []).forEach((k) => { on[k] = 1; });
    parts[0].forEach((k) => { on[k] = 2; });
    EX[id].mus = { on, main: parts[0], names: parts[0].map((k) => MUS_NAME[k]) };
  });

  const SKIP = { d: 1, hold: 1 };
  function mix(a, b, u) {
    const out = {};
    Object.keys(b).forEach((k) => {
      if (SKIP[k]) return;
      const x = a[k], y = b[k];
      if (typeof y === 'number' && typeof x === 'number') out[k] = x + (y - x) * u;
      else if (Array.isArray(y) && Array.isArray(x)) out[k] = y.map((v, i) => x[i] + (v - x[i]) * u);
      else out[k] = y;
    });
    return out;
  }

  function poseAt(ex, ms) {
    const n = ex.poses.length;
    let t = ms % ex.cycle;
    for (let i = 0; i < n; i++) {
      const cur = ex.poses[i], nxt = ex.poses[(i + 1) % n];
      const hold = cur.hold || 0, move = nxt.d || 600;
      if (t < hold) return cur;
      t -= hold;
      if (t < move) { const u = t / move; return mix(cur, nxt, u * u * (3 - 2 * u)); }
      t -= move;
    }
    return ex.poses[0];
  }

  const SVG = '<svg class="fig" viewBox="22 8 170 198" aria-hidden="true">';
  // Moves on the floor sit a little higher in the picture, so they are not stuck to its bottom edge.
  // `floor`: keep the feet on the bottom line (the workout stage has its own floor).
  function frame(ex, floor) {
    const k = ex.fit ? ex.fit[0] : 1, dx = ex.fit ? ex.fit[1] : 0, dy = ex.prop === 'mat' && !floor ? -30 : 0;
    return k === 1 && !dx && !dy ? '<g>' : `<g transform="translate(${n1(107 * (1 - k) + dx)} ${n1(201 * (1 - k) + dy)}) scale(${k})">`;
  }

  const Moves = {
    EX, mix, poseAt,
    // A figure that is told which pose to show: the workout moves it in time with the music.
    puppet(node, id) {
      const ex = EX[id];
      node.innerHTML = SVG + frame(ex, true) + '<g></g><g>' + HEAD + '<g></g></g><g></g></g></svg>';
      const svg = node.firstChild, parts = svg.firstChild.childNodes;
      const back = parts[0], head = parts[1], top = parts[2], faceEl = head.childNodes[1];
      let lastFace = '';
      svg.style.overflow = 'visible';                // on the stage a wide move may reach past the picture's edge
      return {
        // heat: how brightly the working muscles glow (0..1), or null to hide them · cool: a stretch, not an effort
        show(p, blink, heat, cool) {
          const o = draw(p, ex, !!blink, heat == null ? null : { h: heat, cool });
          back.innerHTML = o.back;
          head.setAttribute('transform', o.head);
          if (o.face !== lastFace) { lastFace = o.face; faceEl.innerHTML = o.face; }
          top.innerHTML = o.top;
        },
        flip(on) { svg.style.transform = on ? 'scaleX(-1)' : ''; },
      };
    },
    // A still picture (for lists).
    still(id, which) {
      const ex = EX[id], o = draw(ex.poses[which == null ? (ex.thumb || 0) : which], ex, false, { h: 0.8 });
      return SVG + frame(ex) + o.back + `<g transform="${o.head}">${HEAD}${o.face}</g>` + o.top + '</g></svg>';
    },
    // A moving picture inside `node`. Returns { pause(on), flip(on), stop() }.
    mount(node, id) {
      const ex = EX[id];
      // The head picture stays in place; only the drawn parts are replaced on every frame.
      node.innerHTML = SVG + frame(ex) + '<g></g><g>' + HEAD + '<g></g></g><g></g></g></svg>';
      const svg = node.firstChild, parts = svg.firstChild.childNodes;
      const back = parts[0], head = parts[1], top = parts[2], faceEl = head.childNodes[1];
      const blinkAt = Math.random() * 3000;
      let run = 0, last = performance.now(), paused = false, raf = 0, seen = false, lastFace = '';
      const paint = (p) => {
        const o = draw(p, ex, (run + blinkAt) % 4300 < 150, { h: 0.7 + 0.3 * Math.sin(run / 320) });
        back.innerHTML = o.back;
        head.setAttribute('transform', o.head);
        if (o.face !== lastFace) { lastFace = o.face; faceEl.innerHTML = o.face; }
        top.innerHTML = o.top;
      };
      const tick = (now) => {
        if (svg.isConnected) seen = true;
        else if (seen) return;                       // the screen was closed
        if (!paused) run += Math.min(80, now - last);
        last = now;
        paint(poseAt(ex, run));
        raf = requestAnimationFrame(tick);
      };
      paint(ex.poses[0]);
      raf = requestAnimationFrame(tick);
      return {
        pause(on) { paused = !!on; },
        flip(on) { svg.style.transform = on ? 'scaleX(-1)' : ''; },
        stop() { cancelAnimationFrame(raf); },
      };
    },
  };

  window.Moves = Moves;
})();
