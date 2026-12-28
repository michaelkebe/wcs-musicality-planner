'use strict';

/* ---------- EVENTS ---------- */
function findItem(u) { const c = curChoreo(); const i = c.items.findIndex(x => x.uid === u); return [c, i]; }

// Disarms every armed button except `keep` (a data-a). It changes the labels in place: a render()
// here would discard text that is being typed, e.g. in a rename field.
function disarm(keep) {
  const idle = (a, label) => document.querySelectorAll(`[data-a="${a}"]`).forEach(b => { b.textContent = label; b.classList.remove('armed'); });
  for (const [a, { flag, idle: label }] of Object.entries(ARM)) {
    if (a !== keep && ui[flag]) { ui[flag] = false; idle(a, label); }
  }
  if (keep !== 'e-del' && edit && edit.delArm) { edit.delArm = false; idle('e-del', 'Delete'); }
  if (keep !== 'unreadable-discard' && ui.discardArm) { ui.discardArm = false; updateNotices(); }
}

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]');
  disarm(el ? el.dataset.a : null);
  // Clicks on beats while playing (or right after a seek) only seek; they don't select patterns.
  const cellAtClick = ev.target.closest('.cell[data-g]');
  if (cellAtClick) {
    // Pointer presses on cells are handled on pointerdown (seek while playing, select
    // pattern when stopped); swallow the click that follows them.
    if (performance.now() - lastCellPress < 800) { lastCellPress = 0; return; }
    const canSync = hasVideo(curSong()) ? videoCalibrated(curSong().video) : true;
    if (playbackActive() && canSync) return;
    // Stopped video-backed song with a calibration: seek the paused video to that beat.
    if (hasVideo(curSong()) && !yt.playing && videoCalibrated(curSong().video)) ytSeekG(+cellAtClick.dataset.g);
  }
  if (ui.menu && !ev.target.closest('.menuwrap')) { ui.menu = false; render(); }
  if (!el) return;
  const a = el.dataset.a; const choreo = curChoreo();
  switch (a) {
    case 'tab': {
      const was = ui.tab; ui.tab = el.dataset.v;
      render();
      // On phones, land with the sticky .mnav (the Views line) at the top of the viewport
      // instead of jumping to the very top and showing the whole header again.
      if (was !== ui.tab && isNarrow()) {
        const nav = document.querySelector('.mnav');
        if (nav) window.scrollTo(0, window.scrollY + nav.getBoundingClientRect().top);
      }
      break; }
    case 'add': choreo.items.push({ uid: uid(), pid: el.dataset.id, rg: false, ext: 0 }); changed(); break;
    case 'pat-new': openPatternEditor(null); break;
    case 'pat-dup': {
      const i = state.patterns.findIndex(x => x.id === el.dataset.id);
      if (i < 0) break;
      const n = JSON.parse(JSON.stringify(state.patterns[i]));
      n.id = uid(); n.name = n.name + ' (copy)';
      state.patterns.splice(i + 1, 0, n);
      changed(); break; }
    case 'pat-edit': openPatternEditor(el.dataset.id); break;
    case 'pat-exp': {
      const p = state.patterns.find(x => x.id === el.dataset.id);
      if (p) exportPayload('Export pattern', `wcs-pattern-${slug(p.name)}.json`, patternBundle(p));
      break; }
    case 'pat-lib-exp': exportPayload('Export pattern library', 'wcs-patterns.json', patternLibraryBundle()); break;
    case 'it-sel': { const u = el.dataset.uid; ui.sel = ui.sel === u ? null : u; render(); break; }
    case 'it-left': case 'it-right': {
      const [q, i] = findItem(el.dataset.uid);
      const j = a === 'it-left' ? i - 1 : i + 1;
      if (j < 0 || j >= q.items.length) break;
      [q.items[i], q.items[j]] = [q.items[j], q.items[i]];
      changed(); break; }
    case 'm-opts': ui.opts = !ui.opts; render(); break;
    case 'theme': setTheme(el.dataset.v); break;
    case 'm-transport': state.settings.transportHidden = !state.settings.transportHidden; changed(); break;
    case 'it-rg': { const [q, i] = findItem(el.dataset.uid); q.items[i].rg = !q.items[i].rg; changed(); break; }
    case 'it-ext': { const [q, i] = findItem(el.dataset.uid); const it = q.items[i]; it.ext = it.ext >= 8 ? 0 : it.ext + 2; changed(); break; }
    case 'it-dup': { const [q, i] = findItem(el.dataset.uid); q.items.splice(i + 1, 0, Object.assign({}, q.items[i], { uid: uid() })); changed(); break; }
    case 'it-del': { const [q, i] = findItem(el.dataset.uid); q.items.splice(i, 1); if (ui.sel === el.dataset.uid) ui.sel = null; changed(); break; }
    case 'choreo-fill': {
      if (!ui.fillArm) { ui.fillArm = true; render(); break; }
      ui.fillArm = false;
      const plan = planChoreography(state.patterns, curSong().sections, choreo.start);
      if (!plan.items.length) { toast(state.patterns.length ? 'The choreography starts after the end of the song' : 'Add patterns to the library first'); render(); break; }
      choreo.items = plan.items.map(it => ({ uid: uid(), pid: it.pid, rg: it.rg, ext: it.ext }));
      ui.sel = null; if (isNarrow()) ui.tab = 'timeline'; changed();
      toast(plan.phrasesTotal
        ? `Filled: ${plan.phrasesHit}/${plan.phrasesTotal} phrase changes, ${plan.small1sHit}/${plan.small1sTotal} small 1s`
        : 'Choreography filled');
      break; }
    case 'choreo-exp': exportPayload('Export choreography', `wcs-choreography-${slug(choreo.name)}.json`, choreographyBundle(choreo)); break;
    case 'choreo-clear':
      if (!ui.choreoClearArm) { ui.choreoClearArm = true; render(); break; }
      ui.choreoClearArm = false; choreo.items = []; ui.sel = null; changed(); toast('Choreography cleared'); break;
    case 'choreo-new': { stopAllPlayback(); const n = { id: uid(), name: 'Choreography ' + (state.choreographies.length + 1), start: 1, items: [] }; state.choreographies.push(n); state.currentChoreo = n.id; ui.sel = null; ui.choreoRenaming = false; changed(); break; }
    case 'choreo-dup': { stopAllPlayback(); const n = JSON.parse(JSON.stringify(choreo)); n.id = uid(); n.name = choreo.name + ' (copy)'; n.items.forEach(it => it.uid = uid()); state.choreographies.push(n); state.currentChoreo = n.id; ui.sel = null; ui.choreoRenaming = false; changed(); break; }
    case 'choreo-ren': if (isNarrow()) ui.tab = 'timeline'; ui.choreoRenaming = true; render(); setTimeout(() => { const i = document.getElementById('choreoRenameInp'); if (i) { i.focus(); i.select(); } }, 0); break;
    case 'choreo-ren-ok': { const i = document.getElementById('choreoRenameInp'); if (i && i.value.trim()) choreo.name = i.value.trim(); ui.choreoRenaming = false; changed(); break; }
    case 'choreo-del':
      if (!ui.delChoreoArm) { ui.delChoreoArm = true; render(); break; }
      ui.delChoreoArm = false; stopAllPlayback();
      if (state.choreographies.length <= 1) { choreo.items = []; choreo.name = 'Choreography 1'; choreo.start = 1; }
      else { state.choreographies = state.choreographies.filter(x => x.id !== choreo.id); state.currentChoreo = state.choreographies[0].id; }
      ui.sel = null; ui.choreoRenaming = false; changed(); break;
    case 'sec-add': curSong().sections.push({ len: 32 }); changed(); break;
    case 'sec-del': { const secs = curSong().sections; if (secs.length > 1) { secs.splice(+el.dataset.i, 1); changed(); } break; }
    case 'sec-up': case 'sec-down': {
      const i = +el.dataset.i, j = a === 'sec-up' ? i - 1 : i + 1;
      const secs = curSong().sections;
      if (j < 0 || j >= secs.length) break; [secs[i], secs[j]] = [secs[j], secs[i]]; changed(); break; }
    case 'sec-preset': {
      const v = el.dataset.v; const ph = () => ({ len: 32 });
      curSong().sections = v === '4' ? [ph(), ph(), ph(), ph()] : Array.from({ length: 8 }, ph);
      changed(); break; }
    case 'song-new': { stopAllPlayback(); const song = { id: uid(), name: 'Song ' + (state.songs.length + 1), bpm: curSong().bpm, sections: [1, 2, 3, 4].map(() => ({ len: 32 })) }; state.songs.push(song); state.currentSong = song.id; ui.songRenaming = false; ui.videoDraft = null; ui.videoErr = ''; ui.videoRemoveArm = false; changed(); break; }
    case 'song-dup': {
      stopAllPlayback();
      const song = JSON.parse(JSON.stringify(curSong()));
      song.id = uid(); song.name = curSong().name + ' (copy)';
      state.songs.push(song); state.currentSong = song.id; ui.songRenaming = false; ui.videoDraft = null; ui.videoErr = ''; ui.videoRemoveArm = false; changed(); break; }
    case 'song-ren': ui.tab = 'song'; ui.songRenaming = true; render(); setTimeout(() => { const i = document.getElementById('songRenameInp'); if (i) { i.focus(); i.select(); } }, 0); break;
    case 'song-ren-ok': { const i = document.getElementById('songRenameInp'); if (i && i.value.trim()) curSong().name = i.value.trim(); ui.songRenaming = false; changed(); break; }
    case 'song-ren-cancel': ui.songRenaming = false; render(); break;
    case 'song-del':
      if (!ui.delSongArm) { ui.delSongArm = true; render(); break; }
      ui.delSongArm = false; stopAllPlayback();
      if (state.songs.length <= 1) { const song = curSong(); song.name = 'Song 1'; song.sections = [{ len: 32 }]; delete song.video; }
      else { state.songs = state.songs.filter(x => x.id !== state.currentSong); state.currentSong = state.songs[0].id; }
      ui.songRenaming = false; ui.videoDraft = null; ui.videoErr = ''; ui.videoRemoveArm = false; changed(); break;
    case 'song-exp': exportPayload('Export song structure', `wcs-song-${slug(curSong().name)}.json`, songBundle(curSong())); break;
    case 'reset':
      if (!ui.resetArm) { ui.resetArm = true; render(); break; }
      ui.resetArm = false; ui.menu = false; stopAllPlayback(); state = defaultState(); ui.sel = null; ui.songRenaming = false; ui.choreoRenaming = false; ui.videoDraft = null; ui.videoErr = ''; ui.videoRemoveArm = false; changed(); toast('Reset to defaults'); break;
    case 'yt-load':
      ytLoadUrl(document.getElementById('ytUrl') ? document.getElementById('ytUrl').value : (ui.videoDraft ? ui.videoDraft.value : ''));
      break;
    case 'yt-remove':
      if (!ui.videoRemoveArm) { ui.videoRemoveArm = true; render(); break; }
      ui.videoRemoveArm = false;
      stopAllPlayback();
      delete curSong().video;
      ui.videoDraft = null; ui.videoErr = '';
      changed(); toast('Video removed · using metronome');
      break;
    case 'yt-tap':
      if (ev.detail > 0 && performance.now() - lastPress < 1500) break;
      ytTapBeat(); break;
    case 'yt-anchor': ytSetFirstOne(); break;
    case 'yt-nudge-beat': ytNudgeBeat(+el.dataset.v); break;
    case 'yt-nudge-len': ytNudgeLen(+el.dataset.v); break;
    case 'm-play': case 'm-tap': case 'm-count':
      // Pointer presses are handled on pointerdown (see PRESS_ACTIONS). Only keyboard
      // activation (Enter/Space on the focused button, ev.detail === 0) gets here.
      unlockAudio();
      if (ev.detail > 0 && performance.now() - lastPress < 1500) break;
      if (a === 'm-play') togglePlayback(); else if (a === 'm-count') metroCountIn(); else tapTempo();
      break;
    case 'm-bpm-step': setBpm(curSong().bpm + (+el.dataset.v)); break;
    case 'menu': ui.menu = !ui.menu; render(); break;
    case 'import': ui.menu = false; render(); openImport(); break;
    case 'unreadable-download': {
      const ok = downloadFile('wcs-musicality-unreadable.txt', unreadableData() || '', 'text/plain');
      toast(ok ? 'Downloaded wcs-musicality-unreadable.txt' : 'Download blocked');
      break; }
    case 'unreadable-discard':
      if (!ui.discardArm) { ui.discardArm = true; updateNotices(); break; }
      ui.discardArm = false; discardUnreadable(); updateNotices(); break;
    case 'export': ui.menu = false; render(); openExport(); break;
    case 'report-bug': ui.menu = false; render(); openReport('bug'); break;
    case 'report-feature': openReport('feature'); break;
    case 'rep-type':
      syncReportFields();
      switchReportType(ui.report, el.dataset.v);
      if (ui.report) { ui.report.titleError = false; ui.report.notice = ''; }
      renderReport();
      break;
    case 'rep-copy': {
      syncReportFields();
      const rep = currentReport();
      copyToClipboard(rep.copyText).then(ok => {
        const b = document.querySelector('[data-a="rep-copy"]');
        if (ok && b) { b.textContent = 'Copied ✓'; setTimeout(() => { const b2 = document.querySelector('[data-a="rep-copy"]'); if (b2) b2.textContent = 'Copy report'; }, 2000); }
        else if (ui.report) { ui.report.notice = 'Copying failed in this browser. Open the issue on GitHub and paste your text into the fields.'; renderReport(); }
      });
      break; }
    case 'rep-open': {
      syncReportFields();
      const r = ui.report;
      if (!r.title.trim()) { r.titleError = true; r.notice = ''; renderReport(); break; }
      r.titleError = false; r.notice = '';
      const rep = currentReport();
      if (rep.tooLong) {
        copyToClipboard(rep.copyText).then(ok => {
          if (!ui.report) return;
          ui.report.notice = ok
            ? 'The report is too long to pre-fill a link, so it was copied to the clipboard. Paste it into a new issue on GitHub.'
            : 'The report is too long to pre-fill a link and copying failed. Use Copy report and paste it into a new issue on GitHub.';
          renderReport();
        });
        break;
      }
      const link = document.createElement('a');
      link.href = rep.url; link.target = '_blank'; link.rel = 'noopener';
      document.body.appendChild(link); link.click(); link.remove();
      ui.report = null;
      closeModal();
      break; }
    case 'dl-json': {
      const exp = ui.exp || { filename: 'wcs-musicality.json', json: exportJSON(), full: true };
      if (downloadFile(exp.filename, exp.json, 'application/json')) {
        if (exp.full) ui.dirty = false;
        closeModal(); render(); toast('Downloaded ' + exp.filename);
      } else toast('Download blocked. Copy the text instead');
      break; }
    case 'copy-exp': { const t = document.getElementById('expTxt'); t.select(); try { navigator.clipboard.writeText(t.value).then(() => toast('Copied'), () => { document.execCommand('copy'); toast('Copied'); }); } catch (e) { document.execCommand('copy'); toast('Copied'); } break; }
    case 'do-import': doImport(); break;
    case 'm-close': syncReportFields(); closeModal(); break;
    case 'ov': if (ev.target === el) { syncReportFields(); closeModal(); } break;
    case 'e-len': syncEditFields(); edit.len = +el.dataset.v; edit.hits = edit.hits.filter(h => h <= edit.len); renderEditor(); break;
    case 'e-hit': { syncEditFields(); const v = +el.dataset.v; edit.hits = edit.hits.includes(v) ? edit.hits.filter(h => h !== v) : edit.hits.concat(v).sort((a, b) => a - b); renderEditor(); break; }
    case 'e-col': syncEditFields(); edit.color = el.dataset.v; renderEditor(); break;
    case 'e-del':
      if (!edit.delArm) { syncEditFields(); edit.delArm = true; renderEditor(); break; }
      state.patterns = state.patterns.filter(p => p.id !== edit.id);
      state.choreographies.forEach(c => c.items = c.items.filter(it => it.pid !== edit.id));
      if (!choreo.items.some(it => it.uid === ui.sel)) ui.sel = null;
      closeModal(); changed(); break;
    case 'e-save': {
      syncEditFields();
      if (!edit.name.trim()) { toast('Please enter a name'); break; }
      const obj = { id: edit.id || uid(), name: edit.name.trim(), len: edit.len, hits: edit.hits.slice().sort((a, b) => a - b), color: edit.color, note: edit.note.trim() };
      if (edit.id) { const i = state.patterns.findIndex(p => p.id === edit.id); state.patterns[i] = obj; } else state.patterns.push(obj);
      closeModal(); changed(); break; }
  }
});

