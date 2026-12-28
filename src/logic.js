/* Pure timing logic: shared by the browser app and the Node tests. */
'use strict';

/* Every song section is a phrase: a number of counts whose first count is a phrase change.
   A section only carries a length and an optional name; what musicians call a section
   (intro, verse, chorus, break, …) is just its name. */

/* Default display names ("Phrase 1", "Phrase 2", …). A section's own `name` wins. */
function autoSectionNames(sections) {
  return (sections || []).map((s, i) => 'Phrase ' + (i + 1));
}

// Builds the music timeline: one entry per count of the song.
function buildMusic(song, minLen) {
  const out = [];
  const secs = (song || []).map(s => ({ len: s.len, name: s.name, virtual: s.virtual }));
  let total = secs.reduce((a, s) => a + s.len, 0);
  while (total < minLen + 8) { secs.push({ len: 32, virtual: true }); total += 32; }
  const autoNames = autoSectionNames(secs);
  const sections = [];
  secs.forEach((s, si) => {
    const custom = s.name == null ? '' : String(s.name).trim();
    const name = custom || autoNames[si];
    sections.push({ si, name, start: out.length, len: s.len, virtual: !!s.virtual });
    for (let i = 0; i < s.len; i++) {
      const eight = Math.floor(i / 8) + 1, beat = i % 8 + 1;
      let target = null;
      if (i === 0) target = 'phrase';
      else if (beat === 1) target = 'small1';
      else if (beat === 5) target = 'five';
      out.push({ g: out.length, si, name, inSec: i + 1, eight, beat, target, virtual: !!s.virtual });
    }
  });
  return { counts: out, sections };
}

// Places the choreography on the timeline.
// Rock & Go on a pattern: it skips its last count, and the next pattern skips its 1.
// Returns { placements, endG, prevRG }: endG is the first count after the choreography, prevRG tells
// whether its last pattern was an R&G (so a pattern added next would start on its 2).
function computeTimeline(choreo, patMap) {
  const placements = []; let g = Math.max(0, (choreo.start || 1) - 1); let prevRG = false;
  choreo.items.forEach((it, idx) => {
    const p = patMap[it.pid]; if (!p) return;
    const first = prevRG ? 2 : 1;
    const last = p.len + (it.ext || 0) - (it.rg ? 1 : 0);
    const counts = []; const start = g;
    for (let c = first; c <= last; c++) { counts.push({ g, c }); g++; }
    const hits = (p.hits || []).slice().sort((a, b) => a - b).map(h => {
      const e = counts.find(x => x.c === h);
      return e ? { c: h, g: e.g } : { c: h, g: null, skipped: true };
    });
    placements.push({ idx, uid: it.uid, p, item: it, first, last, counts, hits, start, end: g });
    prevRG = !!it.rg;
  });
  return { placements, endG: g, prevRG };
}

/* Suggests a choreography that puts a pattern hit point on every phrase change in the song.
   Tries the patterns from the library (no new patterns), with optional extensions and R&G.
   Every phrase change is mandatory; after that the score adds 2-4 R&Gs and 2-4 extensions at
   random places in the song (shorter extensions are preferred and their lengths should differ),
   then trades small 1 hits against variety (don't repeat the same pattern length back to back)
   and length. Ties are random, so repeated clicks give different choreographies instead of the
   same pattern over and over (e.g. Sugar Push everywhere).
   Returns { items: [{ pid, rg, ext }], phrasesHit, phrasesTotal, small1sHit, small1sTotal }.
   The search is a dynamic program over the timeline position, whether the previous item was
   R&G, the previous pattern length (for variety) and how many R&Gs/extensions are used so far. */
/* Random order for ties: the planner should vary its pattern choices, not always
   pick the first pattern with the same length and hit points (e.g. Sugar Push). */
