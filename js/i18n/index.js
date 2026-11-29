// Locale registry. Instruction language is chosen in settings; the letters and words being taught
// stay Devanagari (Nepali + Sanskrit) whatever the instruction language is.
import ne from './ne.js';

export const LOCALES = { ne };
let cur = LOCALES.ne;

export const setLocale = (code) => { cur = LOCALES[code] || LOCALES.ne; document.documentElement.lang = cur.code; };
export const locale = () => cur;

/** t('rec.sub', 3, 10) — dotted path into `ui`; functions are called with the args. */
export function t(path, ...args) {
  const v = path.split('.').reduce((o, k) => (o == null ? o : o[k]), cur.ui);
  if (v == null) return path;
  return typeof v === 'function' ? v(...args) : v;
}

export const PROMPT_KEYS = Object.keys(LOCALES.ne.prompts);
export const PRAISE_KEYS = PROMPT_KEYS.filter((k) => k.startsWith('praise'));
