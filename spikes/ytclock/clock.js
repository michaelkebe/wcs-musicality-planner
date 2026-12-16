// Pure timing math for the YouTube phrase-clock proof of concept.
// No DOM, no network. Loaded with a plain <script> (functions become globals)
// and require()d by the node checks, same trick as src/logic.js.

// ---- YouTube URL -> video id ---------------------------------------------

function parseVideoId(input) {
  if (typeof input !== 'string') return null;
  let s = input.trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;

  if (!/^[a-z]+:\/\//i.test(s)) s = 'https://' + s.replace(/^\/+/, '');

  let u;
  try { u = new URL(s); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
  let id = null;

  if (host === 'youtu.be') {
    id = u.pathname.split('/').filter(Boolean)[0];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (['embed', 'shorts', 'live', 'v', 'e'].includes(parts[0])) id = parts[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

// ---- beat grid ------------------------------------------------------------

const EIGHT = 8;       // counts per 8-count
const PHRASE = 32;     // counts per phrase

const mod = (a, n) => ((a % n) + n) % n;

// times: video times (seconds) of consecutive beats, oldest first.
// Least-squares fit of time = beat0 + k * beat.
// Returns null until there are 2 taps.
function fitBeat(times) {
  const n = Array.isArray(times) ? times.length : 0;
  if (n < 2) return null;
  let sk = 0, st = 0;
  for (let i = 0; i < n; i++) { sk += i; st += times[i]; }
  const kbar = sk / n, tbar = st / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - kbar) * (times[i] - tbar);
    den += (i - kbar) * (i - kbar);
  }
  const beat = num / den;
  if (!(beat > 0.1 && beat < 2)) return null;
  const beat0 = tbar - beat * kbar;
  let sq = 0;
  for (let i = 0; i < n; i++) {
    const e = times[i] - (beat0 + beat * i);
    sq += e * e;
  }
  return { beat, beat0, bpm: 60 / beat, rms: Math.sqrt(sq / n), taps: n };
}

// Beat index (integer, can be negative into the intro) at a video time.
function beatIndexAt(t, cal) {
  return Math.floor((t - cal.beat0) / cal.beat);
}

function beatTime(cal, nb) {
  return cal.beat0 + nb * cal.beat;
}

// Snap a tapped moment to the nearest beat -> beat index.
function beatIndexNear(t, cal) {
  return Math.round((t - cal.beat0) / cal.beat);
}

// cal = { beat, beat0, origin, phrase0 }
//   origin  = beat index of a count 1 of an 8-count
//   phrase0 = beat index of a count 1 of a phrase (always a count 1 too)
function countInfoAtBeat(nb, cal) {
  const countInEight = mod(nb - cal.origin, EIGHT) + 1;
  const countInPhrase = mod(nb - cal.phrase0, PHRASE) + 1;
  const eightFromPhrase = Math.floor((nb - cal.phrase0) / EIGHT);
  let target = null;
  if (countInPhrase === 1) target = 'phrase';
  else if (countInEight === 1) target = 'small1';
  else if (countInEight === 5) target = 'five';
  return {
    nb,
    t: beatTime(cal, nb),
    countInEight,
    countInPhrase,
    eightFromPhrase,
    phrase: Math.floor((nb - cal.phrase0) / PHRASE) + 1,
    target,
  };
}

function countInfo(t, cal) {
  return countInfoAtBeat(beatIndexAt(t, cal), cal);
}

// Mark "this moment is a count 1": sets the 8-count phase and keeps the
// already-marked phrase phase aligned to it (phrase changes are count 1s too).
function markOne(cal, t) {
  const nb = beatIndexNear(t, cal);
  const phrase0 = cal.phrase0 == null
    ? nb
    : nb + EIGHT * Math.round((cal.phrase0 - nb) / EIGHT);
  return { ...cal, origin: nb, phrase0 };
}

// Mark "this moment is a phrase change": it is a count 1 and a phrase start.
function markPhrase(cal, t) {
  const nb = beatIndexNear(t, cal);
  return { ...cal, origin: nb, phrase0: nb };
}

if (typeof module === 'object' && module.exports) {
  module.exports = { parseVideoId, fitBeat, beatIndexAt, beatTime, beatIndexNear, countInfo, countInfoAtBeat, markOne, markPhrase, mod, EIGHT, PHRASE };
}
