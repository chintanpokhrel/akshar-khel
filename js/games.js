// खेल — plan the steps of a node, and render each step. A step resolves to true if the child got it
// right on the first try (stars and adaptive practice use this).
import { LETTER } from './content/letters.js';
import { WORD, WORDS, exampleOf } from './vocab.js';
import { split, firstLetter } from './akshara.js';
import { matraVowel, matraExample, SYL_CONS } from './curriculum.js';
import { letterClip, wordClip, promptClip, aksharaClip } from './catalog.js';
import { say, sfx, stop } from './audio.js';
import { store } from './store.js';
import { h, shuffle, pick, wait, flash, devNum } from './ui.js';
import { tracePad } from './trace.js';
import { photos } from './photos.js';
import { PRAISE_KEYS } from './i18n/index.js';

// ---- Planning -------------------------------------------------------------------------------
/** Weakness weight for adaptive picks: unseen 2, often wrong high, well known low. */
function weight(p, key) {
  const s = store.stat(p, key);
  if (!s.c && !s.w) return 2;
  return Math.max(0.3, 1 + s.w * 1.5 - s.c * 0.4);
}
function weightedPick(items, wfn, n) {
  const out = []; let pool = [...items];
  while (out.length < n && pool.length) {
    const ws = pool.map(wfn); const tot = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot; let i = 0;
    while (r > ws[i] && i < ws.length - 1) r -= ws[i++];
    out.push(pool[i]);
    pool = pool.filter((_, j) => j !== i);
    if (!pool.length && out.length < n) pool = [...items];
  }
  return out;
}
function choicesFor(target, near, far, k) {
  const others = [...shuffle(near.filter((x) => x !== target)), ...shuffle(far.filter((x) => x !== target && !near.includes(x)))];
  return shuffle([target, ...others.slice(0, k - 1)]);
}
const pictureWords = (letters) => letters.map(exampleOf).filter((w) => letters.includes(firstLetter(w)));

export function plan(node, p) {
  const fresh = !p.nodes[node.id];
  const steps = [];
  const mix = [];
  if (node.kind === 'letters') {
    const all = [...node.items, ...node.pool];
    const k = Math.min(fresh ? 3 : 4, all.length);
    node.items.forEach((l, i) => { steps.push({ t: 'meet', l }); if (fresh || i === 0) steps.push({ t: 'trace', l }); });
    const n = Math.max(5, node.items.length * 2);
    for (let i = 0; i < n; i++) {
      const target = node.items[i % node.items.length];
      mix.push({ t: 'listen', target, choices: choicesFor(target, node.items, node.pool, k) });
    }
    for (const w of pictureWords(node.items).slice(0, 2)) mix.push({ t: 'picture', w, choices: choicesFor(firstLetter(w), node.items, node.pool, k) });
  } else if (node.kind === 'review') {
    const k = Math.min(4, node.pool.length);
    for (const target of weightedPick(node.pool, (l) => weight(p, `l:${l}`), 7)) mix.push({ t: 'listen', target, choices: choicesFor(target, [], node.pool, k) });
    for (const w of shuffle(pictureWords(node.pool)).slice(0, 3)) mix.push({ t: 'picture', w, choices: choicesFor(firstLetter(w), [], node.pool, k) });
    const weakest = [...node.pool].sort((a, b) => weight(p, `l:${b}`) - weight(p, `l:${a}`))[0];
    mix.push({ t: 'trace', l: weakest });
  } else if (node.kind === 'matras') {
    node.items.forEach((m) => steps.push({ t: 'meetMatra', m }));
    const drill = node.items.filter((m) => m !== 'ँ');
    const known = [...node.pool.filter((m) => m !== 'ँ'), ...drill];
    for (let i = 0; i < 6 && drill.length; i++) {
      const c = pick(SYL_CONS); const m = drill[i % drill.length];
      const target = c + m;
      const near = drill.map((x) => c + x); const far = ['', ...known].map((x) => c + x);
      mix.push({ t: 'syllable', target, choices: choicesFor(target, near, far, Math.min(3, far.length)) });
    }
  } else if (node.kind === 'read') {
    const pics = node.pool.filter((w) => WORD[w]);
    for (const w of weightedPick(node.words, (x) => weight(p, `w:${x}`), 4)) mix.push({ t: 'read', w, choices: choicesFor(w, [], pics, 3) });
    for (const w of shuffle(node.words.filter((x) => split(x).length <= 3)).slice(0, 2)) mix.push({ t: 'spell', w, extra: pick(split(pick(node.pool))) });
  }
  return [...steps, ...shuffle(mix)];
}

