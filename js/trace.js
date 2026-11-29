// लेख — finger tracing over a large faded letter. No stroke-order data exists for Devanagari that we
// can ship, so the check is coverage: how much of the letter the child's ink covers, and how much
// ink strays outside it. Computed on a coarse grid so it is cheap on a phone.
import { h } from './ui.js';

const G = 96; // grid resolution for scoring
export const FONT = '"Baloo 2", "Noto Sans Devanagari", "Nirmala UI", sans-serif';

/** Draw `text` centred in a w×h box, scaled to fill ~78% of it. Returns the font size used. */
export function drawGlyph(c, text, w, hgt, fill) {
  let size = hgt * 0.7;
  c.font = `700 ${size}px ${FONT}`;
  let m = c.measureText(text);
  const bw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const bh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const k = Math.min((w * 0.78) / bw, (hgt * 0.78) / bh);
  size *= k;
  c.font = `700 ${size}px ${FONT}`;
  m = c.measureText(text);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const x = (w - (m.actualBoundingBoxLeft + m.actualBoundingBoxRight)) / 2 + m.actualBoundingBoxLeft;
  const y = (hgt - (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)) / 2 + m.actualBoundingBoxAscent;
  c.fillStyle = fill;
  c.fillText(text, x, y);
  return size;
}

function maskOf(canvas) {
  const d = canvas.getContext('2d').getImageData(0, 0, G, G).data;
  const m = new Uint8Array(G * G);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0;
  return m;
}
function dilate(m, r) {
  const out = new Uint8Array(m.length);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    if (!m[y * G + x]) continue;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const X = x + dx; const Y = y + dy;
      if (X >= 0 && Y >= 0 && X < G && Y < G) out[Y * G + X] = 1;
    }
  }
  return out;
}

/** Score ink against the glyph: { cover, stray } in 0..1. Exported for tests. */
export function score(glyph, ink, near) {
  let gl = 0; let hit = 0; let inkN = 0; let out = 0;
  for (let i = 0; i < glyph.length; i++) {
    if (glyph[i]) { gl++; if (ink[i]) hit++; }
    if (ink[i]) { inkN++; if (!near[i]) out++; }
  }
  return { cover: gl ? hit / gl : 0, stray: inkN ? out / inkN : 0 };
}

/**
 * Mount a tracing pad. onCheck({cover, stray, ok}) fires on every finger lift.
 * Returns { el, reset(), fillDone() }.
 */
export function tracePad(text, onCheck) {
  const view = h('canvas.trace-cv');
  const wrap = h('div.trace', view);
  const grid = document.createElement('canvas'); grid.width = G; grid.height = G;
  const gridGlyph = document.createElement('canvas'); gridGlyph.width = G; gridGlyph.height = G;
  let W = 0; let size = 0; let glyph = null; let near = null; let hue = 0; let last = null;
  const strokes = [];

  function layout() {
    const r = wrap.getBoundingClientRect();
    W = Math.round(Math.min(r.width, r.height || r.width));
    const dpr = devicePixelRatio || 1;
    view.width = W * dpr; view.height = W * dpr;
    view.style.width = view.style.height = W + 'px';
    const c = view.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
    const gc = gridGlyph.getContext('2d');
    gc.clearRect(0, 0, G, G);
    drawGlyph(gc, text, G, G, '#000');
    glyph = maskOf(gridGlyph);
    near = dilate(glyph, 4);
  }
  const brush = () => W * 0.075;

  function redraw() {
    const c = view.getContext('2d');
    c.clearRect(0, 0, W, W);
    size = drawGlyph(c, text, W, W, getComputedStyle(wrap).getPropertyValue('--ghost') || '#e9dcc5');
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = brush();
    for (const s of strokes) for (let i = 1; i < s.length; i++) {
      c.strokeStyle = `hsl(${s[i].h} 80% 52%)`;
      c.beginPath(); c.moveTo(s[i - 1].x, s[i - 1].y); c.lineTo(s[i].x, s[i].y); c.stroke();
    }
  }

  function check() {
    const gc = grid.getContext('2d');
    gc.clearRect(0, 0, G, G);
    gc.lineCap = 'round'; gc.lineJoin = 'round'; gc.lineWidth = (brush() * G) / W; gc.strokeStyle = '#000';
    for (const s of strokes) {
      gc.beginPath();
      s.forEach((p, i) => (i ? gc.lineTo((p.x * G) / W, (p.y * G) / W) : gc.moveTo((p.x * G) / W, (p.y * G) / W)));
      if (s.length === 1) gc.lineTo((s[0].x * G) / W + 0.01, (s[0].y * G) / W);
      gc.stroke();
    }
    const r = score(glyph, maskOf(grid), near);
    onCheck({ ...r, ok: r.cover >= 0.62 && r.stray <= 0.4 });
  }

  const pos = (e) => { const r = view.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, h: (hue += 4) % 360 }; };
  view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); last = [pos(e)]; strokes.push(last); redraw(); });
  view.addEventListener('pointermove', (e) => { if (!last) return; last.push(pos(e)); redraw(); });
  const up = () => { if (!last) return; last = null; check(); };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);

  // Measure only after the web font is ready, or the mask is built from the fallback font.
  (document.fonts?.load(`700 100px ${FONT}`, text) || Promise.resolve()).catch(() => {}).then(() => requestAnimationFrame(layout));
  return {
    el: wrap,
    reset() { strokes.length = 0; redraw(); },
    fillDone() {
      const c = view.getContext('2d');
      c.clearRect(0, 0, W, W);
      drawGlyph(c, text, W, W, getComputedStyle(wrap).getPropertyValue('--done') || '#1f9e8f');
      wrap.classList.add('pop');
    },
  };
}
