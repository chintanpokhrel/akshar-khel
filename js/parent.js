// अभिभावक — profiles, recording, progress, settings and backup. Reached by press-and-hold on ⚙️.
import { NODES } from './curriculum.js';
import { LETTERS } from './content/letters.js';
import { store } from './store.js';
import { clips, say, stop, ttsVoice } from './audio.js';
import { catalog, nameClip, promptClip } from './catalog.js';
import * as rec from './recorder.js';
import { h } from './ui.js';
import { t, LOCALES, setLocale } from './i18n/index.js';
import { go, render } from './app.js';
import { reload as reloadVocab } from './vocab.js';
import { photos } from './photos.js';
import { wordList, wordEdit } from './wordedit.js';

const VERSION = '0.1.0';
const AVATARS = ['🦁', '🐯', '🐼', '🐰', '🦊', '🐸', '🐵', '🦄', '🐧', '🐨', '🐶', '🐱', '🦋', '🐢', '🌻', '⭐'];

export const parentOK = () => !store.profiles().length || Date.now() - +(sessionStorage.getItem('akshar-parent') || 0) < 20 * 60000;

export const bar = (title, back = '#/parent') => h('header.pbar', h('button.link', { onclick: () => go(back) }, t('back')), h('h1', title));

export function confirmBox(text) {
  return new Promise((res) => {
    const close = (v) => { m.remove(); res(v); };
    const m = h('div.modal', h('div.sheet', h('p', text), h('div.row',
      h('button.btn.danger', { onclick: () => close(true) }, t('yes')),
      h('button.btn', { onclick: () => close(false) }, t('no')))));
    document.body.append(m);
  });
}

// ---- Menu -----------------------------------------------------------------------------------
function menu() {
  return h('div.screen.parent',
    h('header.pbar', h('button.link', { onclick: () => { sessionStorage.removeItem('akshar-parent'); go('#/'); } }, t('backToKids')), h('h1', t('parent'))),
    h('div.menu', ['kids', 'record', 'words', 'progress', 'settings'].map((k) => {
      const [title, sub] = t(`menu.${k}`);
      return h('button.mi', { onclick: () => go(`#/parent/${k}`) }, h('b', title), h('span', sub));
    })),
  );
}

// ---- Profiles -------------------------------------------------------------------------------
function kids() {
  return h('div.screen.parent', bar(t('kids.title')),
    h('div.list', store.profiles().map((p) => h('button.row.item', { onclick: () => go(`#/parent/kids/${p.id}`) },
      h('span.av', p.avatar), h('b', p.name), h('span.grow'), h('span.muted', t('kids.edit'))))),
    h('button.btn.primary', { onclick: () => go('#/parent/kids/new') }, t('kids.add')),
  );
}

const nodeName = (n, i) => `${i + 1}. ${t(`stage.${n.stage}`)} — ${n.items ? n.items.join(' ') : n.kind === 'read' ? n.words.slice(0, 3).join(', ') + '…' : '🔁'}`;

function kidEdit(id) {
  const isNew = id === 'new';
  const p = isNew ? null : store.profile(id);
  if (!isNew && !p) return go('#/parent/kids');
  let avatar = p?.avatar || AVATARS[store.profiles().length % AVATARS.length];
  const name = h('input.inp', { value: p?.name || '', placeholder: t('kids.name'), maxLength: 20 });
  const avs = h('div.avs', AVATARS.map((a) => h(`button.avb${a === avatar ? '.on' : ''}`, {
    onclick: (e) => { avatar = a; avs.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); e.currentTarget.classList.add('on'); },
  }, a)));
  const start = h('select.inp', NODES.map((n, i) => h('option', { value: i, selected: (p?.start || 0) === i }, nodeName(n, i))));
  const saveBtn = h('button.btn.primary', {
    onclick: () => {
      const nm = name.value.trim();
      if (!nm) { name.focus(); return; }
      if (isNew) { const np = store.addProfile(nm, avatar); store.updateProfile(np.id, { start: +start.value }); go(`#/parent/kids/${np.id}`); }
      else { store.updateProfile(p.id, { name: nm, avatar, start: +start.value }); go('#/parent/kids'); }
    },
  }, t('save'));
  return h('div.screen.parent', bar(isNew ? t('kids.add') : p.name, '#/parent/kids'),
    isNew && !store.profiles().length ? h('p.note', t('welcome')) : null,
    h('label.lbl', t('kids.name')), name,
    h('label.lbl', t('kids.avatar')), avs,
    h('label.lbl', t('kids.start')), start, h('p.muted', t('kids.startHelp')),
    p ? h('div.row.item', h('span', t('kids.recordName')), h('span.grow'), clipButtons(nameClip(p), 'name')) : null,
    h('div.row', saveBtn,
      p ? h('button.btn.danger', { onclick: async () => { if (await confirmBox(t('kids.confirmDelete', p.name))) { store.removeProfile(p.id); clips.del(`n:${p.id}`); go('#/parent/kids'); } } }, t('del')) : null),
  );
}

