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
  try { const k = '__wcs_probe__'; window.localStorage.setItem(k, '1'); window.localStorage.removeItem(k); return window.localStorage; }
  catch (e) { return null; }
})();
function persist() {
  if (!storage) return;
  try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}
function loadInitial() {
  try {
    const raw = document.getElementById('embedded-data').textContent.trim();
    if (raw && raw !== 'null') { const d = JSON.parse(raw); if (validState(d)) return normalize(d); }
  } catch (e) {}
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) { const d = JSON.parse(raw); if (validState(d)) return normalize(d); }
    } catch (e) {}
  }
  return defaultState();
}
let state = loadInitial();
let ui = { tab: isNarrow() ? 'timeline' : 'patterns', opts: false, menu: false, sel: null, dragUid: null, dirty: false, delChoreoArm: false, delSongArm: false, resetArm: false, choreoClearArm: false, fillArm: false, report: null, videoDraft: null, videoErr: '', videoRemoveArm: false };
const patMap = () => Object.fromEntries(state.patterns.map(p => [p.id, p]));
const curChoreo = () => state.choreographies.find(c => c.id === state.currentChoreo);
const curSong = () => state.songs.find(s => s.id === state.currentSong) || state.songs[0];
const songLen = () => curSong().sections.reduce((a, s) => a + s.len, 0);
const hasVideo = song => !!(song && song.video && song.video.id);
const videoCalibrated = v => !!(v && Number.isFinite(v.anchor) && Number.isFinite(v.beat));
function changed() { ui.dirty = true; persist(); render(); }
