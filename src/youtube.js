'use strict';

/* ---------- YOUTUBE VIDEO ----------
   A song can optionally carry a YouTube video. Then the video is the audio: the transport
   drives it and the playhead comes from its smoothed clock; the metronome is not used.
   The iframe API script and player are loaded as soon as the active song is video-backed. */
function fmtVideoTime(t) {
  if (!Number.isFinite(t) || t < 0) return '—';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
}
const YT_PLACEHOLDER_BEAT = 60 / 100; // 100 BPM placeholder until taps fit the tempo
const YT_MAX_TAPS = 24;
const yt = {
  host: null, apiLoading: false, apiReady: false, apiFailed: false,
  player: null, ready: false, playing: false, buffering: false, wantPlaying: false,
  songId: null, videoId: null, status: '', statusErr: false,
  duration: Infinity, lastTime: -1, lastWall: 0,
  raf: null, taps: [], tapFit: null,
  // curG: the count that is playing (negative in the lead-in), or null
  curG: null, lastG: null, uncalNotified: false,
  suppressPlayUntil: 0, skipGUntil: 0, loopAt: 0
};

function ensureYtHost() {
  if (yt.host) return yt.host;
  const host = document.createElement('div');
  host.id = 'ytHost'; host.className = 'yt-host';
  host.innerHTML = '<div id="ytMount"></div><div class="yt-overlay"><span>Loading YouTube video…</span></div>';
  document.body.appendChild(host);
  yt.host = host;
  return host;
}
function updateYtOverlay() {
  const host = yt.host; if (!host) return;
  const ov = host.querySelector('.yt-overlay'); if (!ov) return;
  if (yt.ready) { ov.style.display = 'none'; return; }
  ov.style.display = 'flex';
  ov.classList.toggle('err', !!yt.statusErr);
  const span = ov.querySelector('span');
  if (span) span.textContent = yt.status || 'Loading YouTube video…';
}
function setYtStatus(msg, err) {
  yt.status = msg || ''; yt.statusErr = !!err;
  updateYtOverlay();
}
/* The player iframe stays in a persistent host outside #app (full re-renders must not reload
   the video); the host is positioned over the visible .yt-slot: the timeline on desktop and
   the Timeline tab on phones, or the Song tab's player while calibrating on phones. */
function positionYtHost() {
  const host = yt.host;
  if (!host) return;
  let rect = null;
  for (const s of document.querySelectorAll('.yt-slot')) {
    const r = s.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) { rect = r; break; }
  }
  if (!rect || !hasVideo(curSong())) { host.style.display = 'none'; return; }
  host.style.display = 'block';
  host.style.left = (rect.left + window.scrollX) + 'px';
  host.style.top = (rect.top + window.scrollY) + 'px';
  host.style.width = rect.width + 'px';
  host.style.height = rect.height + 'px';
  updateYtOverlay();
}

function ytRawTime() {
  if (!yt.ready || !yt.player) return null;
  try {
    const t = yt.player.getCurrentTime();
    return typeof t === 'number' && Number.isFinite(t) ? t : null;
  } catch (e) { return null; }
}
// getCurrentTime() is coarse; extrapolate between reads while playing. During BUFFERING the
// media clock freezes but yt.playing stays true, so hold the last media time instead of
// adding wall time (which would run the cell ahead and snap it back on resume).
function ytNowTime() {
  const vt = ytRawTime();
  if (vt == null) return null;
  if (vt !== yt.lastTime) { yt.lastTime = vt; yt.lastWall = performance.now(); }
  if (!yt.playing || yt.buffering) return vt;
  const extra = Math.max(0, (performance.now() - yt.lastWall) / 1000);
  const t = vt + extra;
  return Number.isFinite(yt.duration) ? Math.min(t, yt.duration) : t;
}