/** Picture-vocabulary game for a theme. */
export function planWords(theme) {
  const ws = WORDS.filter((x) => x.th === theme).map((x) => x.w);
  return shuffle(ws).slice(0, 6).map((w) => ({ t: 'which', w, choices: choicesFor(w, [], ws, Math.min(4, ws.length)) }));
}

// ---- Rendering helpers ----------------------------------------------------------------------
export function pic(w, cls = '') {
  const x = WORD[w];
  const photo = x && photos.url(x.id);
  if (photo) return h(`span.pic.photo${cls}`, h('img', { src: photo, alt: w, draggable: false }));
  if (x?.n) return h(`span.pic.num${cls}`, h('span.dots', '●'.repeat(x.n)), h('b', devNum(x.n)));
  return h(`span.pic${cls}`, x?.e || '❔');
}
/** A word with one akshara highlighted (the one containing `l`). */
function wordWith(w, l) {
  const parts = split(w);
  const hi = l ? parts.findIndex((a) => a.includes(l)) : -1;
  return h('span.word', parts.map((a, i) => h(i === hi ? 'span.hl' : 'span', a)));
}
const praise = () => promptClip(pick(PRAISE_KEYS));
const nextBtn = (onclick) => h('button.next', { onclick, 'aria-label': 'next' }, '➜');
const speaker = (onclick) => h('button.speak', { onclick, 'aria-label': 'listen' }, '🔊');

/**
 * Generic "tap the right one" step.
 * cue: clips to play at start and on 🔊. key: stats key. label(x): tile content.
 */
function choose(ctx, { top, cue, choices, target, key, label, after, tileCls = '' }) {
  return new Promise((resolve) => {
    let first = true; let done = false;
    const play = () => say(cue());
    const grid = h(`div.choices.n${choices.length}`, choices.map((x) => {
      const tile = h(`button.tile${tileCls}`, {
        onclick: async () => {
          if (done || tile.disabled) return;
          if (x === target) {
            done = true; stop(); sfx.good(); tile.classList.add('right'); ctx.cheer();
            store.record(ctx.p, key, first);
            await (after ? after(tile) : wait(250));
            if (Math.random() < 0.6) await say(praise()); else await wait(500);
            resolve(first);
          } else {
            first = false; sfx.soft(); flash(tile, 'shake'); tile.disabled = true;
            say(promptClip('tryAgain'), 200, cue()[0]);
          }
        },
      }, label(x));
      return tile;
    }));
    ctx.stage.replaceChildren(h('div.cue', top, speaker(play)), grid);
    play();
  });
}

