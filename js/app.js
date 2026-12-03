// अक्षर खेल — router and the child-facing screens. Parent screens are in parent.js.
import { NODES, NODE, nodeIndex, reach as reachOf } from './curriculum.js';
import { THEMES } from './content/words.js';
import { WORDS } from './vocab.js';
import { store } from './store.js';
import { clips, say, stop, sfx, onSpeaking } from './audio.js';
import { photos } from './photos.js';
import { promptClip, nameClip, wordClip } from './catalog.js';
import { plan, planWords, runStep, pic } from './games.js';
import { h, flash, confetti, pick, wait } from './ui.js';
import { t, setLocale } from './i18n/index.js';
import { parentRoute, parentOK } from './parent.js';

export const STICKERS = ['🦁', '🐯', '🐼', '🐨', '🐸', '🐵', '🦄', '🐙', '🦋', '🐞', '🐢', '🐬', '🦕', '🦖', '🚀', '🚂', '🚁', '⛵', '🎈', '🎁', '🌻', '🍦', '🧸', '🪁', '🎨', '🏆', '⚽', '🌟', '🐳', '🦒', '🦓', '🦩', '🦜', '🐧', '🦔', '🐝'];

const app = document.getElementById('app');
let cleanups = [];
const onLeave = (fn) => cleanups.push(fn);
export const go = (hash) => { location.hash = hash; };

// ---- Parent gate: press and hold, so a 4-year-old does not wander in ------------------------
export function holdGate() {
  let timer = 0;
  const b = h('button.gate', { 'aria-label': t('holdForParent'), title: t('holdForParent') }, '⚙️');
  const cancel = () => { clearTimeout(timer); b.classList.remove('holding'); };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.classList.add('holding');
    timer = setTimeout(() => { cancel(); sessionStorage.setItem('akshar-parent', String(Date.now())); go('#/parent'); }, 1800);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, cancel));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  return b;
}

// ---- Screens --------------------------------------------------------------------------------
function picker() {
  const ps = store.profiles();
  if (!ps.length) return go('#/parent/kids/new');
  return h('div.screen.picker',
    h('div.brand', h('span', 'अ'), h('span', 'आ'), h('span', 'क')),
    h('div.kids', ps.map((p) => h('button.kid', {
      onclick: async () => { store.setCurrent(p.id); sfx.tap(); go('#/path'); say(promptClip('hello'), nameClip(p)); },
    }, h('span.av', p.avatar), h('span.nm', p.name)))),
    h('div.corner', holdGate()),
  );
}

const nodeLabel = (n) => (n.kind === 'letters' ? n.items.join(' ') : n.kind === 'matras' ? '◌' + n.items[0] : n.kind === 'read' ? '📖' : '🔁');

function path() {
  const p = store.current();
  if (!p) return go('#/');
  const reach = reachOf(p);
  let stage = null;
  const list = h('div.path');
  NODES.forEach((n, i) => {
    if (n.stage !== stage && n.kind !== 'review') {
      stage = n.stage;
      list.append(h(`div.banner.st-${stage}`, t(`stage.${stage}`)));
    }
    const done = p.nodes[n.id];
    const locked = i > reach;
    const cls = `.node.k-${n.kind}.st-${n.stage}${done ? '.done' : ''}${locked ? '.locked' : ''}${i === reach && !done ? '.now' : ''}`;
    list.append(h('div.step', { style: { '--x': Math.sin(i * 0.9).toFixed(2) } },
      h(`button${cls}`, { disabled: locked, onclick: () => { sfx.tap(); go(`#/play/${n.id}`); } },
        h('span.lbl', locked ? '🔒' : nodeLabel(n))),
      done ? h('span.stars', '★'.repeat(done.stars) + '☆'.repeat(3 - done.stars)) : null,
    ));
  });
  const screen = h('div.screen.pathscreen',
    h('header.bar',
      h('button.me', { onclick: () => go('#/') }, h('span.av', p.avatar), h('span', p.name)),
      h('span.grow'),
      h('button.pill', { onclick: () => go('#/words') }, '🖼️'),
      h('button.pill', { onclick: () => go('#/stickers') }, '⭐ ', String(p.stickers.length)),
      holdGate(),
    ),
    list,
  );
  requestAnimationFrame(() => { const open = list.querySelectorAll('.node:not(.locked)'); open[open.length - 1]?.scrollIntoView({ block: 'center' }); });
  return screen;
}

function enoughScreen() {
  say(promptClip('enough'));
  return h('div.screen.center',
    h('div.sleep', '🌙'),
    h('p.big', promptClip('enough').text),
    h('button.round.home', { onclick: () => go('#/path') }, '🏠'),
  );
}

