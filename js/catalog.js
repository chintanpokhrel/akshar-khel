// Clip catalog — every sound the app can play, with a stable id, in the order a child meets it.
// The recorder walks this list; audio.js plays by id and falls back to TTS with `text`.
//   p:<lang>:<key>  spoken instruction      l:<letter>  letter
//   s:<syllable>    letter + matra          w:<word>    word (Nepali or Sanskrit)
//   n:<profileId>   a child's name
import { LETTER } from './content/letters.js';
import { THEMES } from './content/words.js';
import { WORD, WORDS, exampleOf } from './vocab.js';
import { NODES, SYL_CONS, matraVowel, matraExample, syllable } from './curriculum.js';
import { locale } from './i18n/index.js';
import { split } from './akshara.js';

export const letterClip = (l) => ({ id: `l:${l}`, text: l });
export const wordClip = (w) => ({ id: `w:${w}`, text: w });
export const promptClip = (key) => ({ id: `p:${locale().code}:${key}`, text: locale().prompts[key] });
export const nameClip = (p) => ({ id: `n:${p.id}`, text: p.name });
/** A written akshara: a letter if the varnamala names it, else a syllable. */
export const aksharaClip = (a) => (LETTER[a] ? letterClip(a) : { id: `s:${a}`, text: a });

/** Syllables drilled in a matra node: SYL_CONS × matras (ँ excluded; taught via आँ). */
export const drillSyllables = (matras) => SYL_CONS.flatMap((c) => matras.filter((m) => m !== 'ँ').map((m) => syllable(c, m)));

export function catalog() {
  const out = [];
  const seen = new Set();
  const add = (group, clip, hint) => { if (!seen.has(clip.id)) { seen.add(clip.id); out.push({ group, ...clip, hint }); } };

  for (const key of Object.keys(locale().prompts)) add('prompt', promptClip(key));
  for (const node of NODES) {
    if (node.kind === 'letters') for (const l of node.items) { add('letter', letterClip(l), LETTER[l].hint); add('word', wordClip(exampleOf(l))); }
    if (node.kind === 'matras') {
      for (const m of node.items) { const v = matraVowel(m); if (LETTER[v]) add('letter', letterClip(v)); add('syllable', aksharaClip(matraExample(m))); }
      for (const s of drillSyllables(node.items)) add('syllable', aksharaClip(s));
    }
    // Reading and spelling speak each tapped akshara, so every akshara of a reading word is recordable.
    if (node.kind === 'read') for (const w of node.words) { add('word', wordClip(w)); for (const a of split(w)) add(LETTER[a] ? 'letter' : 'syllable', aksharaClip(a)); }
  }
  for (const th of THEMES) for (const x of WORDS) if (x.th === th) add('word', wordClip(x.w));
  for (const x of WORDS) if (x.sa && !WORD[x.sa]) add('sanskrit', wordClip(x.sa));
  return out;
}
