// node tests/run.js — content integrity, akshara splitting, lesson planning. Exit 1 on any failure.
globalThis.window = globalThis;
globalThis.addEventListener = () => {};

const { LETTERS, LETTER } = await import('../js/content/letters.js');
const { WORDS, WORD, THEMES } = await import('../js/content/words.js');
const { split, firstLetter, hasConjunct } = await import('../js/akshara.js');
const { NODES, readable, SVARA_SETS, VYANJANA_SETS } = await import('../js/curriculum.js');
const { catalog, aksharaClip } = await import('../js/catalog.js');
const { LOCALES } = await import('../js/i18n/index.js');
const { plan, planWords } = await import('../js/games.js');
const { score } = await import('../js/trace.js');
const vocab = await import('../js/vocab.js');
const { exampleOf } = vocab;
const cur = await import('../js/curriculum.js');
const { store } = await import('../js/store.js');

let fail = 0;
const bad = (m) => { fail++; console.log('FAIL', m); };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad(`${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };

// Akshara splitting
eq(split('कमल'), ['क', 'म', 'ल'], 'split कमल');
eq(split('हात्ती'), ['हा', 'त्ती'], 'split हात्ती');
eq(split('दुःख'), ['दुः', 'ख'], 'split दुःख');
eq(split('अंगुर'), ['अं', 'गु', 'र'], 'split अंगुर');
eq(split('ऊँट'), ['ऊँ', 'ट'], 'split ऊँट');
eq(split('शङ्ख'), ['श', 'ङ्ख'], 'split शङ्ख');
eq(split('षट्'), ['ष', 'ट्'], 'split षट्');
eq(split('त्रिशूल'), ['त्रि', 'शू', 'ल'], 'split त्रिशूल');
eq(['त्रिशूल', 'ज्ञान', 'अंगुर', 'स्याउ', 'कमल'].map(firstLetter), ['त्र', 'ज्ञ', 'अं', 'स', 'क'], 'firstLetter');
for (const x of WORDS) for (const w of [x.w, x.sa].filter(Boolean)) if (split(w).join('') !== w.normalize('NFC')) bad(`split round-trip ${w}`);

// Letters ↔ words
const MARK = { 'अं': 'ं', 'अः': 'ः' };
for (const x of LETTERS) {
  if (!WORD[x.word]) { bad(`letter ${x.l}: word ${x.word} missing`); continue; }
  if (!x.word.includes(MARK[x.l] || x.l)) bad(`letter ${x.l}: ${x.word} does not contain it`);
}
// Words
const pics = new Set();
for (const x of WORDS) {
  if (!THEMES.includes(x.th)) bad(`word ${x.w}: theme ${x.th}`);
  if (!x.e && !x.n) bad(`word ${x.w}: no picture`);
  const k = x.e || `n${x.n}`;
  if (pics.has(k)) bad(`duplicate picture ${k} (${x.w})`); pics.add(k);
}
if (new Set(WORDS.map((x) => x.w)).size !== WORDS.length) bad('duplicate word');

// Curriculum
const taught = NODES.filter((n) => n.kind === 'letters').flatMap((n) => n.items);
eq([...taught].sort(), LETTERS.map((x) => x.l).sort(), 'every letter taught exactly once');
eq([...SVARA_SETS, ...VYANJANA_SETS].flat(), taught, 'sets order');
if (new Set(NODES.map((n) => n.id)).size !== NODES.length) bad('duplicate node id');
for (const n of NODES.filter((x) => x.kind === 'read')) {
  if (n.words.length < 3) bad(`${n.id}: only ${n.words.length} words`);
  for (const w of n.words) { if (!WORD[w]) bad(`${n.id}: ${w} not in words`); if (hasConjunct(w)) bad(`${n.id}: ${w} has a conjunct`); }
}
const readWords = new Set(NODES.filter((n) => n.kind === 'read').flatMap((n) => n.words));
console.log(`nodes ${NODES.length} (${NODES.map((n) => n.id).join(' ')})`);
console.log(`reading words ${readWords.size}/${WORDS.length}`);
if (readable('कमल', new Set(['क', 'म'])) !== false || readable('कमल', new Set(['क', 'म', 'ल'])) !== true) bad('readable');

// Locales: same keys as ne
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
for (const l of Object.values(LOCALES)) {
  eq(keys(l.prompts), keys(LOCALES.ne.prompts), `${l.code} prompts`);
  eq(keys(l.ui), keys(LOCALES.ne.ui), `${l.code} ui`);
}

// Catalog
const cat = catalog();
if (new Set(cat.map((c) => c.id)).size !== cat.length) bad('duplicate clip id');
for (const c of cat) if (!c.text) bad(`clip ${c.id} has no text`);
const by = cat.reduce((a, c) => ((a[c.group] = (a[c.group] || 0) + 1), a), {});
console.log(`clips ${cat.length}`, by);

// Planning: every node, a fresh child and a returning child
const blank = () => ({ id: 'x', nodes: {}, stats: {}, stickers: [], days: {} });
for (const returning of [false, true]) for (const n of NODES) {
  const p = blank(); if (returning) p.nodes[n.id] = { stars: 1 };
  const steps = plan(n, p);
  if (steps.length < 4) bad(`${n.id}: only ${steps.length} steps`);
  for (const s of steps) {
    if (s.choices) {
      const target = s.t === 'picture' ? firstLetter(s.w) : s.target || s.w;
      if (!s.choices.includes(target)) bad(`${n.id} ${s.t}: target ${target} not in choices`);
      if (new Set(s.choices).size !== s.choices.length) bad(`${n.id} ${s.t}: duplicate choices`);
      if (s.choices.length < 2) bad(`${n.id} ${s.t}: one choice`);
    }
    if (s.t === 'syllable' && split(s.target).length !== 1) bad(`${n.id}: syllable ${s.target}`);
  }
}
for (const th of THEMES) if (planWords(th).length < 4) bad(`theme ${th}: too few words`);

// Every sound a step can speak must be recordable (in the catalog), or the parent cannot replace TTS.
const { matraExample, matraVowel } = await import('../js/curriculum.js');
const ids = new Set(cat.map((c) => c.id));
const spoken = (s) => {
  const out = [];
  const W = (w) => { out.push(`w:${w}`); if (WORD[w]?.sa && WORD[w].sa !== w) out.push(`w:${WORD[w].sa}`); };
  if (s.t === 'meet') out.push(`l:${s.l}`, `w:${exampleOf(s.l)}`);
  if (s.t === 'trace' || s.t === 'listen') out.push(`l:${s.l || s.target}`);
  if (s.t === 'picture') out.push(`w:${s.w}`, `l:${firstLetter(s.w)}`);
  if (s.t === 'meetMatra') { const v = matraVowel(s.m); if (LETTER[v]) out.push(`l:${v}`); out.push(aksharaClip(matraExample(s.m)).id); }
  if (s.t === 'syllable') out.push(aksharaClip(s.target).id);
  if (s.t === 'read' || s.t === 'spell') { out.push(`w:${s.w}`); split(s.w).forEach((a) => out.push(aksharaClip(a).id)); }
  if (s.t === 'which') W(s.w);
  return out;
};
const missing = new Set();
for (let run = 0; run < 15; run++) {
  for (const n of NODES) for (const s of plan(n, blank())) for (const id of spoken(s)) if (!ids.has(id)) missing.add(id);
  for (const th of THEMES) for (const s of planWords(th)) for (const id of spoken(s)) if (!ids.has(id)) missing.add(id);
}
if (missing.size) bad(`not recordable: ${[...missing].join(' ')}`);
eq(aksharaClip('क').id, 'l:क', 'akshara clip letter');
eq(aksharaClip('का').id, 's:का', 'akshara clip syllable');

// Trace scoring
const G = new Uint8Array([1, 1, 0, 0]);
eq(score(G, new Uint8Array([1, 1, 0, 0]), G), { cover: 1, stray: 0 }, 'trace exact');
eq(score(G, new Uint8Array([1, 0, 1, 0]), G), { cover: 0.5, stray: 0.5 }, 'trace half');

// Vocabulary edits (family-level, vocab.js)
const nodeIds = cur.NODES.map((n) => n.id).join(' ');
vocab.saveWord('कमल', { w: 'कमलो', e: '🪷', sa: 'कमलम्', th: 'nature' });
eq(exampleOf('क'), 'कमलो', 'letter example follows a rename');
eq(vocab.validate('घर', { w: 'जल', e: 'x', th: 'thing' }), ['dupWord'], 'duplicate word refused');
eq(vocab.validate('कमल', { w: 'पानी', e: '🪷', th: 'nature' }), ['example'], 'example must keep its letter');
eq(vocab.validate(null, { w: 'पानी', e: '🏠', th: 'nature' }), ['dupPic', 'घर'], 'duplicate picture refused');
eq(vocab.validate(null, { w: 'मामा', e: '👨', th: 'family', photo: true }), null, 'a photo may share an emoji');
eq(vocab.validate(null, { w: 'मामा', e: '', th: 'family', photo: true }), null, 'a photo needs no emoji');
eq(vocab.validate(null, { w: 'मामा', e: '', th: 'family' }), ['noPic'], 'no emoji and no photo refused');
eq(vocab.validate(null, { w: 'pani', e: 'x', th: 'nature' }), ['bad'], 'non-Devanagari refused');
eq(vocab.validate('अण्डा', { w: 'अण्डा', e: '🥚', th: 'food', hidden: true }), ['example'], 'example word cannot be hidden');
const uid = vocab.saveWord(null, { w: 'कलश', e: '🏺', sa: 'कलशः', th: 'thing' }, 'क');
eq(exampleOf('क'), 'कलश', 'added word as letter example');
if (!cur.NODE.rd1.words.includes('कलश')) bad('added word not in reading node rd1');
const ids2 = new Set(catalog().map((c) => c.id));
if (!ids2.has('w:कलश') || !ids2.has('w:कलशः')) bad('added word not recordable');
vocab.saveWord('बस', { w: 'बस', e: '🚌', th: 'thing', hidden: true });
if (vocab.WORD['बस'] || cur.NODE.rd1.words.includes('बस')) bad('hidden word still used');
if (store.vocab().edits['बस'].e !== undefined) bad('built-in edit stores unchanged fields');
vocab.resetWord(uid);
eq(exampleOf('क'), 'कमलो', 'deleting an added example falls back to the built-in one');
vocab.resetWord('कमल'); vocab.resetWord('बस');
eq(store.vocab(), { edits: {}, added: [], examples: {} }, 'reset clears every edit');
eq(cur.NODES.map((n) => n.id).join(' '), nodeIds, 'node ids unchanged after edits');
if (!cur.NODE['rd-mt1'] || !cur.NODE.rd1) bad('reading node ids');

// Old sequential reading ids move to the new ids
store.importState({ v: 1, profiles: [{ id: 'a', name: 'x', nodes: { rd1: { stars: 3 }, rd3: { stars: 2 }, rd6: { stars: 1 } }, stats: {}, stickers: [], days: {} }] });
eq(Object.keys(store.profile('a').nodes).sort(), ['rd-mt2', 'rd-mt6', 'rd1'], 'reading id migration');

console.log(fail ? `${fail} failure(s)` : 'all ok');
process.exit(fail ? 1 : 0);
