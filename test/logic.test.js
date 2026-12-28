'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildMusic, computeTimeline, planChoreography, targetOf, autoSectionNames } = require('../src/logic.js');
const { parseVideoId, fitBeat, videoTimeAt, videoCountAt, LEAD_IN_MAX, leadInBeats, leadInBeat, cleanVideo } = require('../src/logic.js');
const { ISSUE_REPO, ISSUE_URL_MAX, issueLabel, issueTemplate, issueNewUrl, buildIssueReport } = require('../src/logic.js');

const PM = {
  six:   { len: 6, hits: [3] },
  eight: { len: 8, hits: [3, 5] },
  ten:   { len: 10, hits: [5, 7] },
  cut:   { len: 3, hits: [3] }
};
let n = 0;
const item = (pid, rg = false, ext = 0) => ({ uid: 'u' + (n++), pid, rg, ext });
const repeat = (spec, times) => Array.from({ length: times }, () => spec.map(([p, rg]) => item(p, rg))).flat();
const counts = (items, start = 1, len = 128) =>
  computeTimeline({ start, items }, PM).placements.flatMap(p => p.counts.map(c => c.c)).slice(0, len);
const cycle = (pattern, len = 128) => Array.from({ length: len }, (_, i) => pattern[i % pattern.length]);

// Reference columns taken from the original hand-written counting table.
test('8C counts 1-8', () => {
  assert.deepEqual(counts(repeat([['eight']], 16)), cycle([1, 2, 3, 4, 5, 6, 7, 8]));
});

test('6C 6C 6C 8C 6C fills exactly 32 counts', () => {
  const items = repeat([['six'], ['six'], ['six'], ['eight'], ['six']], 4);
  const tl = computeTimeline({ start: 1, items }, PM);
  assert.equal(tl.endG, 128);
  assert.deepEqual(counts(items).slice(0, 32),
    [1,2,3,4,5,6, 1,2,3,4,5,6, 1,2,3,4,5,6, 1,2,3,4,5,6,7,8, 1,2,3,4,5,6]);
});

test('6C R&G / 6C 6C matches the table (16-count cycle)', () => {
  const items = repeat([['six', true], ['six'], ['six']], 8);
  assert.deepEqual(counts(items), cycle([1,2,3,4,5, 2,3,4,5,6, 1,2,3,4,5,6]));
});

test('8C R&G / 6C R&G / 6C R&G / 6C matches the table (20-count cycle)', () => {
  const items = repeat([['eight', true], ['six', true], ['six', true], ['six']], 7);
  assert.deepEqual(counts(items), cycle([1,2,3,4,5,6,7, 2,3,4,5, 2,3,4,5, 2,3,4,5,6]));
});

test('Rock & Go shortens a choreography by 2 per R&G', () => {
  const tl = computeTimeline({ start: 1, items: [item('six', true), item('six'), item('six'), item('eight'), item('eight')] }, PM);
  assert.equal(tl.endG, 32);
});

