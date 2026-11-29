// पाठ क्रम — the path of nodes a child walks, built from the letter / matra sets below.
// Node ids are stable strings; progress is stored by id. Changing a set's position renumbers the
// ids after it, so append rather than reorder once children have progress.
import { LETTER } from './content/letters.js';
import { WORDS } from './content/words.js';
import { split, hasConjunct, symbols, MATRA_OF } from './akshara.js';

export const SVARA_SETS = [['अ', 'आ'], ['इ', 'ई'], ['उ', 'ऊ'], ['ए', 'ऐ'], ['ओ', 'औ'], ['ऋ', 'अं', 'अः']];
export const VYANJANA_SETS = [
  ['क', 'ख', 'ग'], ['घ', 'ङ'], ['च', 'छ', 'ज'], ['झ', 'ञ'], ['ट', 'ठ', 'ड'], ['ढ', 'ण'],
  ['त', 'थ', 'द'], ['ध', 'न'], ['प', 'फ', 'ब'], ['भ', 'म'], ['य', 'र'], ['ल', 'व'],
  ['श', 'ष'], ['स', 'ह'], ['क्ष', 'त्र', 'ज्ञ'],
];
/** Matra sets. ँ is taught with आ (आँ), as in आँखा; the others with क. */
export const MATRA_SETS = [['ा'], ['ि', 'ी'], ['ु', 'ू'], ['े', 'ै'], ['ो', 'ौ'], ['ृ', 'ं', 'ँ', 'ः']];
/** Consonants used in syllable drills — kept small so the parent records few syllables. */
export const SYL_CONS = ['क', 'म', 'न', 'र'];

const VOWEL_FOR = { ...Object.fromEntries(Object.entries(MATRA_OF).map(([v, m]) => [m, v])), 'ं': 'अं', 'ः': 'अः', 'ँ': 'ँ' };
/** The letter that names a matra when it is introduced (ा → आ, ं → अं). */
export const matraVowel = (m) => VOWEL_FOR[m];
/** Introduction syllable: क + ा = का; ँ → आँ. */
export const matraExample = (m) => (m === 'ँ' ? 'आँ' : 'क' + m);
export const syllable = (c, m) => c + m;

/** Can a child who knows these symbols read the word? No conjuncts yet. */
export function readable(word, known) {
  if (hasConjunct(word)) return false;
  for (const s of symbols(word)) if (!known.has(s)) return false;
  return true;
}

function build() {
  const nodes = [];
  const known = new Set();
  const learned = [];
  const readSeen = new Set();
  let sinceReview = 0;
  let n = { sv: 0, vy: 0, rv: 0, mt: 0, rd: 0 };

  const review = (stage) => { nodes.push({ id: `rv${++n.rv}`, stage, kind: 'review', pool: [...learned] }); sinceReview = 0; };
  const letters = (stage, prefix, set) => {
    nodes.push({ id: `${prefix}${++n[prefix]}`, stage, kind: 'letters', items: set, pool: [...learned] });
    for (const l of set) { learned.push(l); for (const ch of l) known.add(ch); }
    if (++sinceReview === 2) review(stage);
  };
  const read = (stage) => {
    const fresh = WORDS.map((x) => x.w).filter((w) => !readSeen.has(w) && split(w).length >= 2 && readable(w, known));
    if (fresh.length < 3) return;
    fresh.forEach((w) => readSeen.add(w));
    nodes.push({ id: `rd${++n.rd}`, stage, kind: 'read', words: fresh, pool: [...readSeen] });
  };

  for (const s of SVARA_SETS) letters('svara', 'sv', s);
  if (sinceReview) review('svara');
  for (const s of VYANJANA_SETS) letters('vyanjana', 'vy', s);
  if (sinceReview) review('vyanjana');
  // Words with no matras: क म ल → कमल.
  for (const l of learned) for (const ch of l) known.add(ch);
  read('read0');
  const matras = [];
  for (const set of MATRA_SETS) {
    nodes.push({ id: `mt${++n.mt}`, stage: 'matra', kind: 'matras', items: set, pool: [...matras] });
    for (const m of set) { matras.push(m); known.add(m); }
    read('matra');
  }
  nodes.push({ id: 'rv-all', stage: 'review', kind: 'review', pool: [...learned] });
  return nodes;
}

export const NODES = build();
export const NODE = Object.fromEntries(NODES.map((x) => [x.id, x]));
export const nodeIndex = (id) => NODES.findIndex((x) => x.id === id);
export const isLetter = (a) => !!LETTER[a];
