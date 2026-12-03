// पाठ क्रम — the path of nodes a child walks, built from the letter / matra sets below.
// Node ids are stable strings; progress is stored by id. Changing a set's position renumbers the
// ids after it, so append rather than reorder once children have progress.
import { LETTER } from './content/letters.js';
import { WORDS, onVocabChange } from './vocab.js';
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
  const n = { sv: 0, vy: 0, rv: 0, mt: 0 };

  const review = (stage) => { nodes.push({ id: `rv${++n.rv}`, stage, kind: 'review', pool: [...learned] }); sinceReview = 0; };
  const letters = (stage, prefix, set) => {
    nodes.push({ id: `${prefix}${++n[prefix]}`, stage, kind: 'letters', items: set, pool: [...learned] });
    for (const l of set) { learned.push(l); for (const ch of l) known.add(ch); }
    if (++sinceReview === 2) review(stage);
  };
  // Reading node ids name what they follow, so a vocabulary edit cannot renumber them.
  const read = (stage, id) => {
    const fresh = WORDS.map((x) => x.w).filter((w) => !readSeen.has(w) && split(w).length >= 2 && readable(w, known));
    if (fresh.length < 3) return;
    fresh.forEach((w) => readSeen.add(w));
    nodes.push({ id, stage, kind: 'read', words: fresh, pool: [...readSeen] });
  };

  for (const s of SVARA_SETS) letters('svara', 'sv', s);
  if (sinceReview) review('svara');
  for (const s of VYANJANA_SETS) letters('vyanjana', 'vy', s);
  if (sinceReview) review('vyanjana');
  // Words with no matras: क म ल → कमल.
  for (const l of learned) for (const ch of l) known.add(ch);
  read('read0', 'rd1');
  const matras = [];
  for (const set of MATRA_SETS) {
    const id = `mt${++n.mt}`;
    nodes.push({ id, stage: 'matra', kind: 'matras', items: set, pool: [...matras] });
    for (const m of set) { matras.push(m); known.add(m); }
    read('matra', `rd-${id}`);
  }
  nodes.push({ id: 'rv-all', stage: 'review', kind: 'review', pool: [...learned] });
  return nodes;
}

/** Live bindings: rebuilt when the vocabulary changes (reading nodes depend on it). */
export let NODES = [];
export let NODE = {};
function rebuild() { NODES = build(); NODE = Object.fromEntries(NODES.map((x) => [x.id, x])); }
rebuild();
onVocabChange(rebuild);

export const nodeIndex = (id) => NODES.findIndex((x) => x.id === id);
/** Index of the furthest node the child may play: start point, or one past the last node done. */
export function reach(p) {
  let r = p.start || 0;
  NODES.forEach((x, i) => { if (p.nodes[x.id]) r = Math.max(r, i + 1); });
  return Math.min(r, NODES.length - 1);
}
export const isLetter = (a) => !!LETTER[a];