function ytSeek(t, play) {
  if (!yt.ready || !yt.player) return;
  t = Math.max(0, t);
  yt.lastTime = -1; yt.lastWall = performance.now();
  yt.skipGUntil = performance.now() + 250;
  if (play) {
    yt.wantPlaying = true; yt.suppressPlayUntil = 0;
    try { yt.player.seekTo(t, true); } catch (e) {}
    try { yt.player.playVideo(); } catch (e) {}
  } else {
    yt.wantPlaying = false;
    // seekTo on a cued player can start playback; suppress/re-pause after a paused seek.
    yt.suppressPlayUntil = performance.now() + 600;
    try { yt.player.seekTo(t, true); } catch (e) {}
    if (yt.playing) {
      try { yt.player.pauseVideo(); } catch (e) {}
      yt.playing = false; yt.curG = null; setPlayingClass(false);
    }
  }
}

function ytTogglePlayback() {
  const song = curSong(); const v = song && song.video;
  if (!v) return;
  if (!yt.ready || !yt.player) {
    toast(yt.statusErr ? (yt.status || 'Video is not available') : 'Video is still loading…');
    return;
  }
  if (yt.playing) {
    yt.wantPlaying = false;
    try { yt.player.pauseVideo(); } catch (e) {}
    return;
  }
  // With a selected pattern, start at that pattern's count; otherwise start the video from its
  // beginning (time 0, including any lead-in before the calibrated first 1).
  let fromG = null;
  if (ui.sel) {
    const { tl } = metroCalc();
    const pl = tl.placements.find(p => p.uid === ui.sel);
    if (pl) fromG = pl.start;
  }
  if (videoCalibrated(v)) {
    if (fromG != null) {
      yt.curG = fromG; yt.lastG = fromG;
      ytSeek(Math.max(0, videoTimeAt(v, fromG)), true);
    } else {
      const g0 = videoCountAt(0, v);
      yt.curG = g0; yt.lastG = g0;
      ytSeek(0, true);
    }
  } else {
    yt.curG = null; yt.lastG = null;
    ytSeek(0, true);
  }
}

// Jump to song count g, keeping the current play/pause state. Returns true if it jumped.
function ytSeekG(g) {
  const song = curSong(); const v = song && song.video;
  if (!videoCalibrated(v) || !yt.ready) return false;
  const { choreo, tl, music, songLen } = metroCalc();
  const r = playRange('song', music, tl, choreo, songLen, null);
  const target = g < 0 && g >= -leadInBeats(v) ? g : seekTarget(r, g);
  if (target == null) { toast('That beat is outside the song.'); return false; }
  const playing = yt.playing;
  ytSeek(Math.max(0, videoTimeAt(v, target)), playing);
  if (playing) { yt.curG = target; yt.lastG = target; applyNow(false); }
  return true;
}

function ytPauseAtEnd() {
  yt.wantPlaying = false;
  try { if (yt.player) yt.player.pauseVideo(); } catch (e) {}
  yt.playing = false; yt.curG = null; yt.lastG = null;
  setPlayingClass(false);
  render();
}

function videoTick() {
  const song = curSong(); const v = song && song.video;
  if (!v || !yt.ready) return;
  // The player has its own speed menu; the grid assumes 1×.
  if (yt.playing && yt.player.getPlaybackRate && yt.player.getPlaybackRate() !== 1) {
    try { yt.player.setPlaybackRate(1); } catch (e) {}
  }
  const t = ytNowTime();
  if (t == null) return;
  const vtEl = document.getElementById('ytVt');
  if (vtEl) vtEl.textContent = fmtVideoTime(t);
  if (!videoCalibrated(v)) {
    if (yt.playing && !yt.uncalNotified) {
      yt.uncalNotified = true;
      const pos = document.getElementById('mPos');
      if (pos) pos.innerHTML = '<b>Video playing</b> · not calibrated';
    }
    return;
  }
  if (performance.now() < yt.skipGUntil) return;
  const g = videoCountAt(t, v);
  if (!yt.playing) { yt.lastG = g; return; }
  const { choreo, tl, music, songLen } = metroCalc();
  const r = playRange('song', music, tl, choreo, songLen, null);
  if (g >= r.end) {
    if (state.settings.loop) {
      if (performance.now() - yt.loopAt < 500) return;
      yt.loopAt = performance.now();
      const g0 = videoCountAt(0, v);
      ytSeek(0, true);
      yt.curG = g0; yt.lastG = g0; applyNow(false);
    } else ytPauseAtEnd();
    return;
  }
  if (yt.lastG !== g || yt.curG !== g) {
    yt.curG = g; yt.lastG = g; applyNow(true);
  }
}

