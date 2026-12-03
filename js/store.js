// प्रगति — profiles, per-child progress and settings, in localStorage. Recordings live in IndexedDB
// (audio.js). Storage can be unavailable; the app then works but forgets on reload.

const KEY = 'akshar-khel.v1';
const emptyVocab = () => ({ edits: {}, added: [], examples: {} });
const empty = () => ({ v: 1, profiles: [], current: null, settings: { locale: 'ne', tts: true, dailyLimit: 6 }, vocab: emptyVocab() });

// Reading nodes were numbered in sequence (rd2…rd6); they are now named after the matra set they follow,
// so editing the vocabulary cannot renumber them. rd1 (no-matra words) keeps its id.
const RENAMED = { rd2: 'rd-mt1', rd3: 'rd-mt2', rd4: 'rd-mt3', rd5: 'rd-mt5', rd6: 'rd-mt6' };
function migrate(s) {
  for (const p of s.profiles) {
    for (const [a, b] of Object.entries(RENAMED)) if (p.nodes[a] && !p.nodes[b]) { p.nodes[b] = p.nodes[a]; delete p.nodes[a]; }
  }
  s.vocab = { ...emptyVocab(), ...s.vocab };
  return s;
}

function normalise(s) {
  return s && s.v === 1 ? migrate({ ...empty(), ...s, settings: { ...empty().settings, ...s.settings } }) : null;
}
function load() {
  try { return normalise(JSON.parse(localStorage.getItem(KEY) || 'null')) || empty(); } catch { return empty(); }
}
let state = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* unavailable */ } };

export const localDay = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const newProfile = (name, avatar) => ({
  id: Math.random().toString(36).slice(2, 9), name, avatar, start: 0,
  nodes: {}, stats: {}, stickers: [], days: {},
});

export const store = {
  settings: () => state.settings,
  setSetting(k, v) { state.settings[k] = v; save(); },

  profiles: () => state.profiles,
  profile: (id) => state.profiles.find((p) => p.id === id),
  current: () => state.profiles.find((p) => p.id === state.current) || null,
  setCurrent(id) { state.current = id; save(); },
  addProfile(name, avatar) { const p = newProfile(name, avatar); state.profiles.push(p); save(); return p; },
  updateProfile(id, patch) { Object.assign(store.profile(id), patch); save(); },
  removeProfile(id) { state.profiles = state.profiles.filter((p) => p.id !== id); if (state.current === id) state.current = null; save(); },

  completeNode(p, id, stars, sticker) {
    const prev = p.nodes[id];
    p.nodes[id] = { stars: Math.max(stars, prev?.stars || 0), at: Date.now(), plays: (prev?.plays || 0) + 1 };
    if (sticker && !p.stickers.includes(sticker)) p.stickers.push(sticker);
    const d = localDay();
    p.days[d] = (p.days[d] || 0) + 1;
    save();
  },
  roundsToday: (p) => p.days[localDay()] || 0,
  overLimit(p) { const lim = +state.settings.dailyLimit; return lim > 0 && store.roundsToday(p) >= lim; },

  /** Item stats for adaptive practice. key = clip id ('l:क', 's:का', 'w:कमल'). */
  record(p, key, correct) {
    const s = p.stats[key] || (p.stats[key] = { c: 0, w: 0 });
    if (correct) s.c++; else s.w++;
    s.t = Date.now();
    save();
  },
  stat: (p, key) => p.stats[key] || { c: 0, w: 0 },

  exportState: () => JSON.parse(JSON.stringify(state)),
  importState(s) { const n = normalise(s); if (n) { state = n; save(); } },

  /** Family-wide vocabulary edits; see vocab.js. */
  vocab: () => state.vocab,
  setVocab(v) { state.vocab = { ...emptyVocab(), ...v }; save(); },
};