/** Run a list of steps, then the reward. `id` is stored as a completed node. */
function session(id, steps, back) {
  const p = store.current();
  if (!p) return go('#/');
  if (store.overLimit(p)) return enoughScreen();
  let aborted = false;
  const dots = steps.map(() => h('span.dot'));
  const stage = h('div.stage');
  const mascot = h('div.mascot', '🐘');
  const screen = h('div.screen.play',
    h('header.bar', h('button.round.x', { onclick: () => { aborted = true; stop(); go(back); } }, '✕'), h('div.dots', dots)),
    stage, mascot,
  );
  onLeave(() => { aborted = true; stop(); });
  onLeave(onSpeaking((v) => mascot.classList.toggle('talk', v)));
  const ctx = { stage, p, cheer: () => flash(mascot, 'hop') };

  (async () => {
    const results = [];
    for (let i = 0; i < steps.length; i++) {
      dots[i].classList.add('cur');
      const r = await runStep(ctx, steps[i]);
      if (aborted) return;
      results.push(r);
      dots[i].classList.replace('cur', r ? 'ok' : 'meh');
      await wait(250);
    }
    const ratio = results.filter(Boolean).length / Math.max(1, results.length);
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : 1;
    const fresh = STICKERS.filter((s) => !p.stickers.includes(s));
    const sticker = pick(fresh.length ? fresh : STICKERS);
    store.completeNode(p, id, stars, sticker);
    reward(stage, stars, sticker, back);
  })();
  return screen;
}

function reward(stage, stars, sticker, back) {
  sfx.win(); confetti();
  const st = h('div.sticker.flip', sticker);
  stage.replaceChildren(
    h('div.reward',
      h('div.bigstars', [1, 2, 3].map((i) => h(`span${i <= stars ? '.on' : ''}`, { style: { animationDelay: `${i * 0.25}s` } }, '★'))),
      st,
      h('div.row',
        h('button.round', { onclick: () => { sfx.tap(); render(); } }, '🔁'),
        h('button.round.home', { onclick: () => go(back) }, '🗺️'),
      ),
    ),
  );
  setTimeout(() => sfx.sticker(), 900);
  say(1000, promptClip('roundDone'));
}

function play(id) {
  const node = NODE[id]; const p = store.current();
  if (!node || !p) return go('#/path');
  if (nodeIndex(id) > reachOf(p)) return go('#/path');
  return session(id, plan(node, p), '#/path');
}

// ---- Vocabulary -----------------------------------------------------------------------------
function words() {
  const themes = THEMES.map((th) => [th, WORDS.find((x) => x.th === th)]).filter(([, first]) => first);
  return h('div.screen',
    h('header.bar', h('button.round.x', { onclick: () => go('#/path') }, '🏠'), h('span.title', '🖼️')),
    h('div.themes', themes.map(([th, first]) => h(`button.theme.th-${th}`, { onclick: () => { sfx.tap(); go(`#/words/${th}`); } },
      pic(first.w), h('span', t(`theme.${th}`))))),
  );
}
function theme(th) {
  const list = WORDS.filter((x) => x.th === th);
  return h('div.screen',
    h('header.bar', h('button.round.x', { onclick: () => go('#/words') }, '←'), h('span.title', t(`theme.${th}`)), h('span.grow'),
      h('button.round.playbtn', { onclick: () => go(`#/words/${th}/play`) }, '▶')),
    h('div.cards', list.map((x) => h('div.card',
      h('button.cardbtn', { onclick: (e) => { flash(e.currentTarget, 'pop'); say(wordClip(x.w)); } }, pic(x.w), h('span.word', x.w)),
      x.sa && x.sa !== x.w ? h('button.sa', { onclick: () => say(promptClip('inSanskrit'), wordClip(x.sa)) }, 'सं ', h('span', x.sa)) : null,
    ))),
  );
}

function stickers() {
  const p = store.current();
  if (!p) return go('#/');
  return h('div.screen',
    h('header.bar', h('button.round.x', { onclick: () => go('#/path') }, '🏠'), h('span.title', '⭐ ', String(p.stickers.length), ' / ', String(STICKERS.length))),
    h('div.book', STICKERS.map((s) => p.stickers.includes(s)
      ? h('button.stk', { onclick: (e) => { sfx.sticker(); flash(e.currentTarget, 'hop'); } }, s)
      : h('span.stk.empty', '?'))),
  );
}

// ---- Router ---------------------------------------------------------------------------------
export function render() {
  cleanups.forEach((f) => f()); cleanups = [];
  stop();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  let el;
  const [a, b, c] = parts;
  if (a === 'parent') el = parentOK() ? parentRoute(parts.slice(1)) : (go('#/'), null);
  else if (a === 'path') el = path();
  else if (a === 'play') el = play(b);
  else if (a === 'words') el = c === 'play' ? session(`v-${b}`, planWords(b), `#/words/${b}`) : b ? theme(b) : words();
  else if (a === 'stickers') el = stickers();
  else el = picker();
  if (el) { app.replaceChildren(el); scrollTo(0, 0); }
}

async function boot() {
  setLocale(store.settings().locale);
  document.title = t('appName');
  // The database can be slow or blocked (an old copy open in another tab holds it during an upgrade).
  // Show the app after 1.5 s regardless; draw again with recordings and photos once they load.
  const ready = Promise.all([clips.init(), photos.init()]);
  const inTime = await Promise.race([ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 1500))]);
  addEventListener('hashchange', render);
  render();
  if (!inTime) ready.then(render);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();