// ---- Recording ------------------------------------------------------------------------------
/** ▶ and ● buttons for one clip; ● opens the recorder on just this clip. */
export function clipButtons(clip, group, onChange) {
  const state = h('span.dotstate' + (clips.has(clip.id) ? '.have' : ''));
  return h('span.cb', state,
    h('button.mini', { onclick: () => say(clip), title: t('rec.play') }, '▶'),
    h('button.mini.rec', { onclick: () => recorderSheet([{ group, ...clip }], () => { state.classList.toggle('have', clips.has(clip.id)); onChange?.(); }), title: t('rec.record') }, '●'),
  );
}

function allClips() {
  return [...catalog(), ...store.profiles().map((p) => ({ group: 'name', ...nameClip(p) }))];
}

function recordScreen() {
  const all = allClips();
  let group = 'all';
  const groups = ['all', ...new Set(all.map((c) => c.group))];
  const list = h('div.list');
  const sub = h('p.muted');
  const draw = () => {
    sub.textContent = t('rec.sub', clips.count(all), all.length);
    const shown = all.filter((c) => group === 'all' || c.group === group);
    list.replaceChildren(...shown.map((c) => h('div.row.item.clip',
      h('span.ctext', c.text), c.hint ? h('span.hint', c.hint) : null, h('span.grow'),
      clipButtons(c, c.group, draw))));
  };
  const tabs = h('div.tabs', groups.map((g) => h(`button.tab${g === group ? '.on' : ''}`, {
    onclick: (e) => { group = g; tabs.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); e.currentTarget.classList.add('on'); draw(); },
  }, g === 'all' ? t('rec.all') : t(`clipGroup.${g}`))));
  const missing = () => all.filter((c) => !clips.has(c.id));
  draw();
  const msg = h('p.muted');
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true,
    onchange: async () => { if (file.files[0]) { await importRecordings(file.files[0], msg); file.value = ''; draw(); } } });
  return h('div.screen.parent', bar(t('rec.title')), sub,
    h('p.note', t('rec.tips')),
    h('button.btn.primary', { onclick: () => recorderSheet(missing().slice(0, 25), draw) }, t('rec.next', Math.min(25, missing().length))),
    h('p.muted', t('rec.nextHelp')),
    h('div.row.wrap', h('button.btn', { onclick: () => exportRecordings(msg) }, t('rec.export')), h('button.btn', { onclick: () => file.click() }, t('rec.import')), file),
    h('p.muted', t('rec.ioHelp')), msg,
    tabs, list,
  );
}