test('Extension adds counts beyond the pattern length', () => {
  const tl = computeTimeline({ start: 1, items: [item('six', false, 2)] }, PM);
  assert.deepEqual(tl.placements[0].counts.map(c => c.c), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('Start offset shifts the whole choreography', () => {
  const tl = computeTimeline({ start: 5, items: [item('six')] }, PM);
  assert.equal(tl.placements[0].start, 4);
  assert.equal(tl.endG, 10);
});

test('planChoreography fills the song and puts a hit on every phrase change', () => {
  const pats = Object.entries(PM).map(([id, p]) => Object.assign({ id }, p));
  const song = [1, 2, 3, 4].map(() => ({ len: 32 }));
  const plan = planChoreography(pats, song, 1);
  // The phrase change at the start counts as hit; the other three need a pattern hit.
  assert.equal(plan.phrasesTotal, 3);
  assert.equal(plan.phrasesHit, 3);
  // Small 1s are a bonus, not a requirement.
  assert.ok(plan.small1sHit >= 0 && plan.small1sHit <= plan.small1sTotal);
  assert.ok(plan.items.every(it => pats.some(p => p.id === it.pid)));

  const pm = Object.fromEntries(pats.map(p => [p.id, p]));
  const tl = computeTimeline({ start: 1, items: plan.items.map((it, i) => Object.assign({ uid: 'p' + i }, it)) }, pm);
  const hitGs = new Set(tl.placements.flatMap(pl => pl.hits.filter(h => h.g != null).map(h => h.g)));
  buildMusic(song, 0).counts.filter(c => c.target === 'phrase' && c.g > 0).forEach(c => assert.ok(hitGs.has(c.g), `phrase at g=${c.g} is hit`));
});

test('planChoreography can hit every phrase change of a simple pattern library', () => {
  const plan = planChoreography([{ id: 'p8', len: 8, hits: [1] }], [{ len: 32 }, { len: 32 }], 1);
  assert.equal(plan.phrasesHit, plan.phrasesTotal);
  assert.equal(plan.phrasesTotal, 1);
  assert.ok(plan.small1sHit >= 0 && plan.small1sHit <= plan.small1sTotal);
  // Extensions and R&G may change the number of items, but the choreography must still
  // cover the whole 64-count song.
  assert.ok(plan.items.length > 0);
  const tl = computeTimeline(
    { start: 1, items: plan.items.map((it, i) => Object.assign({ uid: 'p' + i }, it)) },
    { p8: { len: 8, hits: [1] } }
  );
  assert.ok(tl.endG >= 64, `choreography ends at ${tl.endG}, before the song end`);
});

test('planChoreography returns nothing without patterns', () => {
  const plan = planChoreography([], [{ len: 32 }], 1);
  assert.deepEqual(plan, { items: [], phrasesHit: 0, phrasesTotal: 0, small1sHit: 0, small1sTotal: 0 });
});

test('hit points map to song counts; a hit on the skipped 1 is flagged', () => {
  const pm = { a: { len: 6, hits: [1, 3] }, b: { len: 8, hits: [1, 5] } };
  const tl = computeTimeline({ start: 1, items: [item('a', true), item('b')] }, pm);
  assert.deepEqual(tl.placements[0].hits, [{ c: 1, g: 0 }, { c: 3, g: 2 }]);
  assert.equal(tl.placements[1].hits[0].skipped, true);   // b's 1 skipped after R&G
  assert.deepEqual(tl.placements[1].hits[1], { c: 5, g: 8 }); // b starts at g=5 on its 2
});

test('music targets: phrase changes, small 1s, 5s', () => {
  const m = buildMusic([{ len: 32 }, { len: 8 }, { len: 32 }], 0);
  const t = m.counts.filter(c => c.target && c.target !== 'five').map(c => [c.g + 1, c.target]);
  assert.deepEqual(t.slice(0, 9), [
    [1, 'phrase'], [9, 'small1'], [17, 'small1'], [25, 'small1'],
    [33, 'phrase'], [41, 'phrase'], [49, 'small1'], [57, 'small1'], [65, 'small1']
  ]);
  assert.equal(targetOf(m.counts[4], false), null);
  assert.equal(targetOf(m.counts[4], true), 'five');
});

test('sections are numbered automatically and custom names win', () => {
  const song = [{ len: 8 }, { len: 8, name: 'Verse' }, { len: 8 }, { len: 8, name: 'Outro' }];
  assert.deepEqual(autoSectionNames(song), ['Phrase 1', 'Phrase 2', 'Phrase 3', 'Phrase 4']);
  const m = buildMusic(song, 0);
  assert.deepEqual(m.sections.map(s => s.name), ['Phrase 1', 'Verse', 'Phrase 3', 'Outro']);
  assert.deepEqual(m.sections.map(s => m.counts[s.start].target), ['phrase', 'phrase', 'phrase', 'phrase']);
});

test('a section named Break is still a phrase change', () => {
  const m = buildMusic([{ len: 8, name: 'Break' }], 0);
  assert.equal(m.sections[0].name, 'Break');
  assert.equal(m.counts[0].target, 'phrase');
});

test('song is extended with virtual phrases when the choreography runs long', () => {
  const m = buildMusic([{ len: 32 }], 100);
  assert.ok(m.counts.length >= 108);
  assert.equal(m.counts[64].target, 'phrase');
  assert.equal(m.counts[64].virtual, true);
});

test('whip hits the phrase change with its 5 after 6-6-6-6 offset by 4', () => {
  // 6C x4 = 24 counts, then a whip starting at count 29 puts its 5 on count 33 (phrase 2).
  const items = [item('six'), item('six'), item('six'), item('six'), item('six', false, -2), item('eight')];
  const tl = computeTimeline({ start: 1, items }, PM);
  const m = buildMusic([{ len: 32 }, { len: 32 }], tl.endG);
  const whip = tl.placements[5];
  const five = whip.hits.find(h => h.c === 5);
  assert.equal(m.counts[five.g].target, 'phrase');
});

test('Rock & Go: whip on the phrase hits two small 1s and the phrase change', () => {
  // Same lengths/hits as the default library in src/defaults.js.
  const pm = {
    sugarPush: { len: 6, hits: [5] }, lsp: { len: 6, hits: [5] }, sugarTuck: { len: 6, hits: [5] },
    insideTurn: { len: 6, hits: [5] }, freeSpin: { len: 6, hits: [3] }, whip: { len: 8, hits: [5] }
  };
  const items = [item('sugarPush', true), item('lsp'), item('sugarTuck'), item('insideTurn'), item('freeSpin'), item('whip')];
  const tl = computeTimeline({ start: 1, items }, pm);
  const m = buildMusic([{ len: 32 }, { len: 32 }], tl.endG);
  const hits = tl.placements.flatMap(p => p.hits.filter(h => h.g != null)
    .map(h => [h.g + 1, targetOf(m.counts[h.g], false)])).filter(([, t]) => t);
  assert.deepEqual(hits, [[9, 'small1'], [25, 'small1'], [33, 'phrase']]);
});

test('3-count pattern (cutoff) works, including Rock & Go', () => {
  const pm = { cut: { len: 3, hits: [3] }, six: { len: 6, hits: [] } };
  assert.deepEqual(counts([item('cut'), item('cut')], 1, 6), [1, 2, 3, 1, 2, 3]);
  const tl = computeTimeline({ start: 1, items: [item('cut', true), item('six')] }, pm);
  assert.deepEqual(tl.placements.map(p => p.counts.map(c => c.c)), [[1, 2], [2, 3, 4, 5, 6]]);
  assert.equal(tl.placements[0].hits[0].skipped, true);
});

const { clickKind, displayEnd, playRange, beatFeel, seekTarget, COUNT_IN_TAPS, countInBpm, countInTarget } = require('../src/logic.js');

test('tapped count-in: 5, 6, 7, 8, 1 sets the tempo from the taps', () => {
  assert.deepEqual(COUNT_IN_TAPS, [5, 6, 7, 8, 1]);
  assert.equal(countInBpm([0, 500, 1000, 1500, 2000]), 120);           // steady 120
  assert.equal(Math.round(countInBpm([0, 610, 1190, 1800, 2400])), 100); // uneven taps -> average
  assert.equal(countInBpm([1000]), null);
  assert.equal(countInBpm([1000, 1000]), null);
});

test('count-in always leads into the 1 of the 8-count', () => {
  const m = buildMusic([{ len: 32 }, { len: 8 }, { len: 32 }], 0);
  assert.equal(countInTarget(m, 0), 0);    // phrase change stays
  assert.equal(countInTarget(m, 8), 8);    // small 1 stays
  assert.equal(countInTarget(m, 12), 8);   // beat 5 -> back to its 1
  assert.equal(countInTarget(m, 31), 24);  // count 32 -> 1 of the last 8-count
  assert.equal(countInTarget(m, 35), 32);  // inside the short section -> its 1
  assert.equal(countInTarget(m, 999), 999); // unknown counts are left alone
});

test('seek target: any drawn beat up to the end of the range', () => {
  const song = [{ len: 32 }, { len: 32 }];
  const choreo = { start: 9, items: [item('six'), item('eight')] }; // counts 9-22 -> g 8..21
  const tl = computeTimeline(choreo, PM);
  const m = buildMusic(song, tl.endG);
  const songR = playRange('song', m, tl, choreo, 64);
  assert.equal(seekTarget(songR, 0), 0);
  assert.equal(seekTarget(songR, 63), 63);
  assert.equal(seekTarget(songR, 64), null);
  const choreoR = playRange('choreo', m, tl, choreo, 64);
  assert.equal(seekTarget(choreoR, 2), 2);      // lead-in before the choreography start
  assert.equal(seekTarget(choreoR, 21), 21);    // last count of the choreography
  assert.equal(seekTarget(choreoR, 22), null);  // after the end
  assert.equal(seekTarget(choreoR, -1), null);
  assert.equal(seekTarget(null, 3), null);
});

test('odd beats are down beats, even beats are up beats', () => {
  const m = buildMusic([{ len: 32 }], 0);
  assert.deepEqual(m.counts.slice(0, 8).map(beatFeel), ['down', 'up', 'down', 'up', 'down', 'up', 'down', 'up']);
  assert.equal(beatFeel(m.counts[8]), 'down'); // small 1
  assert.equal(beatFeel(m.counts[31]), 'up');  // count 32
});

test('metronome click kinds: every 1 is accented, 5s only on request', () => {
  const m = buildMusic([{ len: 32 }, { len: 8 }], 0);
  const kinds = [0, 1, 4, 8, 16, 32].map(g => clickKind(m.counts[g], false));
  assert.deepEqual(kinds, ['phrase', 'beat', 'beat', 'small1', 'small1', 'phrase']);
  assert.equal(clickKind(m.counts[4], true), 'five');
  assert.equal(clickKind(undefined, false), 'beat');
});

test('play range: song mode covers the drawn timeline, choreography mode the choreography', () => {
  const song = [{ len: 32 }, { len: 32 }];
  const choreo = { start: 5, items: [item('six'), item('eight')] };
  const tl = computeTimeline(choreo, PM);
  const m = buildMusic(song, tl.endG);
  assert.equal(displayEnd(m, tl.endG, 64), 64);
  assert.deepEqual(playRange('song', m, tl, choreo, 64), { start: 0, end: 64, first: 0 });
  assert.deepEqual(playRange('choreo', m, tl, choreo, 64), { start: 4, end: 18, first: 4 });
  assert.deepEqual(playRange('choreo', m, tl, choreo, 64, 10), { start: 4, end: 18, first: 10 });
  assert.equal(playRange('choreo', m, tl, choreo, 64, 40).first, 4); // outside range -> start
});

test('a choreography ending exactly on a section boundary adds no virtual phrase', () => {
  const song = [{ len: 32 }, { len: 32 }];
  const choreo = { start: 1, items: repeat([['eight']], 8) }; // 64 counts: exactly the song
  const tl = computeTimeline(choreo, PM);
  const m = buildMusic(song, tl.endG);
  assert.equal(tl.endG, 64);
  assert.equal(displayEnd(m, tl.endG, 64), 64);
  assert.deepEqual(playRange('song', m, tl, choreo, 64), { start: 0, end: 64, first: 0 });
});

test('a virtual phrase is still drawn while the choreography runs past the song', () => {
  const song = [{ len: 32 }, { len: 32 }];
  const mid = { start: 1, items: repeat([['eight']], 8).concat([item('six')]) }; // 70 counts
  const tl = computeTimeline(mid, PM);
  assert.equal(displayEnd(buildMusic(song, tl.endG), tl.endG, 64), 96); // mid-phrase -> keep it
  const exact = { start: 1, items: repeat([['eight']], 12) }; // 96 counts: ends on that boundary
  const tl2 = computeTimeline(exact, PM);
  const m2 = buildMusic(song, tl2.endG);
  assert.equal(displayEnd(m2, tl2.endG, 64), 96); // ends on the virtual phrase's boundary too
});

test('play range extends past the song when the choreography is longer', () => {
  const song = [{ len: 32 }];
  const choreo = { start: 1, items: repeat([['eight']], 5) }; // 40 counts
  const tl = computeTimeline(choreo, PM);
  const m = buildMusic(song, tl.endG);
  assert.equal(playRange('song', m, tl, choreo, 32).end, 64);
});

test('parseVideoId accepts the usual YouTube link shapes', () => {
  const id = 'dQw4w9WgXcQ';
  for (const s of [
    id,
    'https://www.youtube.com/watch?v=' + id,
    'https://www.youtube.com/watch?list=x&v=' + id + '&t=42s',
    'http://m.youtube.com/watch?v=' + id,
    'https://music.youtube.com/watch?v=' + id,
    'https://youtu.be/' + id,
    'https://youtu.be/' + id + '?t=30',
    'youtube.com/watch?v=' + id,
    'https://www.youtube.com/embed/' + id,
    'https://www.youtube.com/shorts/' + id,
    'https://www.youtube.com/live/' + id,
  ]) assert.equal(parseVideoId(s), id, s);
  assert.equal(parseVideoId('https://vimeo.com/12345'), null);
  assert.equal(parseVideoId('https://www.youtube.com/watch?v=short'), null);
  assert.equal(parseVideoId(''), null);
  assert.equal(parseVideoId(42), null);
});

test('fitBeat recovers tempo and phase from clean taps', () => {
  const beat = 0.5; // 120 bpm
  const beat0 = 3.25;
  const taps = Array.from({ length: 8 }, (_, i) => beat0 + i * beat);
  const fit = fitBeat(taps);
  assert.equal(fit.beat, beat);
  assert.equal(fit.beat0, beat0);
  assert.equal(fit.bpm, 120);
  assert.equal(fit.rms, 0);
  assert.equal(fit.taps, 8);
  assert.equal(fitBeat([1]), null);
  assert.equal(fitBeat([1, 1, 1]), null); // no tempo
});

test('fitBeat averages tapping jitter', () => {
  const beat = 0.5;
  const jitter = [0, 0.03, -0.02, 0.01, -0.03, 0.02, 0, -0.01];
  const taps = jitter.map((j, i) => 1 + i * beat + j);
  const fit = fitBeat(taps);
  assert.ok(Math.abs(fit.beat - beat) < 0.004, 'beat ' + fit.beat);
  assert.ok(fit.rms < 0.03);
});

test('videoTimeAt / videoCountAt map song counts to the video clock', () => {
  const video = { id: 'dQw4w9WgXcQ', anchor: 2.214, beat: 0.5 };
  assert.equal(videoTimeAt(video, 0), 2.214);
  assert.equal(videoTimeAt(video, 8), 6.214);
  assert.equal(videoCountAt(2.214, video), 0);
  assert.equal(videoCountAt(2.713, video), 0);
  assert.equal(videoCountAt(2.714, video), 1);
  assert.equal(videoCountAt(1.214, video), -2); // lead-in before the first 1
});

test('cleanVideo validates ids and calibration independently', () => {
  const id = 'dQw4w9WgXcQ';
  assert.deepEqual(cleanVideo({ id }), { id });
  assert.deepEqual(cleanVideo({ id, anchor: 2.5, beat: 0.5338 }), { id, anchor: 2.5, beat: 0.5338 });
  assert.equal(cleanVideo(null), null);
  assert.equal(cleanVideo({ id: 'short' }), null);
  assert.deepEqual(cleanVideo({ id: 'https://youtu.be/' + id }), { id }); // URLs in id are normalized to the bare id
  // Bad calibration is dropped, but the valid link survives so the video still loads.
  assert.deepEqual(cleanVideo({ id, anchor: -1, beat: 0.5 }), { id });
  assert.deepEqual(cleanVideo({ id, anchor: 2, beat: 0.05 }), { id });
  assert.deepEqual(cleanVideo({ id, anchor: 2, beat: 2.5 }), { id });
  assert.deepEqual(cleanVideo({ id, anchor: '2', beat: 0.5 }), { id });
  assert.deepEqual(cleanVideo({ id, anchor: 2, beat: Infinity }), { id });
});

test('issue labels and templates: bug vs feature', () => {
  assert.equal(issueLabel('bug'), 'bug');
  assert.equal(issueLabel('feature'), 'enhancement');
  assert.match(issueTemplate('bug'), /What happened:/);
  assert.match(issueTemplate('bug'), /What I expected:/);
  assert.match(issueTemplate('bug'), /Steps to reproduce:/);
  assert.match(issueTemplate('feature'), /What would you like:/);
  assert.match(issueTemplate('feature'), /Why it helps:/);
  assert.notEqual(issueTemplate('bug'), issueTemplate('feature'));
});

test('issue report builds a pre-filled GitHub URL and copy text', () => {
  const rep = buildIssueReport({
    type: 'bug', title: '  Beat is off  ', description: 'What happened:\n\nWrong beat',
    env: '- App version: v1.0.0', includeEnv: true,
    context: '- Song: Demo', includeContext: true,
    backup: '{"version":4}', includeBackup: true
  });
  assert.equal(rep.label, 'bug');
  assert.equal(rep.title, 'Beat is off');
  assert.ok(rep.url.startsWith(issueNewUrl(ISSUE_REPO) + '?'));
  assert.ok(rep.url.includes('title=Beat%20is%20off'));
  assert.ok(rep.url.includes('labels=bug'));
  assert.ok(rep.url.includes(encodeURIComponent('### Environment')));
  assert.ok(rep.body.includes('### Environment\n- App version: v1.0.0'));
  assert.ok(rep.body.includes('### Current song, choreography & settings\n- Song: Demo'));
  assert.ok(rep.body.includes('<summary>App data backup (JSON)</summary>'));
  assert.ok(rep.body.includes('```json\n{"version":4}\n```'));
  assert.equal(rep.copyText, rep.title + '\n\n' + rep.body);
  assert.equal(rep.tooLong, false);
});

test('issue report omits unchecked diagnostics and encodes feature label', () => {
  const rep = buildIssueReport({
    type: 'feature', title: 'Add X', description: 'What would you like:\n\nX',
    env: '- App version: v1', includeEnv: true,
    context: '- Song: Demo', includeContext: false,
    backup: '{}', includeBackup: false
  });
  assert.equal(rep.label, 'enhancement');
  assert.ok(rep.url.includes('labels=enhancement'));
  assert.equal(rep.body.includes('### Environment'), true);
  assert.equal(rep.body.includes('Current song'), false);
  assert.equal(rep.body.includes('App data backup'), false);
  assert.equal(rep.body, 'What would you like:\n\nX\n\n---\n\n### Environment\n- App version: v1');
});

test('issue report flags URLs over the length limit without truncating the data', () => {
  const backup = 'x'.repeat(9000);
  const rep = buildIssueReport({ type: 'bug', title: 'Big', description: 'desc', backup, includeBackup: true });
  assert.equal(rep.tooLong, true);
  assert.ok(rep.url.length > ISSUE_URL_MAX);
  assert.ok(rep.copyText.includes(backup));
  assert.ok(rep.fallbackUrl.startsWith(issueNewUrl(ISSUE_REPO) + '?'));
  assert.ok(rep.fallbackUrl.includes('title=Big'));
  assert.ok(rep.fallbackUrl.includes('labels=bug'));
  assert.equal(rep.fallbackUrl.includes('body='), false);
  assert.equal(rep.fallbackUrl.length < 200, true);
  const short = buildIssueReport({ type: 'bug', title: 'Small', description: 'desc', backup: '{}', includeBackup: true, maxUrlLength: 10000 });
  assert.equal(short.tooLong, false);
  assert.ok(issueNewUrl('u/r').endsWith('/u/r/issues/new'));
});

/* ---------- state validation & migration (imported and stored JSON is untrusted) ---------- */
const { validState, normalize, cleanSections, importKind, clampBpm } = require('../src/logic.js');

test('validState accepts current, v2 (sequences) and v1 (flat song) shapes, rejects junk', () => {
  assert.equal(validState({ patterns: [], choreographies: [], songs: [] }), true);
  assert.equal(validState({ patterns: [], sequences: [], song: [] }), true);
  assert.equal(validState(null), false);
  assert.equal(validState([]), false);
  assert.equal(validState({ patterns: [], choreographies: [] }), false);      // no songs at all
  assert.equal(validState({ choreographies: [], songs: [] }), false);        // no patterns
});

test('v1 file: flat song array becomes a named song, legacy tempo and type fields migrated', () => {
  const d = normalize({
    patterns: [{ id: 'six', name: 'Whip', len: 6, hits: [3] }],
    song: [{ len: 32, type: 'intro' }, { len: 32, type: 'break', name: 'Bridge' }],
    settings: { bpm: 120, showFives: true },
    sequences: [{ id: 'c1', name: 'Old', start: 1, items: [{ uid: 'a1', pid: 'six' }] }],
    current: 'c1'
  });
  assert.equal(d.version, 4);
  assert.equal(d.song, undefined);
  assert.equal(d.sequences, undefined);
  assert.equal(d.current, undefined);
  assert.equal(d.songs.length, 1);
  assert.equal(d.songs[0].name, 'Song 1');
  assert.equal(d.songs[0].bpm, 120, 'song without its own bpm gets the legacy global tempo');
  assert.deepEqual(d.songs[0].sections, [{ len: 32 }, { len: 32, name: 'Bridge' }], 'type dropped, name and length kept');
  assert.equal(d.settings.showFives, true);
  assert.equal(d.choreographies[0].id, 'c1');
  assert.equal(d.currentChoreo, 'c1');
  assert.deepEqual(d.choreographies[0].items, [{ uid: 'a1', pid: 'six', rg: false, ext: 0 }]);
  assert.equal(d.currentSong, d.songs[0].id);
});

test('missing settings default to 100 BPM and the usual flags; songs keep their own tempo', () => {
  const d = normalize({ patterns: [], songs: [{ id: 's1', bpm: 150, sections: [{ len: 32 }] }, { id: 's2', sections: [] }], choreographies: [] });
  assert.equal(d.settings.loop, true);
  assert.equal(d.settings.follow, true);
  assert.equal(d.settings.showFives, false);
  assert.equal(d.songs[0].bpm, 150);
  assert.equal(d.songs[1].bpm, 100);
  assert.deepEqual(d.songs[1].sections, [{ len: 32 }], 'empty section list gets one phrase');
  assert.equal(d.currentSong, 's1', 'missing currentSong falls back to the first song');
  assert.equal(d.choreographies.length, 1, 'no choreographies gets a default one');
});

test('stored v4 state round-trips through normalize unchanged', () => {
  const state = {
    version: 4,
    patterns: [{ id: 'six', name: 'Whip', len: 6, hits: [3, 5], color: '#4f8cff', note: 'x' }],
    songs: [{ id: 'song1', name: 'A', bpm: 96, sections: [{ len: 32, name: 'Verse' }, { len: 16 }] }],
    choreographies: [{ id: 'c1', name: 'Set', start: 3, items: [{ uid: 'u1', pid: 'six', rg: true, ext: 4 }] }],
    currentChoreo: 'c1',
    currentSong: 'song1',
    settings: { showFives: true, onlyTargets: false, volume: 0.5, loop: false, follow: true, hitSound: true, accentFives: false, transportHidden: true }
  };
  const once = normalize(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(once))), once, 'normalize is idempotent');
  assert.deepEqual(once.songs, state.songs);
  assert.deepEqual(once.choreographies, state.choreographies);
  assert.deepEqual(once.patterns, state.patterns);
  assert.deepEqual(once.settings, state.settings);
});

test('unsafe ids are replaced and choreography items follow their pattern', () => {
  const d = normalize({
    patterns: [{ id: '"><img src=x onerror=1>', name: 'Evil', len: 6, hits: [3] }, { id: 'ok1', name: 'Fine', len: 8 }],
    choreographies: [{ id: 'c 1', items: [{ uid: 'x y', pid: '"><img src=x onerror=1>', rg: 1, ext: 99 }, { uid: 'u2', pid: 'ok1' }] }],
    songs: [{ id: 'song1', sections: [{ len: 32 }] }],
    currentChoreo: 'c 1'
  });
  const pid = d.patterns[0].id;
  assert.match(pid, /^[A-Za-z0-9_-]{1,64}$/, 'pattern id is a safe token');
  assert.equal(d.patterns[1].id, 'ok1');
  const c = d.choreographies[0];
  assert.match(c.id, /^[A-Za-z0-9_-]{1,64}$/, 'choreography id is a safe token');
  assert.equal(d.currentChoreo, c.id, 'currentChoreo follows the renamed choreography');
  assert.match(c.items[0].uid, /^[A-Za-z0-9_-]{1,64}$/);
  assert.equal(c.items[0].pid, pid, 'item points at the renamed pattern');
  assert.equal(c.items[0].rg, true);
  assert.equal(c.items[0].ext, 64, 'extension is clamped');
  assert.equal(c.items[1].pid, 'ok1');
});

test('duplicate ids get fresh ones instead of colliding', () => {
  const d = normalize({
    patterns: [{ id: 'same', name: 'A', len: 6 }, { id: 'same', name: 'B', len: 8 }],
    songs: [{ id: 'song1', sections: [{ len: 32 }] }, { id: 'song1', sections: [{ len: 16 }] }],
    choreographies: [{ id: 'c', items: [{ uid: 'u', pid: 'same' }] }]
  });
  assert.equal(d.choreographies[0].items[0].pid, 'same', 'items stay with the first occurrence');
  assert.notEqual(d.patterns[0].id, d.patterns[1].id);
  assert.notEqual(d.songs[0].id, d.songs[1].id);
  assert.equal(d.patterns[0].id, 'same', 'first occurrence keeps its id');
});

test('numeric ids keep the current song and choreography selected', () => {
  const d = normalize({ patterns: [], songs: [{ id: 1 }, { id: 2 }], choreographies: [{ id: 1 }, { id: 2 }], currentSong: 2, currentChoreo: 2 });
  assert.deepEqual([d.currentSong, d.currentChoreo], ['2', '2']);
});

test('pattern values are clamped, filtered and colors fall back to the palette', () => {
  const d = normalize({
    patterns: [{ id: 'p1', name: 42, len: 4, hits: [0, 3, 3, 99, 'x', 2.4], color: 'red', note: null }, { id: 'p2', len: 0 }, null, 'bad'],
    choreographies: [], songs: []
  });
  assert.equal(d.patterns.length, 2, 'non-object entries dropped');
  assert.equal(d.patterns[1].len, 1, 'length clamped to at least 1');
  const p = d.patterns[0];
  assert.equal(p.name, '42');
  assert.equal(p.len, 4);
  assert.deepEqual(p.hits, [2, 3], 'hits rounded, deduplicated, sorted, out-of-range dropped');
  assert.equal(p.color, '#4f8cff', 'invalid color replaced by the first palette color');
  assert.equal(p.note, '');
});

test('choreography start is clamped and unknown currentChoreo falls back to the first', () => {
  const d = normalize({ patterns: [], choreographies: [{ id: 'a', start: 99999 }, { id: 'b', start: -4 }], currentChoreo: 'nope', songs: [] });
  assert.equal(d.choreographies[0].start, 512);
  assert.equal(d.choreographies[1].start, 1);
  assert.equal(d.currentChoreo, 'a');
});

test('cleanSections drops type, keeps names trimmed and capped, and never returns an empty list', () => {
  assert.deepEqual(cleanSections([{ len: 32, type: 'verse', name: '  Chorus  ' }]), [{ len: 32, name: 'Chorus' }]);
  assert.deepEqual(cleanSections([{ len: 16, name: 'x'.repeat(100) }])[0].name.length, 64);
  assert.deepEqual(cleanSections([{ len: 0 }, { len: 500 }, 'x', null]), [{ len: 1 }, { len: 128 }]);
  assert.deepEqual(cleanSections(undefined), [{ len: 32 }]);
  assert.deepEqual(cleanSections([]), [{ len: 32 }]);
});

test('an invalid video is dropped, a valid one survives normalize', () => {
  const d = normalize({
    patterns: [], choreographies: [],
    songs: [
      { id: 'a', sections: [{ len: 32 }], video: { id: 'dQw4w9WgXcQ', anchor: 1.5, beat: 0.6 } },
      { id: 'b', sections: [{ len: 32 }], video: { id: '<script>' } }
    ]
  });
  assert.deepEqual(d.songs[0].video, { id: 'dQw4w9WgXcQ', anchor: 1.5, beat: 0.6 });
  assert.equal(d.songs[1].video, undefined);
});

test('importKind detects each export shape, including the old "sequence" kind', () => {
  assert.equal(importKind({ kind: 'pattern', pattern: {} }), 'pattern');
  assert.equal(importKind({ kind: 'patterns', patterns: [] }), 'patterns');
  assert.equal(importKind({ kind: 'song', song: {} }), 'song');
  assert.equal(importKind({ kind: 'choreography', choreography: {} }), 'choreography');
  assert.equal(importKind({ kind: 'sequence', sequence: {} }), 'choreography', 'old single-item files still import');
  assert.equal(importKind({ patterns: [], choreographies: [], songs: [] }), 'all');
  assert.equal(importKind({ patterns: [], sequences: [], song: [] }), 'all', 'v1/v2 full files');
  assert.equal(importKind({ hello: 'world' }), null);
  assert.equal(importKind(null), null);
  assert.equal(importKind([]), null);
});

test('clampBpm limits tempo to 40–220 and defaults missing values to 100', () => {
  assert.equal(clampBpm(10), 40);
  assert.equal(clampBpm(999), 220);
  assert.equal(clampBpm(undefined), 100);
  assert.equal(clampBpm('97.6'), 98);
});

const { readSaved, unreadableBackups, backupUnreadable } = require('../src/logic.js');
const fakeStore = (init = {}, quota = Infinity) => {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (m.size >= quota) throw new Error('QuotaExceededError'); m.set(k, v); }
  };
};

