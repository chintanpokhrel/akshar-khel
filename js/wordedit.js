// शब्द सम्पादन — the parent's vocabulary editor: change, add, hide words; pick a letter's example word.
// All rules (validation, what is stored for a built-in word) live in vocab.js.
import { THEMES } from './content/words.js';
import { LETTER } from './content/letters.js';
import { allWords, byId, exampleFor, validate, saveWord, resetWord } from './vocab.js';
import { photos, shrink } from './photos.js';
import { firstLetter } from './akshara.js';
import { wordClip } from './catalog.js';
import { h } from './ui.js';
import { t } from './i18n/index.js';
import { go } from './app.js';
import { bar, confirmBox, clipButtons } from './parent.js';

const TAB_KEY = 'akshar-words-tab';
const tab = () => sessionStorage.getItem(TAB_KEY) || THEMES[0];
const editUrl = (id) => `#/parent/words/${encodeURIComponent(id)}`;
/** Picture from the word itself (hidden words are not in the game lookup). `src` overrides the stored photo. */
const picOf = (x, src = x.id && photos.url(x.id)) => (src
  ? h('span.pic.photo', h('img', { src, alt: x.w || '' }))
  : h('span.pic', x.n ? '●'.repeat(x.n) : x.e || '❔'));

export function wordList() {
  const list = h('div.list');
  const draw = () => list.replaceChildren(...allWords().filter((x) => x.th === tab()).map((x) => {
    const ex = exampleFor(x.id);
    return h(`button.row.item${x.hidden ? '.dim' : ''}`, { onclick: () => go(editUrl(x.id)) },
      h('span.wpic', picOf(x)), h('b.wtext', x.w), x.sa && x.sa !== x.w ? h('span.muted', x.sa) : null, h('span.grow'),
      ex.length ? h('span.badge', t('words.isExample', ex.join(' '))) : null,
      photos.has(x.id) ? h('span.badge', '📷') : null,
      x.hidden ? h('span.badge', t('words.hidden')) : x.edited ? h('span.badge', t('words.edited')) : !x.builtin ? h('span.badge', t('words.mine')) : null);
  }));
  const tabs = h('div.tabs', THEMES.map((th) => h(`button.tab${th === tab() ? '.on' : ''}`, {
    onclick: (e) => { sessionStorage.setItem(TAB_KEY, th); tabs.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); e.currentTarget.classList.add('on'); draw(); },
  }, t(`theme.${th}`))));
  draw();
  return h('div.screen.parent', bar(t('words.title')), h('p.muted', t('words.sub')),
    h('button.btn.primary', { onclick: () => go('#/parent/words/new') }, t('words.add')),
    tabs, list);
}

