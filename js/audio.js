// आवाज — play clips by id: the parent's recording if there is one, else speech synthesis.
// Recordings are mono 24 kHz WAV blobs in IndexedDB ('clips'). One sequence plays at a time;
// stop() (or a new say()) cancels whatever is playing.
import { locale } from './i18n/index.js';
import { store } from './store.js';

// ---- IndexedDB ------------------------------------------------------------------------------
const DB = 'akshar-khel';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('clips');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('clips', mode);
    const r = fn(t.objectStore('clips'));
    t.oncomplete = () => res(r?.result);
    t.onerror = () => rej(t.error);
  });
}

let ids = new Set();
export const clips = {
  async init() { try { ids = new Set(await tx('readonly', (s) => s.getAllKeys())); } catch { ids = new Set(); } },
  has: (id) => ids.has(id),
  count: (list) => list.filter((c) => ids.has(c.id)).length,
  get: (id) => tx('readonly', (s) => s.get(id)),
  async put(id, blob) { await tx('readwrite', (s) => s.put({ blob, at: Date.now() }, id)); ids.add(id); buffers.delete(id); },
  async del(id) { await tx('readwrite', (s) => s.delete(id)); ids.delete(id); buffers.delete(id); },
  async all() {
    const keys = await tx('readonly', (s) => s.getAllKeys());
    const vals = await tx('readonly', (s) => s.getAll());
    return keys.map((k, i) => [k, vals[i]]);
  },
};

// ---- Web Audio ------------------------------------------------------------------------------
let ctx = null;
export function audioCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Browsers start audio only after a gesture; every kid flow begins with a tap.
addEventListener('pointerdown', () => audioCtx(), { once: true, capture: true });

const buffers = new Map();
async function bufferFor(id) {
  if (buffers.has(id)) return buffers.get(id);
  const rec = await clips.get(id);
  if (!rec) return null;
  const buf = await audioCtx().decodeAudioData(await rec.blob.arrayBuffer());
  buffers.set(id, buf);
  return buf;
}

// ---- Speech synthesis fallback --------------------------------------------------------------
let voice = null;
export function ttsVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices();
  for (const lang of locale().tts) {
    const v = vs.find((x) => x.lang.toLowerCase().startsWith(lang));
    if (v) return v;
  }
  return null;
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { voice = ttsVoice(); };

function speak(text, gen) {
  voice = voice || ttsVoice();
  if (!voice || !store.settings().tts) return wait(350);
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.8; u.pitch = 1.05;
    // Android Chrome sometimes drops onend; the timeout keeps the sequence moving.
    const to = setTimeout(done, 1500 + 160 * text.length);
    function done() { clearTimeout(to); res(); }
    u.onend = done; u.onerror = done;
    if (gen === playGen) speechSynthesis.speak(u); else done();
  });
}

// ---- Sequences ------------------------------------------------------------------------------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let playGen = 0;
let source = null;
const listeners = new Set();
export const onSpeaking = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const setSpeaking = (v) => listeners.forEach((f) => f(v));

async function playOne(clip, gen) {
  let buf = null;
  try { buf = clips.has(clip.id) ? await bufferFor(clip.id) : null; } catch { buf = null; }
  if (gen !== playGen) return;
  if (!buf) return speak(clip.text, gen);
  return new Promise((res) => {
    const s = audioCtx().createBufferSource();
    s.buffer = buf; s.connect(audioCtx().destination);
    s.onended = () => { if (source === s) source = null; res(); };
    source = s; s.start();
  });
}

export function stop() {
  playGen++;
  try { source?.stop(); } catch { /* already stopped */ }
  source = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  setSpeaking(false);
}

/** Play clips in order ({id,text} or a number = pause ms). Resolves true if it ran to the end. */
export async function say(...items) {
  stop();
  const gen = playGen;
  setSpeaking(true);
  for (const it of items.flat()) {
    if (gen !== playGen) return false;
    if (typeof it === 'number') await wait(it);
    else if (it) { await playOne(it, gen); await wait(140); }
  }
  if (gen === playGen) setSpeaking(false);
  return gen === playGen;
}

// ---- Sound effects (synthesised; soft on purpose) -------------------------------------------
function tone(freq, start, dur, type = 'sine', vol = 0.12) {
  const c = audioCtx();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type; o.frequency.value = freq;
  const t0 = c.currentTime + start;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
export const sfx = {
  tap: () => tone(660, 0, 0.08, 'triangle', 0.05),
  good: () => { tone(523, 0, 0.25); tone(659, 0.09, 0.25); tone(784, 0.18, 0.4); },
  soft: () => tone(220, 0, 0.25, 'triangle', 0.08),
  win: () => [523, 587, 659, 784, 880, 1047].forEach((f, i) => tone(f, i * 0.1, 0.45, 'triangle', 0.09)),
  sticker: () => { tone(784, 0, 0.3); tone(1175, 0.12, 0.6); },
};