/** Guided recorder over a list of clips. Hands-free: speak, it stops on the pause, plays back. */
function recorderSheet(items, onChange) {
  if (!items.length) return;
  let i = 0; let cur = null; let blob = null; let closed = false;
  const group = h('span.muted'); const count = h('span.muted');
  const text = h('div.rtext'); const hint = h('div.hint');
  const meter = h('div.meter', h('i'));
  const status = h('div.rstatus');
  const actions = h('div.row.wrap');
  const sheet = h('div.modal', h('div.sheet.recsheet', h('div.row', group, h('span.grow'), count), text, hint, meter, status, actions));
  document.body.append(sheet);

  const btn = (label, fn, cls = '') => h(`button.btn${cls}`, { onclick: fn }, label);
  const close = () => { closed = true; cur?.cancel(); rec.close(); stop(); sheet.remove(); onChange?.(); };

  async function arm() {
    const c = items[i];
    group.textContent = t(`clipGroup.${c.group}`);
    count.textContent = `${i + 1}/${items.length}`;
    text.textContent = c.text; hint.textContent = c.hint || '';
    blob = null;
    actions.replaceChildren(btn(t('rec.skip'), next), btn(t('rec.close'), close));
    try { await rec.open(); } catch { status.textContent = t('rec.micDenied'); return; }
    if (closed) return;
    status.textContent = t('rec.waiting');
    cur = rec.take((rms, phase) => {
      meter.firstChild.style.width = `${Math.min(100, rms * 400)}%`;
      status.textContent = phase === 'speaking' ? t('rec.listening') : t('rec.waiting');
      meter.classList.toggle('live', phase === 'speaking');
    });
    const r = await cur.done; cur = null;
    meter.firstChild.style.width = '0';
    if (closed) return;
    if (!r) { status.textContent = t('rec.noSpeech'); actions.replaceChildren(btn(t('rec.redo'), arm, '.primary'), btn(t('rec.skip'), next), btn(t('rec.close'), close)); return; }
    blob = r.blob;
    status.textContent = t('rec.heard');
    const keep = async () => { await clips.put(items[i].id, blob); onChange?.(); };
    const last = i === items.length - 1;
    actions.replaceChildren(
      btn(last ? t('rec.keep') : t('rec.keepNext'), async () => { await keep(); last ? close() : next(); }, '.primary'),
      btn(t('rec.redo'), arm), btn('▶', () => new Audio(URL.createObjectURL(blob)).play()), btn(t('rec.close'), close));
    new Audio(URL.createObjectURL(blob)).play();
  }
  function next() {
    cur?.cancel();
    if (++i >= items.length) { status.textContent = t('rec.done'); return close(); }
    arm();
  }
  if (navigator.storage?.persist) navigator.storage.persist();
  arm();
}

// ---- Progress -------------------------------------------------------------------------------
function progress() {
  return h('div.screen.parent', bar(t('prog.title')),
    h('div.legend', t('prog.legend').map((l, i) => h(`span.lg.s${i}`, l))),
    store.profiles().map((p) => {
      const done = NODES.filter((n) => p.nodes[n.id]).length;
      const cls = (l) => {
        const s = store.stat(p, `l:${l}`);
        if (!s.c && !s.w) return 's3';
        const acc = s.c / (s.c + s.w);
        return acc >= 0.8 && s.c >= 3 ? 's0' : acc >= 0.5 ? 's1' : 's2';
      };
      return h('section.pcard',
        h('h2', p.avatar, ' ', p.name),
        h('p.muted', [t('prog.nodes', done, NODES.length), t('prog.stickers', p.stickers.length), t('prog.days', Object.keys(p.days).length)].join(' · ')),
        h('div.lgrid', LETTERS.map((x) => h(`span.lc.${cls(x.l)}`, x.l))),
        h('button.btn', { onclick: () => { store.updateProfile(p.id, { start: NODES.length - 1 }); go('#/parent/progress'); render(); } }, t('prog.unlock')),
      );
    }),
  );
}

// ---- Settings & backup ----------------------------------------------------------------------
const toB64 = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
const fromB64 = (s, type) => new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type });

function download(obj, name) {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(obj)], { type: 'application/json' })), download: name });
  document.body.append(a); a.click(); a.remove();
}
/** Clip id → base64 WAV. Children's names are per device (profile ids differ), so `names` is opt-in. */
async function clipMap(names) {
  const out = {};
  for (const [id, r] of await clips.all()) if (names || !id.startsWith('n:')) out[id] = await toB64(r.blob);
  return out;
}
async function readBackup(file) {
  const d = JSON.parse(await file.text());
  if (d.app !== 'akshar-khel' || d.v !== 1) throw new Error('format');
  return d;
}
/** Word id -> base64 JPEG. */
async function photoMap() {
  const out = {};
  for (const [id, r] of await photos.all()) out[id] = await toB64(r.blob);
  return out;
}
async function putPhotos(map) {
  for (const [id, b] of Object.entries(map || {})) await photos.put(id, fromB64(b, 'image/jpeg'));
  return Object.keys(map || {}).length;
}
const hasVocab = (v) => v && (Object.keys(v.edits || {}).length || (v.added || []).length || Object.keys(v.examples || {}).length);