/* Pressing the mouse on a button first takes the focus from a text field, which fires its 'change'.
   A render() at that moment would replace the button under the pointer and swallow the click, so
   it waits until the press is over. */
let pressing = false, renderDue = false;
function endPress() { pressing = false; if (renderDue) { renderDue = false; render(); } }
document.addEventListener('mousedown', ev => { if (ev.button === 0) pressing = true; }, true);
document.addEventListener('mouseup', () => setTimeout(endPress, 0)); // for a press that is not a click
document.addEventListener('dragend', endPress);
window.addEventListener('click', endPress); // on window: after the click handler above
function fieldChanged() {
  if (!pressing) { changed(); return; }
  ui.dirty = true; persist(); renderDue = true;
}

// Takes over what is being typed; needed before an action on pointerdown, which comes before the blur.
function commitTyping() {
  const el = document.activeElement;
  if (el && el.tagName === 'INPUT' && el.closest('#app')) el.blur();
}
document.addEventListener('focusout', ev => {
  // The browser fires no 'change' for a value that render() carried over.
  if (!rendering && typing && ev.target === typing && typing.dataset.a) typing.dispatchEvent(new Event('change', { bubbles: true }));
});

document.addEventListener('change', ev => {
  if (rendering) return;
  const el = ev.target;
  if (el === typing && el.dataset.a) typing = null;
  disarm(); // e.g. another song picked with the keyboard: Delete must not stay armed for it
  if (el.id === 'songSel') {
    stopAllPlayback();
    state.currentSong = el.value; ui.sel = null; ui.songRenaming = false;
    ui.videoDraft = null; ui.videoErr = ''; ui.videoRemoveArm = false;
    changed(); return;
  }
  if (el.id === 'choreoSel') {
    stopAllPlayback();
    state.currentChoreo = el.value; ui.sel = null; ui.choreoRenaming = false;
    changed(); return;
  }
  const a = el.dataset.a; if (!a) return;
  if (a === 'choreo-start') { curChoreo().start = clampInt(el.value, 1, 512, 1); fieldChanged(); }
  else if (a === 'sec-len') { curSong().sections[+el.dataset.i].len = clampInt(el.value, 1, 128, 8); fieldChanged(); }
  else if (a === 'sec-name') {
    const s = curSong().sections[+el.dataset.i]; if (!s) return;
    const name = el.value.trim().slice(0, 64);
    if (name) s.name = name; else delete s.name;
    fieldChanged();
  }
  else if (a === 'set-fives') { state.settings.showFives = el.checked; changed(); }
  else if (a === 'set-only') { state.settings.onlyTargets = el.checked; changed(); }
  else if (a === 'm-bpm') { setBpm(el.value); }
  else if (a === 'm-vol') { state.settings.volume = +el.value; persist(); }
  else if (a === 'm-loop') { state.settings.loop = el.checked; changed(); }
  else if (a === 'm-follow') { state.settings.follow = el.checked; changed(); }
  else if (a === 'm-hit') { state.settings.hitSound = el.checked; changed(); }
  else if (a === 'm-five') { state.settings.accentFives = el.checked; changed(); }
});
/* Play, Tap and the beat cells react on press (pointerdown), not on release, so starting,
   tapping and selecting a pattern happen right when the button/finger goes down. */
