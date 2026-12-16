// node --test spikes/ytclock/clock.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseVideoId, fitBeat, beatIndexAt, beatTime, beatIndexNear, countInfo, countInfoAtBeat, markOne, markPhrase } = require('./clock.js');

test('parseVideoId accepts the usual link shapes', () => {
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
});

test('fitBeat recovers tempo and phase from clean taps', () => {
  const beat = 0.5;               // 120 bpm
  const beat0 = 3.25;
  const taps = Array.from({ length: 8 }, (_, i) => beat0 + i * beat);
  const fit = fitBeat(taps);
  assert.equal(fit.beat, beat);
  assert.equal(fit.beat0, beat0);
  assert.equal(fit.bpm, 120);
  assert.equal(fit.rms, 0);
  assert.equal(fitBeat([1]), null);
  assert.equal(fitBeat([1, 1, 1]), null);   // no tempo
});

test('fitBeat averages tapping jitter', () => {
  const beat = 0.5;
  const jitter = [0, 0.03, -0.02, 0.01, -0.03, 0.02, 0, -0.01];
  const taps = jitter.map((j, i) => 1 + i * beat + j);
  const fit = fitBeat(taps);
  assert.ok(Math.abs(fit.beat - beat) < 0.004, 'beat ' + fit.beat);
  assert.ok(fit.rms < 0.03);
});

test('counts land on the right targets', () => {
  const cal = { beat: 0.5, beat0: 0, origin: 0, phrase0: 0 };
  // count 1 of a phrase
  assert.equal(countInfoAtBeat(0, cal).target, 'phrase');
  // small 1s at 8, 16, 24
  for (const nb of [8, 16, 24]) {
    const info = countInfoAtBeat(nb, cal);
    assert.equal(info.countInEight, 1);
    assert.equal(info.target, 'small1');
  }
  // the 5 (nb % 8 === 4)
  assert.equal(countInfoAtBeat(4, cal).countInEight, 5);
  assert.equal(countInfoAtBeat(4, cal).target, 'five');
  // a plain count
  assert.equal(countInfoAtBeat(2, cal).target, null);
  // next phrase
  assert.equal(countInfoAtBeat(32, cal).target, 'phrase');
  assert.equal(countInfoAtBeat(32, cal).phrase, 2);
});

test('countInfo reads the grid from the clock', () => {
  const cal = { beat: 0.5, beat0: 1, origin: 0, phrase0: 0 };
  assert.equal(countInfo(1.0, cal).nb, 0);
  assert.equal(countInfo(1.0, cal).target, 'phrase');
  assert.equal(countInfo(1.49, cal).nb, 0);       // still count 1
  assert.equal(countInfo(1.5, cal).nb, 1);        // count 2
  assert.equal(countInfo(1.5, cal).countInEight, 2);
  assert.equal(beatTime(cal, 8), 5);
});

test('markPhrase anchors both the 8-count and the phrase', () => {
  const cal = { beat: 0.5, beat0: 0, origin: 0, phrase0: 0 };
  const moved = markPhrase(cal, 2.24);            // nearest beat is 4 (t=2.0)
  assert.equal(moved.origin, 4);
  assert.equal(moved.phrase0, 4);
  assert.equal(countInfoAtBeat(4, moved).target, 'phrase');
  assert.equal(countInfoAtBeat(12, moved).target, 'small1');
});

test('markOne moves the 8-count but leaves the phrase in place', () => {
  const cal = { beat: 0.5, beat0: 0, origin: 0, phrase0: 0 };
  // user says beat 8 is a count 1; phrase 0 stays on a phrase boundary
  const a = markOne(cal, 4.02);
  assert.equal(a.origin, 8);
  assert.equal(a.phrase0, 0);
  assert.equal(countInfoAtBeat(8, a).countInEight, 1);
  assert.equal(countInfoAtBeat(8, a).target, 'small1');
  assert.equal(countInfoAtBeat(0, a).target, 'phrase');

  // marking a count 1 near the phrase change keeps it a phrase change
  const b = markOne(cal, 0.02);
  assert.equal(b.origin, 0);
  assert.equal(b.phrase0, 0);
});

test('beatIndexNear snaps taps to the closest beat', () => {
  const cal = { beat: 0.5, beat0: 0, origin: 0, phrase0: 0 };
  assert.equal(beatIndexNear(0.2, cal), 0);
  assert.equal(beatIndexNear(0.3, cal), 1);
  assert.equal(beatIndexAt(-0.1, cal), -1);       // lead-in beats go negative
});
