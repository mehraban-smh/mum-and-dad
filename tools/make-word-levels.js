#!/usr/bin/env node
/* Builds js/word-levels.js (window.WORD_LEVELS) for the واژه‌چین word game from tools/lexicon-fa.txt.
 *
 *   node tools/make-word-levels.js            write js/word-levels.js and print a summary
 *   node tools/make-word-levels.js --all      keep every valid level, not only the most everyday ones
 *   node tools/make-word-levels.js --words    also list every distinct required word (for proofreading)
 *   node tools/make-word-levels.js --dry      print the summary only, write nothing
 *
 * Lexicon format: one entry per line, "word<TAB>tier" (1 = very common, 2 = common, 3 = bonus only).
 * No dependencies. The output is deterministic: the same lexicon always gives the same file.
 * Level order: a gradual ramp (4-letter wheels first, then 5, 6 and 7 letters join in, see RAMP below).
 * Run tools/check-word-levels.js afterwards.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LEXICON = path.join(__dirname, 'lexicon-fa.txt');
const EXISTING = path.join(ROOT, 'js', 'words.js');
const OUT = path.join(ROOT, 'js', 'word-levels.js');

const ALLOWED = new Set([...'اآبپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی']);
const MIN_BASE = 4;
const MAX_BASE = 7;
const MIN_REQUIRED = 3;
const MAX_REQUIRED = { 4: 5, 5: 6, 6: 6, 7: 6 }; // most words a level may demand, by wheel size
// Tier-1 sub-words are taken first; tier-2 ones only top a level up to this many required words.
const TOP_UP_TO = { 4: 4, 5: 4, 6: 5, 7: 5 };
const SEED = 0x5eed1404;

const args = new Set(process.argv.slice(2));
const norm = (s) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, '');
const chars = (s) => [...s];
const keyOf = (s) => chars(s).sort().join('');

function fail(msg) {
  console.error('make-word-levels: ' + msg);
  process.exit(1);
}

// ── Lexicon ────────────────────────────────────────────────
function readLexicon() {
  if (!fs.existsSync(LEXICON)) fail('missing ' + LEXICON);
  const tierOf = new Map();
  const problems = [];
  fs.readFileSync(LEXICON, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/^﻿/, '').trim();
    if (!line || line.startsWith('#')) return;
    const parts = line.split('\t');
    const word = norm((parts[0] || '').trim());
    const tier = Number((parts[1] || '').trim());
    if (parts.length !== 2 || ![1, 2, 3].includes(tier)) { problems.push(`line ${i + 1}: expected "word<TAB>tier"`); return; }
    const cs = chars(word);
    if (cs.length < 2) { problems.push(`line ${i + 1}: "${word}" is shorter than 2 letters`); return; }
    if (cs.some((c) => !ALLOWED.has(c))) { problems.push(`line ${i + 1}: "${word}" has a character outside the Persian alphabet`); return; }
    if (tierOf.has(word)) { problems.push(`line ${i + 1}: "${word}" is listed twice`); return; }
    tierOf.set(word, tier);
  });
  if (problems.length) fail('lexicon problems:\n  ' + problems.slice(0, 40).join('\n  '));
  return tierOf;
}

// Letter multisets already used by the hand-made levels in js/words.js.
function readExistingKeys() {
  if (!fs.existsSync(EXISTING)) fail('missing ' + EXISTING + ' (needed to skip the hand-made levels)');
  const src = fs.readFileSync(EXISTING, 'utf8');
  const block = /RAW_LEVELS\s*=\s*\[([\s\S]*?)\n\s*\];/.exec(src);
  if (!block) fail('could not find RAW_LEVELS in js/words.js');
  const keys = new Set();
  const re = /\bl:\s*(['"])(.*?)\1/g;
  let m;
  while ((m = re.exec(block[1]))) keys.add(keyOf(norm(m[2])));
  if (!keys.size) fail('RAW_LEVELS in js/words.js has no levels');
  return keys;
}

// ── Small deterministic helpers ────────────────────────────
function hash(s) { // FNV-1a, used as a stable tie-breaker so no alphabet letter is favoured
  let h = 0x811c9dc5;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function countLetters(word) {
  const m = new Map();
  for (const c of word) m.set(c, (m.get(c) || 0) + 1);
  return m;
}
function fits(wordCounts, pool) {
  for (const [c, n] of wordCounts) if ((pool.get(c) || 0) < n) return false;
  return true;
}
const byBase = (a, b) => a.size - b.size || a.h - b.h || (a.l < b.l ? -1 : 1);

// ── One candidate level per letter multiset ────────────────
// A plan says which word is the base, which lexicon words fit its letters, and how many required
// words of each kind the level will get:
//   the base, then tier-1 sub-words (3+ letters) up to MAX_REQUIRED;
//   tier-2 sub-words (3+ letters) only to top the level up to TOP_UP_TO;
//   one two-letter word only if there are still fewer than three.
function planLevels(tierOf, existingKeys) {
  const entries = [...tierOf.entries()].map(([word, tier], order) => ({
    word, tier, order, len: chars(word).length, counts: countLetters(word), h: hash(word),
  }));

  // Possible bases (4-7 letters, tier 1 or 2) grouped by their letters; anagrams share one level.
  const groups = new Map();
  for (const e of entries) {
    if (e.len < MIN_BASE || e.len > MAX_BASE || e.tier > 2) continue;
    const k = keyOf(e.word);
    if (existingKeys.has(k)) continue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }

  const plans = [];
  for (const [key, bases] of groups) {
    bases.sort((a, b) => a.tier - b.tier || a.order - b.order);
    const base = bases[0];
    const subs = entries.filter((e) => e.len <= base.len && fits(e.counts, base.counts));
    const long = subs.filter((e) => e !== base && e.tier <= 2 && e.len >= 3);
    const tier1 = long.filter((e) => e.tier === 1);
    const tier2 = long.filter((e) => e.tier === 2);
    const two = subs.filter((e) => e.tier <= 2 && e.len === 2);
    const nTier1 = Math.min(tier1.length, MAX_REQUIRED[base.len] - 1);
    const nTier2 = Math.max(0, Math.min(tier2.length, TOP_UP_TO[base.len] - 1 - nTier1));
    const nTwo = 1 + nTier1 + nTier2 < MIN_REQUIRED && two.length ? 1 : 0;
    if (1 + nTier1 + nTier2 + nTwo < MIN_REQUIRED) continue;
    plans.push({ key, base, subs, tier1, tier2, two, nTier1, nTier2, nTwo, size: base.len, l: base.word, h: base.h });
  }
  return plans;
}

// The lexicon yields far more valid levels than a player needs, so by default only the most everyday
// ones are kept: no two-letter filler, and either the base word is tier 1, or it is tier 2 and every
// other required word is tier 1. (--all keeps every valid level.)
const everyday = (P) => !P.nTwo && (P.base.tier === 1 || P.nTier2 === 0);

// Pick the actual words. Longer words win; among equals the word used by fewer earlier levels wins,
// which keeps the same few short words from turning up everywhere.
function chooseWords(plans) {
  const uses = new Map();
  const used = (e) => uses.get(e.word) || 0;
  const byRank = (a, b) => b.len - a.len || used(a) - used(b) || a.h - b.h || a.order - b.order;
  const levels = [];
  for (const P of plans.slice().sort(byBase)) {
    const others = [
      ...P.tier1.sort(byRank).slice(0, P.nTier1),
      ...P.tier2.sort(byRank).slice(0, P.nTier2),
      ...P.two.sort((a, b) => a.tier - b.tier || byRank(a, b)).slice(0, P.nTwo),
    ];
    for (const e of others) uses.set(e.word, used(e) + 1);
    others.sort((a, b) => b.len - a.len || a.h - b.h);
    const required = new Set([P.base, ...others]);
    const bonus = P.subs.filter((e) => !required.has(e)).sort((a, b) => b.len - a.len || a.tier - b.tier || a.h - b.h);
    const w = [P.base, ...others].map((e) => e.word);
    levels.push({ size: P.size, l: P.l, h: P.h, w, b: bonus.map((e) => e.word), wset: new Set(w) });
  }
  return levels;
}

// ── Order: a gradual ramp with variety ─────────────────────
// Each wheel size gets its own list, easiest first: fewer required words first, shuffled inside each
// band of equal required-word count. The lists are then merged by a blended difficulty key: the
// level's place inside its own list (0 to 1) mapped onto RAMP[size] = [from, to]. So the file opens
// with 4-letter wheels only, 5-, 6- and 7-letter wheels join one after the other, and it ends on a
// mix of 6 and 7. (The 7-letter list is stretched to finish together with the 6-letter one, so the
// last chapters are not 7-letter wheels only.)
const RAMP = { 4: [0, 1], 5: [0.2, 1.2], 6: [0.4, 1.4], 7: [0.6, 1.4] };
const MAX_RUN_OF_LARGEST = 2; // never three 7-letter wheels in a row
const LOOK_AHEAD = 40;        // how far down a list the merge may reach to avoid a clash

const shared = (a, b) => { let n = 0; for (const w of a.w) if (b.wset.has(w)) n++; return n; };
const tooClose = (a, b) => shared(a, b) * 2 > Math.min(a.w.length, b.w.length);

// One wheel size, easiest first; inside a band each next level is the one that repeats the fewest
// required words of the two before it.
function orderOneSize(levels, rand) {
  const bands = new Map();
  for (const L of levels) {
    if (!bands.has(L.w.length)) bands.set(L.w.length, []);
    bands.get(L.w.length).push(L);
  }
  const out = [];
  for (const k of [...bands.keys()].sort((a, b) => a - b)) {
    const pool = shuffled(bands.get(k).sort(byBase), rand);
    while (pool.length) {
      const prev = out[out.length - 1];
      const prev2 = out[out.length - 2];
      let best = 0;
      let bestScore = Infinity;
      for (let i = 0; i < pool.length; i++) {
        const score = (prev ? shared(prev, pool[i]) * 10 : 0) + (prev2 ? shared(prev2, pool[i]) : 0);
        if (score < bestScore) { best = i; bestScore = score; if (!score) break; }
      }
      out.push(pool.splice(best, 1)[0]);
    }
  }
  return out;
}

function orderLevels(levels) {
  const rand = rng(SEED);
  const queues = [];
  for (let size = MIN_BASE; size <= MAX_BASE; size++) {
    const list = orderOneSize(levels.filter((L) => L.size === size), rand);
    const [from, to] = RAMP[size];
    list.forEach((L, i) => { L.key = from + ((to - from) * i) / list.length; });
    if (list.length) queues.push(list);
  }

  // Merge by key. A level that would clash with what was just placed (more than half of the required
  // words in common with its neighbour, or a third 7-letter wheel in a row) waits one turn: the next
  // list goes first, or a later level of the same band is brought forward in its place.
  const out = [];
  const fine = (L) => {
    const n = out.length;
    if (n && tooClose(out[n - 1], L)) return false;
    if (L.size !== MAX_BASE || n < MAX_RUN_OF_LARGEST) return true;
    for (let i = 1; i <= MAX_RUN_OF_LARGEST; i++) if (out[n - i].size !== MAX_BASE) return true;
    return false;
  };
  for (;;) {
    const heads = queues.filter((Q) => Q.length).sort((a, b) => a[0].key - b[0].key || a[0].size - b[0].size);
    if (!heads.length) break;
    let pick = heads.find((Q) => fine(Q[0]));
    if (!pick) {
      search: for (const Q of heads) {
        for (let j = 1; j < Q.length && j <= LOOK_AHEAD && Q[j].w.length === Q[0].w.length; j++) {
          if (!fine(Q[j])) continue;
          [Q[0].key, Q[j].key] = [Q[j].key, Q[0].key];
          [Q[0], Q[j]] = [Q[j], Q[0]];
          pick = Q;
          break search;
        }
      }
    }
    out.push((pick || heads[0]).shift());
  }
  return out;
}

// ── Output ─────────────────────────────────────────────────
const q = (s) => "'" + s + "'";
const lineOf = (L) => `  { l: ${q(L.l)}, w: [${L.w.map(q).join(', ')}], b: [${L.b.map(q).join(', ')}] },`;

function main() {
  const tierOf = readLexicon();
  const valid = planLevels(tierOf, readExistingKeys());
  const levels = orderLevels(chooseWords(args.has('--all') ? valid : valid.filter(everyday)));

  const bySize = {};
  let required = 0;
  let bonus = 0;
  for (const L of levels) {
    bySize[L.size] = (bySize[L.size] || 0) + 1;
    required += L.w.length;
    bonus += L.b.length;
  }
  let close = 0;
  for (let i = 1; i < levels.length; i++) if (tooClose(levels[i - 1], levels[i])) close++;
  let runs = 0;
  for (let i = 0, run = 0; i < levels.length; i++) {
    run = levels[i].size === MAX_BASE ? run + 1 : 0;
    if (run === MAX_RUN_OF_LARGEST + 1) runs++;
  }
  const tiers = { 1: 0, 2: 0, 3: 0 };
  for (const t of tierOf.values()) tiers[t]++;

  if (!args.has('--dry')) {
    fs.writeFileSync(OUT, 'window.WORD_LEVELS = [\n' + levels.map(lineOf).join('\n') + '\n];\n', 'utf8');
  }
  console.log(`lexicon: ${tierOf.size} words (tier 1: ${tiers[1]}, tier 2: ${tiers[2]}, tier 3: ${tiers[3]})`);
  console.log(`levels: ${levels.length} of ${valid.length} valid` + (args.has('--dry') ? ' (dry run, nothing written)' : ` -> ${path.relative(ROOT, OUT)}`));
  for (const n of Object.keys(bySize).sort()) {
    console.log(`  ${n} letters: ${bySize[n]} (of ${valid.filter((P) => P.size === +n).length} valid)`);
  }
  if (levels.length) {
    console.log(`average required words: ${(required / levels.length).toFixed(2)}, average bonus words: ${(bonus / levels.length).toFixed(1)}`);
  }
  if (close) console.log(`WARNING: ${close} neighbouring pairs share more than half of their required words`);
  if (runs) console.log(`WARNING: ${runs} runs of more than ${MAX_RUN_OF_LARGEST} wheels of ${MAX_BASE} letters in a row`);

  if (args.has('--words')) {
    const uses = new Map();
    for (const L of levels) for (const w of L.w) uses.set(w, (uses.get(w) || 0) + 1);
    const list = [...uses.keys()].sort((a, b) => tierOf.get(a) - tierOf.get(b) || chars(a).length - chars(b).length || (a < b ? -1 : 1));
    console.log(`\ndistinct required words: ${list.length}`);
    for (const t of [1, 2]) {
      console.log(`\n# tier ${t}`);
      console.log(list.filter((w) => tierOf.get(w) === t).map((w) => `${w}(${uses.get(w)})`).join(' '));
    }
  }
}

main();
