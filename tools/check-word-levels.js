#!/usr/bin/env node
/* Checks js/word-levels.js (window.WORD_LEVELS), the generated levels of the واژه‌چین word game.
 *
 *   node tools/check-word-levels.js
 *
 * Prints totals and exits with code 1 if anything is wrong. It shares no code with
 * tools/make-word-levels.js, so it also catches mistakes in the generator. No dependencies.
 *
 * Order rules checked: the file starts with a chapter of 4-letter wheels; inside one wheel size
 * the number of required words never goes down; neighbours never share more than half of their
 * required words; never three 7-letter wheels in a row.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const LEVELS_FILE = path.join(ROOT, 'js', 'word-levels.js');
const EXISTING = path.join(ROOT, 'js', 'words.js');
const LEXICON = path.join(__dirname, 'lexicon-fa.txt');

const ALLOWED = new Set([...'اآبپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی']);
const MAX_SHOWN = 60;
const CHAPTER = 20; // the game shows the levels in chapters of this many

const chars = (s) => [...s];
const keyOf = (s) => chars(s).sort().join('');
const norm = (s) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, '');

const problems = [];
const bad = (msg) => problems.push(msg);

function formable(word, letters) {
  const pool = new Map();
  for (const c of letters) pool.set(c, (pool.get(c) || 0) + 1);
  for (const c of word) {
    const n = pool.get(c) || 0;
    if (!n) return false;
    pool.set(c, n - 1);
  }
  return true;
}

// ── Load ───────────────────────────────────────────────────
if (!fs.existsSync(LEVELS_FILE)) {
  console.error('check-word-levels: missing ' + LEVELS_FILE + ' (run tools/make-word-levels.js first)');
  process.exit(1);
}
const src = fs.readFileSync(LEVELS_FILE, 'utf8');
if (!/^window\.WORD_LEVELS = \[\r?\n[\s\S]*\r?\n\];\r?\n?$/.test(src)) {
  bad('the file must contain exactly "window.WORD_LEVELS = [ ... ];"');
}
let levels = null;
try {
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox, { timeout: 5000 });
  levels = sandbox.window.WORD_LEVELS;
} catch (e) {
  bad('the file does not run as JavaScript: ' + e.message);
}
if (!Array.isArray(levels)) {
  bad('window.WORD_LEVELS is not an array');
  levels = [];
}

// Letter multisets of the hand-made levels in js/words.js.
const existing = new Map();
if (!fs.existsSync(EXISTING)) {
  bad('missing js/words.js, cannot compare with the hand-made levels');
} else {
  const block = /RAW_LEVELS\s*=\s*\[([\s\S]*?)\n\s*\];/.exec(fs.readFileSync(EXISTING, 'utf8'));
  if (!block) bad('could not find RAW_LEVELS in js/words.js');
  else {
    const re = /\bl:\s*(['"])(.*?)\1/g;
    let m;
    while ((m = re.exec(block[1]))) existing.set(keyOf(norm(m[2])), m[2]);
    if (!existing.size) bad('RAW_LEVELS in js/words.js has no levels');
  }
}

// The lexicon is optional here: with it, the tier rules and the bonus lists are checked too.
let tierOf = null;
if (fs.existsSync(LEXICON)) {
  tierOf = new Map();
  for (const raw of fs.readFileSync(LEXICON, 'utf8').split(/\r?\n/)) {
    const line = raw.replace(/^﻿/, '').trim();
    if (!line || line.startsWith('#')) continue;
    const [word, tier] = line.split('\t');
    tierOf.set(norm(word), Number(tier));
  }
}
const lexicon = tierOf ? [...tierOf.keys()].map((word) => ({ word, len: chars(word).length })) : [];

// ── Check every level ──────────────────────────────────────
const seen = new Map(); // letter multiset -> level number
const bySize = {};
const byRequired = {};
let required = 0;
let bonus = 0;
let prev = null;
const lastOfSize = {}; // wheel size -> the latest level of that size
const sizes = [];      // wheel size of every level, in file order

levels.forEach((L, i) => {
  const at = `level ${i + 1}` + (L && typeof L.l === 'string' ? ` (${L.l})` : '');
  if (!L || typeof L.l !== 'string' || !Array.isArray(L.w) || !Array.isArray(L.b)) { bad(`${at}: must be { l: string, w: array, b: array }`); return; }
  if (Object.keys(L).sort().join() !== 'b,l,w') bad(`${at}: unexpected fields ${Object.keys(L).join(', ')}`);
  const letters = chars(L.l);
  const size = letters.length;
  if (size < 4 || size > 7) bad(`${at}: ${size} letters on the wheel (allowed: 4 to 7)`);
  const words = [...L.w, ...L.b];

  // only Persian letters, no spaces, diacritics, hamza forms or Arabic ي / ك
  for (const s of [L.l, ...words]) {
    if (typeof s !== 'string' || !s) { bad(`${at}: empty or non-text entry`); continue; }
    const odd = chars(s).filter((c) => !ALLOWED.has(c));
    if (odd.length) bad(`${at}: "${s}" has characters that are not allowed (${odd.map((c) => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' ')})`);
  }
  const texts = words.filter((s) => typeof s === 'string' && s);

  // every word can be spelled with the wheel letters
  for (const s of texts) {
    if (chars(s).length < 2) bad(`${at}: "${s}" is shorter than 2 letters`);
    if (!formable(s, letters)) bad(`${at}: "${s}" cannot be made from "${L.l}"`);
  }

  // required words
  if (L.w.length < 3 || L.w.length > 6) bad(`${at}: ${L.w.length} required words (allowed: 3 to 6)`);
  if (!L.w.some((s) => typeof s === 'string' && chars(s).length === size)) bad(`${at}: no required word uses all the letters`);
  const twoLetter = L.w.filter((s) => typeof s === 'string' && chars(s).length === 2).length;
  if (twoLetter > 1) bad(`${at}: ${twoLetter} two-letter required words (at most 1)`);
  if (twoLetter === 1 && L.w.length > 3) bad(`${at}: a two-letter required word is only allowed to reach 3 words`);

  // no duplicates inside the level
  const dup = texts.filter((s, k) => texts.indexOf(s) !== k);
  if (dup.length) bad(`${at}: listed more than once: ${[...new Set(dup)].join(', ')}`);

  // one level per letter multiset, and none of the hand-made ones
  const key = keyOf(L.l);
  if (seen.has(key)) bad(`${at}: same letters as level ${seen.get(key)}`);
  else seen.set(key, i + 1);
  if (existing.has(key)) bad(`${at}: same letters as the hand-made level "${existing.get(key)}" in js/words.js`);

  // lexicon rules: required words are tier 1 or 2, bonus = every other lexicon word that fits
  if (tierOf) {
    for (const s of L.w) {
      if (!tierOf.has(s)) bad(`${at}: required word "${s}" is not in the lexicon`);
      else if (tierOf.get(s) > 2) bad(`${at}: required word "${s}" is tier ${tierOf.get(s)}`);
    }
    for (const s of L.b) if (!tierOf.has(s)) bad(`${at}: bonus word "${s}" is not in the lexicon`);
    const listed = new Set(texts);
    const missing = lexicon.filter((e) => e.len <= size && !listed.has(e.word) && formable(e.word, letters)).map((e) => e.word);
    if (missing.length) bad(`${at}: lexicon words missing from the bonus list: ${missing.join(', ')}`);
  }

  // order: the sizes are mixed into a ramp, but inside one size the number of required words never
  // goes down; neighbours differ; never three 7-letter wheels in a row
  const before = lastOfSize[size];
  if (before && L.w.length < before.w.length) bad(`${at}: ${L.w.length} required words after the ${size}-letter level "${before.l}" with ${before.w.length}`);
  lastOfSize[size] = L;
  if (prev) {
    const common = L.w.filter((s) => prev.w.includes(s)).length;
    if (common * 2 > Math.min(L.w.length, prev.w.length)) bad(`${at}: shares ${common} of its required words with the level before it`);
  }
  if (size === 7 && sizes.length >= 2 && sizes[sizes.length - 1] === 7 && sizes[sizes.length - 2] === 7) bad(`${at}: third 7-letter wheel in a row`);
  if (sizes.length < CHAPTER && size !== 4) bad(`${at}: the first ${CHAPTER} levels should all be 4-letter wheels`);
  prev = L;
  sizes.push(size);

  bySize[size] = (bySize[size] || 0) + 1;
  byRequired[L.w.length] = (byRequired[L.w.length] || 0) + 1;
  required += L.w.length;
  bonus += L.b.length;
});

// ── Report ─────────────────────────────────────────────────
console.log(`levels: ${levels.length}`);
for (const n of Object.keys(bySize).sort()) console.log(`  ${n} letters: ${bySize[n]}`);
console.log('required words per level: ' + Object.keys(byRequired).sort().map((n) => `${n} words x ${byRequired[n]}`).join(', '));
if (levels.length) {
  console.log(`average required words: ${(required / levels.length).toFixed(2)}`);
  console.log(`average bonus words: ${(bonus / levels.length).toFixed(1)}`);
}
// how the wheel sizes are mixed along the file
const chapters = Math.ceil(sizes.length / CHAPTER);
const shown = [...new Set([1, 5, ...Array.from({ length: Math.floor(chapters / 10) }, (_, k) => (k + 1) * 10), chapters])].filter((c) => c >= 1 && c <= chapters);
if (chapters) console.log(`wheel sizes by chapter of ${CHAPTER} levels (${chapters} chapters):`);
for (const c of shown) {
  const mix = {};
  for (const n of sizes.slice((c - 1) * CHAPTER, c * CHAPTER)) mix[n] = (mix[n] || 0) + 1;
  console.log(`  chapter ${c}: ` + Object.keys(mix).sort().map((n) => `${n} letters x ${mix[n]}`).join(', '));
}
console.log(`distinct required words: ${new Set(levels.flatMap((L) => (L && Array.isArray(L.w) ? L.w : []))).size}`);
console.log(tierOf ? `lexicon: ${tierOf.size} words, tier and bonus-list rules checked` : 'lexicon not found: tier and bonus-list rules not checked');
console.log(`hand-made levels in js/words.js: ${existing.size}`);

if (problems.length) {
  console.log(`\nFAILED: ${problems.length} problem(s)`);
  for (const p of problems.slice(0, MAX_SHOWN)) console.log('  - ' + p);
  if (problems.length > MAX_SHOWN) console.log(`  ... and ${problems.length - MAX_SHOWN} more`);
  process.exit(1);
}
console.log('\nOK: no problems found');