function startVideoLoop() {
  if (yt.raf) return;
  const step = () => {
    yt.raf = null;
    if (!yt.ready || !yt.player || !hasVideo(curSong())) return;
    videoTick();
    if (yt.ready && yt.player && hasVideo(curSong())) yt.raf = requestAnimationFrame(step);
  };
  yt.raf = requestAnimationFrame(step);
}

function handleYtState(data) {
  if (data === 1) {
    if (performance.now() < yt.suppressPlayUntil && !yt.wantPlaying) {
      try { yt.player.pauseVideo(); } catch (e) {}
      return;
    }
    yt.suppressPlayUntil = 0;
    yt.wantPlaying = true;
    yt.playing = true;
    yt.buffering = false;
    // Start a fresh clock extrapolation so time spent paused is not added to the first frame.
    yt.lastTime = -1; yt.lastWall = performance.now();
    yt.uncalNotified = false;
    try {
      const d = yt.player.getDuration && yt.player.getDuration();
      if (d) yt.duration = d;
      yt.player.setPlaybackRate(1);
    } catch (e) {}
    setPlayingClass(true);
    render();
  } else if (data === 0 && yt.playing && state.settings.loop) {
    // The video ended before the timeline did (or it isn't calibrated, so there is no timeline end).
    const v = curSong().video, g0 = videoCalibrated(v) ? videoCountAt(0, v) : null;
    yt.loopAt = performance.now();
    ytSeek(0, true);
    yt.curG = g0; yt.lastG = g0; applyNow(false);
  } else if (data === 2 || data === 0 || data === 5 || data === -1) {
    if (data === 2 || data === 0) yt.wantPlaying = false;
    yt.playing = false; yt.buffering = false; yt.curG = null; yt.lastG = null;
    setPlayingClass(false);
    render();
  } else if (data === 3) {
    // BUFFERING: the media clock freezes but playback is not stopped. Hold the playhead at
    // the last media time (ytNowTime stops extrapolating) instead of running it ahead.
    // yt.playing stays true so the transport keeps showing "playing".
    yt.buffering = true;
  }
}

function mountYtPlayer(id) {
  const host = ensureYtHost();
  if (yt.player) { try { yt.player.destroy(); } catch (e) {} yt.player = null; }
  host.innerHTML = '<div id="ytMount"></div><div class="yt-overlay"><span>Loading YouTube video…</span></div>';
  const origin = /^https?:$/.test(location.protocol) ? location.origin : undefined;
  let player = null, live = false;
  player = new YT.Player('ytMount', {
    videoId: id,
    playerVars: { autoplay: 0, controls: 1, disablekb: 1, playsinline: 1, rel: 0, modestbranding: 1, origin },
    events: {
      onReady: (ev) => {
        if (!live || yt.player !== player) return;
        yt.ready = true;
        yt.duration = ev.target.getDuration() || Infinity;
        try { ev.target.setPlaybackRate(1); } catch (e) {}
        const v = curSong() && curSong().video;
        if (videoCalibrated(v)) {
          setYtStatus('Sync loaded: first 1 at ' + fmtVideoTime(v.anchor) + ' · ' + (60 / v.beat).toFixed(2) + ' BPM.', false);
        } else {
          setYtStatus('Video loaded. Seek to the song\'s first 1 and press “This is the song\'s first 1”, then Play and tap the beat.', false);
        }
        render();
        startVideoLoop();
      },
      onStateChange: (ev) => {
        if (!live || yt.player !== player) return;
        handleYtState(ev.data);
      },
      onError: (ev) => {
        if (!live || yt.player !== player) return;
        const why = {
          2: 'invalid video id',
          5: 'this player cannot play that video',
          100: 'video removed or private',
          101: 'the owner does not allow embedding',
          150: 'the owner does not allow embedding'
        }[ev.data] || ('error ' + ev.data);
        setYtStatus('YouTube: ' + why + '. Try another link.', true);
        yt.ready = false; yt.playing = false; yt.wantPlaying = false;
        setPlayingClass(false);
        positionYtHost();
        render();
      }
    }
  });
  yt.player = player;
  live = true;
}