function shuffleList(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Weighted score: phrase hits are mandatory. A generated choreography should stay varied:
// small 1 hits are worth a little, while repeating the same pattern length and adding items
// cost a bit. It should include 2-4 R&Gs and 2-4 extensions (shorter ones preferred, with
// differing lengths) at random places in the song. Counts are capped with a heavy over
// penalty, so more are only used when the phrase changes cannot be hit otherwise. Exact ties
// are broken randomly (see the callers), which is what keeps two clicks from looking identical.
function extBit(ext) {
  return ext === 2 ? 1 : ext === 4 ? 2 : ext === 6 ? 4 : ext === 8 ? 8 : 0;
}
function planScore(cand, cfg) {
  const over = Math.max(0, cand.rc - cfg.rgTarget) + Math.max(0, cand.ec - cfg.extTarget);
  let distinct = 0;
  for (let m = cand.em; m; m &= m - 1) distinct++;
  return cand.p * 1e9 + cand.s * 2 - cand.rp * 2 - cand.n * 2
    + Math.min(cand.rc, cfg.rgTarget) * 4 + Math.min(cand.ec, cfg.extTarget) * 4
    + distinct * 8 + cand.pb - cand.es * 1.5 - over * 1000;
}
function planScoreBetter(cand, cur, cfg) {
  return planScore(cand, cfg) > planScore(cur, cfg);
}
function planScoreSame(a, b, cfg) {
  return planScore(a, cfg) === planScore(b, cfg) && a.rp === b.rp && a.n === b.n;
}

function planChoreography(patterns, sections, start) {
  const pats = shuffleList((patterns || []).filter(p => p && p.len > 0));
  const secs = (sections || []).map(s => ({ len: s.len }));
  const songLen = secs.reduce((a, s) => a + s.len, 0);
  const g0 = Math.max(0, (Number.isInteger(start) ? start : 1) - 1);
  const empty = { items: [], phrasesHit: 0, phrasesTotal: 0, small1sHit: 0, small1sTotal: 0 };
  if (!pats.length || songLen <= g0) return empty;

  const music = buildMusic(secs, 0);
  const targetAt = new Map();
  let phrasesTotal = 0, small1sTotal = 0;
  const startIsPhrase = !!(music.counts[g0] && g0 < songLen && music.counts[g0].target === 'phrase');
  music.counts.forEach(c => {
    if (c.g >= songLen || c.g < g0) return;
    if (c.target !== 'phrase' && c.target !== 'small1') return;
    // Starting exactly on a phrase change already counts as being on it; there is no pattern hit to aim for.
    if (startIsPhrase && c.g === g0) return;
    if (c.target === 'phrase') phrasesTotal++; else small1sTotal++;
    targetAt.set(c.g, c.target);
  });
  if (!targetAt.size) return Object.assign({}, empty, { items: fillTo(pats, g0, songLen) });

  const extSteps = shuffleList([0, 2, 4, 6, 8]);
  const lens = Array.from(new Set(pats.map(p => p.len)));
  const lenId = new Map(lens.map((l, i) => [l, i]));
  const NONE = lens.length;
  const maxLen = pats.reduce((m, p) => Math.max(m, p.len + 8), 0);
  const maxG = songLen + maxLen;

  // 2-4 of each kind per click, at positions spread across the song. The position bonus pulls
  // each R&G/extension towards its own random slot, so they don't all end up at the beginning.
  const rgTarget = 2 + Math.floor(Math.random() * 3);
  const extTarget = 2 + Math.floor(Math.random() * 3);
  const spreadPositions = k => {
    const pos = [];
    const span = songLen - g0;
    for (let i = 0; i < k; i++) {
      const at = g0 + ((i + 0.5) / k + (Math.random() - 0.5) * (0.8 / k)) * span;
      pos.push(Math.round(Math.max(g0, Math.min(songLen - 1, at))));
    }
    return pos;
  };
  const rgPos = spreadPositions(rgTarget), extPos = spreadPositions(extTarget);
  const WIN = 16;
  const windowBonus = (g, pos) => pos.reduce((a, p) => a + Math.max(0, 1 - Math.abs(g - p) / WIN), 0);
  const posRg = Array.from({ length: maxG + 1 }, (_, g) => windowBonus(g, rgPos) * 20);
  const posExt = Array.from({ length: maxG + 1 }, (_, g) => windowBonus(g, extPos) * 20);
  const cfg = { rgTarget, extTarget };

  // Flag counts are part of the DP state so paths that place their R&G/extensions late stay alive.
  const rgSpan = rgTarget + 1, ecSpan = extTarget + 1, NSLOT = rgSpan * ecSpan;
  const newStates = () => Array.from({ length: maxG + 1 }, () => [
    Array.from({ length: NONE + 1 }, () => new Array(NSLOT).fill(null)),
    Array.from({ length: NONE + 1 }, () => new Array(NSLOT).fill(null))
  ]);
  const best = newStates(), prev = newStates();
  best[g0][0][NONE][0] = { p: 0, s: 0, rp: 0, n: 0, rc: 0, ec: 0, es: 0, em: 0, pb: 0 };

  for (let g = g0; g < songLen; g++) {
    for (let r = 0; r < 2; r++) {
      for (let l = 0; l <= NONE; l++) {
        for (let slot = 0; slot < NSLOT; slot++) {
          const cur = best[g][r][l][slot];
          if (!cur) continue;
          for (const p of pats) {
            const nl = lenId.get(p.len);
            const nrp = cur.rp + (l === nl ? 1 : 0);
            for (const ext of extSteps) {
              for (const rg of [false, true]) {
                // Keep R&G and extension as separate touches; combining both on one card looks odd.
                if (rg && ext) continue;
                const first = r ? 2 : 1;
                const last = p.len + ext - (rg ? 1 : 0);
                if (last < first) continue;
                const ng = g + (last - first + 1);
                if (ng > maxG) continue;
                let gp = 0, gs = 0;
                const seen = new Set();
                for (const h of (p.hits || [])) {
                  if (h < first || h > last) continue;
                  const at = g + (h - first);
                  if (seen.has(at)) continue;
                  seen.add(at);
                  const t = targetAt.get(at);
                  if (t === 'phrase') gp++; else if (t === 'small1') gs++;
                }
                const cand = {
                  p: cur.p + gp, s: cur.s + gs,
                  rp: nrp, n: cur.n + 1,
                  rc: cur.rc + (rg ? 1 : 0), ec: cur.ec + (ext ? 1 : 0),
                  es: cur.es + ext, em: cur.em | extBit(ext),
                  pb: cur.pb + (rg ? posRg[g] : 0) + (ext ? posExt[g] : 0)
                };
                const nr = rg ? 1 : 0;
                const nslot = Math.min(cand.rc, rgTarget) * ecSpan + Math.min(cand.ec, extTarget);
                const dst = best[ng][nr][nl][nslot];
                if (!dst || planScoreBetter(cand, dst, cfg) || (planScoreSame(cand, dst, cfg) && Math.random() < 0.5)) {
                  best[ng][nr][nl][nslot] = cand;
                  prev[ng][nr][nl][nslot] = { g, r, l, pslot: slot, item: { pid: p.id, rg, ext } };
                }
              }
            }
          }
        }
      }
    }
  }

  let endG = null, endR = 0, endL = 0, endSlot = 0, endScore = null;
  for (let g = songLen; g <= maxG; g++) {
    for (let r = 0; r < 2; r++) {
      for (let l = 0; l <= NONE; l++) {
        for (let slot = 0; slot < NSLOT; slot++) {
          const cand = best[g][r][l][slot];
          if (!cand) continue;
          if (!endScore || planScoreBetter(cand, endScore, cfg) || (planScoreSame(cand, endScore, cfg) && g < endG)) {
            endG = g; endR = r; endL = l; endSlot = slot; endScore = cand;
          }
        }
      }
    }
  }
  if (!endScore) return Object.assign({}, empty, { items: fillTo(pats, g0, songLen), phrasesTotal, small1sTotal });

  const items = [];
  let g = endG, r = endR, l = endL, slot = endSlot;
  while (g !== g0 || r !== 0 || l !== NONE || slot !== 0) {
    const st = prev[g][r][l][slot];
    if (!st) break;
    items.push(st.item); g = st.g; r = st.r; l = st.l; slot = st.pslot;
  }
  items.reverse();
  return { items, phrasesHit: endScore.p, phrasesTotal, small1sHit: endScore.s, small1sTotal };
}

// Plain filler for when there are no targets to aim at: keep adding the first pattern.
function fillTo(patterns, g0, songLen) {
  const items = []; const p = patterns[0];
  while (g0 < songLen) { items.push({ pid: p.id, rg: false, ext: 0 }); g0 += p.len; }
  return items;
}

function targetOf(entry, showFives) {
  if (!entry || !entry.target) return null;
  if (entry.target === 'five') return showFives ? 'five' : null;
  return entry.target;
}

/* Beat feel: odd beats of an 8-count (1, 3, 5, 7) are down beats, even beats (2, 4, 6, 8) are up beats. */
function beatFeel(entry) {
  return entry && entry.beat % 2 === 0 ? 'up' : 'down';
}

/* ---------- Metronome ---------- */

// Which click to play on a count: 'phrase' | 'small1' | 'five' | 'beat'.
// Every 1 (phrase change, small 1) gets a higher pitch than a regular beat.
function clickKind(entry, accentFives) {
  if (!entry) return 'beat';
  if (entry.target === 'phrase' || entry.target === 'small1') return entry.target;
  if (entry.target === 'five' && accentFives) return 'five';
  return 'beat';
}

// End (exclusive, 0-based) of the timeline as drawn in the grid: the song plus any
// virtual phrases needed to show the whole choreography. A virtual phrase that starts exactly
// at the last used count is not needed: the choreography already ends on that boundary.
function displayEnd(music, choreoEndG, songLen) {
  const lastUsed = Math.max(choreoEndG, songLen);
  let end = 0;
  music.sections.forEach(sec => {
    if (sec.virtual && sec.start >= lastUsed) return;
    end = Math.max(end, sec.start + sec.len);
  });
  return end;
}

// Count range the metronome plays: { start, end } (0-based, end exclusive).
// mode 'song' = whole drawn timeline, 'choreo' = from the choreography start to its end.
// fromG (optional) starts playback there, e.g. at a selected pattern.
// The app always passes 'song'; 'choreo' is only kept for the tests.
function playRange(mode, music, tl, choreo, songLen, fromG) {
  let start, end;
  if (mode === 'choreo') {
    start = Math.max(0, (choreo.start || 1) - 1);
    end = Math.max(tl.endG, start + 1);
  } else {
    start = 0;
    end = displayEnd(music, tl.endG, songLen);
  }
  const first = (fromG != null && fromG >= start && fromG < end) ? fromG : start;
  return { start, end, first };
}

// Tapped count-in like a dance teacher: the user taps "5, 6, 7, 8, 1" on the beat.
// The taps set the tempo, and the 5th tap (the 1) starts playback right there.
const COUNT_IN_TAPS = [5, 6, 7, 8, 1];
const COUNT_IN_TIMEOUT_MS = 2000; // a longer pause than this starts the count-in over (40 BPM = 1500 ms)
const COUNT_IN_MIN_GAP_MS = 120;  // faster than this is a double press / bounce, ignored

// Tempo from tap timestamps (ms): average interval = (last - first) / (taps - 1). Not clamped.
function countInBpm(times) {
  if (!times || times.length < 2) return null;
  const iv = (times[times.length - 1] - times[0]) / (times.length - 1);
  return iv > 0 ? 60000 / iv : null;
}
// Where playback starts after a count-in: the 1 of the 8-count that contains g,
// so "5, 6, 7, 8" always leads into a real 1.
function countInTarget(music, g) {
  const e = music && music.counts[g];
  if (!e) return g;
  return g - (e.beat - 1);
}

// Where playback jumps when a beat is clicked during playback, or null if it can't.
// Any count of the drawn timeline can be jumped to; counts at or after the end can't.
function seekTarget(range, g) {
  if (!range || !Number.isInteger(g) || g < 0 || g >= range.end) return null;
  return g;
}

/* ---------- YouTube video timing ----------
   Pure helpers for a song backed by a YouTube video. The video sync stores the video id,
   the video time of song count 1 (anchor, seconds) and seconds per beat (beat). Unlike the
   spike's grid, phrase changes and small 1s still come from the song sections in buildMusic. */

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

// times: video times (seconds) of consecutive beats, oldest first.
// Least-squares fit of time = beat0 + k * beat. Returns null until there are 2 taps.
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

// Video time (seconds) of song count g (0-based; negative counts are lead-in beats).
function videoTimeAt(video, g) {
  return video.anchor + g * video.beat;
}

// Song count (0-based, can be negative before the anchored first 1) at a video time.
function videoCountAt(t, video) {
  return Math.floor((t - video.anchor) / video.beat);
}

// Full beats of the video before the song's first 1. The timeline shows them as counts -n … -1.
// They are derived from the calibration, never saved, and no pattern can be placed on them.
const LEAD_IN_MAX = 256; // imported calibrations can be absurd; only the last beats are shown then
function leadInBeats(video) {
  if (!video || !Number.isFinite(video.anchor) || !(video.beat > 0)) return 0;
  // The tolerance keeps an anchor of exactly n beats from losing one to float rounding.
  return Math.min(LEAD_IN_MAX, Math.max(0, Math.floor(video.anchor / video.beat + 1e-6)));
}
// Beat (1-8) of a lead-in count g < 0, counted back from the first 1: count -1 is an 8.
function leadInBeat(g) { return ((g % 8) + 8) % 8 + 1; }

// Validates an untrusted video object from imports/embedded data. A valid id alone
// (link loaded, not calibrated yet) is kept; invalid calibration is dropped but the id stays.
function cleanVideo(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const id = parseVideoId(typeof v.id === 'string' ? v.id : '');
  if (!id) return null;
  const anchor = typeof v.anchor === 'number' ? v.anchor : NaN;
  const beat = typeof v.beat === 'number' ? v.beat : NaN;
  if (Number.isFinite(anchor) && anchor >= 0 && Number.isFinite(beat) && beat >= 0.1 && beat <= 2) {
    return { id, anchor, beat };
  }
  return { id };
}

/* Bug reports / feature requests. These build the same title, markdown body and
   pre-filled GitHub issue URL the app uses; no network access happens here. */
const ISSUE_REPO = 'michaelkebe/wcs-musicality-planner';
const ISSUE_URL_MAX = 7500; // leave room under GitHub's ~8 KB URL limit

function issueLabel(type) {
  return type === 'feature' ? 'enhancement' : 'bug';
}
function issueTemplate(type) {
  return type === 'feature'
    ? 'What would you like:\n\n\nWhy it helps:\n'
    : 'What happened:\n\n\nWhat I expected:\n\n\nSteps to reproduce:\n';
}
function issueNewUrl(repo) {
  return `https://github.com/${repo || ISSUE_REPO}/issues/new`;
}
// opts: { repo, type: 'bug'|'feature', title, description, env, includeEnv,
//         context, includeContext, backup, includeBackup, maxUrlLength }
// A URL over the limit is never cut off or opened (tooLong): the app copies the report instead and
// links to fallbackUrl, which only fills in the title and label.
function buildIssueReport(opts) {
  const o = opts || {};
  const repo = o.repo || ISSUE_REPO;
  const type = o.type === 'feature' ? 'feature' : 'bug';
  const title = String(o.title == null ? '' : o.title).trim();
  const desc = String(o.description == null ? '' : o.description).trim();
  const parts = [];
  if (desc) parts.push(desc);
  const diag = [];
  const env = String(o.env == null ? '' : o.env).trim();
  if (o.includeEnv && env) diag.push('### Environment\n' + env);
  const ctx = String(o.context == null ? '' : o.context).trim();
  if (o.includeContext && ctx) diag.push('### Current song, choreography & settings\n' + ctx);
  const backup = String(o.backup == null ? '' : o.backup).trim();
  if (o.includeBackup && backup) diag.push('<details><summary>App data backup (JSON)</summary>\n\n```json\n' + backup + '\n```\n\n</details>');
  if (diag.length) parts.push('---\n\n' + diag.join('\n\n'));
  const body = parts.join('\n\n');
  const label = issueLabel(type);
  const url = `${issueNewUrl(repo)}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=${encodeURIComponent(label)}`;
  const fallbackParams = [];
  if (title) fallbackParams.push('title=' + encodeURIComponent(title));
  fallbackParams.push('labels=' + encodeURIComponent(label));
  const fallbackUrl = `${issueNewUrl(repo)}?${fallbackParams.join('&')}`;
  const max = o.maxUrlLength == null ? ISSUE_URL_MAX : o.maxUrlLength;
  return { type, label, title, body, copyText: title + '\n\n' + body, url, fallbackUrl, tooLong: url.length > max };
}

/* ---------- STATE VALIDATION & MIGRATION (pure; shared by app and tests) ---------- */
const PALETTE = ['#4f8cff','#ff7a59','#2bb673','#a463f2','#f5b700','#00a8a8','#e84393','#8d6e63','#c0392b','#16a085','#6c5ce7','#d35400','#546e7a','#7cb342'];
const uid = () => Math.random().toString(36).slice(2, 10);

function validState(d) {
  return !!d && typeof d === 'object' && !Array.isArray(d) &&
    Array.isArray(d.patterns) && (Array.isArray(d.choreographies) || Array.isArray(d.sequences)) &&
    (Array.isArray(d.songs) || Array.isArray(d.song));
}
/* Imported JSON is untrusted user data. Ids and uids end up inside data-… attributes and colors
   in inline styles, so normalize() validates them instead of trusting the file: ids must be
   simple tokens, colors must be hex, numbers are clamped. An unsafe or duplicate id gets a fresh
   one, and choreography items follow their pattern. */
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR_RE = /^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?$/;
function safeNumber(v, dflt) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : dflt;
}
function clampInt(v, min, max, dflt) {
  const n = Math.round(safeNumber(v, dflt));
  return Math.min(max, Math.max(min, Number.isFinite(n) ? n : dflt));
}
function safeId(v, used) {
  const ok = (typeof v === 'string' || typeof v === 'number') && ID_RE.test(String(v));
  let id = ok ? String(v) : uid();
  while (used.has(id)) id = uid();
  used.add(id);
  return id;
}
/* Sections used to carry a `type`. Every section is a phrase now, so old files simply
   keep their lengths and names and the type is dropped. */