// ---- Steps ----------------------------------------------------------------------------------
const STEPS = {
  meet(ctx, { l }) {
    return new Promise((resolve) => {
      const w = exampleOf(l);
      const play = () => say(letterClip(l), 500, letterClip(l), 600, wordClip(w), 400, promptClip('sayIt'));
      const nb = nextBtn(() => { stop(); resolve(true); });
      ctx.stage.replaceChildren(
        h('button.bigletter.pop', { onclick: () => say(letterClip(l)) }, l),
        h('button.wordcard', { onclick: () => say(wordClip(w)) }, pic(w), wordWith(w, l)),
        nb,
      );
      nb.classList.add('wait');
      play().then(() => nb.classList.remove('wait'));
      setTimeout(() => nb.classList.remove('wait'), 6000);
    });
  },

  trace(ctx, { l }) {
    return new Promise((resolve) => {
      let tries = 0; let doneFlag = false;
      const pad = tracePad(l, async ({ ok, cover }) => {
        if (doneFlag) return;
        tries++;
        if (ok || (tries >= 6 && cover >= 0.45)) {
          doneFlag = true; sfx.good(); pad.fillDone(); ctx.cheer();
          store.record(ctx.p, `t:${l}`, tries <= 3);
          await say(letterClip(l), 200, praise());
          resolve(true);
        } else if (cover >= 0.35 && tries % 3 === 0) say(promptClip('traceMore'));
      });
      ctx.stage.replaceChildren(
        h('div.cue', h('span.cue-l', l), speaker(() => say(letterClip(l), 300, promptClip('trace')))),
        pad.el,
        h('div.row', h('button.round', { onclick: () => pad.reset(), 'aria-label': 'clear' }, '↺'), h('button.round', { onclick: () => { doneFlag = true; stop(); resolve(false); }, 'aria-label': 'skip' }, '⏭')),
      );
      say(letterClip(l), 300, promptClip('trace'));
    });
  },

  listen(ctx, { target, choices }) {
    return choose(ctx, {
      top: h('span.ear', '👂'), choices, target, key: `l:${target}`,
      cue: () => [letterClip(target), 250, promptClip('find')],
      label: (x) => h('span.glyph', x),
    });
  },

  picture(ctx, { w, choices }) {
    const target = firstLetter(w);
    return choose(ctx, {
      top: h('span.cuepic', pic(w)), choices, target, key: `l:${target}`,
      cue: () => [wordClip(w), 300, promptClip('startsWith')],
      label: (x) => h('span.glyph', x),
      after: async () => { ctx.stage.querySelector('.cue').append(wordWith(w, target)); await say(letterClip(target), 200, wordClip(w)); },
    });
  },

  meetMatra(ctx, { m }) {
    return new Promise((resolve) => {
      const ex = matraExample(m);
      const base = m === 'ँ' ? 'आ' : 'क';
      const v = matraVowel(m);
      const cards = [h('span.mcard', base), h('span.op', '+'), h('span.mcard.matra', '◌' + m), h('span.op', '='), h('span.mcard.res', ex)];
      const nb = nextBtn(() => { stop(); resolve(true); });
      nb.classList.add('wait');
      ctx.stage.replaceChildren(h('button.mrow', { onclick: () => run() }, cards), nb);
      const lit = (i) => cards.forEach((c, j) => c.classList.toggle('lit', j === i));
      async function run() {
        lit(0); if (!(await say(letterClip(base)))) return;
        lit(2); if (LETTER[v] && !(await say(letterClip(v)))) return;
        lit(4); if (!(await say(aksharaClip(ex), 300, aksharaClip(ex), 300, promptClip('sayIt')))) return;
        lit(-1); nb.classList.remove('wait');
      }
      run();
    });
  },

  syllable(ctx, { target, choices }) {
    return choose(ctx, {
      top: h('span.ear', '👂'), choices, target, key: `s:${target}`,
      cue: () => [aksharaClip(target), 250, promptClip('find')],
      label: (x) => h('span.glyph', x),
    });
  },

  read(ctx, { w, choices }) {
    const word = h('div.readword', split(w).map((a) => h('button.ak', { onclick: () => say(aksharaClip(a)) }, a)));
    return choose(ctx, {
      top: word, choices, target: w, key: `w:${w}`, tileCls: '.pictile',
      cue: () => [promptClip('readPick')],
      label: (x) => pic(x),
      after: () => say(wordClip(w)),
    });
  },

  which(ctx, { w, choices }) {
    return choose(ctx, {
      top: h('span.ear', '👂'), choices, target: w, key: `v:${w}`, tileCls: '.pictile',
      cue: () => [wordClip(w), 250, promptClip('which')],
      label: (x) => pic(x),
      after: async () => { const s = WORD[w]?.sa; await say(wordClip(w), ...(s && s !== w ? [300, promptClip('inSanskrit'), wordClip(s)] : [])); },
    });
  },

  spell(ctx, { w, extra }) {
    return new Promise((resolve) => {
      const parts = split(w);
      let i = 0; let first = true;
      const slots = parts.map(() => h('span.slot'));
      const pool = shuffle(extra && !parts.includes(extra) ? [...parts, extra] : parts);
      const tiles = pool.map((a) => {
        const t = h('button.tile.small', {
          onclick: async () => {
            if (t.disabled || i >= parts.length) return;
            if (a === parts[i]) {
              sfx.tap(); t.disabled = true; t.classList.add('used');
              slots[i].textContent = a; slots[i].classList.add('filled');
              say(aksharaClip(a));
              if (++i === parts.length) {
                stop(); sfx.good(); ctx.cheer(); store.record(ctx.p, `w:${w}`, first);
                await wait(300); await say(wordClip(w), 300, praise());
                resolve(first);
              }
            } else { first = false; sfx.soft(); flash(t, 'shake'); }
          },
        }, a);
        return t;
      });
      const cue = () => say(wordClip(w), 300, promptClip('spell'));
      ctx.stage.replaceChildren(
        h('div.cue', h('span.cuepic', pic(w)), speaker(() => say(wordClip(w)))),
        h('div.slots', slots), h('div.choices.spell', tiles),
      );
      cue();
    });
  },
};

export const runStep = (ctx, step) => STEPS[step.t](ctx, step);
