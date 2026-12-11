/* Pure timing logic: shared by the browser app and the Node tests. */
'use strict';

const SECTION_TYPES = {
  phrase: { label: 'Phrase', len: 32, phrase: true },
  half:   { label: 'Half phrase', len: 16, phrase: true },
  extra8: { label: 'Extra 8', len: 8, phrase: false },
  break:  { label: 'Break', len: 8, phrase: false }
};

// Builds the music timeline: one entry per count of the song.
function buildMusic(song, minLen) {
  const out = []; let phraseNo = 0;
  const secs = song.map(s => Object.assign({}, s));
  let total = secs.reduce((a, s) => a + s.len, 0);
  while (total < minLen + 8) { secs.push({ type: 'phrase', len: 32, virtual: true }); total += 32; }
  const sections = [];
  secs.forEach((s, si) => {
    const def = SECTION_TYPES[s.type] || SECTION_TYPES.phrase;
    if (def.phrase) phraseNo++;
    const name = def.phrase ? (s.type === 'half' ? 'Half phrase ' : 'Phrase ') + phraseNo : def.label;
    sections.push({ si, type: s.type, name, start: out.length, len: s.len, virtual: !!s.virtual, phraseNo: def.phrase ? phraseNo : null });
    for (let i = 0; i < s.len; i++) {
      const eight = Math.floor(i / 8) + 1, beat = i % 8 + 1;
      let target = null;
      if (i === 0) target = s.type === 'break' ? 'break' : (def.phrase ? 'phrase' : 'small1');
      else if (beat === 1) target = 'small1';
      else if (beat === 5) target = 'five';
      out.push({ g: out.length, si, name, type: s.type, inSec: i + 1, eight, beat, target, virtual: !!s.virtual });
    }
  });
  return { counts: out, sections };
}

// Places the sequence on the timeline.
// Rock & Go on a pattern: it skips its last count, and the next pattern skips its 1.
function computeTimeline(seq, patMap) {
  const placements = []; let g = Math.max(0, (seq.start || 1) - 1); let prevRG = false;
  seq.items.forEach((it, idx) => {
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

// Which click to play on a count: 'phrase' | 'break' | 'small1' | 'five' | 'beat'.
// Every 1 (phrase change, break, small 1) gets a higher pitch than a regular beat.
function clickKind(entry, accentFives) {
  if (!entry) return 'beat';
  if (entry.target === 'phrase' || entry.target === 'break' || entry.target === 'small1') return entry.target;
  if (entry.target === 'five' && accentFives) return 'five';
  return 'beat';
}

// End (exclusive, 0-based) of the timeline as drawn in the grid: the song plus any
// virtual phrases needed to show the whole sequence. A virtual phrase that starts exactly
// at the last used count is not needed: the sequence already ends on that boundary.
function displayEnd(music, seqEndG, songLen) {
  const lastUsed = Math.max(seqEndG, songLen);
  let end = 0;
  music.sections.forEach(sec => {
    if (sec.virtual && sec.start >= lastUsed) return;
    end = Math.max(end, sec.start + sec.len);
  });
  return end;
}

// Count range the metronome plays: { start, end } (0-based, end exclusive).
// mode 'song' = whole drawn timeline, 'seq' = from the sequence start to its end.
// fromG (optional) starts playback there, e.g. at a selected pattern.
function playRange(mode, music, tl, seq, songLen, fromG) {
  let start, end;
  if (mode === 'seq') {
    start = Math.max(0, (seq.start || 1) - 1);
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
// Song mode: any count of the drawn timeline. Sequence mode: anything before the sequence
// end, so counts before the sequence start work as a lead-in.
function seekTarget(range, g) {
  if (!range || !Number.isInteger(g) || g < 0 || g >= range.end) return null;
  return g;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SECTION_TYPES, buildMusic, computeTimeline, targetOf, beatFeel, clickKind, displayEnd, playRange, seekTarget, COUNT_IN_TAPS, COUNT_IN_TIMEOUT_MS, COUNT_IN_MIN_GAP_MS, countInBpm, countInTarget };
}