function cleanSections(arr) {
  const out = (Array.isArray(arr) ? arr : [])
    .filter(s => s && typeof s === 'object' && !Array.isArray(s) && Number.isFinite(safeNumber(s.len, NaN)))
    .map(s => {
      const sec = { len: clampInt(s.len, 1, 128, 32) };
      const name = typeof s.name === 'string' ? s.name.trim().slice(0, 64) : '';
      if (name) sec.name = name;
      return sec;
    });
  return out.length ? out : [{ len: 32 }];
}
const PATTERN_LEN_MAX = 64;
function normalize(d) {
  const ds = d.settings && typeof d.settings === 'object' && !Array.isArray(d.settings) ? d.settings : {};
  // Older files stored one global tempo; songs now carry their own. Give songs without a bpm the old one.
  const legacyBpm = ds.bpm == null ? 100 : clampBpm(ds.bpm);
  d.settings = {
    showFives: !!ds.showFives,
    onlyTargets: !!ds.onlyTargets,
    volume: Math.max(0, Math.min(1, safeNumber(ds.volume, 0.7))),
    loop: ds.loop == null ? true : !!ds.loop,
    follow: ds.follow == null ? true : !!ds.follow,
    hitSound: !!ds.hitSound,
    accentFives: !!ds.accentFives,
    transportHidden: !!ds.transportHidden
  };
  const pidFix = new Map(), usedPids = new Set();
  d.patterns = d.patterns.filter(p => p && typeof p === 'object' && !Array.isArray(p)).map((p, i) => {
    const old = p.id == null ? '' : String(p.id);
    const id = safeId(p.id, usedPids);
    // A duplicate gets a new id too, but items keep pointing at the pattern that kept the old one.
    if (old && !usedPids.has(old) && !pidFix.has(old)) pidFix.set(old, id);
    const len = clampInt(p.len, 1, PATTERN_LEN_MAX, 6);
    const hits = (Array.isArray(p.hits) ? p.hits : [])
      .map(h => Math.round(safeNumber(h, NaN))).filter(h => h >= 1 && h <= len);
    return {
      id,
      name: p.name == null ? '' : String(p.name),
      len,
      hits: [...new Set(hits)].sort((a, b) => a - b),
      color: typeof p.color === 'string' && COLOR_RE.test(p.color) ? p.color : PALETTE[i % PALETTE.length],
      note: p.note == null ? '' : String(p.note)
    };
  });
  // v1/v2 files call these `sequences` / `current`; the app calls them choreographies now.
  const rawChoreos = Array.isArray(d.choreographies) ? d.choreographies
    : Array.isArray(d.sequences) ? d.sequences : [];
  delete d.sequences;
  const rawCurrent = d.currentChoreo != null ? d.currentChoreo : d.current;
  delete d.current;
  if (!rawChoreos.length) rawChoreos.push({ id: uid(), name: 'Choreography 1', start: 1, items: [] });
  const usedChoreoIds = new Set();
  d.choreographies = rawChoreos.filter(s => s && typeof s === 'object' && !Array.isArray(s)).map(s => {
    const usedUids = new Set();
    const items = (Array.isArray(s.items) ? s.items : []).filter(it => it && typeof it === 'object' && !Array.isArray(it));
    return {
      id: safeId(s.id, usedChoreoIds),
      name: s.name == null ? '' : String(s.name),
      start: clampInt(s.start, 1, 512, 1),
      items: items.map(it => {
        const pid = it.pid == null ? null : String(it.pid);
        return {
          uid: safeId(it.uid, usedUids),
          pid: pid != null && pidFix.has(pid) ? pidFix.get(pid) : pid,
          rg: !!it.rg,
          ext: clampInt(it.ext, 0, 64, 0)
        };
      })
    };
  });
  if (!d.choreographies.length) d.choreographies = [{ id: uid(), name: 'Choreography 1', start: 1, items: [] }];
  d.currentChoreo = String(rawCurrent); // ids are strings now, see safeId()
  if (!d.choreographies.some(c => c.id === d.currentChoreo)) d.currentChoreo = d.choreographies[0].id;
  // A song structure is a named list of sections. Files from v1 store one flat `song` array.
  const rawSongs = Array.isArray(d.songs) ? d.songs
    : Array.isArray(d.song) ? [{ name: 'Song 1', sections: d.song }] : [];
  delete d.song;
  const usedSongIds = new Set();
  d.songs = rawSongs.filter(s => s && typeof s === 'object' && !Array.isArray(s)).map((s, i) => {
    const song = {
      id: safeId(s.id, usedSongIds),
      name: s.name == null ? 'Song ' + (i + 1) : String(s.name),
      bpm: s.bpm == null ? legacyBpm : clampBpm(s.bpm),
      sections: cleanSections(s.sections)
    };
    const video = cleanVideo(s.video);
    if (video) song.video = video;
    return song;
  });
  if (!d.songs.length) d.songs = [{ id: uid(), name: 'Song 1', bpm: legacyBpm, sections: [{ len: 32 }] }];
  d.currentSong = String(d.currentSong);
  if (!d.songs.some(s => s.id === d.currentSong)) d.currentSong = d.songs[0].id;
  d.version = 4;
  return d;
}

