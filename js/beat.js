/* ریتم — the workout music, made on the phone itself (there are no sound files).
 * A small drum machine and a few synths follow one beat clock. The workout draws
 * everything from that same clock, so the picture and the music cannot drift apart.
 *
 *   Beat.start({ bpm, style, plan, cues })   style: power | cardio | chill | night
 *   Beat.now()                               which beat we are on (a fraction)
 *   plan: [{ b, e, muffle, lift, drop }]     from beat b on: energy 0-4, drums behind a
 *                                            wall, key raised, 'big'/'small' entrance
 *   cues: [{ b, k, n, d }]                   sounds that belong to the workout itself:
 *                                            tap, hold (d beats), cnt, go, done, win */
(function () {
  'use strict';
  const { store, Sound } = App.util;

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const TONES = { m: [0, 3, 7], M: [0, 4, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 3, 7, 14] };
  // key: the lowest root (a MIDI note) · bars: how long each chord lasts
  const STYLES = {
    power: { key: 45, bars: 1, prog: [[0, 'm'], [-4, 'M'], [3, 'M'], [-2, 'M']] },          // Am F C G
    cardio: { key: 50, bars: 1, prog: [[0, 'm'], [-2, 'M'], [-4, 'M'], [-2, 'M']] },        // Dm C Bb C
    chill: { key: 53, bars: 1, prog: [[0, 'M7'], [-1, 'm7'], [-3, 'm7'], [-5, 'M7']] },     // Fmaj7 Em7 Dm7 Cmaj7
    night: { key: 57, bars: 2, prog: [[0, 'm9'], [-4, 'M7']] },                             // Am9 Fmaj7
  };
  const ARP = [0, 1, 2, 1, 0, 2, 1, 2];
  // A two-bar tune for the top level, in steps of the key's own scale (it fits every chord).
  const HOOK = { 0: 7, 3: 10, 6: 12, 10: 10, 12: 7, 16: 12, 19: 15, 22: 12, 24: 10, 28: 7 };

  // Everything that makes sound, for one audio context: the phone's, or one that
  // renders into memory so the music can be measured without speakers.
  function Kit(ctx) {
    const out = ctx.createGain(), comp = ctx.createDynamicsCompressor();
    out.gain.value = 0.85;
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
    // After the compressor a soft ceiling, so the loudest moments (a crash on top of a full
    // bar) round off instead of crackling on a phone speaker.
    const ceil = ctx.createWaveShaper(), curve = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(1.5 * x) / Math.tanh(1.5) * 0.94; }
    ceil.curve = curve; ceil.oversample = '2x';
    out.connect(comp); comp.connect(ceil); ceil.connect(ctx.destination);
    const music = ctx.createGain(), fx = ctx.createGain();
    music.connect(out); fx.connect(out);
    const drums = ctx.createBiquadFilter();                    // closes during a rest, so the beat sounds far away
    drums.type = 'lowpass'; drums.frequency.value = 18000; drums.Q.value = 0.7; drums.connect(music);
    const pad = ctx.createGain(); pad.connect(music);          // ducks under every kick, which makes the music "pump"
    const send = ctx.createGain(), delay = ctx.createDelay(1.5), back = ctx.createGain(), wet = ctx.createBiquadFilter();
    send.gain.value = 0.3; back.gain.value = 0.36; wet.type = 'lowpass'; wet.frequency.value = 2800;
    send.connect(delay); delay.connect(wet); wet.connect(back); back.connect(delay); wet.connect(music);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    for (let d = nb.getChannelData(0), i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    function hiss(t, dur, v, type, freq, q, dest, sweep) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = nb; s.loop = true;
      f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 0.7;
      if (sweep) {
        f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.96); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      } else {
        g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      }
      s.connect(f); f.connect(g); g.connect(dest);
      s.start(t, Math.random()); s.stop(t + dur + 0.03);
    }
    // One note: o = { cut, to, q, a (attack), det, hold (stay loud for this long, then fade) }
    function note(t, midi, dur, v, type, dest, o) {
      o = o || {};
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type; osc.frequency.value = hz(midi);
      if (o.det) osc.detune.value = o.det;
      let last = osc;
      if (o.cut) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.cut, t);
        if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
        osc.connect(f); last = f;
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + (o.a || 0.006));
      if (o.hold) g.gain.setValueAtTime(v, t + o.hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      last.connect(g); g.connect(dest);
      if (o.echo) g.connect(send);
      osc.start(t); osc.stop(t + dur + 0.04);
      return osc;
    }
    function kick(t, v, soft) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(soft ? 125 : 172, t);
      o.frequency.exponentialRampToValueAtTime(soft ? 52 : 46, t + (soft ? 0.09 : 0.12));
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (soft ? 0.22 : 0.3));
      o.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.34);
      // the knock on top, which is the part a phone's small speaker can actually play
      const k = ctx.createOscillator(), kg = ctx.createGain();
      k.type = 'triangle';
      k.frequency.setValueAtTime(soft ? 300 : 430, t); k.frequency.exponentialRampToValueAtTime(115, t + 0.05);
      kg.gain.setValueAtTime(v * (soft ? 0.35 : 0.55), t); kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      k.connect(kg); kg.connect(drums); k.start(t); k.stop(t + 0.09);
    }
    function snare(t, v, rim) {
      hiss(t, rim ? 0.06 : 0.17, v, 'bandpass', rim ? 2500 : 1900, 0.8, drums);
      note(t, rim ? 62 : 55, rim ? 0.05 : 0.09, v * 0.55, 'triangle', drums);
    }
    function clap(t, v) {
      [0, 0.011, 0.023].forEach((d) => hiss(t + d, 0.022, v, 'bandpass', 1350, 1.3, drums));
      hiss(t + 0.03, 0.13, v * 0.8, 'bandpass', 1350, 1.1, drums);
    }
    const hat = (t, v, open) => hiss(t, open ? 0.24 : 0.045, v, 'highpass', 7600, 0.7, drums);
    const crash = (t, v) => hiss(t, 1.2, v, 'highpass', 4300, 0.7, music);
    function riser(t, dur) {
      hiss(t, dur, 0.2, 'bandpass', 320, 1.4, music, 7200);
      const o = note(t, 57, dur, 0.05, 'sawtooth', music, { cut: 500, to: 4200, a: dur * 0.9 });
      o.frequency.exponentialRampToValueAtTime(hz(81), t + dur);
    }
    function boom(t, v) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.5);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      o.connect(g); g.connect(music); o.start(t); o.stop(t + 0.85);
      note(t, 45, 0.3, v * 0.4, 'triangle', music);
    }
    const duck = (t, depth, len) => { pad.gain.setValueAtTime(1 - depth, t); pad.gain.linearRampToValueAtTime(1, t + len); };
    function chord(t, list, dur, v, cut, slow) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), a = slow ? Math.min(1.6, dur * 0.3) : 0.05;
      f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a);
      g.gain.setValueAtTime(v, t + dur - (slow ? 0.8 : 0.12)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (slow ? 0.4 : 0.02));
      f.connect(g); g.connect(pad);
      list.forEach((m, i) => {
        const o = ctx.createOscillator();
        o.type = slow ? 'triangle' : 'sawtooth'; o.frequency.value = hz(m); o.detune.value = i % 2 ? 7 : -7;
        o.connect(f); o.start(t); o.stop(t + dur + 0.5);
      });
    }
    // An electric-piano stab, for the calm style.
    const keys = (t, list, v) => list.forEach((m, i) => {
      note(t + i * 0.012, m, 1.5, v, 'triangle', music, { cut: 2400, to: 700, echo: true });
      note(t + i * 0.012, m + 12, 0.5, v * 0.25, 'sine', music);
    });
    const bell = (t, m, v) => { note(t, m, 0.7, v, 'sine', music, { echo: true }); note(t, m + 19, 0.25, v * 0.2, 'sine', music); };

    let seen = null;
    function at(song, beat) {                       // the part of the plan this beat belongs to, and the next one
      const p = song.plan;
      let i = 0;
      while (i < p.length - 1 && p[i + 1].b <= beat + 1e-6) i++;
      return { cur: p[i] || { b: 0, e: 1 }, next: p[i + 1] || null };
    }
    function harmony(song, beat, sec) {
      const st = STYLES[song.style], bar = Math.floor(beat / 4);
      const ch = st.prog[Math.floor(bar / st.bars) % st.prog.length];
      return { st, bar, root: st.key + ch[0] + (sec.lift || 0), tones: TONES[ch[1]], key: st.key + (sec.lift || 0) };
    }

    // One sixteenth of music.
    function step(s, t, song) {
      const { cur: sec, next } = at(song, s / 4), E = sec.e, spb = 60 / song.bpm;
      const { st, bar, root, tones, key } = harmony(song, s / 4, sec);
      const pos = s % 16, beatPos = s % 4;
      if (sec !== seen) {                           // a new part begins: open or close the wall in front of the drums
        seen = sec;
        drums.frequency.cancelScheduledValues(t);
        drums.frequency.setTargetAtTime(sec.muffle ? 620 : 18000, t, sec.muffle ? 0.2 : 0.02);
        delay.delayTime.setValueAtTime(Math.min(1.4, spb * 0.75), t);
        music.gain.setTargetAtTime(song.style === 'chill' ? 1.5 : song.style === 'night' ? 0.5 : 1, t, 0.05);   // the styles come out equally loud
      }
      const enter = Math.abs(s - sec.b * 4) < 0.01;
      const calm = song.style === 'chill' || song.style === 'night';
      if (enter && sec.drop) { crash(t, calm ? 0.07 : sec.drop === 'big' ? 0.3 : 0.16); if (sec.drop === 'big') boom(t, 0.8); }
      // the run-up to the next part: a rising hiss, a drum roll, and one beat without the kick
      const left = next && next.drop ? Math.round(next.b * 4) - s : 99;
      const big = left <= 16 && next.drop === 'big', small = left <= 4 && next && next.drop === 'small';
      if (big && left === 16) riser(t, 4 * spb);
      if (big && left > 8 && pos % 2 === 0) snare(t, 0.16);
      if (big && left <= 8) snare(t, 0.16 + (8 - left) * 0.045);
      if (small && !calm) snare(t, 0.2 + (4 - left) * 0.06);
      const noKick = (big && left <= 4);
      const fill = big || (small && !calm);

      if (song.style === 'power' || song.style === 'cardio') {
        const fast = song.style === 'cardio';
        if ((E >= 1 ? beatPos === 0 : pos % 8 === 0) && !noKick) { kick(t, E >= 1 ? 0.95 : 0.55, E < 1); duck(t, E >= 2 ? 0.6 : 0.35, spb * 0.55); }
        if (E >= 1 && (pos === 4 || pos === 12) && !fill) { snare(t, E >= 2 ? 0.42 : 0.26); if (E >= 2) clap(t, 0.26); }
        if (E >= 1 && beatPos === 2) hat(t, 0.13 + E * 0.02, E >= 2 && pos === 14 && bar % 2 === 1);
        if (E >= 3 && s % 2 === 1) hat(t, 0.06);
        // bass
        if (E < 1) { if (pos === 0) note(t, root, spb * 3.4, 0.2, 'sawtooth', music, { cut: 420, to: 220, q: 2, a: 0.03 }); }
        else if (fast && E >= 2) { if (s % 2 === 0) note(t, root + (beatPos === 2 ? 12 : 0), spb * 0.42, 0.26, 'sawtooth', music, { cut: 1300, to: 260, q: 3 }); }
        else if (beatPos === 2 || (E >= 3 && (pos === 7 || pos === 15))) note(t, root + (beatPos === 3 ? 12 : 0), spb * (beatPos === 3 ? 0.22 : 0.44), 0.28, 'sawtooth', music, { cut: 1100, to: 240, q: 3 });
        if (pos === 0) chord(t, tones.map((x) => root + 12 + x), spb * 4, [0.085, 0.07, 0.06, 0.05, 0.05][E], 650 + E * 520);
        if (E >= (fast ? 2 : 3) && (E >= 4 || s % 2 === 0)) {
          const k = ARP[(s >> (E >= 4 ? 0 : 1)) % 8];
          note(t, root + 24 + tones[k % tones.length] + (E >= 4 && pos >= 8 ? 12 : 0), 0.17, 0.062, 'square', music, { cut: 2600, to: 900, echo: true });
        }
        const h = E >= 4 ? HOOK[s % 32] : null;
        if (h != null) note(t, key + 24 + h, spb * 0.7, 0.085, 'sawtooth', music, { cut: 3200, to: 1200, q: 2, echo: true });
      } else if (song.style === 'chill') {
        if (E >= 1 && (pos === 0 || pos === 10) && !noKick) { kick(t, 0.6, true); duck(t, 0.25, spb * 0.5); }
        if (E >= 1 && (pos === 4 || pos === 12) && !fill) snare(t, 0.17, true);
        if (E >= 2 && s % 2 === 0) hat(t, beatPos === 2 ? 0.09 : 0.05);
        if (pos === 0 || pos === 6) keys(t, tones.map((x) => root + x + (x < 5 ? 12 : 0)), pos === 0 ? 0.085 : 0.055);
        if (pos === 0) note(t, root - 12, spb * 1.5, 0.2, 'square', music, { cut: 800, to: 260, a: 0.02 });
        if (E >= 1 && (pos === 10 || pos === 14)) note(t, root - 12 + (pos === 14 ? 7 : 0), spb * 0.5, 0.16, 'square', music, { cut: 800, to: 260 });
        if (E >= 3 && s % 2 === 0) bell(t, root + 12 + tones[ARP[(s >> 1) % 8] % tones.length] + (pos >= 8 ? 12 : 0), 0.045);
      } else {                                      // night: slow and soft, with only a hint of a pulse
        if (pos === 0 && bar % st.bars === 0) chord(t, tones.map((x) => root + x).concat(root - 12), spb * 4 * st.bars, 0.11, 900, true);
        if (pos % 8 === 0) { kick(t, 0.28, true); }
        if (E >= 1 && (pos === 0 || pos === 6 || pos === 12) && bar % 2 === 0) bell(t, root + 12 + tones[(pos / 6 + bar) % tones.length | 0], 0.05);
      }
    }

    // The sounds of the workout itself (a tile reaching the line, a count-in, a finished move).
    function cue(c, t, song) {
      const sec = at(song, c.b).cur, { root, tones } = harmony(song, c.b, sec), spb = 60 / song.bpm, soft = song.style === 'night';
      if (c.k === 'tap') {
        const m = root + 24 + tones[(c.n || 0) % tones.length];
        if (soft) bell(t, m - 12, 0.07);
        else { note(t, m, 0.2, 0.15, 'triangle', fx, { cut: 3600, to: 1200 }); hiss(t, 0.02, 0.05, 'highpass', 5200, 0.7, fx); }
      } else if (c.k === 'hold') {                  // a note that swells for as long as the pose is held, then rings out
        const dur = Math.max(0.3, (c.d || 2) * spb);
        note(t, root + 12, dur, soft ? 0.045 : 0.075, soft ? 'triangle' : 'sawtooth', fx, { cut: 380, to: soft ? 1200 : 2600, q: 4, a: dur * 0.85 });
        [0, 1, 2].forEach((i) => note(t + dur + i * 0.07, root + 24 + tones[i % tones.length] + (i === 2 ? 12 : 0), 0.3, soft ? 0.06 : 0.12, 'triangle', fx, { echo: true }));
      } else if (c.k === 'cnt') note(t, 81, 0.1, soft ? 0.07 : 0.15, 'sine', fx);
      else if (c.k === 'go') note(t, 88, 0.26, soft ? 0.08 : 0.17, 'sine', fx);
      else if (c.k === 'done') [0, 1, 2, 3].forEach((i) => note(t + i * 0.075, root + 24 + [0, 4, 7, 12][i], 0.34, soft ? 0.06 : 0.12, 'triangle', fx, { echo: true }));
      else if (c.k === 'win') {
        boom(t, soft ? 0.3 : 0.8); crash(t, soft ? 0.1 : 0.3);
        [0, 7, 12, 16, 19, 24].forEach((x, i) => note(t + i * 0.09, root + 12 + x, 1.8, 0.1, 'triangle', fx, { echo: true }));
      }
    }
    return { step, cue, out, music, reset() { seen = null; } };
  }

  // ── The clock, and what is playing ─────────────────────────
  let ctx = null, kit = null, song = null, cues = [], cueI = 0, nextStep = 0, timer = 0;
  let running = false, paused = false, anchorT = 0, anchorBeat = 0, held = 0;
  let lastC = -1, lastP = 0, skew = 0, off = 0, onAudio = false;

  // Seconds on a clock that never stops: the sound card's while it is playing (so the
  // picture follows what is heard), the ordinary one otherwise (so a silent phone still works).
  function clock() {
    const p = performance.now() / 1000;
    if (ctx && ctx.state === 'running') {
      const c = ctx.currentTime;
      if (c !== lastC) { lastC = c; lastP = p; }
      const est = lastC + Math.min(0.06, p - lastP);            // the sound card's clock moves in small jumps; fill in between
      if (!onAudio) { skew = p + off - est; onAudio = true; }   // carry on from where the other clock was
      off = est + skew - p;
      return est + skew;
    }
    onAudio = false;
    return p + off;
  }
  const musicPref = () => { const m = store.get('music', null); return m == null ? Sound.on : !!m; };

  function aim(beat) {                              // "now" is this beat
    anchorBeat = beat; anchorT = clock(); held = beat;
    nextStep = Math.ceil(beat * 4 - 1e-6);
    cueI = 0;
    while (cueI < cues.length && cues[cueI].b < beat - 1e-6) cueI++;
    if (kit) kit.reset();
  }
  function pump() {
    if (!running || paused) return;
    const now = clock(), live = !!kit && ctx.state === 'running', far = now + 0.2, spb = 60 / song.bpm;
    for (;;) {
      const st = anchorT + (nextStep / 4 - anchorBeat) * spb;
      if (st > far) break;
      if (live && st > now - 0.03) kit.step(nextStep, Math.max(ctx.currentTime, st - skew), song);
      nextStep++;
    }
    while (cueI < cues.length) {
      const c = cues[cueI], ct = anchorT + (c.b - anchorBeat) * spb;
      if (ct > far) break;
      if (live && ct > now - 0.06) kit.cue(c, Math.max(ctx.currentTime, ct - skew), song);
      cueI++;
    }
  }

  const Beat = {
    STYLES,
    get on() { return running; },
    get paused() { return paused; },
    get music() { return musicPref(); },
    get heard() { return !!kit && ctx.state === 'running'; },
    start(o) {
      this.stop();
      song = { bpm: o.bpm, style: o.style, plan: o.plan || [{ b: 0, e: 1 }] };
      cues = (o.cues || []).slice().sort((a, b) => a.b - b.b);
      Sound.ensure();
      ctx = Sound.ctx || null;
      // On an iPhone this lets the music play even when the ring switch is on silent.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* not this phone */ }
      if (ctx) {
        try { kit = Kit(ctx); kit.music.gain.value = musicPref() ? 1 : 0; } catch (e) { kit = null; }
      }
      running = true; paused = false;
      aim(o.from || 0);
      timer = setInterval(pump, 40);
      pump();
    },
    stop(fade) {
      if (!running) return;
      running = false; paused = false;
      clearInterval(timer);
      const k = kit;
      kit = null;
      if (k) {
        const t = ctx.currentTime, f = fade || 0.12;
        try { k.out.gain.cancelScheduledValues(t); k.out.gain.setValueAtTime(k.out.gain.value, t); k.out.gain.linearRampToValueAtTime(0.0001, t + f); } catch (e) { /* already gone */ }
        setTimeout(() => { try { k.out.disconnect(); } catch (e) { /* already gone */ } }, f * 1000 + 250);
      }
      try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* not this phone */ }
    },
    now() { return !running || paused ? held : anchorBeat + (clock() - anchorT) * song.bpm / 60; },
    pump,
    pause() {
      if (!running || paused) return;
      held = this.now(); paused = true;
      if (kit) { const t = ctx.currentTime; kit.out.gain.cancelScheduledValues(t); kit.out.gain.setTargetAtTime(0.0001, t, 0.03); }
    },
    resume() {
      if (!running || !paused) return;
      Sound.ensure();
      paused = false;
      aim(held);
      if (kit) { const t = ctx.currentTime; kit.out.gain.cancelScheduledValues(t); kit.out.gain.setTargetAtTime(0.85, t + 0.02, 0.03); }
      pump();
    },
    seek(beat) { if (!running) return; held = beat; if (!paused) { aim(beat); pump(); } },
    tempo(bpm) { if (!running) return; const b = this.now(); song.bpm = bpm; if (!paused) aim(b); },
    get bpm() { return song ? song.bpm : 0; },
    setMusic(on) {
      store.set('music', !!on);
      if (kit) kit.music.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.05);
    },
    // For checking the music without speakers: renders `secs` of a song into memory.
    render(secs, o) {
      const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const oc = new OC(1, Math.ceil(secs * 44100), 44100), k = Kit(oc);
      const sg = { bpm: o.bpm, style: o.style, plan: o.plan || [{ b: 0, e: o.e == null ? 2 : o.e }] }, s16 = 15 / sg.bpm;
      for (let s = 0; s * s16 < secs; s++) k.step(s, s * s16, sg);
      (o.cues || []).forEach((c) => { if (c.b * 4 * s16 < secs) k.cue(c, c.b * 4 * s16, sg); });
      return oc.startRendering();
    },
  };
  window.Beat = Beat;
})();