/** Full backup: progress, settings, word edits and every recording. */
async function backup() {
  const at = new Date().toISOString();
  download({ app: 'akshar-khel', v: 1, kind: 'backup', at, state: store.exportState(), clips: await clipMap(true), photos: await photoMap() }, `akshar-khel-${at.slice(0, 10)}.json`);
}
async function restore(file, msg) {
  try {
    const d = await readBackup(file);
    for (const [id, b] of Object.entries(d.clips || {})) await clips.put(id, fromB64(b, 'audio/wav'));
    await putPhotos(d.photos);
    store.importState(d.state);
    reloadVocab();
    msg.textContent = t('set.restored', Object.keys(d.clips || {}).length);
  } catch { msg.textContent = t('set.badFile'); }
}

/** Recordings and word photos, plus word edits (recordings and photos of edited words need them). No progress. */
async function exportRecordings(msg) {
  msg.textContent = t('rec.working');
  const at = new Date().toISOString();
  download({ app: 'akshar-khel', v: 1, kind: 'recordings', at, vocab: store.vocab(), clips: await clipMap(false), photos: await photoMap() }, `akshar-khel-recordings-${at.slice(0, 10)}.json`);
  msg.textContent = '';
}
/** Merge recordings and photos from a recordings file or a full backup. Same id = replaced. */
async function importRecordings(file, msg) {
  try {
    msg.textContent = t('rec.working');
    const d = await readBackup(file);
    let added = 0; let replaced = 0;
    for (const [id, b] of Object.entries(d.clips || {})) {
      if (id.startsWith('n:') && !store.profile(id.slice(2))) continue;
      if (clips.has(id)) replaced++; else added++;
      await clips.put(id, fromB64(b, 'audio/wav'));
    }
    const nPhotos = await putPhotos(d.photos);
    const vocab = d.vocab || d.state?.vocab;
    if (hasVocab(vocab) && JSON.stringify(vocab) !== JSON.stringify(store.vocab()) && await confirmBox(t('rec.importVocab'))) {
      store.setVocab(vocab); reloadVocab();
    }
    msg.textContent = t('rec.imported', added, replaced, nPhotos);
  } catch { msg.textContent = t('set.badFile'); }
}

let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });

function settings() {
  const s = store.settings();
  const msg = h('p.note');
  const persist = h('p.muted');
  navigator.storage?.persisted?.().then((ok) => { persist.textContent = t('set.persist', ok); });
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: () => file.files[0] && restore(file.files[0], msg) });
  const v = ttsVoice();
  return h('div.screen.parent', bar(t('set.title')),
    h('label.lbl', t('set.lang')),
    h('select.inp', { onchange: (e) => { store.setSetting('locale', e.target.value); setLocale(e.target.value); render(); } },
      Object.values(LOCALES).map((l) => h('option', { value: l.code, selected: l.code === s.locale }, l.name))),
    h('p.muted', t('set.langHelp')),
    h('label.row.item', h('input', { type: 'checkbox', checked: s.tts, onchange: (e) => store.setSetting('tts', e.target.checked) }), h('span', t('set.tts'))),
    h('div.row.item', h('span.muted', t('set.ttsVoice', v ? `${v.name} (${v.lang})` : '')), h('span.grow'), h('button.mini', { onclick: () => say(promptClip('hello')) }, t('set.ttsTest'))),
    h('label.lbl', t('set.limit')),
    h('select.inp', { onchange: (e) => store.setSetting('dailyLimit', +e.target.value) },
      [0, 2, 3, 4, 6, 8, 10].map((n) => h('option', { value: n, selected: +s.dailyLimit === n }, String(n)))),
    h('p.muted', t('set.limitHelp')),
    h('div.row.wrap', h('button.btn.primary', { onclick: backup }, t('set.backup')), h('button.btn', { onclick: () => file.click() }, t('set.restore')), file),
    h('p.muted', t('set.backupHelp')), persist, msg,
    installEvt ? h('button.btn', { onclick: () => installEvt.prompt() }, t('set.install')) : null,
    h('p.muted', `${t('set.version')} ${VERSION}`),
  );
}

export function parentRoute([a, b]) {
  if (a === 'kids') return b ? kidEdit(b) : kids();
  if (a === 'record') return recordScreen();
  if (a === 'words') return b ? wordEdit(decodeURIComponent(b)) : wordList();
  if (a === 'progress') return progress();
  if (a === 'settings') return settings();
  return menu();
}
