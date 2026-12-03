// फोटो — an optional family photo per word (आमा, हजुरबा …), keyed by the word's stable id (vocab.js),
// so a rename keeps it. Photos stay on the device; they travel only inside backup / export files.
// All photos are loaded as object URLs at start, so pictures render synchronously.
import { kv } from './db.js';

const SIZE = 320;
const store = kv('images');
const urls = new Map();

export const photos = {
  async init() {
    try { for (const [id, r] of await store.all()) urls.set(id, URL.createObjectURL(r.blob)); } catch { /* no IndexedDB */ }
  },
  url: (wordId) => urls.get(wordId),
  has: (wordId) => urls.has(wordId),
  async put(wordId, blob) {
    await store.put(wordId, blob);
    if (urls.has(wordId)) URL.revokeObjectURL(urls.get(wordId));
    urls.set(wordId, URL.createObjectURL(blob));
  },
  async del(wordId) {
    await store.del(wordId);
    if (urls.has(wordId)) URL.revokeObjectURL(urls.get(wordId));
    urls.delete(wordId);
  },
  all: () => store.all(),
};

/** Camera/gallery file → centre-cropped square JPEG, SIZE px (about 20–30 KB). */
export async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bmp.close?.();
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82));
}