const PRESS_ACTIONS = { 'm-play': () => togglePlayback(), 'm-count': () => metroCountIn(), 'm-tap': () => tapTempo(), 'yt-tap': () => ytTapBeat() };
let lastPress = 0, lastCellPress = 0;
document.addEventListener('pointerdown', ev => {
  if (ev.button !== 0) return;
  const cell = ev.target.closest && ev.target.closest('.cell[data-g]');
  if (cell) {
    const g = +cell.dataset.g;
    commitTyping();
    const videoMode = hasVideo(curSong());
    const canSync = !videoMode || videoCalibrated(curSong().video);
    ev.preventDefault(); lastCellPress = performance.now();
    disarm(); // the render below can swallow the click that would do it
    // While playing, pressing a beat jumps playback there and does not select a pattern.
    if (playbackActive() && canSync) {
      if (videoMode) ytSeekG(g); else metroSeek(g);
      return;
    }
    // Stopped: seek the paused video (when calibrated) and select/deselect the pattern.
    if (videoMode && canSync) ytSeekG(g);
    let dirty = false;
    if (cell.dataset.a === 'it-sel') { const u = cell.dataset.uid; ui.sel = ui.sel === u ? null : u; dirty = true; }
    if (ui.menu) { ui.menu = false; dirty = true; }
    if (dirty) render();
    return;
  }
  const el = ev.target.closest && ev.target.closest('[data-a]');
  if (!el || !PRESS_ACTIONS[el.dataset.a]) return;
  lastPress = performance.now();
  commitTyping();
  PRESS_ACTIONS[el.dataset.a]();
});
// Touch browsers only unlock audio on release, so resume the context there too.
document.addEventListener('pointerup', unlockAudio);
document.addEventListener('touchend', unlockAudio, { passive: true });