function teardownVideoPlayer() {
  if (yt.player) { try { yt.player.destroy(); } catch (e) {} }
  yt.player = null;
  yt.ready = false; yt.playing = false; yt.buffering = false; yt.wantPlaying = false;
  yt.songId = null; yt.videoId = null;
  yt.status = ''; yt.statusErr = false;
  yt.duration = Infinity; yt.lastTime = -1; yt.lastWall = 0;
  yt.curG = null; yt.lastG = null; yt.uncalNotified = false;
  yt.suppressPlayUntil = 0; yt.skipGUntil = 0; yt.loopAt = 0;
  yt.taps = []; yt.tapFit = null;
  if (yt.raf) { cancelAnimationFrame(yt.raf); yt.raf = null; }
  if (yt.host) {
    yt.host.style.display = 'none';
    yt.host.innerHTML = '<div id="ytMount"></div><div class="yt-overlay"><span></span></div>';
  }
  if (!metro.playing) setPlayingClass(false);
}

function ensureYtApi() {
  if (window.YT && window.YT.Player) { yt.apiReady = true; return; }
  if (yt.apiLoading) return;
  yt.apiLoading = true; yt.apiFailed = false;
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => {
    yt.apiLoading = false; yt.apiFailed = true;
    setYtStatus('Could not reach YouTube. A connection is needed to play a video.', true);
    render();
  };
  document.head.appendChild(s);
}
window.onYouTubeIframeAPIReady = () => {
  yt.apiReady = true; yt.apiLoading = false; yt.apiFailed = false;
  render();
};

// Called at the start of every render(): mounts, swaps or removes the player to match the active song.
function syncVideoMount() {
  const song = curSong();
  const v = song && song.video ? song.video : null;
  if (!v) {
    if (yt.songId || yt.videoId || yt.player || yt.ready) teardownVideoPlayer();
    else if (yt.host) yt.host.style.display = 'none';
    return;
  }
  ensureYtHost();
  const same = yt.songId === song.id && yt.videoId === v.id;
  if (!same) {
    teardownVideoPlayer();
    yt.songId = song.id; yt.videoId = v.id;
    yt.taps = []; yt.tapFit = null;
    setYtStatus('Loading YouTube video…', false);
    if (window.YT && window.YT.Player) { yt.apiReady = true; mountYtPlayer(v.id); }
    else { ensureYtApi(); updateYtOverlay(); }
  } else if (!yt.player && !yt.ready && !yt.apiFailed) {
    if (window.YT && window.YT.Player) { yt.apiReady = true; mountYtPlayer(v.id); }
    else ensureYtApi();
  }
}

function ytWriteBpm(beat) {
  curSong().bpm = clampBpm(60 / beat);
}
function ytTempoFitted(v, song, fit) {
  if (!videoCalibrated(v)) return !!fit;
  return !!fit || clampBpm(60 / v.beat) === song.bpm;
}

