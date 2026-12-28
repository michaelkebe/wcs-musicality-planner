'use strict';

function hexA(hex, a) {
  const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function posText(m) {
  if (!m) return '';
  return `${esc(m.name)} · 8-ct ${m.eight} · beat ${m.beat}`;
}

/* ---------- RENDER ---------- */
// Selector for an <input> that should keep focus across a re-render (e.g. a song length that is
// stepped with the spinner/arrow keys). Buttons are excluded: reactivating one after a re-render
// would make Space press the button instead of toggling playback; the same goes for the checkboxes
// and sliders in the main panels and the player bar.
function focusSelector(el) {
  if (!el || el.tagName !== 'INPUT' || !el.dataset || !el.dataset.a) return null;
  if ((el.type === 'checkbox' || el.type === 'range') && !el.closest('.side')) return null;
  return ['a', 'i', 'id', 'uid', 'v'].filter(k => el.dataset[k] !== undefined)
    .map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join('');
}
/* The sticky sidebar must stop above the fixed transport bar. Measuring both keeps it
   correct when the header or the transport wraps onto more rows. */
function updateViewportMetrics() {
  const app = document.getElementById('app'); if (!app) return;
  const header = app.querySelector('header');
  // When the bar is hidden, its small "show" handle takes its place, so the sidebar and the
  // body's bottom padding still stop above something visible.
  const bar = app.querySelector('.transport, .transport-show');
  const root = document.documentElement;
  if (header) root.style.setProperty('--header-h', header.getBoundingClientRect().height + 'px');
  if (bar) root.style.setProperty('--transport-h', bar.getBoundingClientRect().height + 'px');
  positionYtHost();
}
// Problems with saving. They sit inside the header so its measured height (--header-h) covers them.
function renderNotices() {
  const out = [];
  if (unreadableData() !== null) {
    out.push(`<div class="notice" role="alert"><span><b>Your saved data could not be read.</b> The app started with the defaults. Download the old data to keep it before you discard it.</span>
      <button data-a="unreadable-download">Download old data</button>
      <button data-a="unreadable-discard" ${ui.discardArm ? 'class="armed"' : ''}>${ui.discardArm ? 'Click again to discard' : 'Discard'}</button></div>`);
  }
  if (saving.failed || (!storage && ui.dirty)) {
    out.push(`<div class="notice" role="alert"><span><b>Your changes are not being saved.</b> ${storage ? 'The browser storage may be full.' : 'This browser does not allow local storage.'} Export everything to keep your work.</span>
      <button data-a="export">Export all</button></div>`);
  }
  return out.join('');
}
function updateNotices() {
  const el = document.getElementById('notices'); if (!el) return;
  el.innerHTML = renderNotices();
  updateViewportMetrics();
}
let renderedTab = null;
/* A render() can come while the user is typing (the video starts, the metronome reaches the end).
   `typing` is the field in #app with text that is not in `state` yet; render() carries it over.
   A rename field stays in `typing` until OK or Cancel removes it. The YouTube link has ui.videoDraft. */
let typing = null, rendering = false;
function render() {
  const choreo = curChoreo(); const pm = patMap();
  syncVideoMount();
  const tl = computeTimeline(choreo, pm);
  const music = buildMusic(curSong().sections, tl.endG);
  const app = document.getElementById('app');
  // 'timeline' is a narrow-layout destination only; on wide screens the main panels are
  // always visible and the sidebar falls back to the pattern library.
  const tab = ui.tab === 'timeline' ? 'patterns' : ui.tab;
  // render() replaces #app, which would reset the sidebar scroll on every edit (e.g. the song
  // length spinner) and drop focus from the field being edited. Carry both over, but start a
  // tab switch with a fresh sidebar; case 'tab' moves the page onto the .mnav line on phones.
  const prevSide = app.querySelector('.side');
  const sideScroll = prevSide && tab === renderedTab ? prevSide.scrollTop : 0;
  const keepFocus = app.contains(document.activeElement) ? focusSelector(document.activeElement) : null;
  const draft = typing && app.contains(typing)
    ? { sel: typing.id ? '#' + typing.id : focusSelector(typing), value: typing.value, focus: typing === document.activeElement, from: typing.selectionStart, to: typing.selectionEnd } : null;
  typing = null;
  rendering = true; // removing a focused field can fire its 'change'
  app.innerHTML = `
  <header>
    <h1><span class="h1-main">WCS <span>Musicality</span></span><span class="h1-tail"> Planner</span> <small class="ver" style="font-weight:400;font-size:11px;opacity:.6"><a href="${CHANGELOG_URL}" target="_blank" rel="noopener" title="View the changelog">${esc(APP_VERSION === 'dev' ? 'dev' : 'v' + APP_VERSION)}</a></small></h1>
    <span class="libgroup">
      <span class="lbl">Song</span>
      <select id="songSel" title="Song structure" aria-label="Song structure">${state.songs.map(s => `<option value="${esc(s.id)}" ${s.id === state.currentSong ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <button data-a="song-new" title="New song structure" aria-label="New song structure">＋</button>
      <button data-a="song-dup" title="Duplicate song structure" aria-label="Duplicate song structure">⧉</button>
      <button data-a="song-ren" title="Rename song structure" aria-label="Rename song structure">✎</button>
      <button data-a="song-del" title="Delete song structure" aria-label="Delete song structure" ${ui.delSongArm ? 'class="armed"' : ''}>${ui.delSongArm ? 'Delete?' : ARM['song-del'].idle}</button>
    </span>
    <span class="libgroup">
      <span class="lbl">Choreography</span>
      <select id="choreoSel" title="Choreography" aria-label="Choreography">${state.choreographies.map(c => `<option value="${esc(c.id)}" ${c.id === state.currentChoreo ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <button data-a="choreo-new" title="New choreography" aria-label="New choreography">＋</button>
      <button data-a="choreo-dup" title="Duplicate choreography" aria-label="Duplicate choreography">⧉</button>
      <button data-a="choreo-ren" title="Rename choreography" aria-label="Rename choreography">✎</button>
      <button data-a="choreo-del" title="Delete choreography" aria-label="Delete choreography" ${ui.delChoreoArm ? 'class="armed"' : ''}>${ui.delChoreoArm ? 'Delete?' : ARM['choreo-del'].idle}</button>
    </span>
    <span class="grow"></span>
    <span class="themebar" role="group" aria-label="Theme">${THEMES.map(t => `<button data-a="theme" data-v="${t}" class="${theme === t ? 'on' : ''}" title="${t === 'system' ? 'Follow the device theme' : THEME_LABEL[t] + ' theme'}" aria-label="${THEME_LABEL[t]} theme" aria-pressed="${theme === t}"><span class="t-ico" aria-hidden="true">${THEME_ICON[t]}</span><span class="t-lbl">${THEME_LABEL[t]}</span></button>`).join('')}</span>
    <span class="menuwrap">
      <button class="menubtn" data-a="menu" title="Menu" aria-label="Menu" aria-haspopup="true" aria-expanded="${ui.menu}">☰</button>
      ${ui.menu ? `<div class="menu" role="menu">
        <button role="menuitem" data-a="import">Import…</button>
        <button role="menuitem" data-a="export" title="Download everything as one JSON file">Export all${ui.dirty ? ' •' : ''}</button>
        <button role="menuitem" class="danger" data-a="reset" title="Restore the default patterns, songs and choreographies">${ui.resetArm ? 'Click again to reset' : ARM['reset'].idle}</button>
        <button role="menuitem" data-a="report-bug" title="Report a bug on GitHub">🐞 Report a bug</button>
      </div>` : ''}
    </span>
    <div id="notices">${renderNotices()}</div>
  </header>
  <nav class="mnav" aria-label="View">
    <button data-a="tab" data-v="timeline" class="${ui.tab === 'timeline' ? 'on' : ''}">Timeline</button>
    <button data-a="tab" data-v="patterns" class="${ui.tab === 'patterns' ? 'on' : ''}">Patterns</button>
    <button data-a="tab" data-v="song" class="${tab === 'song' ? 'on' : ''}">Song</button>
    <button data-a="tab" data-v="help" class="${tab === 'help' ? 'on' : ''}">Help</button>
  </nav>
  <div class="layout">
    <aside class="panel side">
      <div class="tabs">
        <button data-a="tab" data-v="patterns" class="${tab === 'patterns' ? 'on' : ''}">Patterns</button>
        <button data-a="tab" data-v="song" class="${tab === 'song' ? 'on' : ''}">Song structure</button>
        <button data-a="tab" data-v="help" class="${tab === 'help' ? 'on' : ''}">Help</button>
      </div>
      ${tab === 'patterns' ? renderLibrary(tl) : tab === 'song' ? renderSong() : renderHelp()}
    </aside>
    <main>
      ${renderChoreography(choreo, tl, music)}
      <div class="panel" style="margin-top:14px">${renderVideoPanel()}${renderGrid(tl, music)}</div>
      <div class="panel" style="margin-top:14px">${renderHits(tl, music)}</div>
    </main>
  </div>
  ${renderTransport(tl)}`;
  rendering = false;
  renderedTab = tab;
  document.body.classList.toggle('m-view-main', ui.tab === 'timeline');
  updateViewportMetrics();
  const side = app.querySelector('.side');
  if (keepFocus) { const el = app.querySelector(keepFocus); if (el) el.focus({ preventScroll: true }); }
  const field = draft && draft.sel ? app.querySelector(draft.sel) : null;
  if (field) {
    typing = field; field.value = draft.value;
    if (draft.focus) {
      field.focus({ preventScroll: true });
      if (draft.from != null) field.setSelectionRange(draft.from, draft.to); // null for number fields
    }
  }
  if (side) side.scrollTop = sideScroll;
  bindDnD();
  yt.uncalNotified = false;
  yt.lastG = null;
  if (playbackActive()) applyNow(false);
  if (countInActive()) updateCountInUi();
}

function nextFit(p, tl, music) {
  const first = tl.prevRG ? 2 : 1;
  return (p.hits || []).slice().sort((a, b) => a - b).map(h => {
    if (h < first) return { h, t: 'skip' };
    const g = tl.endG + (h - first);
    return { h, t: targetOf(music.counts[g], state.settings.showFives) || 'none' };
  });
}

function renderLibrary(tl) {
  // The drawn timeline can end before the hit points of a long pattern, so look further ahead here.
  const music = buildMusic(curSong().sections, tl.endG + Math.max(0, ...state.patterns.map(p => p.len)));
  return `
  <h2>Pattern library <span class="grow"></span><button class="sm" data-a="pat-lib-exp" title="Download every pattern as one JSON file">Export library</button><button class="sm primary" data-a="pat-new">+ Pattern</button></h2>
  <div class="small muted" style="margin-bottom:8px">Click a pattern to add it to the choreography. The badges show where each hit point would land if you added the pattern <b>next</b>.</div>
  ${state.patterns.map(p => {
    const nf = nextFit(p, tl, music);
    return `<div class="pcard" style="--c:${p.color}">
      <div class="body" data-a="add" data-id="${esc(p.id)}">
        <div class="name" title="${esc(p.name)}">${esc(p.name)}</div>
        <div class="meta">${p.len}C · hits on ${p.hits.length ? p.hits.join(', ') : '—'}</div>
        ${p.note ? `<div class="note">${esc(p.note)}</div>` : ''}
        <div class="badges">${nf.map(x => `<span class="bdg ${x.t}" title="Pattern count ${x.h}">${x.h} → ${x.t === 'none' ? '–' : x.t === 'skip' ? 'skipped' : TARGET_LABEL[x.t]}</span>`).join('')}</div>
      </div>
      <div class="acts">
        <button class="sm" data-a="add" data-id="${esc(p.id)}" title="Add to choreography" aria-label="Add ${esc(p.name)} to choreography">＋</button>
        <button class="sm" data-a="pat-dup" data-id="${esc(p.id)}" title="Duplicate pattern" aria-label="Duplicate ${esc(p.name)}">⧉</button>
        <button class="sm" data-a="pat-edit" data-id="${esc(p.id)}" title="Edit pattern" aria-label="Edit ${esc(p.name)}">✎</button>
        <button class="sm" data-a="pat-exp" data-id="${esc(p.id)}" title="Export pattern" aria-label="Export ${esc(p.name)}">⤓</button>
      </div>
    </div>`;
  }).join('')}`;
}

function renderSong() {
  const song = curSong();
  const total = song.sections.reduce((a, s) => a + s.len, 0);
  const autoNames = autoSectionNames(song.sections);
  return `
  <h2>Song structure <span class="grow"></span><span class="small muted"><span id="songBpm">${song.bpm}</span> BPM · ${total} counts</span></h2>
  <div class="songname">
    <span class="name">${esc(song.name)}</span>
    <button class="sm" data-a="song-exp" title="Download this song structure as a JSON file">Export song</button>
  </div>
  <div class="small muted" style="margin-bottom:8px">Build the song from sections. Every section is a phrase: its count 1 is a <b>phrase change</b>, and every other 1 of an 8-count is a <b>small 1</b>. Name sections however you like (intro, verse, chorus, break, …). The song keeps going with 32-count phrases if your choreography runs past the end.</div>
  ${renderSongVideo(song)}
  ${song.sections.map((s, i) => `
    <div class="srow">
      <span class="small muted idx">${i + 1}</span>
      <input type="text" class="sname" maxlength="64" value="${esc(s.name || '')}" data-a="sec-name" data-i="${i}" placeholder="${esc(autoNames[i])}" title="Name this section; it is shown in the timeline and hit list">
      <input type="number" min="1" max="128" value="${s.len}" data-a="sec-len" data-i="${i}" title="Length in counts">
      <button class="sm" data-a="sec-up" data-i="${i}" title="Move up" aria-label="Move section up">↑</button>
      <button class="sm" data-a="sec-down" data-i="${i}" title="Move down" aria-label="Move section down">↓</button>
      <button class="sm danger" data-a="sec-del" data-i="${i}" title="Delete section" aria-label="Delete section">✕</button>
    </div>`).join('')}
  <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px">
    <button class="sm" data-a="sec-add">+ Phrase (32)</button>
  </div>
  <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:10px">
    <span class="small muted" style="align-self:center">Presets:</span>
    <button class="sm" data-a="sec-preset" data-v="4">4 phrases</button>
    <button class="sm" data-a="sec-preset" data-v="8">8 phrases</button>
  </div>
  ${ui.songRenaming ? `<div class="songname" style="margin-top:10px"><input id="songRenameInp" type="text" value="${esc(song.name)}" style="flex:1"><button class="sm primary" data-a="song-ren-ok">OK</button><button class="sm" data-a="song-ren-cancel">Cancel</button></div>` : ''}
  <hr style="border:none;border-top:1px solid var(--line);margin:14px 0">
  <label class="chk"><input type="checkbox" data-a="set-fives" ${state.settings.showFives ? 'checked' : ''}> Count 5s as targets</label>`;
}

/* ---------- YouTube video calibration UI (Song tab) ---------- */
function videoUrlText(song) {
  if (ui.videoDraft && ui.videoDraft.songId === song.id) return ui.videoDraft.value;
  return song.video ? 'https://www.youtube.com/watch?v=' + song.video.id : '';
}
function renderSongVideo(song) {
  const v = song.video;
  const urlVal = videoUrlText(song);
  let body = '';
  if (v) {
    const cal = videoCalibrated(v);
    const fit = yt.tapFit;
    const beat = cal ? v.beat : (fit ? fit.beat : null);
    const fitted = ytTempoFitted(v, song, fit);
    const tempoLabel = cal ? (fitted ? 'tuned' : 'placeholder') : (fit ? 'from taps' : '');
    const tuned = cal && fit ? (v.beat - fit.beat) * 1000 : null;
    const status = yt.status || (yt.ready ? 'Video ready.' : 'Loading YouTube video…');
    const dis = yt.ready ? '' : 'disabled';
    const noCal = cal ? '' : 'disabled';
    body = `
      <div class="yt-slot yt-slot-side" aria-hidden="true"><div class="yt-slot-msg">${esc(yt.ready ? '' : status)}</div></div>
      <div class="yt-status small ${yt.statusErr ? 'yterr' : 'muted'}">${esc(status)}</div>
      <div class="yt-btns">
        <button class="sm primary" data-a="yt-tap" ${dis} title="Tap on every beat while the video plays (T)">Tap the beat <kbd>T</kbd></button>
        <button class="sm" data-a="yt-anchor" ${dis} title="Anchor the grid to the video time of the song's first 1">This is the song's first <b>1</b> <kbd>1</kbd></button>
      </div>
      <div class="yt-nudges">
        <button class="sm" data-a="yt-nudge-beat" data-v="-0.02" ${noCal} title="Shift the grid 20 ms earlier">Beat −20 ms</button>
        <button class="sm" data-a="yt-nudge-beat" data-v="-0.01" ${noCal} title="Shift the grid 10 ms earlier">Beat −10 ms</button>
        <button class="sm" data-a="yt-nudge-beat" data-v="0.01" ${noCal} title="Shift the grid 10 ms later">Beat +10 ms</button>
        <button class="sm" data-a="yt-nudge-beat" data-v="0.02" ${noCal} title="Shift the grid 20 ms later">Beat +20 ms</button>
        <button class="sm" data-a="yt-nudge-len" data-v="-0.001" ${noCal} title="Shorten the beat by 1 ms">Length −1 ms</button>
        <button class="sm" data-a="yt-nudge-len" data-v="0.001" ${noCal} title="Lengthen the beat by 1 ms">Length +1 ms</button>
        <button class="sm" data-a="yt-nudge-len" data-v="-0.0001" ${noCal} title="Shorten the beat by 0.1 ms">Length −0.1 ms</button>
        <button class="sm" data-a="yt-nudge-len" data-v="0.0001" ${noCal} title="Lengthen the beat by 0.1 ms">Length +0.1 ms</button>
      </div>
      <div class="yt-kv"><span>First 1 at</span><b>${cal ? esc(fmtVideoTime(v.anchor) + ' · ' + Math.round(v.anchor * 1000) + ' ms') : 'not set'}</b></div>
      <div class="yt-kv"><span>Taps</span><b>${yt.taps.length}</b></div>
      <div class="yt-kv"><span>Beat length</span><b>${beat ? (beat * 1000).toFixed(1) + ' ms' : '—'}</b></div>
      <div class="yt-kv"><span>Tempo${tempoLabel ? ' (' + tempoLabel + ')' : ''}</span><b>${beat ? (60 / beat).toFixed(2) + ' BPM' : '—'}</b></div>
      <div class="yt-kv"><span>Tune vs taps</span><b>${tuned == null ? '—' : (tuned >= 0 ? '+' : '') + tuned.toFixed(1) + ' ms'}</b></div>
      <div class="yt-kv"><span>Tap fit error</span><b>${fit ? '±' + Math.round(fit.rms * 1000) + ' ms' : '—'}</b></div>
      <div class="yt-kv"><span>Video time</span><b id="ytVt">${fmtVideoTime(ytNowTime())}</b></div>`;
  }
  return `<div class="ytcal">
    <h3>YouTube video</h3>
    <div class="yt-urlrow">
      <input type="url" id="ytUrl" data-a="yt-url" data-v="video" spellcheck="false" value="${esc(urlVal)}" placeholder="Paste a YouTube link, e.g. https://www.youtube.com/watch?v=…" aria-label="YouTube link">
      <button class="sm primary" data-a="yt-load">Load</button>
      ${v ? `<button class="sm danger" data-a="yt-remove">${ui.videoRemoveArm ? 'Click again to remove' : ARM['yt-remove'].idle}</button>` : ''}
    </div>
    ${ui.videoErr ? `<div class="small yterr">${esc(ui.videoErr)}</div>` : ''}
    ${v ? body : '<div class="small muted" style="margin-top:5px">No video linked. With a YouTube video this song plays the video instead of the metronome; loading it needs an internet connection.</div>'}
  </div>`;
}

function renderHelp() {
  return `<div class="small" style="line-height:1.5">
  <p>On a phone or narrow tablet, use the <b>Timeline / Patterns / Song / Help</b> tabs to switch between the choreography and timeline and the library. Drag &amp; drop reordering is desktop-only; on touch screens use the <b>← →</b> buttons on a choreography card.</p>
  <p><b>Patterns</b> have a name, a length (6, 8, 10 …) and <b>hit points</b>, the pattern counts that can hit a 1 in the music (e.g. a whip on 3 or 5).</p>
  <p><b>Choreography:</b> click patterns to add them. Drag the cards to reorder them. <b>Fill for phrases</b> replaces the choreography with patterns from your library so that a hit point lands on every phrase change after the start; it also tries to hit small 1s, mixes up pattern lengths and adds 2-4 R&amp;Gs and 2-4 mostly-short extensions spread through the song.</p>
  <p><b>R&amp;G (Rock &amp; Go):</b> the pattern skips its last count (rock instead of anchor) and the next pattern starts on its 2. That's 2 counts shorter in total.</p>
  <p><b>Ext:</b> extends the pattern by +2, +4, +6 or +8 counts (e.g. an anchor extension).</p>
  <p><b>Start at count:</b> moves the whole choreography, e.g. to start on count 5 or in the second 8-count.</p>
  <p><b>Grid:</b> one row is an 8-count. The colored line on top marks the music: <span class="bdg phrase">Phrase change</span> <span class="bdg small1">Small 1</span>. Potential hit points of a pattern are underlined with dots. When one lands on a target, the cell gets a gold ribbon in its top left corner (it flashes when the metronome plays that beat): <b>PC</b> = phrase change, <b>1</b> = small 1. Extension counts (beyond the pattern's length) have a dashed border and are marked <b>ext</b>.</p>
  <p><b>Count-in</b> (button next to Play, or key <b>C</b>): works like Tap and Play together. Tap it on the beat like a dance teacher counting in: <b>5, 6, 7, 8, 1</b>. Each tap sounds a wood block; the taps set the tempo, and on the <b>1</b> playback starts right away at that tempo. It always leads into a 1: if the start point (e.g. a selected pattern) isn't on a 1, playback starts at the 1 of that 8-count, which is outlined while you count. A pause of more than 2 s starts over, <b>Esc</b> cancels.</p>
  <p><b>Jump while playing:</b> while the metronome runs, click any beat in the song and playback continues from that beat right away.</p>
  <p><b>Down / up beats:</b> odd beats (1, 3, 5, 7) are down beats, even beats (2, 4, 6, 8) are up beats. Up beats are shaded very lightly in the grid, and while playing you see "down" or "up" next to the count.</p>
  <p><b>Metronome</b> (bar at the bottom): <b>Space</b> starts and stops it. Every <b>1</b> has a higher pitch, and phrase changes are highest. The current count is highlighted in the grid. Playback always covers the whole song, and the tempo belongs to the song: switching song structures switches the BPM. If a pattern is selected, playback starts at that pattern. <b>Tap</b> sets the current song's tempo from your taps.</p>
  <p><b>YouTube video:</b> in the <b>Song</b> tab you can link a YouTube video to a song. A video-backed song loads the YouTube player automatically when you open it and uses the video as the audio instead of the metronome (Count-in, click sounds and the BPM controls are hidden; Loop, Follow and Space play/stop still work). Play starts the video from its beginning, including any lead-in before the song's first 1, unless a pattern is selected (then it starts at that pattern); Loop also restarts from the video beginning. The timeline shows the lead-in beats above the first phrase, counted back from the first 1; they are not song counts and can't hold patterns. An uncalibrated video plays without a synced grid. Calibrate it in the Song tab: seek the video to the song's first 1 and press <b>This is the song's first 1</b> (<b>1</b>)—this starts with a 100 BPM placeholder grid; then press <b>Play</b> and <b>Tap the beat</b> (<b>T</b>) on every beat for a few beats to fit the exact tempo, and nudge <b>Beat</b> (±20 ms) or <b>Length</b> (±1 ms / ±0.1 ms) if the grid is early or late. Song sections still define the phrase changes and small 1s. The video link and calibration are saved with the song and exported in its JSON. Songs without a video stay offline; loading a video song needs an internet connection (the app contacts YouTube to load its player and the video).</p>
  <p><b>Saving:</b> ${storage ? 'your work is saved automatically in this browser. A notice at the top tells you if saving fails.' : 'this browser does not allow local storage, so changes are lost on reload.'} The <b>Song</b> and <b>Choreography</b> menus at the top hold several named songs and choreographies. <b>Export all</b> writes one JSON file with everything; <b>Export library</b> saves all patterns, the ⤓ button on a pattern card, <b>Export song</b> and <b>Export choreography</b> save just that item. <b>Import</b> accepts any of these files, and a choreography file brings the patterns it uses.</p>
  <hr style="border:none;border-top:1px solid var(--line);margin:14px 0">
  <p><b>Report a bug or request a feature:</b> opens a pre-filled issue on GitHub in a new tab (you need a GitHub account to submit it). You can choose whether to include environment details, your current song/choreography names and settings, or a full data backup.</p>
  <div style="display:flex;gap:6px;flex-wrap:wrap">
    <button class="sm" data-a="report-bug">Report a bug</button>
    <button class="sm" data-a="report-feature">Request a feature</button>
  </div>
  </div>`;
}

function renderChoreography(choreo, tl, music) {
  const pm = patMap();
  const end = music.counts[tl.endG];
  let toPhrase = null;
  for (let g = tl.endG; g < music.counts.length; g++) if (music.counts[g].target === 'phrase') { toPhrase = g - tl.endG; break; }
  // No phrase change left on the drawn timeline: the next one is where the song ends.
  if (toPhrase === null) toPhrase = music.counts.length - tl.endG;
  let toOne = null;
  for (let g = tl.endG; g < music.counts.length; g++) if (music.counts[g].beat === 1) { toOne = g - tl.endG; break; }
  const hitsAll = tl.placements.flatMap(pl => pl.hits.filter(h => h.g != null).map(h => targetOf(music.counts[h.g], state.settings.showFives)));
  const cnt = t => hitsAll.filter(x => x === t).length;
  const plByUid = Object.fromEntries(tl.placements.map(pl => [pl.uid, pl]));
  return `<div class="panel">
    <div class="choreobar">
      <h2 style="margin:0">Choreography</h2>
      ${ui.choreoRenaming ? `<input id="choreoRenameInp" type="text" value="${esc(choreo.name)}"> <button class="sm primary" data-a="choreo-ren-ok">OK</button>` : `<span class="muted">${esc(choreo.name)}</span>`}
      <span style="flex:1"></span>
      <label class="small muted">Start at count <input type="number" min="1" max="512" value="${choreo.start}" data-a="choreo-start" style="width:68px"></label>
      <button class="sm primary" data-a="choreo-fill" title="Replace this choreography with patterns from the library so a hit point lands on every phrase change (small 1s when possible)">${ui.fillArm ? 'Replace choreography?' : ARM['choreo-fill'].idle}</button>
      ${choreo.items.length ? `<button class="sm" data-a="choreo-exp" title="Download this choreography as a JSON file (with the patterns it uses)">Export choreography</button>` : ''}
      ${choreo.items.length ? `<button class="sm danger" data-a="choreo-clear">${ui.choreoClearArm ? 'Click again to clear' : ARM['choreo-clear'].idle}</button>` : ''}
    </div>
    <div class="strip" id="strip">
      ${choreo.items.length ? choreo.items.map((it, i) => {
        const p = pm[it.pid]; const pl = plByUid[it.uid];
        if (!p) return `<div class="chip" data-uid="${it.uid}" style="--c:#999"><div class="t">Missing pattern</div><div class="b"><button class="sm danger" data-a="it-del" data-uid="${it.uid}">✕</button></div></div>`;
        const n = pl ? pl.counts.length : 0;
        const range = pl && n ? `counts ${pl.start + 1}–${pl.end}` : '';
        const meta = `${p.len}C → ${n} counts (${pl.first}–${pl.last}) · ${range}`;
        return `<div class="chip ${ui.sel === it.uid ? 'sel' : ''}" draggable="true" data-uid="${it.uid}" style="--c:${p.color}">
          <div class="t" data-a="it-sel" data-uid="${it.uid}" title="${esc(p.name)}"><span class="n">#${i + 1}</span><span class="name">${esc(p.name)}</span></div>
          <div class="m" data-a="it-sel" data-uid="${it.uid}" title="${esc(meta)}">${esc(meta)}</div>
          <div class="b">
            <button class="sm mv" data-a="it-left" data-uid="${it.uid}" title="Move earlier" aria-label="Move ${esc(p.name)} earlier">←</button>
            <button class="sm mv" data-a="it-right" data-uid="${it.uid}" title="Move later" aria-label="Move ${esc(p.name)} later">→</button>
            <button class="sm ${it.rg ? 'on' : ''}" data-a="it-rg" data-uid="${it.uid}" title="Rock & Go: skip the last count, next pattern starts on 2">R&amp;G</button>
            <button class="sm ${it.ext ? 'on' : ''}" data-a="it-ext" data-uid="${it.uid}" title="Extend by +2 / +4 / +6 / +8 counts">Ext${it.ext ? ' +' + it.ext : ''}</button>
            <button class="sm" data-a="it-dup" data-uid="${it.uid}" title="Duplicate" aria-label="Duplicate ${esc(p.name)}">⧉</button>
            <button class="sm danger" data-a="it-del" data-uid="${it.uid}" title="Remove from choreography" aria-label="Remove ${esc(p.name)} from choreography">✕</button>
          </div>
        </div>`;
      }).join('') : `<div class="empty">Empty. Click a pattern in the library to add it.</div>`}
    </div>
    <div class="stats">
      <div class="stat"><div class="k">Total counts</div><div class="v">${tl.endG - (choreo.start - 1)} <small>from count ${choreo.start}</small></div></div>
      <div class="stat"><div class="k">Next pattern starts at</div><div class="v">count ${tl.endG + 1}${tl.prevRG ? ' <small>(on its 2, R&G)</small>' : ''}<br><small>${posText(end)}</small></div></div>
      <div class="stat"><div class="k">Counts to next phrase change</div><div class="v">${toPhrase === 0 ? '0 <small>✓ on the phrase</small>' : toPhrase} <small>${toOne === 0 ? '· on a 1' : '· ' + toOne + ' to next 1'}</small></div></div>
      <div class="stat"><div class="k">Hits</div><div class="v"><span class="bdg phrase">${cnt('phrase')} PC</span> <span class="bdg small1">${cnt('small1')} small 1</span>${state.settings.showFives ? ` <span class="bdg five">${cnt('five')} 5s</span>` : ''}</div></div>
    </div>
  </div>`;
}

function renderVideoPanel() {
  if (!hasVideo(curSong())) return '';
  const status = yt.status || (yt.ready ? 'Video ready.' : 'Loading YouTube video…');
  return `<div class="yt-panel">
    <div class="yt-slot" id="ytSlot"><div class="yt-slot-msg">${esc(yt.ready ? '' : status)}</div></div>
    <div class="yt-panel-status small ${yt.statusErr ? 'yterr' : 'muted'}">${esc(status)}</div>
  </div>`;
}

// The beats of a calibrated video before the song's first 1. Display only: they carry no patterns or targets.
function renderLeadIn(video) {
  const n = videoCalibrated(video) ? leadInBeats(video) : 0;
  if (!n) return '';
  let html = `<div class="sec-h lead">Lead-in <span class="muted">${n} beat${n === 1 ? '' : 's'} before the first 1</span></div>`;
  for (let row = -Math.ceil(n / 8) * 8; row < 0; row += 8) {
    const from = leadInBeat(Math.max(row, -n));
    html += `<div class="row"><div class="rlab"><b>Lead-in</b><span>${from === 8 ? '8' : from + '–8'}</span></div>`;
    for (let g = row; g < row + 8; g++) {
      if (g < -n) { html += '<div></div>'; continue; }
      const beat = leadInBeat(g), feel = beatFeel({ beat });
      html += `<div class="cell lead ${feel}" title="Lead-in · beat ${beat} (${feel})" data-g="${g}" data-feel="${feel}"><span class="mb">${beat}</span></div>`;
    }
    html += '</div>';
  }
  return html;
}

function renderGrid(tl, music) {
  const cellMap = [];
  tl.placements.forEach(pl => pl.counts.forEach(x => { cellMap[x.g] = { pl, c: x.c }; }));
  const sf = state.settings.showFives;
  const totalCounts = songLen();
  const end = displayEnd(music, tl.endG, totalCounts);
  let html = `<h2>Timeline</h2>
  <div class="legend">
    <span class="lg-h">Music:</span>
    <span>${miniCell('m-phrase', 'PC')}Phrase change</span>
    <span>${miniCell('m-small1', '1')}Small 1</span>
    ${sf ? `<span>${miniCell('m-five', '5')}5</span>` : ''}
    <span>${miniCell('up', '2')}Up beat (even); odd beats are down beats</span>
  </div>
  <div class="legend">
    <span class="lg-h">Pattern:</span>
    <span><u style="text-decoration:underline dotted 2px;text-underline-offset:3px">3</u> Potential Hit Points of Pattern</span>
    <span><span class="msample ext"><span class="pc">7</span><span class="xtag">ext</span></span>Extension count (beyond the pattern's length)</span>
    <span class="lg-rib"><span class="rsample">${ribbon('phrase')}</span>Hit on phrase change</span>
    <span class="lg-rib"><span class="rsample">${ribbon('small1')}</span>Hit on small 1</span>
    ${sf ? `<span class="lg-rib"><span class="rsample">${ribbon('five')}</span>Hit on 5</span>` : ''}
  </div>`;
  html += renderLeadIn(curSong().video);
  music.sections.forEach(sec => {
    if (sec.start >= end) return;
    html += `<div class="sec-h ${sec.virtual ? 'virtual' : ''}">${esc(sec.name)} <span class="muted">counts ${sec.start + 1}–${sec.start + sec.len}${sec.virtual ? ' · beyond song' : ''}</span></div>`;
    for (let r = 0; r < sec.len; r += 8) {
      const rowLen = Math.min(8, sec.len - r);
      html += `<div class="row"><div class="rlab"><b>8-ct ${r / 8 + 1}</b><span>${sec.start + r + 1}–${sec.start + r + rowLen}</span></div>`;
      for (let k = 0; k < 8; k++) {
        if (k >= rowLen) { html += `<div></div>`; continue; }
        const g = sec.start + r + k; const m = music.counts[g]; const cm = cellMap[g];
        const mt = m.target === 'five' ? (sf ? 'five' : null) : m.target;
        const cls = ['cell']; let style = ''; let inner = '';
        if (m.virtual) cls.push('virtual');
        const feel = beatFeel(m); cls.push(feel);
        if (mt) cls.push('m-' + mt);
        const mbl = m.target === 'phrase' ? 'PC' : m.beat;
        inner += `<span class="mb">${mbl}</span>`;
        let title = `Count ${g + 1} · ${m.name} · 8-ct ${m.eight} · beat ${m.beat} (${feel})${mt ? ' · ' + TARGET_LABEL[mt] : ''}`;
        if (cm) {
          const { pl, c } = cm; const p = pl.p;
          cls.push('pat');
          style = `--c:${p.color};--cbg:${hexA(p.color, .22)};--cb:${hexA(p.color, .45)}`;
          if (c === pl.first) cls.push('pstart');
          if (c > p.len) cls.push('ext');
          if (ui.sel && ui.sel !== pl.uid) cls.push('dim');
          inner += `<span class="pc ${c > p.len ? 'ext' : ''}">${c}</span>`;
          if (c > p.len) inner += `<span class="xtag">ext</span>`;
          if (c === pl.first) inner += `<span class="nm">${esc(p.name)}</span>`;
          if (pl.item.rg && c === pl.last) inner += `<span class="tag">R&amp;G</span>`;
          title += `\n${p.name} (#${pl.idx + 1}) count ${c}${c > p.len ? ' (extension)' : ''}`;
          if (p.hits.includes(c)) {
            const t = targetOf(m, sf);
            cls.push('hit');
            if (t) { cls.push('hit-' + t); inner += ribbon(t); title += ` → HIT ${TARGET_LABEL[t]}`; }
            else title += ' → potential hit point (no target here)';
          }
        }
        if (metro.playing && metro.curG === g) cls.push('now');
        if (ci.target === g) cls.push('ci-target');
        html += `<div class="${cls.join(' ')}" style="${style}" title="${esc(title)}" data-g="${g}" data-feel="${feel}" ${cm ? `data-a="it-sel" data-uid="${cm.pl.uid}"` : ''}>${inner}</div>`;
      }
      html += `</div>`;
    }
  });
  return html;
}

function renderHits(tl, music) {
  const sf = state.settings.showFives;
  const rows = [];
  tl.placements.forEach(pl => pl.hits.forEach(h => {
    const m = h.g != null ? music.counts[h.g] : null;
    const t = m ? targetOf(m, sf) : null;
    if (state.settings.onlyTargets && !t) return;
    rows.push(`<tr class="${t ? '' : 'miss'}">
      <td><span class="dot" style="--c:${pl.p.color}"></span>#${pl.idx + 1} ${esc(pl.p.name)}</td>
      <td>${h.c}</td>
      <td>${h.skipped ? '<span class="bdg skip">skipped (R&G)</span>' : 'count ' + (h.g + 1)}</td>
      <td>${m ? posText(m) : ''}</td>
      <td>${t ? `<span class="bdg ${t}">★ ${TARGET_LABEL[t]}</span>` : (h.skipped ? '' : '<span class="bdg none">–</span>')}</td>
    </tr>`);
  }));
  return `<h2>Hit points <span class="grow"></span><label class="chk small"><input type="checkbox" data-a="set-only" ${state.settings.onlyTargets ? 'checked' : ''}> only show hits on targets</label></h2>
    ${rows.length ? `<table class="hits"><thead><tr><th>Pattern</th><th>Hit on</th><th>Song count</th><th>Position</th><th>Result</th></tr></thead><tbody>${rows.join('')}</tbody></table>` : '<div class="muted small">No hit points yet.</div>'}`;
}

function renderTransport(tl) {
  const s = state.settings; const song = curSong(); const bpm = song.bpm;
  const videoMode = hasVideo(song);
  const playing = videoMode ? yt.playing : metro.playing;
  const selPl = ui.sel ? tl.placements.find(p => p.uid === ui.sel) : null;
  // The bar can be hidden by hand to give the timeline more room. A small handle takes its
  // place so it can always be brought back.
  if (s.transportHidden) {
    return `<button class="transport-show ${playing ? 'is-playing' : ''}" data-a="m-transport" title="Show the player bar" aria-label="Show the player bar" aria-expanded="false"><span class="ts-ico" aria-hidden="true">▴</span> Player${playing ? ' · playing' : ''}</button>`;
  }
  const countInBtn = videoMode ? '' : `<button class="countin ${countInActive() ? 'on' : ''}" data-a="m-count" title="Count-in (C): tap 5, 6, 7, 8, 1 on the beat. The taps set the tempo and playback starts on the 1${selPl ? ` of pattern #${selPl.idx + 1}'s 8-count` : ''}. Pause over 2 s = start over, Esc = cancel." aria-label="Count-in"><span class="ci-lbl">Count-in</span>${COUNT_IN_TAPS.map((n, i) => `<span data-i="${i}" class="${i < ci.taps.length - 1 ? 'done' : i === ci.taps.length - 1 ? 'cur' : ''}">${n}</span>`).join('')}</button>`;
  const tempoGroup = videoMode
    ? `<div class="tgroup video-tempo" title="Tempo from the YouTube video calibration"><span class="small muted">Video tempo</span><b>${videoCalibrated(song.video) ? (60 / song.video.beat).toFixed(2) + ' BPM' : '—'}</b></div>`
    : `<div class="tgroup" title="This song's tempo">
      <button class="sm" data-a="m-bpm-step" data-v="-1" title="-1 BPM" aria-label="Decrease tempo by 1 BPM">−</button>
      <input type="range" id="mBpmRange" min="40" max="220" value="${bpm}" data-a="m-bpm-range" aria-label="Tempo">
      <button class="sm" data-a="m-bpm-step" data-v="1" title="+1 BPM" aria-label="Increase tempo by 1 BPM">+</button>
      <input type="number" id="mBpmNum" min="40" max="220" value="${bpm}" data-a="m-bpm" aria-label="BPM"><span class="lbl-bpm small muted">BPM</span>
      <button class="sm" data-a="m-tap" title="Tap the beat to set this song's tempo">Tap</button>
    </div>`;
  const clickOptions = videoMode ? '' : `
      <label class="chk small" title="Extra click sound on every pattern hit point"><input type="checkbox" data-a="m-hit" ${s.hitSound ? 'checked' : ''}>Hit sound</label>
      <label class="chk small" title="Slightly higher click on 5s"><input type="checkbox" data-a="m-five" ${s.accentFives ? 'checked' : ''}>Accent 5s</label>
      <label class="chk small" title="Volume">🔊<input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-a="m-vol" style="width:80px" aria-label="Volume"></label>`;
  return `<div class="transport ${playing ? 'is-playing' : ''}">
    <button class="play ${playing ? 'on' : ''}" data-a="m-play" title="Play / stop (Space)" aria-label="Play or stop">${playing ? '■ Stop' : (selPl ? `▶ Play from #${selPl.idx + 1}` : '▶ Play')}</button>
    ${countInBtn}
    ${tempoGroup}
    <button class="sm opt-toggle ${ui.opts ? 'on' : ''}" data-a="m-opts" title="Metronome options" aria-label="Metronome options" aria-expanded="${ui.opts ? 'true' : 'false'}">⚙${ui.opts ? '▴' : '▾'}</button>
    <div class="tgroup opts ${ui.opts ? 'open' : ''}">
      <label class="chk small"><input type="checkbox" data-a="m-loop" ${s.loop ? 'checked' : ''}>Loop</label>
      <label class="chk small"><input type="checkbox" data-a="m-follow" ${s.follow ? 'checked' : ''}>Follow</label>${clickOptions}
    </div>
    <div class="mpos" id="mPos"></div>
    ${playing ? '<span class="small muted seekhint">Click a beat to jump</span>' : ''}
    <button class="sm transport-hide" data-a="m-transport" title="Hide the player bar" aria-label="Hide the player bar" aria-expanded="true"><span class="hide-lbl">Hide </span>▾</button>
  </div>`;
}
