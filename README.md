# अक्षर खेल

An offline PWA that teaches Devanagari to young children (from about 4 years old). It speaks to them in a
parent's recorded voice. Nepali instructions; letters in Sanskrit varga order, with Sanskrit pronunciation
where it differs from everyday Nepali. Vocabulary prefers words shared by Nepali and Sanskrit. The aim is a
base that carries over to Sanskrit and other Indian languages.

## What's in it

| Area | Content |
|---|---|
| Path `#/path` | 45 nodes: स्वर (6 sets), व्यञ्जन (15 sets incl. क्ष त्र ज्ञ), a review after every 2 sets, पहिलो शब्द (no-matra words), मात्रा (6 sets) with reading rounds between, final review |
| Steps | meet (letter → example word → "तिमी पनि भन त"), trace (finger over the letter, coverage-scored), listen-and-tap, first-letter-of-picture, matra intro (क + ा = का), syllable listen, read-a-word-pick-the-picture (tap an akshara to hear it), spell by tapping aksharas, picture vocabulary |
| शब्द `#/words` | 101 words in 9 themes (जनावर, शरीर, परिवार, प्रकृति incl. पञ्चमहाभूत, खानेकुरा, वस्तु, रङ, सङ्ख्या 1–10, अरू). The "सं" chip speaks the Sanskrit word (हात्ती → गजः, तीन → त्रीणि) |
| Rewards | 1–3 stars per round (first-try accuracy) and a sticker. Sticker book `#/stickers` |
| Profiles | One per child, each with its own progress and start point. The child's recorded name is spoken on "नमस्ते" |
| अभिभावक | Press and hold ⚙️ (1.8 s). Children, voice recording, words, progress (letter grid by accuracy), settings, backup |
| शब्दहरू `#/parent/words` | Change, add or hide words; set a letter's example word ("क → कलश"); add a family photo to a word (आमा, हजुरबा). Edits apply to all children |

### Voice

Every spoken sound has a clip id (`js/catalog.js`): 17 instructions, 49 letters, 97 syllables, 101 words,
92 Sanskrit words, plus one name per child. 356 in total. Record them in अभिभावक → आवाज रेकर्ड.
"अर्को 25 क्रमैसँग" walks the missing clips in the order a child meets them. Recording is hands-free:
speak, and it stops on the pause, trims silence, normalises, and plays back. Tap "✓ ठीक, अर्को" to save
and go to the next clip. Clips are stored as 24 kHz mono WAV in IndexedDB. Any clip not recorded yet uses
the phone's speech synthesis (`ne`, else `hi`). That voice mispronounces isolated letters, so record at least
the first stage before the children start. The first ~30 clips cover the first two rounds.
`tests/run.js` fails if a game can speak something that is not in the recorder list.

To move recordings to another phone: आवाज रेकर्ड → "रेकर्डिङ र फोटो फाइलमा निकाल्नुहोस्" on one phone,
"रेकर्डिङ र फोटो फाइलबाट ल्याउनुहोस्" on the other. The import merges: a clip or photo with the same id is replaced
and progress is not touched. The file also carries the word edits; the import asks before applying them.
Children's name clips stay on their device. The import also accepts a full backup file (it takes only the
recordings from it). सेटिङ → ब्याकअप is different: it restores everything, progress included.

### Words

`js/vocab.js` is the only place screens read words from. It is the built-in list (`js/content/words.js`)
with the family's edits applied. A built-in word keeps its original text as its id, so a rename, a hide or a
chosen example word survives. Only the changed fields are stored. Rules, enforced in `vocab.validate`:
Devanagari only, no duplicate word, no duplicate picture (a choice with two identical pictures cannot be
answered), and a letter's example word must stay visible and keep showing that letter. Reading rounds pick
up new readable words automatically. Their ids (`rd1`, `rd-mt1` …) name the matra set they follow, so
word edits never renumber them. Older sequential ids are migrated on load (`store.js`).