function ytLoadUrl(value) {
  const song = curSong();
  const id = parseVideoId(String(value == null ? '' : value));
  if (!id) {
    ui.videoErr = 'That does not look like a YouTube link (or an 11-character video id).';
    render();
    return;
  }
  ui.videoErr = ''; ui.videoRemoveArm = false; ui.videoDraft = null;
  const prev = song.video;
  if (prev && prev.id === id) {
    if (!yt.ready) teardownVideoPlayer(); // retry loading the same link, keep saved sync
    changed();
    return;
  }
  stopAllPlayback();
  song.video = { id };
  changed();
}

// Taps and their fit only live for the session. Before the first 1 is set they are kept aside, and
// ytSetFirstOne() applies the fitted beat. A fitted tempo also updates the song's rounded bpm, the
// metronome's fallback when the video is removed; the 100 BPM placeholder never does.
function ytTapBeat() {
  const song = curSong(); const v = song && song.video;
  if (!v) return;
  if (!yt.ready) { toast(yt.statusErr ? (yt.status || 'Video is not available') : 'Video is still loading…'); return; }
  if (!yt.playing) { toast('Press Play, then tap on every beat.'); return; }
  const t = ytNowTime(); if (t == null) return;
  const last = yt.taps[yt.taps.length - 1];
  if (last != null) {
    if (Math.abs(t - last) < 0.12) return;
    if (t < last || t - last > 2) yt.taps = []; // the video was rewound, or a long pause: start over
  }
  yt.taps.push(t);
  if (yt.taps.length > YT_MAX_TAPS) yt.taps = yt.taps.slice(-YT_MAX_TAPS);
  const fit = fitBeat(yt.taps);
  if (fit) {
    yt.tapFit = fit;
    if (videoCalibrated(v)) {
      song.video = { id: v.id, anchor: v.anchor, beat: fit.beat };
      ytWriteBpm(fit.beat);
      setYtStatus('Tempo locked, first 1 stays at ' + fmtVideoTime(v.anchor) + '. Nudge if the grid is early or late.', false);
      changed();
      return;
    }
    setYtStatus('Tempo fitted from ' + yt.taps.length + ' taps. Press “This is the song\'s first 1” on the first 1 to anchor the grid.', false);
    render();
    return;
  }
  setYtStatus('Tap ' + yt.taps.length + ' — keep tapping every beat.', false);
  render();
}

function ytSetFirstOne() {
  const song = curSong(); const v = song && song.video;
  if (!v) return;
  if (!yt.ready) { toast(yt.statusErr ? (yt.status || 'Video is not available') : 'Video is still loading…'); return; }
  const t = ytNowTime(); if (t == null) return;
  const hadCal = videoCalibrated(v);
  const priorFitted = hadCal && clampBpm(60 / v.beat) === song.bpm;
  const fit = yt.tapFit;
  // Once calibrated, v.beat already has the tapped tempo plus any Length nudges.
  const beat = hadCal ? v.beat : (fit ? fit.beat : YT_PLACEHOLDER_BEAT);
  song.video = { id: v.id, anchor: t, beat };
  if (fit) ytWriteBpm(beat);
  setYtStatus('First 1 anchored at ' + fmtVideoTime(t) +
    (fit || priorFitted ? ' · tempo locked.' : ' · 100 BPM placeholder until taps fit the tempo.'), false);
  changed();
}

function ytNudgeBeat(dt) {
  const song = curSong(); const v = song && song.video;
  if (!videoCalibrated(v)) return;
  song.video = { id: v.id, anchor: Math.max(0, v.anchor + dt), beat: v.beat };
  changed();
}
function ytNudgeLen(dt) {
  const song = curSong(); const v = song && song.video;
  if (!videoCalibrated(v)) return;
  const wasFitted = !!yt.tapFit || clampBpm(60 / v.beat) === song.bpm;
  const beat = Math.min(2, Math.max(0.1, v.beat + dt));
  song.video = { id: v.id, anchor: v.anchor, beat };
  if (wasFitted) ytWriteBpm(beat);
  changed();
}