/* ---------- SAVED STATE RECOVERY ----------
   Saved data the app can't read is copied to its own `<key>:unreadable:<time>` entry before the
   next save replaces it. `store` is localStorage (tests pass a fake). */
function readSaved(raw) {
  try { const d = JSON.parse(raw); return validState(d) ? normalize(d) : null; } catch (e) { return null; }
}
function unreadableBackups(store, key) {
  const prefix = key + ':unreadable:', keys = [];
  for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k.startsWith(prefix)) keys.push(k); }
  return keys.sort();
}
// Throws when the store is full; the caller must then leave the original entry alone.
function backupUnreadable(store, key, raw, now) {
  const same = unreadableBackups(store, key).find(k => store.getItem(k) === raw);
  if (same) return same;
  let t = now;
  while (store.getItem(`${key}:unreadable:${t}`) !== null) t++;
  store.setItem(`${key}:unreadable:${t}`, raw);
  return `${key}:unreadable:${t}`;
}

function clampBpm(v) { return Math.max(40, Math.min(220, Math.round(+v || 100))); }

// What an imported file contains: 'pattern' | 'patterns' | 'song' | 'choreography' | 'all', or null.
function importKind(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (d.kind === 'pattern') return 'pattern';
  if (d.kind === 'patterns') return 'patterns';
  if (d.kind === 'song') return 'song';
  if (d.kind === 'choreography' || d.kind === 'sequence') return 'choreography'; // 'sequence' = old files
  return validState(d) ? 'all' : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { autoSectionNames, buildMusic, computeTimeline, planChoreography, targetOf, beatFeel, clickKind, displayEnd, playRange, seekTarget, COUNT_IN_TAPS, COUNT_IN_TIMEOUT_MS, COUNT_IN_MIN_GAP_MS, countInBpm, countInTarget, parseVideoId, fitBeat, videoTimeAt, videoCountAt, LEAD_IN_MAX, leadInBeats, leadInBeat, cleanVideo, ISSUE_REPO, ISSUE_URL_MAX, issueLabel, issueTemplate, issueNewUrl, buildIssueReport, validState, normalize, readSaved, unreadableBackups, backupUnreadable, cleanSections, importKind, clampBpm, uid, PALETTE };
}
