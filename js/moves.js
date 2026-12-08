/* The drawn figure that shows each exercise, and the exercises themselves.
 * A pose is a few numbers: where the hips are, how far the body leans, and
 * where the hands and feet go. The figure is redrawn smoothly between poses,
 * so nothing here needs a video or a picture file. */
(function () {
  'use strict';
  const D = Math.PI / 180;
  const GY = 194;                              // ankle height when standing
  const TH = 38, SH = 38, UA = 27, FA = 25, TORSO = 50;
  const HIP_Y = GY - TH - SH;
  const K = {
    skin: '#f3cfa9', hair: '#c3c9d8', ink: '#1f2547', cheek: '#f0a39a',
    shirt: '#12a19a', shirtFar: '#0b7f7b', leg: '#1c2b63', legFar: '#131d47',
    shoe: '#d3405c', shoeFar: '#a92b45', wood: '#dba856', woodDark: '#b98229', woodLight: '#ecc98a',
  };

  // x, y: hips moved from the standing spot · t: body lean · h: head tilt · look: head turn (-1..1)
  // aR/aL: arm angles [upper, elbow bend] · hR/hL: or a point the hand holds
  // lR/lL: leg angles [thigh, knee bend] · kR/kL: or a point where the ankle is
  // fR/fL: foot angle · ts (tsR/tsL): how long the thigh looks when it points at the viewer
  const DEF = { x: 0, y: 0, t: 0, h: 0, look: 0, shrug: 0, ts: 1, aR: [8, 6], aL: [8, 6], lR: [0, 0], lL: [0, 0] };

  const n1 = (v) => Math.round(v * 10) / 10;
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
    const ha = (p.t + p.h) * D;
    const head = [neck[0] + 15 * Math.sin(ha), neck[1] - 15 * Math.cos(ha)];
    const sc = add(hip, up, TORSO - 7 + p.shrug);
    const sw = front ? 15 : 0, hw = front ? 8.5 : 0;
    const S = { R: add(sc, right, sw), L: add(sc, right, -sw) };
    const H = { R: [hip[0] + hw, hip[1]], L: [hip[0] - hw, hip[1]] };
    const out = { hip, up, head, S, H, arm: {}, leg: {}, foot: {} };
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
      const f = dirx(p['f' + s], sign), a = out.leg[s][1];
      out.foot[s] = [add(a, f, -3), add(a, f, 11)];
    });
    return out;
  }

  const seg = (pts, w, col) =>
    `<path d="M${pts.map(pt).join('L')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const bar = (x1, y1, x2, y2, w, col) => seg([[x1, y1], [x2, y2]], w, col);

  function prop(kind) {
    if (kind === 'sit-side') {
      return bar(66, 168, 64, 200, 6, K.woodDark) + bar(108, 168, 110, 200, 6, K.woodDark) +
        bar(62, 165, 57, 100, 7, K.wood) + bar(62, 166, 112, 166, 8, K.wood);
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
    if (kind === 'wall') {
      return `<rect x="171" y="12" width="15" height="190" rx="4" fill="#e9dfc6"/>` +
        [40, 78, 116, 154].map((y) => bar(173, y, 184, y, 1.5, '#d6c9a8')).join('');
    }
    return '';
  }

  function draw(p, scene) {
    const front = scene.view === 'front';
    const s = solve(p, front);
    const arm = (k, far) => seg([s.S[k], s.arm[k][0], s.arm[k][1]], 10, far ? K.shirtFar : K.shirt) +
      `<circle cx="${n1(s.arm[k][1][0])}" cy="${n1(s.arm[k][1][1])}" r="5.4" fill="${K.skin}"/>`;
    const leg = (k, far) => seg([s.H[k], s.leg[k][0], s.leg[k][1]], 12.5, far ? K.legFar : K.leg) +
      seg(s.foot[k], 9, far ? K.shoeFar : K.shoe);
    const torso = seg([add(s.hip, s.up, 5), add(s.hip, s.up, TORSO - 12)], front ? 31 : 23, K.shirt);
    const pelvis = front ? seg([s.H.L, s.H.R], 14, K.leg) : `<circle cx="${n1(s.hip[0])}" cy="${n1(s.hip[1])}" r="7.5" fill="${K.leg}"/>`;
    const neck = seg([add(s.hip, s.up, TORSO - 5), s.head], 7.5, K.skin);
    const lk = n1(p.look * 5);
    const face = front
      ? `<path d="M-13 -2.5A13 13 0 0 1 13 -2.5Q7 -9 0 -8.2Q-7 -9 -13 -2.5Z" fill="${K.hair}"/>
         <circle cx="${-8 + lk * 0.7}" cy="4.6" r="2.3" fill="${K.cheek}" opacity=".55"/><circle cx="${8 + lk * 0.7}" cy="4.6" r="2.3" fill="${K.cheek}" opacity=".55"/>
         <circle cx="${-4.6 + lk}" cy="0.6" r="1.6" fill="${K.ink}"/><circle cx="${4.6 + lk}" cy="0.6" r="1.6" fill="${K.ink}"/>
         <path d="M${-3.8 + lk} 5.6Q${lk} 9 ${3.8 + lk} 5.6" fill="none" stroke="${K.ink}" stroke-width="1.6" stroke-linecap="round"/>`
      : `<circle cx="12.6" cy="2" r="2.2" fill="${K.skin}"/>
         <path d="M-12.4 5A13 13 0 0 1 11 -7Q3 -9.500 -3 -5Q-6.500 -1 -7 5Z" fill="${K.hair}"/>
         <circle cx="7.600" cy="4.800" r="2.200" fill="${K.cheek}" opacity=".5"/>
         <circle cx="6.400" cy="-0.400" r="1.600" fill="${K.ink}"/>
         <path d="M6 6.400Q8.800 8.400 11 5.800" fill="none" stroke="${K.ink}" stroke-width="1.600" stroke-linecap="round"/>`;
    const head = `<g transform="translate(${pt(s.head)}) rotate(${n1(p.t + p.h)})"><circle r="13" fill="${K.skin}"/>${face}</g>`;
    const shadow = `<ellipse cx="${n1((s.hip[0] + s.leg.R[1][0] + s.leg.L[1][0]) / 3)}" cy="201" rx="36" ry="5" fill="#1c2b63" opacity=".1"/>`;
    return shadow + prop(scene.prop) + (front
      ? leg('L') + leg('R') + pelvis + torso + neck + arm('L') + arm('R') + head
      : arm('L', true) + leg('L', true) + pelvis + torso + neck + leg('R') + head + arm('R'));
  }

  // ── Starting positions ─────────────────────────────────────
  const SIT_F = { y: 37, ts: 0.28, kR: [112, GY], kL: [88, GY], aR: [14, -50], aL: [14, -50] };
  const SIT_S = { x: -16, y: 38, kR: [124, GY], kL: [121, GY], aR: [14, 62], aL: [12, 60] };
  const HOLD_S = { x: -8, hR: [129, 108], kR: [93, GY], kL: [90, GY] };
  const HOLD_F = { x: -8, hR: [143, 108], kR: [100.5, GY], kL: [83.5, GY] };
  const STAND_F = { lR: [8, -6], lL: [8, -6] };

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

  // secs: how long the exercise runs · sides: halfway through, the picture turns
  // over and they are asked to change sides · thumb: which pose to show in lists
  const EX = {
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
      base: Object.assign({}, SIT_F, { aR: [7, 4], aL: [7, 4] }),
      text: 'شانه‌ها را به سمت گوش‌ها بالا ببرید، کمی نگه دارید و آرام رها کنید.',
      frames: [{ shrug: 0, d: 900, hold: 900 }, { shrug: 10, d: 900, hold: 1300 }],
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
      frames: [{ d: 700, hold: 300 }, { fR: 132, fL: 132, d: 800, hold: 1100 }, { d: 700, hold: 300 },
        { kR: [124, 187], kL: [121, 187], fR: 58, fL: 58, d: 800, hold: 1100 }],
    },
    sitMarch: {
      name: 'قدم‌زدن نشسته', secs: 40, view: 'side', prop: 'sit-side', base: SIT_S, thumb: 1,
      text: 'روی صندلی، زانوها را یکی‌یکی بالا بیاورید؛ مثل قدم زدن.',
      frames: [{ d: 500, hold: 150 }, { kR: [121, 181], d: 650, hold: 350 }, { d: 500, hold: 150 }, { kL: [118, 181], d: 650, hold: 350 }],
    },
    hamstring: {
      name: 'کشش پشت پا', secs: 44, sides: true, view: 'side', prop: 'sit-side', thumb: 1,
      base: Object.assign({}, SIT_S, { kR: [154, 189], fR: 140 }),
      text: 'یک پا را جلو دراز کنید، پاشنه روی زمین. با کمر صاف، آرام به جلو خم شوید و نگه دارید.',
      frames: [{ t: 0, aR: [30, 40], aL: [30, 40], d: 1500, hold: 800 }, { t: 24, h: -8, aR: [48, 22], aL: [48, 22], d: 1900, hold: 4200 }],
    },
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
    wallPush: {
      name: 'شنا روی دیوار', secs: 40, view: 'side', prop: 'wall', thumb: 1,
      base: { kR: [112, GY], kL: [108, GY], hR: [168, 84], hL: [168, 86] },
      text: 'رو به دیوار بایستید، کف دست‌ها روی دیوار. آرنج‌ها را خم کنید و به دیوار نزدیک شوید؛ بعد فشار دهید و برگردید.',
      frames: [{ x: 15, y: 1, t: 9, d: 1200, hold: 500 }, { x: 23, y: 2, t: 21, d: 1300, hold: 700 }],
    },
    oneLeg: {
      name: 'ایستادن روی یک پا', secs: 40, sides: true, view: 'front', prop: 'hold-front', base: HOLD_F, thumb: 1,
      text: 'صندلی را بگیرید. یک پا را کمی از زمین بلند کنید و تعادل‌تان را نگه دارید.',
      frames: [{ d: 1000, hold: 500 }, { kL: [82, 170], tsL: 0.45, fL: 30, d: 1100, hold: 4000 }],
    },
    breatheUp: {
      name: 'نفس عمیق، ایستاده', secs: 32, view: 'front', base: STAND_F, thumb: 1,
      text: 'بایستید. با بالا بردن دست‌ها نفس بکشید و با پایین آوردن، آرام بیرون بدهید.',
      frames: BREATH,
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
    const foot = ex.view === 'front' ? 62 : 90;
    ex.id = id;
    ex.poses = ex.frames.map((f) => {
      const p = Object.assign({ fR: foot, fL: foot }, DEF, ex.base, f);
      if (p.tsR == null) p.tsR = p.ts;
      if (p.tsL == null) p.tsL = p.ts;
      return p;
    });
    ex.cycle = ex.frames.reduce((sum, f) => sum + (f.d || 600) + (f.hold || 0), 0);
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

  const Moves = {
    EX,
    // A still picture (for lists).
    still(id, frame) {
      const ex = EX[id];
      return SVG + draw(ex.poses[frame == null ? (ex.thumb || 0) : frame], ex) + '</svg>';
    },
    // A moving picture inside `node`. Returns { pause(on), flip(on), stop() }.
    mount(node, id) {
      const ex = EX[id];
      node.innerHTML = SVG + '</svg>';
      const svg = node.firstChild;
      let run = 0, last = performance.now(), paused = false, raf = 0, seen = false;
      const tick = (now) => {
        if (svg.isConnected) seen = true;
        else if (seen) return;                       // the screen was closed
        if (!paused) run += Math.min(80, now - last);
        last = now;
        svg.innerHTML = draw(poseAt(ex, run), ex);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      svg.innerHTML = draw(ex.poses[0], ex);
      return {
        pause(on) { paused = !!on; },
        flip(on) { svg.style.transform = on ? 'scaleX(-1)' : ''; },
        stop() { cancelAnimationFrame(raf); },
      };
    },
  };

  window.Moves = Moves;
})();