export function wordEdit(id) {
  const isNew = id === 'new';
  const x = isNew ? { w: '', e: '', sa: '', th: tab() } : byId(id);
  if (!x) return go('#/parent/words');
  const back = '#/parent/words';

  const w = h('input.inp.big', { value: x.w, lang: 'ne', autocomplete: 'off' });
  const e = x.n ? null : h('input.inp.big', { value: x.e || '', autocomplete: 'off', maxLength: 16 });
  const sa = h('input.inp', { value: x.sa || '', lang: 'sa', autocomplete: 'off' });
  const th = h('select.inp', THEMES.map((k) => h('option', { value: k, selected: k === x.th }, t(`theme.${k}`))));
  const err = h('p.err');
  // Photo: chosen or removed here, written to IndexedDB only on save.
  let photo = { src: !isNew && photos.url(id), blob: null, remove: false };
  const preview = h('span.wpic.prev');
  const showPreview = () => preview.replaceChildren(picOf({ ...x, e: e ? e.value : x.e }, photo.remove ? null : photo.src));
  const photoIn = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    const f = photoIn.files[0]; photoIn.value = '';
    if (!f) return;
    try {
      photo = { blob: await shrink(f), remove: false };
      photo.src = URL.createObjectURL(photo.blob);
      showPreview(); drawPhotoBtns();
    } catch { err.textContent = t('words.err.photo'); }
  } });
  const photoBtns = h('div.row.wrap');
  const drawPhotoBtns = () => photoBtns.replaceChildren(
    h('button.btn', { onclick: () => photoIn.click() }, photo.src && !photo.remove ? t('words.photoChange') : t('words.photoAdd')),
    photo.src && !photo.remove ? h('button.btn.danger', { onclick: () => { photo.remove = true; showPreview(); drawPhotoBtns(); } }, t('words.photoRemove')) : null,
    photoIn);

  // "Make this the example for letter X" — offered for the word's first letter when it is a varnamala letter.
  const exBox = h('input', { type: 'checkbox' });
  const exRow = h('label.row.item', exBox, h('span'));
  const syncExample = () => {
    const l = firstLetter(w.value.trim());
    const ok = !!LETTER[l];
    exRow.hidden = !ok;
    if (!ok) return;
    exRow.lastChild.textContent = t('words.example', l);
    exBox.checked = !isNew && exampleFor(id).includes(l);
    exBox.disabled = exBox.checked;
  };
  w.addEventListener('input', syncExample);
  e?.addEventListener('input', showPreview);
  syncExample(); showPreview(); drawPhotoBtns();

  const fields = (hidden = !!x.hidden) => ({ w: w.value.trim(), e: x.n ? undefined : e.value.trim(), sa: sa.value.trim(), th: th.value, hidden, n: x.n });
  async function save(hidden) {
    const f = fields(hidden);
    const bad = validate(isNew ? null : id, { ...f, photo: !!photo.src && !photo.remove });
    if (bad) { err.textContent = t(`words.err.${bad[0]}`, bad[1]); return; }
    const l = firstLetter(f.w);
    const { n, ...stored } = f;
    const saved = saveWord(isNew ? null : id, stored, exRow.hidden || !exBox.checked || exBox.disabled ? null : l);
    if (photo.blob) await photos.put(saved, photo.blob);
    else if (photo.remove) await photos.del(saved);
    sessionStorage.setItem(TAB_KEY, f.th);
    go(back);
  }

  return h('div.screen.parent', bar(isNew ? t('words.add') : x.w, back),
    h('div.row', preview, h('span.grow')),
    h('label.lbl', t('words.word')), w,
    e ? [h('label.lbl', t('words.pic')), e, h('p.muted', t('words.picHelp'))] : h('p.muted', t('words.numberPic')),
    h('label.lbl', t('words.photo')), photoBtns, h('p.muted', t('words.photoHelp')),
    h('label.lbl', t('words.sa')), sa,
    h('label.lbl', t('words.theme')), th,
    exRow, err,
    h('div.row.wrap', h('button.btn.primary', { onclick: () => save() }, t('save')),
      !isNew && x.builtin ? h('button.btn', { onclick: () => save(!x.hidden) }, x.hidden ? t('words.show') : t('words.hide')) : null,
      !isNew && x.builtin && x.edited ? h('button.btn', { onclick: async () => { if (await confirmBox(t('words.confirmReset', x.w))) { resetWord(id); go(back); } } }, t('words.reset')) : null,
      !isNew && !x.builtin ? h('button.btn.danger', { onclick: async () => { if (await confirmBox(t('words.confirmDelete', x.w))) { resetWord(id); await photos.del(id); go(back); } } }, t('del')) : null),
    isNew ? null : [
      h('p.muted', t('words.recordNote')),
      h('div.row.item', h('b', x.w), h('span.grow'), clipButtons(wordClip(x.w), 'word')),
      x.sa && x.sa !== x.w ? h('div.row.item', h('b', x.sa), h('span.grow'), clipButtons(wordClip(x.sa), 'sanskrit')) : null,
    ],
  );
}
