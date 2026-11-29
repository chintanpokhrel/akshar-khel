// अक्षर — split Devanagari words into aksharas (written syllables) and name their parts.
// Pure functions; tested in tests/run.js.

export const SVARA = ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ऋ', 'ए', 'ऐ', 'ओ', 'औ'];
export const VYANJANA = [
  'क', 'ख', 'ग', 'घ', 'ङ', 'च', 'छ', 'ज', 'झ', 'ञ', 'ट', 'ठ', 'ड', 'ढ', 'ण',
  'त', 'थ', 'द', 'ध', 'न', 'प', 'फ', 'ब', 'भ', 'म', 'य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह',
];
/** Conjuncts that the Nepali varnamala lists as letters. */
export const YUKTA = ['क्ष', 'त्र', 'ज्ञ'];
/** Vowel → its matra. */
export const MATRA_OF = { 'आ': 'ा', 'इ': 'ि', 'ई': 'ी', 'उ': 'ु', 'ऊ': 'ू', 'ऋ': 'ृ', 'ए': 'े', 'ऐ': 'ै', 'ओ': 'ो', 'औ': 'ौ' };
export const VOWEL_OF = Object.fromEntries(Object.entries(MATRA_OF).map(([v, m]) => [m, v]));
export const MARKS = ['ं', 'ँ', 'ः'];
export const VIRAMA = '्';

const MATRAS = Object.values(MATRA_OF);
const isCons = (c) => VYANJANA.includes(c);

/** 'कमल' → ['क','म','ल']; 'हात्ती' → ['हा','त्ती']; 'दुःख' → ['दुः','ख']. */
export function split(word) {
  const s = word.normalize('NFC');
  const out = [];
  let i = 0;
  while (i < s.length) {
    let a = s[i++];
    if (isCons(a)) {
      while (s[i] === VIRAMA && isCons(s[i + 1])) { a += s[i] + s[i + 1]; i += 2; }
      if (s[i] === VIRAMA) a += s[i++];
      else if (MATRAS.includes(s[i])) a += s[i++];
    }
    while (MARKS.includes(s[i])) a += s[i++];
    out.push(a);
  }
  return out;
}

/** The letter a word starts with, as the varnamala names it ('त्रिशूल' → 'त्र', 'अंगुर' → 'अं', 'स्याउ' → 'स'). */
export function firstLetter(word) {
  const y = YUKTA.find((c) => word.startsWith(c));
  if (y) return y;
  if (word.startsWith('अं')) return 'अं';
  return word[0];
}

/** Every symbol a reader must know: letters (incl. independent vowels), matras, marks. */
export function symbols(word) {
  const out = new Set();
  for (const ch of word.normalize('NFC')) if (ch !== VIRAMA) out.add(ch);
  return out;
}

export const hasConjunct = (word) => word.includes(VIRAMA);

/** Matra symbols used by a word (incl. marks). */
export const matrasOf = (word) => [...symbols(word)].filter((c) => MATRAS.includes(c) || MARKS.includes(c));