document.addEventListener('input', ev => {
  const el = ev.target; const a = el.dataset && el.dataset.a;
  if (el.matches('#app input[type="text"], #app input[type="number"]')) typing = el;
  if (el.id === 'repTitle' && ui.report && ui.report.titleError) {
    ui.report.titleError = false; ui.report.title = el.value;
    const er = document.getElementById('repTitleErr'); if (er) er.remove();
  }
  if (a === 'm-vol') { state.settings.volume = +el.value; if (metro.master) metro.master.gain.value = state.settings.volume; }
  else if (a === 'm-bpm-range') { curSong().bpm = clampBpm(el.value); showBpm(); }
  else if (a === 'yt-url') { ui.videoDraft = { songId: curSong().id, value: el.value }; ui.videoErr = ''; }
});
document.addEventListener('change', ev => { if (ev.target.dataset && ev.target.dataset.a === 'm-bpm-range') { setBpm(ev.target.value); } });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && ev.target.id === 'songRenameInp') { ui.songRenaming = false; render(); return; }
  if (ev.key === 'Escape') {
    if (ui.menu) { ui.menu = false; render(); }
    syncReportFields(); closeModal(); if (countInActive()) resetCountIn(false);
  }
  const modalOpen = !!document.querySelector('#modal-root .ov');
  const inField = ev.target.closest('input, textarea, select, [contenteditable]');
  if ((ev.code === 'Space' || ev.key === ' ') && !ev.target.closest('input, textarea, select, button, [contenteditable]') && !modalOpen) {
    ev.preventDefault(); if (!ev.repeat) togglePlayback();
  }
  if ((ev.key === 'c' || ev.key === 'C') && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.repeat &&
      !inField && !modalOpen && !hasVideo(curSong())) {
    ev.preventDefault(); metroCountIn();
  }
  if (ev.key === 'Enter' && ev.target.id === 'ytUrl') { ev.preventDefault(); ytLoadUrl(ev.target.value); return; }
  if ((ev.key === 't' || ev.key === 'T') && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.repeat &&
      !inField && !modalOpen && hasVideo(curSong())) {
    ev.preventDefault(); ytTapBeat(); return;
  }
  if (ev.key === '1' && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.repeat &&
      !inField && !modalOpen && hasVideo(curSong())) {
    ev.preventDefault(); ytSetFirstOne(); return;
  }
  if (ev.key === 'Enter' && ev.target.id === 'choreoRenameInp') document.querySelector('[data-a="choreo-ren-ok"]').click();
  if (ev.key === 'Enter' && ev.target.id === 'songRenameInp') document.querySelector('[data-a="song-ren-ok"]').click();
});

