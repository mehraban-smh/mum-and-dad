#!/usr/bin/env node
/* Builds js/guess-words.js (window.GUESS_WORDS) for the واژه‌ی روز game (guess the five-letter word)
 * from tools/lexicon-fa.txt.
 *
 *   node tools/make-guess-words.js          write js/guess-words.js and print a summary
 *   node tools/make-guess-words.js --dry    print the summary only, write nothing
 *
 * Lexicon format: one entry per line, "word<TAB>tier" (1 = very common, 2 = common, 3 = rarer).
 *   answers = the five-letter words of tier 1 (everyday words; the names in NOT_ANSWERS are left out)
 *   allowed = every five-letter word of any tier (what the player may type as a guess)
 * ي and ك are turned into ی and ک and half-spaces are dropped; آ and ا stay two different letters.
 * No dependencies. The output is deterministic: both lists are sorted, so the same lexicon always
 * gives the same file. The game itself decides which answer belongs to which day.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LEXICON = path.join(__dirname, 'lexicon-fa.txt');
const OUT = path.join(ROOT, 'js', 'guess-words.js');
const LETTERS = 5;
const ALPHABET = new Set([...'اآبپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی']);
// Names of a month and a feast: fine as guesses, but a word of the day should be an ordinary word.
const NOT_ANSWERS = new Set(['رمضان', 'نوروز']);
const PER_LINE = 16;

const args = new Set(process.argv.slice(2));
const norm = (s) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, '');

function fail(msg) {
  console.error('make-guess-words: ' + msg);
  process.exit(1);
}

function readLexicon() {
  if (!fs.existsSync(LEXICON)) fail('missing ' + LEXICON);
  const tierOf = new Map();
  const problems = [];
  fs.readFileSync(LEXICON, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/^\ufeff/, '').trim();
    if (!line || line.startsWith('#')) return;
    const parts = line.split('\t');
    const word = norm((parts[0] || '').trim());
    const tier = Number((parts[1] || '').trim());
    if (parts.length !== 2 || ![1, 2, 3].includes(tier)) { problems.push(`line ${i + 1}: expected "word<TAB>tier"`); return; }
    if ([...word].some((c) => !ALPHABET.has(c))) { problems.push(`line ${i + 1}: a character outside the Persian alphabet`); return; }
    // the same word twice (for example once with ي and once with ی): the more common tier wins
    tierOf.set(word, Math.min(tier, tierOf.get(word) || 9));
  });
  if (problems.length) fail('lexicon problems:\n  ' + problems.slice(0, 40).join('\n  '));
  return tierOf;
}

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);   // plain code order: the same on every machine
function block(words) {
  const lines = [];
  for (let i = 0; i < words.length; i += PER_LINE) lines.push(words.slice(i, i + PER_LINE).join(' '));
  return '(\n' + lines.map((l, i) => `    '${l}${i < lines.length - 1 ? " ' +" : "'"}`).join('\n') + '\n  ).split(\' \')';
}

function main() {
  const tierOf = readLexicon();
  const five = [...tierOf.keys()].filter((w) => [...w].length === LETTERS).sort(byCode);
  const answers = five.filter((w) => tierOf.get(w) === 1 && !NOT_ANSWERS.has(w));
  const tiers = { 1: 0, 2: 0, 3: 0 };
  for (const w of five) tiers[tierOf.get(w)]++;
  for (const w of NOT_ANSWERS) if (!five.includes(w)) console.log(`note: NOT_ANSWERS has "${w}", which is not a five-letter word of the lexicon`);
  if (answers.length < 200) fail(`only ${answers.length} answers; the game needs a few hundred`);

  if (!args.has('--dry')) {
    const out = '/* Words of the واژه‌ی روز game. Made by tools/make-guess-words.js from tools/lexicon-fa.txt; do not edit by hand.\n' +
      ' * answers = words that can be the word of the day; allowed = every word a player may type. */\n' +
      'window.GUESS_WORDS = {\n' +
      '  answers: ' + block(answers) + ',\n' +
      '  allowed: ' + block(five) + ',\n' +
      '};\n';
    fs.writeFileSync(OUT, out, 'utf8');
  }
  console.log(`lexicon: ${tierOf.size} words, ${five.length} of them with ${LETTERS} letters (tier 1: ${tiers[1]}, tier 2: ${tiers[2]}, tier 3: ${tiers[3]})`);
  console.log(`answers: ${answers.length}, allowed: ${five.length}` + (args.has('--dry') ? ' (dry run, nothing written)' : ` -> ${path.relative(ROOT, OUT)}`));
}

main();