test('readSaved returns a normalized state, or null for data the app cannot read', () => {
  const ok = readSaved(JSON.stringify({ patterns: [], choreographies: [], songs: [] }));
  assert.equal(ok.version, 4);
  assert.equal(readSaved('{"patterns": [tru'), null, 'truncated JSON');
  assert.equal(readSaved('{"hello":"world"}'), null, 'not a planner state');
});

test('backupUnreadable keeps every distinct unreadable save and leaves the original alone', () => {
  const store = fakeStore({ k: 'bad', 'other:unreadable:1': 'x' });
  const first = backupUnreadable(store, 'k', 'bad', 100);
  assert.equal(store.getItem(first), 'bad');
  assert.equal(store.getItem('k'), 'bad');
  assert.equal(backupUnreadable(store, 'k', 'bad', 200), first, 'a reload does not add a second copy');
  const second = backupUnreadable(store, 'k', 'worse', 100);
  assert.notEqual(second, first, 'a clashing timestamp does not overwrite');
  assert.deepEqual(unreadableBackups(store, 'k'), [first, second]);
});

test('backupUnreadable throws when the store is full, so the caller can stop saving', () => {
  const store = fakeStore({ k: 'bad' }, 1);
  assert.throws(() => backupUnreadable(store, 'k', 'bad', 1));
  assert.equal(store.getItem('k'), 'bad');
});

test('leadInBeats counts the full beats before the first 1', () => {
  assert.equal(leadInBeats({ anchor: 5.2, beat: 0.5 }), 10);
  assert.equal(leadInBeats({ anchor: 0.3, beat: 0.1 }), 3, 'not 2 because of float rounding');
  assert.equal(leadInBeats({ anchor: 0.4, beat: 0.5 }), 0);
  assert.equal(leadInBeats({ anchor: 0, beat: 0.5 }), 0);
  assert.equal(leadInBeats({ anchor: 1e9, beat: 0.1 }), LEAD_IN_MAX, 'an absurd import cannot freeze the page');
  assert.equal(leadInBeats({ id: 'x' }), 0, 'not calibrated');
  assert.equal(leadInBeats(undefined), 0);
});

test('leadInBeat counts back from the first 1', () => {
  assert.deepEqual([-1, -2, -7, -8, -9, -16].map(leadInBeat), [8, 7, 2, 1, 8, 1]);
});