function bindDnD() {
  document.querySelectorAll('.chip[draggable]').forEach(ch => {
    ch.addEventListener('dragstart', e => { ui.dragUid = ch.dataset.uid; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', ch.dataset.uid); } catch (x) {} });
    ch.addEventListener('dragend', () => { ui.dragUid = null; }); // dropped nowhere: a later drop must not move this card
    ch.addEventListener('dragover', e => { e.preventDefault(); ch.classList.add('drag-over'); });
    ch.addEventListener('dragleave', () => ch.classList.remove('drag-over'));
    ch.addEventListener('drop', e => {
      e.preventDefault(); ch.classList.remove('drag-over');
      const from = ui.dragUid, to = ch.dataset.uid; if (!from || from === to) return;
      const s = curChoreo(); const fi = s.items.findIndex(x => x.uid === from); const [it] = s.items.splice(fi, 1);
      const ti = s.items.findIndex(x => x.uid === to); s.items.splice(ti, 0, it); ui.dragUid = null; changed();
    });
  });
  const strip = document.getElementById('strip');
  if (strip) {
    strip.addEventListener('dragover', e => e.preventDefault());
    strip.addEventListener('drop', e => {
      if (e.target !== strip || !ui.dragUid) return;
      const s = curChoreo(); const fi = s.items.findIndex(x => x.uid === ui.dragUid); const [it] = s.items.splice(fi, 1); s.items.push(it); ui.dragUid = null; changed();
    });
  }
}
window.addEventListener('resize', updateViewportMetrics);
// Crossing the narrow breakpoint changes the available destinations: 'timeline' only exists
// while the layout is collapsed. Re-render so the sidebar/tab bar follow.
const narrowMq = window.matchMedia ? window.matchMedia(NARROW_MQ) : null;
function onNarrowChange() {
  if (narrowMq && !narrowMq.matches && ui.tab === 'timeline') ui.tab = 'patterns';
  render();
  updateViewportMetrics();
}
if (narrowMq) {
  if (narrowMq.addEventListener) narrowMq.addEventListener('change', onNarrowChange);
  else if (narrowMq.addListener) narrowMq.addListener(onNarrowChange);
}
window.addEventListener('beforeunload', e => { if (ui.dirty && (!storage || saving.failed)) { e.preventDefault(); e.returnValue = ''; } });

render();
