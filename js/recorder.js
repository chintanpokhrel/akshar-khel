// रेकर्डर — hands-free clip recording for the parent.
// open() keeps one mic stream for the session. take() records until the speaker pauses
// (simple energy VAD), then trims silence, normalises and returns a mono 24 kHz WAV blob.
import { audioCtx } from './audio.js';

const RATE = 24000;
let stream = null;

export async function open() {
  if (stream) return;
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  });
}
export function close() { stream?.getTracks().forEach((t) => t.stop()); stream = null; }

/**
 * Record one clip. onLevel(rms, phase) drives the meter; phase is 'waiting' | 'speaking'.
 * Resolves { blob, dur } or null (no speech / cancelled). Returns { done, cancel }.
 */
export function take(onLevel) {
  const ctx = audioCtx();
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  src.connect(an);
  const data = new Float32Array(an.fftSize);
  const mr = new MediaRecorder(stream);
  const chunks = [];
  mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  let cancelled = false;
  let raf = 0;

  const done = new Promise((resolve) => {
    const t0 = performance.now();
    let noise = 0; let nNoise = 0; let spoke = false; let lastLoud = 0; let loudFrames = 0;
    mr.onstop = async () => {
      cancelAnimationFrame(raf); src.disconnect();
      if (cancelled || !spoke) return resolve(null);
      try { resolve(await process(new Blob(chunks, { type: mr.mimeType }))); } catch { resolve(null); }
    };
    mr.start();
    const tick = () => {
      an.getFloatTimeDomainData(data);
      let sum = 0; for (const v of data) sum += v * v;
      const rms = Math.sqrt(sum / data.length);
      const now = performance.now() - t0;
      if (now < 300) { noise += rms; nNoise++; } // calibrate on the first 300 ms
      const thresh = Math.max(0.02, (noise / Math.max(nNoise, 1)) * 3);
      if (now >= 300) {
        if (rms > thresh) { if (++loudFrames >= 2) { spoke = true; lastLoud = now; } } else loudFrames = 0;
      }
      onLevel?.(rms, spoke ? 'speaking' : 'waiting');
      const silentFor = now - lastLoud;
      if ((spoke && silentFor > 750) || now > (spoke ? 6000 : 7000)) { mr.stop(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });
  return { done, cancel() { cancelled = true; if (mr.state !== 'inactive') mr.stop(); } };
}

/** Decode → mono → trim silence → fade → normalise → 24 kHz → WAV. */
export async function process(blob) {
  const ctx = audioCtx();
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  const sr = buf.sampleRate;
  const mono = new Float32Array(buf.length);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels;
  }
  const trimmed = trim(mono, sr);
  if (!trimmed) return null;
  const out = await resample(trimmed, sr, RATE);
  return { blob: wav(out, RATE), dur: out.length / RATE };
}

export function trim(x, sr) {
  const win = Math.round(sr * 0.01);
  const frames = [];
  for (let i = 0; i + win <= x.length; i += win) {
    let s = 0; for (let j = i; j < i + win; j++) s += x[j] * x[j];
    frames.push(Math.sqrt(s / win));
  }
  const peak = Math.max(...frames, 0);
  if (peak < 0.01) return null;
  const th = Math.max(0.012, peak * 0.08);
  const first = frames.findIndex((f) => f > th);
  let last = frames.length - 1; while (last > 0 && frames[last] <= th) last--;
  const a = Math.max(0, first * win - Math.round(sr * 0.08));
  const b = Math.min(x.length, (last + 1) * win + Math.round(sr * 0.15));
  const y = x.slice(a, b);
  const fade = Math.round(sr * 0.01);
  for (let i = 0; i < fade && i < y.length; i++) { y[i] *= i / fade; y[y.length - 1 - i] *= i / fade; }
  let mx = 0; for (const v of y) mx = Math.max(mx, Math.abs(v));
  const g = mx > 0 ? 0.89 / mx : 1;
  for (let i = 0; i < y.length; i++) y[i] *= g;
  return y;
}

async function resample(x, from, to) {
  if (from === to) return x;
  const oc = new OfflineAudioContext(1, Math.ceil((x.length * to) / from), to);
  const b = oc.createBuffer(1, x.length, from);
  b.copyToChannel(x, 0);
  const s = oc.createBufferSource();
  s.buffer = b; s.connect(oc.destination); s.start();
  return (await oc.startRendering()).getChannelData(0);
}

export function wav(x, rate) {
  const buf = new ArrayBuffer(44 + x.length * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 0x7fff, true);
  return new Blob([buf], { type: 'audio/wav' });
}
