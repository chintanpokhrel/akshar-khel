// शब्दकोश — the effective vocabulary: built-in words (content/words.js) with the family's edits applied.
// Every screen reads words from here, never from content/words.js directly.
// A built-in word keeps its original text as a stable id, so an edit, a hide or a letter's chosen
// example word survives a rename. Words the family adds get ids 'u:…'.
// Edits are per family (all children), stored in store.vocab().
import { WORDS as BUILTIN } from './content/words.js';
import { LETTER } from './content/letters.js';
import { store } from './store.js';
import { photos } from './photos.js';

const FIELDS = ['w', 'e', 'sa', 'th', 'hidden'];
const DEVANAGARI = /^[ऀ-ॿ]+$/;

/** Visible words, and the same keyed by text. Live bindings: refreshed on every change. */
export let WORDS = [];
export let WORD = {};
let BY_ID = {};
const listeners = new Set();
export const onVocabChange = (fn) => listeners.add(fn);

export function refresh() {
  const v = store.vocab();
  const list = BUILTIN.map((b) => ({ ...b, ...v.edits[b.w], id: b.w, builtin: true, edited: !!v.edits[b.w] }));
  for (const a of v.added) list.push({ ...a, builtin: false });
  BY_ID = Object.fromEntries(list.map((x) => [x.id, x]));
  WORDS = list.filter((x) => !x.hidden);
  WORD = Object.fromEntries(WORDS.map((x) => [x.w, x]));
}
refresh();
const changed = () => { refresh(); listeners.forEach((f) => f()); };
/** Re-read after the stored vocabulary was replaced (restore, import). */
export const reload = changed;

export const byId = (id) => BY_ID[id];
/** Every word, hidden ones included (for the editor). */
export const allWords = () => Object.values(BY_ID);

/** Does the word show this letter? अं / अः are shown by their mark (अंगुर, दुःख). */
export const containsLetter = (w, l) => w.includes({ 'अं': 'ं', 'अः': 'ः' }[l] || l);

function exampleId(l) {
  const id = store.vocab().examples[l];
  const x = id && BY_ID[id];
  return x && !x.hidden && containsLetter(x.w, l) ? id : LETTER[l].word;
}
/** Text of the example word for a letter: the family's choice, else the built-in one. */
export const exampleOf = (l) => BY_ID[exampleId(l)].w;
/** Letters that use this word as their example. */
export const exampleFor = (id) => Object.keys(LETTER).filter((l) => exampleId(l) === id);

/**
 * Returns an error key for `ui.words.err.*` (with an arg for dupPic), or null.
 * f.photo: the word will have a photo. A photo is a picture of its own, so its emoji may repeat.
 */
export function validate(id, f) {
  if (!f.w || !DEVANAGARI.test(f.w) || (f.sa && !DEVANAGARI.test(f.sa))) return ['bad'];
  const others = allWords().filter((x) => x.id !== id);
  if (others.some((x) => x.w === f.w)) return ['dupWord'];
  if (!f.n && !f.e && !f.photo) return ['noPic'];
  const same = !f.n && !f.photo && f.e && others.find((x) => !x.hidden && x.e === f.e && !photos.has(x.id));
  if (same) return ['dupPic', same.w];
  // A letter's example word must stay visible and keep showing that letter.
  if (id && exampleFor(id).some((l) => f.hidden || !containsLetter(f.w, l))) return ['example'];
  return null;
}

/**
 * Save a word. id null = new word. f: { w, e, sa, th, hidden }. asExampleFor: a letter, or null.
 * For a built-in word only the fields that differ from the original are stored.
 */
export function saveWord(id, f, asExampleFor) {
  const v = store.vocab();
  const clean = Object.fromEntries(FIELDS.filter((k) => f[k] !== undefined && f[k] !== '' && f[k] !== false).map((k) => [k, f[k]]));
  if (!id) {
    id = 'u:' + Math.random().toString(36).slice(2, 9);
    v.added.push({ id, ...clean });
  } else if (BY_ID[id].builtin) {
    const orig = BUILTIN.find((b) => b.w === id);
    const diff = Object.fromEntries(FIELDS.filter((k) => (clean[k] ?? undefined) !== (orig[k] ?? undefined)).map((k) => [k, clean[k] ?? null]));
    if (Object.keys(diff).length) v.edits[id] = diff; else delete v.edits[id];
  } else {
    const i = v.added.findIndex((x) => x.id === id);
    v.added[i] = { id, ...clean };
  }
  if (asExampleFor) v.examples[asExampleFor] = id;
  store.setVocab(v);
  changed();
  return id;
}

/** Built-in: back to the original. Added: removed. Letters that used it fall back to their built-in example. */
export function resetWord(id) {
  const v = store.vocab();
  if (BY_ID[id].builtin) delete v.edits[id];
  else v.added = v.added.filter((x) => x.id !== id);
  for (const [l, x] of Object.entries(v.examples)) if (x === id && !BY_ID[id].builtin) delete v.examples[l];
  store.setVocab(v);
  changed();
}
