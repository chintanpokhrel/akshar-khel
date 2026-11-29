// Small DOM helpers + celebration effects.

/** h('div.card#x', {onclick}, child, …) — tag with optional .classes and #id. */
export function h(sel, attrs, ...kids) {
  const [, tag = 'div', rest = ''] = sel.match(/^([a-z0-9]*)(.*)$/i);
  const el = document.createElement(tag || 'div');
  for (const part of rest.match(/[.#][^.#]+/g) || []) {
    if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
  }
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, x); else el.style[p] = x; }
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}

export const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const DIGITS = '०१२३४५६७८९';
export const devNum = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);

/** Restart a CSS animation class on an element. */
export function flash(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

// ---- Confetti: short, few particles, then stops ---------------------------------------------
const COLORS = ['#f2a516', '#e2553b', '#1f9e8f', '#4f9a3a', '#3557b7', '#d9488b'];
export function confetti(n = 70) {
  const cv = document.getElementById('fx');
  if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  const ps = Array.from({ length: n }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120, y: innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 11 - 4,
    r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3,
    col: COLORS[(Math.random() * COLORS.length) | 0], round: Math.random() < 0.4,
  }));
  const t0 = performance.now();
  const step = (t) => {
    c.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.a += p.va;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.col;
      if (p.round) { c.beginPath(); c.arc(0, 0, p.r / 1.5, 0, 7); c.fill(); } else c.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      c.restore();
    }
    if (t - t0 < 2200) requestAnimationFrame(step); else c.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(step);
}