A word can have a photo (camera or gallery). It is centre-cropped to a 320 px square JPEG (a few KB) and stored
in IndexedDB under the word's id, so a rename keeps it (`js/photos.js`). Where a photo exists it replaces the
emoji everywhere the word's picture appears, games included. The emoji stays as the fallback. A word with a
photo may share an emoji with another word, or have none.

Storage: `js/db.js` owns the IndexedDB database (`clips` for recordings, `images` for photos). Adding a store
means adding its name there and bumping its `VERSION`. A connection closes and the page reloads when a newer
copy needs to upgrade. Start-up renders after 1.5 s even if the database is slow or blocked.

**Privacy.** Photos never leave the device except inside the two export files (full backup, recordings and
photos). Those files therefore contain family photos. Keep them private.

The chimes for right/wrong/reward are synthesised tones, not speech. They are not recordable.

### Not addictive, on purpose

There is no autoplay into the next round, no timers, no streak pressure, and no flashing. Only the next
node has a slow "breathing" ring. A round is 8–14 steps. A daily round limit (default 6; settings; 0 = off)
ends play with "आजलाई पुग्यो। भोलि फेरि खेलौँला!". Reduced-motion is respected.

## Run

```sh
npm test       # content integrity, akshara splitting, plans for every node, recordability (node, no deps)
npm run serve  # python -m http.server 8767, then open http://127.0.0.1:8767
```

No build step and no dependencies. Plain ES modules. Font: Baloo 2 (Google Fonts, cached by the service worker
after the first online load; falls back to the system Devanagari font).

## Deploy (to install on Android)

The service worker and install prompt need HTTPS. Use any static host (GitHub Pages, Cloudflare Pages,
Netlify). Open the URL in Chrome on the phone → ⋮ → Install app. After the first load it works offline.
**Bump `VERSION` in `sw.js` on every deploy**, or installed copies keep the old files.

Recordings and progress stay on the device. Use अभिभावक → सेटिङ → ब्याकअप to copy them to another phone,
or to keep a safe copy. The app asks the browser for persistent storage on the first recording.

## Adding an instruction language

Copy `js/i18n/ne.js` to, for example, `hi.js`. Translate `prompts` and `ui`, and register it in `js/i18n/index.js`.
The tests check that its keys match Nepali. Its instructions get their own clip ids (`p:hi:*`) for
recording. The letters and words taught stay Nepali + Sanskrit.

## Known limits / deliberate deferrals

- **Content review.** Pronunciation hints (`letters.js`), Sanskrit forms (`words.js`) and all Nepali text were
  written by an AI and are not reviewed. Check them before relying on them.
- **No stroke order in tracing.** No shippable stroke-order data exists for Devanagari. Tracing scores coverage
  (≥ 62 % of the letter, ≤ 40 % ink outside). It accepts the letter after 6 tries at ≥ 45 %.
- **No speech recognition.** The child is asked to say the letter aloud, but the app does not listen. Browser
  recognition of a 4-year-old's Nepali is not reliable enough to grade.
- **ॠ ऌ ॡ are not taught.** They are rare in Sanskrit and absent from the Nepali varnamala. Add them as a set if wanted.
- **Conjuncts in reading.** Reading rounds use only words without conjuncts (79 of 101 words). Conjuncts
  (हात्ती, सूर्य, पुस्तक) are a later stage, not built yet.
- **Node ids are positional** (`sv1`, `vy3` …). Reordering sets after children have progress moves their
  progress to other nodes. Append new sets instead.
- **Emoji pictures** need a recent Android (🪷 🪘 🪞 need Android 12+). Older phones show a box for those.
- **Syllable drills** use only क म न र, so the parent records few syllables. Other consonants appear in reading.
- **Sticker pool is 36.** After all are collected, rewards repeat.
- **A renamed word needs a new recording.** The clip id is the word's text. The old clip is not carried over,
  because the new text sounds different.
- **Number words keep their dot picture.** Only their text and Sanskrit word can be edited.
