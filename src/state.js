'use strict';

const APP_VERSION_RAW = '__APP_VERSION__';
const APP_VERSION = APP_VERSION_RAW.startsWith('__') ? 'dev' : APP_VERSION_RAW;
const CHANGELOG_URL = 'https://github.com/michaelkebe/wcs-musicality-planner/blob/master/CHANGELOG.md';
const STORAGE_KEY = 'wcs-musicality-planner:state:v1';

const TARGET_LABEL = { phrase: 'Phrase change', small1: 'Small 1', five: '5' };
// Text on the corner ribbon of a grid cell when a potential hit point lands on that target.
const RIBBON = { phrase: 'PC', small1: '1', five: '5' };
// Tiny legend cell that looks like a real timeline cell (marker line on top + beat label).
const miniCell = (cls, label = '') => `<span class="msample ${cls}"><span class="mb">${label}</span></span>`;
const ribbon = (t, extra = '') => `<span class="ribbon r-${t}${extra}">${RIBBON[t]}</span>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
/* Narrow layouts (phones and tablets) collapse to one column and switch between the
   library and the main panels with the `.mnav` tab bar. */
const NARROW_MQ = '(max-width:900px)';
const isNarrow = () => !!(window.matchMedia && window.matchMedia(NARROW_MQ).matches);

/* Persistence: localStorage when available (e.g. on GitHub Pages).
   Older offline copies made with the former "Save app + data" button carry their own
   embedded data, which still wins so those files keep their content. */
const storage = (() => {
  // Only test reading. A write test also fails when storage is full, and treating that as
  // "no storage" would hide the user's saved work behind the defaults.
  try { window.localStorage.getItem(STORAGE_KEY); return window.localStorage; }
  catch (e) { return null; }
})();
// failed: the last save didn't go through. unreadable: saved data that couldn't be read and has
// no backup copy yet; while it is set, persist() must not overwrite the original.
const saving = { failed: false, unreadable: null };
function backupPending() {
  if (saving.unreadable === null) return;
  backupUnreadable(storage, STORAGE_KEY, saving.unreadable, Date.now());
  saving.unreadable = null;
}
function persist() {
  if (!storage) return;
  const was = saving.failed;
  try {
    backupPending();
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    saving.failed = false;
  } catch (e) { saving.failed = true; }
  if (saving.failed !== was) updateNotices(); // some callers persist without a render()
}
function loadInitial() {
  try {
    const raw = document.getElementById('embedded-data').textContent.trim();
    if (raw && raw !== 'null') { const d = JSON.parse(raw); if (validState(d)) return normalize(d); }
  } catch (e) {}
  if (storage) {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const d = readSaved(raw);
      if (d) return d;
      saving.unreadable = raw;
      try { backupPending(); } catch (e) {} // storage full: persist() tries again
    }
  }
  return defaultState();
}
// Text of the oldest unreadable save that the user hasn't discarded yet, or null.
function unreadableData() {
  if (!storage) return null;
  const keys = unreadableBackups(storage, STORAGE_KEY);
  return keys.length ? storage.getItem(keys[0]) : saving.unreadable;
}
function discardUnreadable() {
  const keys = unreadableBackups(storage, STORAGE_KEY);
  if (keys.length) storage.removeItem(keys[0]);
  else saving.unreadable = null;
  persist(); // replaces the unreadable original, or the notice would be back after a reload
}
let state = loadInitial();
let ui = { tab: isNarrow() ? 'timeline' : 'patterns', opts: false, menu: false, sel: null, dragUid: null, dirty: false, delChoreoArm: false, delSongArm: false, resetArm: false, choreoClearArm: false, fillArm: false, report: null, videoDraft: null, videoErr: '', videoRemoveArm: false, discardArm: false };
// What must not carry over when another song / choreography becomes the current one.
function resetSongUi() { ui.songRenaming = false; ui.videoDraft = null; ui.videoErr = ''; ui.videoRemoveArm = false; }
function resetChoreoUi() { ui.sel = null; ui.choreoRenaming = false; }
/* Buttons that need a second click: data-a -> the `ui` flag that arms it and its label while not armed. */
const ARM = {
  'song-del': { flag: 'delSongArm', idle: '✕' },
  'choreo-del': { flag: 'delChoreoArm', idle: '✕' },
  'choreo-clear': { flag: 'choreoClearArm', idle: 'Clear' },
  'choreo-fill': { flag: 'fillArm', idle: 'Fill for phrases' },
  'yt-remove': { flag: 'videoRemoveArm', idle: 'Remove' },
  'reset': { flag: 'resetArm', idle: 'Reset' }
};
const patMap = () => Object.fromEntries(state.patterns.map(p => [p.id, p]));
const curChoreo = () => state.choreographies.find(c => c.id === state.currentChoreo);
const curSong = () => state.songs.find(s => s.id === state.currentSong) || state.songs[0];
const songLen = () => curSong().sections.reduce((a, s) => a + s.len, 0);
const hasVideo = song => !!(song && song.video && song.video.id);
const videoCalibrated = v => !!(v && Number.isFinite(v.anchor) && Number.isFinite(v.beat));
function changed() { ui.dirty = true; persist(); render(); }
