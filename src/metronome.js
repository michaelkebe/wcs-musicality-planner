'use strict';

/* ---------- METRONOME ----------
   Web Audio "lookahead" scheduler: a timer schedules clicks slightly ahead on the
   audio clock (sample-accurate timing); requestAnimationFrame moves the highlight
   when each scheduled click is actually heard. */
const CLICK = {
  phrase: { freq: 1760, gain: 1.0, dur: 0.07 },  // A6: phrase change
  small1: { freq: 1319, gain: 0.85, dur: 0.06 }, // E6: small 1
  five:   { freq: 1047, gain: 0.6, dur: 0.045 }, // C6: 5 (optional)
  beat:   { freq: 880,  gain: 0.45, dur: 0.04 }  // A5: other beats
};
const LOOKAHEAD = 0.12, TICK_MS = 25;
const metro = { ctx: null, master: null, bus: null, playing: false, timer: null, raf: null, g: 0, nextTime: 0, queue: [], curG: -1, endAt: null, range: null, taps: [], noise: null };

function metroCalc() {
  const choreo = curChoreo(); const song = curSong(); const tl = computeTimeline(choreo, patMap());
  const music = buildMusic(song.sections, tl.endG);
  const totalCounts = songLen();
  return { choreo, tl, music, songLen: totalCounts, bpm: song.bpm };
}
function hitAt(tl, g) {
  for (const pl of tl.placements) for (const h of pl.hits) if (h.g === g) return true;
  return false;
}
function ensureAudio() {
  // An import or a reset can change the volume without the slider being moved.
  if (metro.ctx) { metro.master.gain.value = state.settings.volume; return metro.ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { toast('Audio is not supported in this browser'); return null; }
  metro.ctx = new AC();
  metro.master = metro.ctx.createGain();
  metro.master.gain.value = state.settings.volume;
  metro.master.connect(metro.ctx.destination);
  const len = Math.floor(metro.ctx.sampleRate * 0.05);
  metro.noise = metro.ctx.createBuffer(1, len, metro.ctx.sampleRate);
  const d = metro.noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  return metro.ctx;
}
function playClick(kind, t) {
  const c = CLICK[kind] || CLICK.beat; const ctx = metro.ctx;
  const osc = ctx.createOscillator(); const g = ctx.createGain();
  osc.type = 'sine'; osc.frequency.setValueAtTime(c.freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(c.gain, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + c.dur);
  osc.connect(g); g.connect(metro.bus);
  osc.start(t); osc.stop(t + c.dur + 0.02);
}
// Count-in sound: a short wood-block/cowbell tone, clearly different from the metronome clicks.
// The 8 is a little higher and louder, like a teacher leaning into "eight".
function playCountIn(n, t) {
  const ctx = metro.ctx; const f = n === 8 ? 980 : 760;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 1.25; bp.Q.value = 2.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(n === 8 ? 1.0 : 0.8, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  [1, 1.48].forEach(mult => {
    const o = ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(f * mult, t);
    o.connect(bp); o.start(t); o.stop(t + 0.13);
  });
  bp.connect(g); g.connect(metro.bus);
}
function playHit(t) {
  const ctx = metro.ctx; const src = ctx.createBufferSource(); src.buffer = metro.noise;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.9;
  const g = ctx.createGain(); g.gain.value = 0.9;
  src.connect(f); f.connect(g); g.connect(metro.bus); src.start(t);
}
function metroSchedule() {
  const ctx = metro.ctx; if (!ctx || !metro.playing) return;
  const { choreo, tl, music, songLen, bpm } = metroCalc();
  // Re-read the range so edits during playback (patterns, song, tempo) take effect.
  const live = playRange('song', music, tl, choreo, songLen, null);
  metro.range.start = live.start; metro.range.end = live.end;
  if (metro.g >= live.end && metro.endAt == null) { // the song got shorter
    if (state.settings.loop) metro.g = live.start; else metro.endAt = metro.nextTime;
  } // counts before start are allowed (lead-in after a seek)
  while (metro.endAt == null && metro.nextTime < ctx.currentTime + LOOKAHEAD) {
    const g = metro.g; const entry = music.counts[g];
    playClick(clickKind(entry, state.settings.accentFives), metro.nextTime);
    if (state.settings.hitSound && hitAt(tl, g)) playHit(metro.nextTime);
    metro.queue.push({ g, t: metro.nextTime });
    metro.nextTime += 60 / bpm;
    metro.g++;
    const r = metro.range;
    if (metro.g >= r.end) {
      if (state.settings.loop) metro.g = r.start;
      else metro.endAt = metro.nextTime;
    }
  }
}
function metroFrame() {
  if (!metro.playing) return;
  const now = metro.ctx.currentTime; let moved = false;
  while (metro.queue.length && metro.queue[0].t <= now) {
    metro.curG = metro.queue.shift().g; moved = true;
  }
  if (moved) applyNow(true);
  if (metro.endAt != null && now >= metro.endAt) { metroStop(); return; }
  metro.raf = requestAnimationFrame(metroFrame);
}
/* Every click goes through the current "bus". Swapping the bus silences clicks that were
   already scheduled ahead (lookahead) but not heard yet, so seeking and stopping are instant. */
function newBus() {
  const ctx = metro.ctx; const old = metro.bus;
  if (old) {
    try { old.gain.cancelScheduledValues(ctx.currentTime); old.gain.setTargetAtTime(0, ctx.currentTime, 0.004); } catch (e) {}
    setTimeout(() => { try { old.disconnect(); } catch (e) {} }, 80);
  }
  metro.bus = ctx.createGain(); metro.bus.gain.value = 1; metro.bus.connect(metro.master);
}
// Jump playback to song count g (0-based) right away. Returns true if it jumped.
function metroSeek(g) {
  if (!metro.playing || !metro.ctx) return false;
  const { choreo, tl, music, songLen } = metroCalc();
  const r = playRange('song', music, tl, choreo, songLen, null);
  const target = seekTarget(r, g);
  if (target == null) { toast('That beat is outside the song.'); return false; }
  unlockAudio();
  newBus();
  metro.range = r; metro.g = target; metro.queue = []; metro.endAt = null;
  metro.nextTime = metro.ctx.currentTime + 0.015;
  metro.curG = target; applyNow(false); // highlight right away, the click follows ~15 ms later
  metroSchedule();
  return true;
}
function metroStart(opts = {}) {
  const ctx = ensureAudio(); if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const { choreo, tl, music, songLen } = metroCalc();
  let fromG = null;
  if (ui.sel) { const pl = tl.placements.find(p => p.uid === ui.sel); if (pl) fromG = pl.start; }
  metro.range = playRange('song', music, tl, choreo, songLen, fromG);
  metro.g = metro.range.first; metro.queue = []; metro.endAt = null; metro.curG = -1;
  // A count-in passes the exact start (may be earlier than the selected pattern).
  if (opts.fromG != null && opts.fromG >= 0 && opts.fromG < metro.range.end) metro.g = opts.fromG;
  if (countInActive()) resetCountIn(false, true); // e.g. Space pressed in the middle of a count-in
  // immediate: the count-in's "1" tap must sound right away, on the press
  metro.nextTime = ctx.currentTime + (opts.immediate ? 0.003 : 0.08);
  newBus();
  metro.playing = true;
  setPlayingClass(true);
  metroSchedule();
  metro.timer = setInterval(metroSchedule, TICK_MS);
  metro.raf = requestAnimationFrame(metroFrame);
  render();
}
function setPlayingClass(on) {
  const b = document.body; if (b && b.classList) b.classList.toggle('metro-playing', on);
}
function metroStop(silent) {
  metro.playing = false;
  setPlayingClass(false);
  if (metro.ctx && metro.bus) newBus(); // silence clicks scheduled ahead
  clearInterval(metro.timer); cancelAnimationFrame(metro.raf);
  metro.timer = null; metro.queue = []; metro.endAt = null; metro.curG = -1;
  if (!silent) render();
}
function unlockAudio() {
  if (metro.ctx && metro.ctx.state === 'suspended') { try { metro.ctx.resume(); } catch (e) {} }
}
function metroRestart() { metroStop(); metroStart(); }
function metroToggle() { if (metro.playing) metroStop(); else metroStart(); }
// The transport Play/Space button follows the active song's audio source.
function togglePlayback() {
  if (hasVideo(curSong())) ytTogglePlayback(); else metroToggle();
}
function playbackActive() { return hasVideo(curSong()) ? yt.playing : metro.playing; }
function playbackG() { return hasVideo(curSong()) ? yt.curG : metro.curG; }
// Switch song/choreography/link: stop whichever audio source is running (video or metronome).
function stopAllPlayback() {
  if (countInActive()) resetCountIn(false, true);
  if (metro.playing) metroStop(true);
  if (yt.player) {
    if (yt.playing || yt.wantPlaying) { try { yt.player.pauseVideo(); } catch (e) {} }
    yt.wantPlaying = false;
  }
  yt.playing = false; yt.buffering = false; yt.curG = null; yt.lastG = null;
  setPlayingClass(false);
}
/* ---------- TAPPED COUNT-IN ----------
   The Count-in button combines Tap and Play: the user taps "5, 6, 7, 8, 1" on the beat
   (like a dance teacher counting in). Every tap sounds a wood block right away; the
   5 taps set the tempo, and the 5th tap (the "1") starts playback on that 1 at the new tempo. */
const ci = { taps: [], target: -1, timer: null };
function countInActive() { return ci.taps.length > 0; }
function countInStart() {
  const { choreo, tl, music, songLen } = metroCalc();
  let fromG = null;
  if (ui.sel) { const pl = tl.placements.find(p => p.uid === ui.sel); if (pl) fromG = pl.start; }
  const r = playRange('song', music, tl, choreo, songLen, fromG);
  return countInTarget(music, r.first); // always lead into a 1
}
function metroCountIn(at) {
  if (hasVideo(curSong())) return;
  const now = at != null ? at : performance.now();
  const ctx = ensureAudio(); if (!ctx) return;
  unlockAudio();
  const last = ci.taps[ci.taps.length - 1];
  if (last != null && now - last < COUNT_IN_MIN_GAP_MS) return;          // bounce / double press
  if (last != null && now - last > COUNT_IN_TIMEOUT_MS) resetCountIn(false, true); // too slow: start over
  const first = !ci.taps.length;
  if (first) {
    if (metro.playing) metroStop();
    if (!metro.bus) newBus();
    ci.target = countInStart();
  }
  ci.taps.push(now);
  const n = COUNT_IN_TAPS[ci.taps.length - 1];
  clearTimeout(ci.timer);
  if (ci.taps.length < COUNT_IN_TAPS.length) {
    playCountIn(n, ctx.currentTime + 0.002);
    showCountIn(n, false);
    ci.timer = setTimeout(() => { if (countInActive()) resetCountIn(true); }, COUNT_IN_TIMEOUT_MS);
    if (first) {
      render();
      if (state.settings.follow) scrollCellIntoView(document.querySelector(`.cell[data-g="${ci.target}"]`));
    } else updateCountInUi();
    return;
  }
  // 5th tap = the "1": set the measured tempo and start playing on this 1, right now.
  const bpm = clampBpm(countInBpm(ci.taps));
  const target = ci.target;
  setBpm(bpm);
  metroStart({ fromG: target, immediate: true });
  showCountIn(1, true);
  toast(`Tempo ${bpm} BPM`);
}
function resetCountIn(timedOut, silent) {
  clearTimeout(ci.timer); ci.timer = null;
  const was = countInActive();
  ci.taps = []; ci.target = -1;
  hideCountIn();
  if (timedOut) toast('Count-in reset: tap 5, 6, 7, 8, 1 on the beat');
  if (was && !silent) render();
}
function updateCountInUi() {
  const k = ci.taps.length;
  document.querySelectorAll('.countin [data-i]').forEach(s => {
    const i = +s.dataset.i;
    s.classList.toggle('done', i < k - 1);
    s.classList.toggle('cur', i === k - 1);
  });
  const pos = document.getElementById('mPos');
  if (pos && k) {
    const tm = metroCalc().music.counts[ci.target];
    const est = k >= 2 ? clampBpm(countInBpm(ci.taps)) : null;
    pos.innerHTML = `<b>Count-in</b> ${COUNT_IN_TAPS.map((n, i) => i < k ? `<b class="ci-n on">${n}</b>` : `<span class="ci-n">${n}</span>`).join(' ')}`
      + ` · ${est ? `≈ <b>${est}</b> BPM` : 'tap on the beat'}`
      + (tm ? ` · 1 at count ${ci.target + 1} · ${esc(tm.name)} · 8-ct ${tm.eight}` : '');
  }
}

/* Big count-in number next to the Play button. Lives outside #app so re-renders don't reset it. */
function countInEl() {
  let el = document.getElementById('ciPop');
  if (!el && document.body && document.createElement) {
    el = document.createElement('div'); el.id = 'ciPop'; el.className = 'ci-pop'; el.setAttribute && el.setAttribute('aria-live', 'assertive');
    if (document.body.appendChild) document.body.appendChild(el);
  }
  return el;
}
function showCountIn(n, go) {
  const el = countInEl();
  if (el && el.classList) {
    el.textContent = String(n);
    el.className = 'ci-pop';
    void el.offsetWidth; // restart the CSS animation
    el.className = 'ci-pop show' + (go ? ' go' : '');
  }
}
function hideCountIn() {
  const el = document.getElementById('ciPop'); if (el) el.className = 'ci-pop';
}
function setBpm(v) {
  curSong().bpm = clampBpm(v); persist();
  const r = document.getElementById('mBpmRange'); if (r) r.value = curSong().bpm;
  showBpm();
}
// Updates the tempo in place: a render() would interrupt dragging the slider.
function showBpm() {
  const n = document.getElementById('mBpmNum'), s = document.getElementById('songBpm');
  if (n) n.value = curSong().bpm; if (s) s.textContent = curSong().bpm;
}
function tapTempo() {
  const now = performance.now();
  metro.taps = metro.taps.filter(t => now - t < 2500); metro.taps.push(now);
  if (metro.taps.length >= 2) {
    const ivs = metro.taps.slice(1).map((t, i) => t - metro.taps[i]);
    setBpm(60000 / (ivs.reduce((s, x) => s + x, 0) / ivs.length));
  }
  const b = document.querySelector('[data-a="m-tap"]'); if (b) b.textContent = metro.taps.length >= 2 ? `Tap (${metro.taps.length})` : 'Tap';
}

// Moves the playhead without re-rendering the page.
function applyNow(scroll) {
  document.querySelectorAll('.cell.now').forEach(el => el.classList.remove('now'));
  document.querySelectorAll('.chip.playing').forEach(el => el.classList.remove('playing'));
  const pos = document.getElementById('mPos');
  const video = hasVideo(curSong()) && videoCalibrated(curSong().video) ? curSong().video : null;
  if (video && playbackActive() && playbackG() !== null && playbackG() < 0) {
    const g = playbackG(), beat = leadInBeat(g), feel = beatFeel({ beat });
    const cell = document.querySelector(`.cell[data-g="${g}"]`); // none before the first full beat
    if (cell) cell.classList.add('now');
    if (pos) pos.innerHTML = `<b>Lead-in</b>${cell ? ` · <b class="mbeat">${beat}</b> <span class="feel ${feel}">${feel}</span>` : ''} · first 1 at ${fmtVideoTime(video.anchor)}`;
    if (scroll && cell && state.settings.follow) scrollCellIntoView(cell);
    return;
  }
  if (!playbackActive() || playbackG() === null || playbackG() < 0) {
    if (pos) {
      pos.innerHTML = playbackActive() ? 'Starting…' : '';
    }
    return;
  }
  const g = playbackG();
  const cell = document.querySelector(`.cell[data-g="${g}"]`);
  if (cell) cell.classList.add('now');
  const { tl, music } = metroCalc();
  const m = music.counts[g];
  const pl = tl.placements.find(p => p.counts.some(x => x.g === g));
  const c = pl ? pl.counts.find(x => x.g === g).c : null;
  if (pl) { const chip = document.querySelector(`.chip[data-uid="${pl.uid}"]`); if (chip) chip.classList.add('playing'); }
  if (pos && m) {
    const t = m.target === 'phrase' ? '<span class="bdg phrase">Phrase change</span>' : m.target === 'small1' ? '<span class="bdg small1">Small 1</span>' : '';
    const hit = pl && pl.p.hits.includes(c);
    pos.innerHTML = `<b>Count ${g + 1}</b> · ${esc(m.name)} · 8-ct ${m.eight} · <b class="mbeat">${m.beat}</b> <span class="feel ${beatFeel(m)}">${beatFeel(m)}</span> ${t}${pl ? ` · <span class="dot" style="--c:${pl.p.color}"></span>${esc(pl.p.name)} <b>${c}</b>${hit ? ' ★' : ''}` : ''}`;
  }
  if (scroll && cell && state.settings.follow) scrollCellIntoView(cell);
}
function scrollCellIntoView(cell) {
  if (!cell || !cell.getBoundingClientRect) return;
  {
    if (!cell.offsetParent) return; // the timeline is hidden (e.g. the Patterns view on a phone)
    const r = cell.getBoundingClientRect();
    const bar = document.querySelector('.transport, .transport-show');
    // On phones the sticky view tabs are the top chrome; the header scrolls away.
    const nav = document.querySelector('.mnav'); const navR = nav && nav.getBoundingClientRect();
    const head = document.querySelector('header');
    const top = (navR && navR.height ? navR.bottom : head ? head.getBoundingClientRect().bottom : 0) + 8;
    const bottom = (bar ? bar.getBoundingClientRect().top : window.innerHeight) - 8;
    if (r.top < top || r.bottom > bottom) {
      window.scrollTo({ top: window.scrollY + r.top - (top + bottom) / 2 + r.height / 2, behavior: 'smooth' });
    }
  }
}
