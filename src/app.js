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
const PALETTE = ['#4f8cff','#ff7a59','#2bb673','#a463f2','#f5b700','#00a8a8','#e84393','#8d6e63','#c0392b','#16a085','#6c5ce7','#d35400','#546e7a','#7cb342'];
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
/* Narrow layouts (phones and tablets) collapse to one column and switch between the
   library and the main panels with the `.mnav` tab bar. */
const NARROW_MQ = '(max-width:900px)';
const isNarrow = () => !!(window.matchMedia && window.matchMedia(NARROW_MQ).matches);

/* Default pattern library. IDs are fixed so exported choreographies that use the
   defaults stay linked to them across devices and versions. */
const DEFAULT_PATTERNS = [
  { id: '1kb3p9v4', name: "Sugar Push", len: 6, hits: [5], color: '#4f8cff', note: "" },
  { id: '63pax6o3', name: "Sugar Tuck", len: 6, hits: [5], color: '#ff7a59', note: "" },
  { id: '4f3i809e', name: "Left Side Pass", len: 6, hits: [5], color: '#2bb673', note: "Hit into double resistance" },
  { id: 'm7qys7ut', name: "Underarm Turn", len: 6, hits: [3], color: '#f5b700', note: "" },
  { id: '5e3mq5l3', name: "Inside Turn", len: 6, hits: [5], color: '#00a8a8', note: "" },
  { id: 'rh3fmgyc', name: "Free Spin", len: 6, hits: [3], color: '#e84393', note: "" },
  { id: 'mf7zi2kc', name: "Whip", len: 8, hits: [5], color: '#8d6e63', note: "" },
  { id: 'dceus75s', name: "Reverse Whip", len: 8, hits: [5], color: '#16a085', note: "" },
  { id: 'tctwnx1h', name: "Underarm Turn (Cutoff)", len: 4, hits: [3], color: '#546e7a', note: "" },
  { id: 'u4pvbt8i', name: "Back to Back", len: 6, hits: [3], color: '#7cb342', note: "" },
  { id: '88agilm8', name: "Showgirl", len: 6, hits: [3], color: '#4f8cff', note: "" },
  { id: '34dnddc2', name: "Slingshot", len: 6, hits: [3], color: '#ff7a59', note: "" },
  { id: 'r7hx2k9p', name: "Roll in Roll out into Hip Catch", len: 10, hits: [5], color: '#a463f2', note: "" },
  { id: 'w9cps4m1', name: "Whip into Closed Position then Slide", len: 8, hits: [5], color: '#c0392b', note: "" },
  { id: 's5pt2h8u', name: "Sugar Push Throw Both Hands Up", len: 6, hits: [5], color: '#6c5ce7', note: "" },
  { id: 'bbw4sh7o', name: "Behind the Back Whip into Shadow Position", len: 6, hits: [5], color: '#d35400', note: "" },
  { id: 'rit3cr6c', name: "RRH Inside Turn into Carousel", len: 6, hits: [5], color: '#4f8cff', note: "" },
  { id: 'rsg2ll5h', name: "RRH Sugar Tuck, LLH 3-&-4-&-Hit", len: 6, hits: [5], color: '#2bb673', note: "" },
  { id: 'swh8ot3l', name: "RRH Scissor Whip into Outside Turn LLH Hit", len: 8, hits: [7], color: '#f5b700', note: "" }
];

/* Curated default data. Fixed IDs keep exports, resets and shared files linked to the
   same patterns, songs and choreography across devices and versions. */
const DEFAULT_SONGS = [
  { id: 'mnvpcn2j', name: '4 phrases', bpm: 100, sections: [1, 2, 3, 4].map(() => ({ len: 32 })) },
  { id: 'uu3tp81j', name: 'Devil in a Dress', bpm: 93, sections: [
    { len: 32 }, { len: 16 }, { len: 32 },
    { len: 16 }, { len: 14 }, { len: 2 },
    { len: 16 }, { len: 32 }, { len: 16 },
    { len: 16 }, { len: 2 }, { len: 16 },
    { len: 16 }, { len: 32 }, { len: 2 }
  ] }
];
const DEFAULT_CHOREOGRAPHIES = [
  { id: 'ynyib9gb', name: 'Classic 6-6-6-8', start: 1, items: [
    { uid: 'lxiwji0j', pid: '1kb3p9v4', rg: false, ext: 0 },
    { uid: '93br8e2j', pid: '4f3i809e', rg: false, ext: 0 },
    { uid: 't5m3uqhc', pid: 'm7qys7ut', rg: false, ext: 0 },
    { uid: '7cdkmnlq', pid: 'mf7zi2kc', rg: false, ext: 0 }
  ] }
];

function defaultState() {
  return JSON.parse(JSON.stringify({
    version: 4,
    patterns: DEFAULT_PATTERNS,
    settings: { showFives: false, onlyTargets: false, volume: 0, loop: true, follow: true, hitSound: false, accentFives: false, transportHidden: false },
    songs: DEFAULT_SONGS,
    currentSong: 'uu3tp81j',
    choreographies: DEFAULT_CHOREOGRAPHIES,
    currentChoreo: 'ynyib9gb'
  }));
}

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
    if (old && old !== id && !pidFix.has(old)) pidFix.set(old, id);
    const len = clampInt(p.len, 1, 64, 6);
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
  d.currentChoreo = rawCurrent;
  if (!d.choreographies.some(c => c.id === d.currentChoreo)) d.currentChoreo = d.choreographies[0].id;
  // A song structure is a named list of sections. Files from v1 store one flat `song` array.
  const rawSongs = Array.isArray(d.songs) ? d.songs
    : Array.isArray(d.song) ? [{ name: 'Song 1', sections: d.song }] : [];
  delete d.song;
  const usedSongIds = new Set();
  d.songs = rawSongs.filter(s => s && typeof s === 'object' && !Array.isArray(s)).map((s, i) => ({
    id: safeId(s.id, usedSongIds),
    name: s.name == null ? 'Song ' + (i + 1) : String(s.name),
    bpm: s.bpm == null ? legacyBpm : clampBpm(s.bpm),
    sections: cleanSections(s.sections)
  }));
  if (!d.songs.length) d.songs = [{ id: uid(), name: 'Song 1', bpm: legacyBpm, sections: [{ len: 32 }] }];
  if (!d.songs.some(s => s.id === d.currentSong)) d.currentSong = d.songs[0].id;
  d.version = 4;
  return d;
}

function clampBpm(v) { return Math.max(40, Math.min(220, Math.round(+v || 100))); }

let state = loadInitial();
let ui = { tab: isNarrow() ? 'timeline' : 'patterns', opts: false, menu: false, sel: null, dragUid: null, dirty: false, delChoreoArm: false, delSongArm: false, resetArm: false, choreoClearArm: false, fillArm: false, report: null };
const patMap = () => Object.fromEntries(state.patterns.map(p => [p.id, p]));
const curChoreo = () => state.choreographies.find(c => c.id === state.currentChoreo);
const curSong = () => state.songs.find(s => s.id === state.currentSong) || state.songs[0];
const songLen = () => curSong().sections.reduce((a, s) => a + s.len, 0);
function changed() { ui.dirty = true; persist(); render(); }

/* ---------- THEME ---------- */
// The theme choice is a per-device preference, deliberately kept out of `state`: it is never
// exported or imported, and it lives under its own key so the inline script in index.html can
// apply it before the first paint. "system" follows the OS preference (live, via CSS).
const THEME_KEY = 'wcs-musicality-planner:theme:v1';
const THEMES = ['system', 'light', 'dark'];
const THEME_LABEL = { system: 'System', light: 'Light', dark: 'Dark' };
const THEME_ICON = { system: '◐', light: '☀', dark: '☾' };
const THEME_BG = { light: '#f4f5f8', dark: '#12151c' };
const prefersDark = () => !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
function storedTheme() {
  try { const v = storage && storage.getItem(THEME_KEY); return THEMES.includes(v) ? v : 'system'; } catch (e) { return 'system'; }
}
let theme = storedTheme();
const themeIsDark = () => theme === 'dark' || (theme === 'system' && prefersDark());
function applyTheme() {
  document.documentElement.setAttribute('data-theme', theme);
  // The phone's browser/status bar cannot follow a manual choice through prefers-color-scheme,
  // so the meta tag is kept in step with what is actually on screen.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', themeIsDark() ? THEME_BG.dark : THEME_BG.light);
}
function setTheme(t) {
  if (!THEMES.includes(t)) return;
  theme = t;
  try { if (storage) storage.setItem(THEME_KEY, t); } catch (e) {}
  applyTheme();
  render();
}
// While the choice is "system", follow the OS live (the CSS does the colors; this keeps the bar in step).
const darkMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const onDarkChange = () => applyTheme();
if (darkMq) {
  if (darkMq.addEventListener) darkMq.addEventListener('change', onDarkChange);
  else if (darkMq.addListener) darkMq.addListener(onDarkChange);
}
applyTheme();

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
// would make Space press the button instead of toggling playback.
function focusSelector(el) {
  if (!el || el.tagName !== 'INPUT' || !el.dataset || !el.dataset.a) return null;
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
}
let renderedTab = null;
function render() {
  const choreo = curChoreo(); const pm = patMap();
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
  app.innerHTML = `
  <header>
    <h1><span class="h1-main">WCS <span>Musicality</span></span><span class="h1-tail"> Planner</span> <small class="ver" style="font-weight:400;font-size:11px;opacity:.6"><a href="${CHANGELOG_URL}" target="_blank" rel="noopener" title="View the changelog">${esc(APP_VERSION === 'dev' ? 'dev' : 'v' + APP_VERSION)}</a></small></h1>
    <span class="libgroup">
      <span class="lbl">Song</span>
      <select id="songSel" title="Song structure" aria-label="Song structure">${state.songs.map(s => `<option value="${esc(s.id)}" ${s.id === state.currentSong ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <button data-a="song-new" title="New song structure" aria-label="New song structure">＋</button>
      <button data-a="song-dup" title="Duplicate song structure" aria-label="Duplicate song structure">⧉</button>
      <button data-a="song-ren" title="Rename song structure" aria-label="Rename song structure">✎</button>
      <button data-a="song-del" title="Delete song structure" aria-label="Delete song structure" ${ui.delSongArm ? 'class="armed"' : ''}>${ui.delSongArm ? 'Delete?' : '✕'}</button>
    </span>
    <span class="libgroup">
      <span class="lbl">Choreography</span>
      <select id="choreoSel" title="Choreography" aria-label="Choreography">${state.choreographies.map(c => `<option value="${esc(c.id)}" ${c.id === state.currentChoreo ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <button data-a="choreo-new" title="New choreography" aria-label="New choreography">＋</button>
      <button data-a="choreo-dup" title="Duplicate choreography" aria-label="Duplicate choreography">⧉</button>
      <button data-a="choreo-ren" title="Rename choreography" aria-label="Rename choreography">✎</button>
      <button data-a="choreo-del" title="Delete choreography" aria-label="Delete choreography" ${ui.delChoreoArm ? 'class="armed"' : ''}>${ui.delChoreoArm ? 'Delete?' : '✕'}</button>
    </span>
    <span class="grow"></span>
    <span class="themebar" role="group" aria-label="Theme">${THEMES.map(t => `<button data-a="theme" data-v="${t}" class="${theme === t ? 'on' : ''}" title="${t === 'system' ? 'Follow the device theme' : THEME_LABEL[t] + ' theme'}" aria-label="${THEME_LABEL[t]} theme" aria-pressed="${theme === t}"><span class="t-ico" aria-hidden="true">${THEME_ICON[t]}</span><span class="t-lbl">${THEME_LABEL[t]}</span></button>`).join('')}</span>
    <span class="menuwrap">
      <button class="menubtn" data-a="menu" title="Menu" aria-label="Menu" aria-haspopup="true" aria-expanded="${ui.menu}">☰</button>
      ${ui.menu ? `<div class="menu" role="menu">
        <button role="menuitem" data-a="import">Import…</button>
        <button role="menuitem" data-a="export" title="Download everything as one JSON file">Export all${ui.dirty ? ' •' : ''}</button>
        <button role="menuitem" class="danger" data-a="reset" title="Restore the default patterns, songs and choreographies">${ui.resetArm ? 'Click again to reset' : 'Reset'}</button>
        <button role="menuitem" data-a="report-bug" title="Report a bug on GitHub">🐞 Report a bug</button>
      </div>` : ''}
    </span>
  </header>
  <nav class="mnav" aria-label="View">
    <button data-a="tab" data-v="timeline" class="${ui.tab === 'timeline' ? 'on' : ''}">Timeline</button>
    <button data-a="tab" data-v="patterns" class="${tab === 'patterns' ? 'on' : ''}">Patterns</button>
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
      ${tab === 'patterns' ? renderLibrary(tl, music) : tab === 'song' ? renderSong() : renderHelp()}
    </aside>
    <main>
      ${renderChoreography(choreo, tl, music)}
      <div class="panel" style="margin-top:14px">${renderGrid(tl, music)}</div>
      <div class="panel" style="margin-top:14px">${renderHits(tl, music)}</div>
    </main>
  </div>
  ${renderTransport(tl)}`;
  renderedTab = tab;
  document.body.classList.toggle('m-view-main', ui.tab === 'timeline');
  updateViewportMetrics();
  const side = app.querySelector('.side');
  if (keepFocus && side) { const el = side.querySelector(keepFocus); if (el) el.focus({ preventScroll: true }); }
  if (side) side.scrollTop = sideScroll;
  bindDnD();
  if (metro.playing) applyNow(false);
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

function renderLibrary(tl, music) {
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
  <h2>Song structure <span class="grow"></span><span class="small muted">${song.bpm} BPM · ${total} counts</span></h2>
  <div class="songname">
    <span class="name">${esc(song.name)}</span>
    <button class="sm" data-a="song-exp" title="Download this song structure as a JSON file">Export song</button>
  </div>
  <div class="small muted" style="margin-bottom:8px">Build the song from sections. Every section is a phrase: its count 1 is a <b>phrase change</b>, and every other 1 of an 8-count is a <b>small 1</b>. Name sections however you like (intro, verse, chorus, break, …). The song keeps going with 32-count phrases if your choreography runs past the end.</div>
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
  <p><b>Saving:</b> ${storage ? 'your work is saved automatically in this browser.' : 'this browser does not allow local storage, so changes are lost on reload.'} The <b>Song</b> and <b>Choreography</b> menus at the top hold several named songs and choreographies. <b>Export all</b> writes one JSON file with everything; <b>Export library</b> saves all patterns, the ⤓ button on a pattern card, <b>Export song</b> and <b>Export choreography</b> save just that item. <b>Import</b> accepts any of these files, and a choreography file brings the patterns it uses.</p>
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
      <button class="sm primary" data-a="choreo-fill" title="Replace this choreography with patterns from the library so a hit point lands on every phrase change (small 1s when possible)">${ui.fillArm ? 'Replace choreography?' : 'Fill for phrases'}</button>
      ${choreo.items.length ? `<button class="sm" data-a="choreo-exp" title="Download this choreography as a JSON file (with the patterns it uses)">Export choreography</button>` : ''}
      ${choreo.items.length ? `<button class="sm danger" data-a="choreo-clear">${ui.choreoClearArm ? 'Click again to clear' : 'Clear'}</button>` : ''}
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
  if (metro.ctx) return metro.ctx;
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
  if (metro.g >= live.end) metro.g = live.start; // counts before start are allowed (lead-in after a seek)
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
function metroStop() {
  metro.playing = false;
  setPlayingClass(false);
  if (metro.ctx && metro.bus) newBus(); // silence clicks scheduled ahead
  clearInterval(metro.timer); cancelAnimationFrame(metro.raf);
  metro.timer = null; metro.queue = []; metro.endAt = null; metro.curG = -1;
  render();
}
function unlockAudio() {
  if (metro.ctx && metro.ctx.state === 'suspended') { try { metro.ctx.resume(); } catch (e) {} }
}
function metroRestart() { metroStop(); metroStart(); }
function metroToggle() { if (metro.playing) metroStop(); else metroStart(); }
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
  const n = document.getElementById('mBpmNum'), r = document.getElementById('mBpmRange');
  if (n) n.value = curSong().bpm; if (r) r.value = curSong().bpm;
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
  if (!metro.playing || metro.curG < 0) { if (pos) pos.innerHTML = metro.playing ? 'Starting…' : ''; return; }
  const g = metro.curG;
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

function renderTransport(tl) {
  const s = state.settings; const bpm = curSong().bpm;
  const selPl = ui.sel ? tl.placements.find(p => p.uid === ui.sel) : null;
  // The bar can be hidden by hand to give the timeline more room. A small handle takes its
  // place so it can always be brought back.
  if (s.transportHidden) {
    return `<button class="transport-show ${metro.playing ? 'is-playing' : ''}" data-a="m-transport" title="Show the player bar" aria-label="Show the player bar" aria-expanded="false"><span class="ts-ico" aria-hidden="true">▴</span> Player${metro.playing ? ' · playing' : ''}</button>`;
  }
  return `<div class="transport ${metro.playing ? 'is-playing' : ''}">
    <button class="play ${metro.playing ? 'on' : ''}" data-a="m-play" title="Play / stop (Space)" aria-label="Play or stop">${metro.playing ? '■ Stop' : (selPl ? `▶ Play from #${selPl.idx + 1}` : '▶ Play')}</button>
    <button class="countin ${countInActive() ? 'on' : ''}" data-a="m-count" title="Count-in (C): tap 5, 6, 7, 8, 1 on the beat. The taps set the tempo and playback starts on the 1${selPl ? ` of pattern #${selPl.idx + 1}'s 8-count` : ''}. Pause over 2 s = start over, Esc = cancel." aria-label="Count-in"><span class="ci-lbl">Count-in</span>${COUNT_IN_TAPS.map((n, i) => `<span data-i="${i}" class="${i < ci.taps.length - 1 ? 'done' : i === ci.taps.length - 1 ? 'cur' : ''}">${n}</span>`).join('')}</button>
    <div class="tgroup" title="This song's tempo">
      <button class="sm" data-a="m-bpm-step" data-v="-1" title="-1 BPM" aria-label="Decrease tempo by 1 BPM">−</button>
      <input type="range" id="mBpmRange" min="40" max="220" value="${bpm}" data-a="m-bpm-range" aria-label="Tempo">
      <button class="sm" data-a="m-bpm-step" data-v="1" title="+1 BPM" aria-label="Increase tempo by 1 BPM">+</button>
      <input type="number" id="mBpmNum" min="40" max="220" value="${bpm}" data-a="m-bpm" aria-label="BPM"><span class="lbl-bpm small muted">BPM</span>
      <button class="sm" data-a="m-tap" title="Tap the beat to set this song's tempo">Tap</button>
    </div>
    <button class="sm opt-toggle ${ui.opts ? 'on' : ''}" data-a="m-opts" title="Metronome options" aria-label="Metronome options" aria-expanded="${ui.opts ? 'true' : 'false'}">⚙${ui.opts ? '▴' : '▾'}</button>
    <div class="tgroup opts ${ui.opts ? 'open' : ''}">
      <label class="chk small"><input type="checkbox" data-a="m-loop" ${s.loop ? 'checked' : ''}>Loop</label>
      <label class="chk small"><input type="checkbox" data-a="m-follow" ${s.follow ? 'checked' : ''}>Follow</label>
      <label class="chk small" title="Extra click sound on every pattern hit point"><input type="checkbox" data-a="m-hit" ${s.hitSound ? 'checked' : ''}>Hit sound</label>
      <label class="chk small" title="Slightly higher click on 5s"><input type="checkbox" data-a="m-five" ${s.accentFives ? 'checked' : ''}>Accent 5s</label>
      <label class="chk small" title="Volume">🔊<input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-a="m-vol" style="width:80px" aria-label="Volume"></label>
    </div>
    <div class="mpos" id="mPos"></div>
    ${metro.playing ? '<span class="small muted seekhint">Click a beat to jump</span>' : ''}
    <button class="sm transport-hide" data-a="m-transport" title="Hide the player bar" aria-label="Hide the player bar" aria-expanded="true"><span class="hide-lbl">Hide </span>▾</button>
  </div>`;
}

/* ---------- MODALS ---------- */
function closeModal() { document.getElementById('modal-root').innerHTML = ''; }
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}

let edit = null;
const LEN_PRESETS = [3, 4, 6, 8, 10, 12];
const hitPicker = e => Array.from({ length: e.len }, (_, i) => i + 1)
  .map(c => `<button class="${e.hits.includes(c) ? 'on' : ''}" data-a="e-hit" data-v="${c}">${c}</button>`).join('');
function openPatternEditor(id) {
  const p = id ? state.patterns.find(x => x.id === id) : null;
  edit = p ? JSON.parse(JSON.stringify(p)) : { id: null, name: '', len: 6, hits: [3], color: PALETTE[state.patterns.length % PALETTE.length], note: '' };
  edit.delArm = false;
  renderEditor();
}
function renderEditor() {
  const e = edit;
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-a="ov"><div class="modal">
    <h3>${e.id ? 'Edit pattern' : 'New pattern'}</h3>
    <div class="f"><label>Name</label><input type="text" id="pName" value="${esc(e.name)}" placeholder="e.g. Left Side Pass with Inside Turn"></div>
    <div class="f"><label>Length (counts)</label>
      <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">
        ${LEN_PRESETS.map(n => `<button class="${e.len === n ? 'on' : ''}" data-a="e-len" data-v="${n}">${n}</button>`).join('')}
        <span class="small muted">or</span><input type="number" id="pLen" min="2" max="32" value="${e.len}" style="width:70px">
      </div></div>
    <div class="f"><label>Potential Hit Points: the counts of the pattern that can hit a 1 in the music</label>
      <div class="hitpick">${hitPicker(e)}</div></div>
    <div class="f"><label>Color</label><div class="colors">${PALETTE.map(c => `<button style="--c:${c}" class="${e.color === c ? 'on' : ''}" data-a="e-col" data-v="${c}"></button>`).join('')}</div></div>
    <div class="f"><label>Note (optional)</label><input type="text" id="pNote" value="${esc(e.note)}" placeholder="e.g. great for phrase changes"></div>
    <div class="mfoot">
      ${e.id ? `<button class="danger" data-a="e-del">${e.delArm ? 'Click again: delete everywhere' : 'Delete'}</button>` : ''}
      <span class="grow"></span>
      <button data-a="m-close">Cancel</button>
      <button class="primary" data-a="e-save">Save</button>
    </div></div></div>`;
  const ln = document.getElementById('pLen');
  ln.onchange = () => { syncEditFields(); refreshEditorLen(); };
  setTimeout(() => { const n = document.getElementById('pName'); if (n && !e.id) n.focus(); }, 0);
}
// Updates the length-dependent controls in place. Re-rendering the whole modal on 'change'
// would replace the button under the pointer (blur/change fires before click), which swallowed
// the first click on Save, a preset or a hit point after typing a custom length.
function refreshEditorLen() {
  document.querySelectorAll('[data-a="e-len"]').forEach(b => b.classList.toggle('on', +b.dataset.v === edit.len));
  const picker = document.querySelector('.hitpick');
  if (picker) picker.innerHTML = hitPicker(edit);
}
function syncEditFields() {
  const n = document.getElementById('pName'), no = document.getElementById('pNote'), ln = document.getElementById('pLen');
  if (n) edit.name = n.value;
  if (no) edit.note = no.value;
  if (ln) {
    edit.len = Math.max(2, Math.min(32, +ln.value || 6));
    edit.hits = edit.hits.filter(h => h <= edit.len);
    if (ln.value !== String(edit.len)) ln.value = edit.len;
  }
}

function downloadFile(name, content, type) {
  try {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    return true;
  } catch (e) { return false; }
}
function exportJSON() { const d = JSON.parse(JSON.stringify(state)); return JSON.stringify(d, null, 2); }
const FILE_APP = 'wcs-musicality-planner';
function slug(s) {
  return String(s || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'item';
}
function patternBundle(p) { return { app: FILE_APP, kind: 'pattern', version: 4, pattern: p }; }
function patternLibraryBundle() { return { app: FILE_APP, kind: 'patterns', version: 4, patterns: state.patterns }; }
function songBundle(s) { return { app: FILE_APP, kind: 'song', version: 4, song: s }; }
function choreographyBundle(choreo) {
  const used = [...new Set(choreo.items.map(it => it.pid))];
  return { app: FILE_APP, kind: 'choreography', version: 4, choreography: choreo, patterns: used.map(pid => state.patterns.find(p => p.id === pid)).filter(Boolean) };
}
/* Every export uses the same preview modal: download or copy the JSON, whichever works. */
function exportPayload(title, filename, obj, full) {
  const json = JSON.stringify(obj, null, 2);
  ui.exp = { filename, json, full: !!full };
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-a="ov"><div class="modal">
    <h3>${esc(title)}</h3>
    <p class="small muted">Download the file. If the download is blocked in this preview, copy the text below and save it as a <code>.json</code> file.</p>
    <textarea id="expTxt" rows="12" readonly>${esc(json)}</textarea>
    <div class="mfoot"><button data-a="copy-exp">Copy</button><span class="grow"></span><button data-a="m-close">Close</button><button class="primary" data-a="dl-json">Download .json</button></div>
  </div></div>`;
}
function openExport() { exportPayload('Export everything', 'wcs-musicality.json', state, true); }

/* ---------- REPORT A BUG / REQUEST A FEATURE ----------
   Builds a pre-filled GitHub issue URL and opens it in a new tab on explicit click.
   The app itself makes no network request; the draft lives in ui.report for the session. */
function newReportDraft(type) {
  const t = type === 'feature' ? 'feature' : 'bug';
  return { type: t, title: '', description: issueTemplate(t), includeEnv: true, includeContext: false, includeBackup: false, titleError: false, notice: '' };
}
function switchReportType(r, type) {
  const t = type === 'feature' ? 'feature' : 'bug';
  if (!r || r.type === t) return;
  const oldTpl = issueTemplate(r.type);
  // Only swap the template while the description is still untouched.
  if (!r.description.trim() || r.description === oldTpl) r.description = issueTemplate(t);
  r.type = t;
  r.titleError = false;
}
function openReport(type) {
  if (!ui.report) ui.report = newReportDraft(type);
  else { switchReportType(ui.report, type); ui.report.titleError = false; ui.report.notice = ''; }
  renderReport();
}
function syncReportFields() {
  const r = ui.report; if (!r) return;
  const t = document.getElementById('repTitle'); if (!t) return; // report dialog is not open
  r.title = t.value;
  const d = document.getElementById('repDesc'); if (d) r.description = d.value;
  const e = document.getElementById('repEnv'); if (e) r.includeEnv = e.checked;
  const c = document.getElementById('repCtx'); if (c) r.includeContext = c.checked;
  const b = document.getElementById('repBak'); if (b) r.includeBackup = b.checked;
}
function reportEnv() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || 'unknown';
  const layout = isNarrow() ? 'narrow (phone/tablet)' : 'wide (desktop)';
  const themeStr = theme === 'system' ? `system (currently ${themeIsDark() ? 'dark' : 'light'})` : theme;
  return [
    `- App version: ${APP_VERSION === 'dev' ? 'dev' : 'v' + APP_VERSION}`,
    `- Browser: ${ua}`,
    `- Viewport: ${window.innerWidth}×${window.innerHeight}`,
    `- Layout: ${layout}`,
    `- Theme: ${themeStr}`
  ].join('\n');
}
function reportContext() {
  const s = state.settings, song = curSong(), ch = curChoreo();
  return `- Song: ${song.name}\n- Choreography: ${ch.name}\n- Settings: ${Object.keys(s).map(k => `${k}=${s[k]}`).join(', ')}`;
}
function currentReport() {
  const r = ui.report;
  return buildIssueReport({
    repo: ISSUE_REPO, type: r.type, title: r.title, description: r.description,
    env: reportEnv(), includeEnv: r.includeEnv,
    context: reportContext(), includeContext: r.includeContext,
    backup: r.includeBackup ? exportJSON() : '', includeBackup: r.includeBackup
  });
}
function renderReport() {
  const r = ui.report;
  const heading = r.type === 'feature' ? 'Request a feature' : 'Report a bug';
  const placeholder = r.type === 'feature' ? 'Short summary of the feature' : 'Short summary of the bug';
  const notice = r.notice
    ? `<div class="rep-notice small" role="status">${esc(r.notice)} <a href="${esc(currentReport().fallbackUrl)}" target="_blank" rel="noopener">Open a new issue on GitHub</a></div>`
    : '';
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-a="ov"><div class="modal report-modal">
    <h3>${heading}</h3>
    <div class="f"><label>Type</label>
      <div class="rtypes" role="group" aria-label="Report type">
        <button type="button" class="${r.type === 'bug' ? 'on' : ''}" data-a="rep-type" data-v="bug" aria-pressed="${r.type === 'bug'}">Bug</button>
        <button type="button" class="${r.type === 'feature' ? 'on' : ''}" data-a="rep-type" data-v="feature" aria-pressed="${r.type === 'feature'}">Feature request</button>
      </div></div>
    <div class="f"><label for="repTitle">Title (required)</label>
      <input type="text" id="repTitle" maxlength="256" value="${esc(r.title)}" placeholder="${esc(placeholder)}">
      ${r.titleError ? '<div class="rerr small" id="repTitleErr">Please add a short title</div>' : ''}</div>
    <div class="f"><label for="repDesc">Description</label>
      <textarea id="repDesc" rows="7">${esc(r.description)}</textarea></div>
    <div class="f rep-checks"><label>Include in the report</label>
      <label class="chk"><input type="checkbox" id="repEnv" ${r.includeEnv ? 'checked' : ''}><span>Environment <span class="muted">(app version, browser, viewport, layout, theme)</span></span></label>
      <label class="chk"><input type="checkbox" id="repCtx" ${r.includeContext ? 'checked' : ''}><span>Current song &amp; choreography names and settings</span></label>
      <label class="chk"><input type="checkbox" id="repBak" ${r.includeBackup ? 'checked' : ''}><span>Full data backup <span class="muted">(all songs, patterns and choreographies)</span></span></label>
      <div class="small muted" style="margin:4px 0 0 20px">The backup contains your work — leave it out if you'd rather not share it. Nothing is sent until you press Submit on GitHub.</div>
    </div>
    <p class="small muted" style="margin:8px 0 0">Opens a pre-filled issue on GitHub in a new tab; you can edit it there before submitting.</p>
    ${notice}
    <div class="mfoot">
      <button type="button" data-a="rep-copy">Copy report</button>
      <span class="grow"></span>
      <button type="button" data-a="m-close">Cancel</button>
      <button type="button" class="primary" data-a="rep-open">Open GitHub issue</button>
    </div></div></div>`;
  if (r.titleError) setTimeout(() => { const t = document.getElementById('repTitle'); if (t) t.focus(); }, 0);
}
function copyToClipboard(text) {
  return new Promise(resolve => {
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, ta.value.length);
        const ok = !!(document.execCommand && document.execCommand('copy'));
        ta.remove(); resolve(ok);
      } catch (e) { resolve(false); }
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => resolve(true), fallback);
      } else fallback();
    } catch (e) { fallback(); }
  });
}

function openImport() {
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-a="ov"><div class="modal">
    <h3>Import</h3>
    <p class="small muted">Works with an everything file, a pattern library, a single pattern, a song structure or a choreography. A choreography file brings the patterns it uses.</p>
    <div class="f"><label>From file (.json)</label><input type="file" id="impFile" accept=".json,application/json"></div>
    <div class="f"><label>…or paste JSON</label><textarea id="impTxt" rows="9" placeholder='{"app": "...", "kind": "pattern", ...}'></textarea></div>
    <div class="f"><label>Mode for an everything file</label>
      <label class="chk"><input type="radio" name="impMode" value="replace" checked> Replace everything</label>
      <label class="chk"><input type="radio" name="impMode" value="merge"> Merge (add patterns, songs and choreographies, keep the current ones)</label></div>
    <div class="mfoot"><span class="grow"></span><button data-a="m-close">Cancel</button><button class="primary" data-a="do-import">Import</button></div>
  </div></div>`;
  document.getElementById('impFile').onchange = ev => {
    const f = ev.target.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => { document.getElementById('impTxt').value = r.result; }; r.readAsText(f);
  };
}
function importKind(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (d.kind === 'pattern') return 'pattern';
  if (d.kind === 'patterns') return 'patterns';
  if (d.kind === 'song') return 'song';
  if (d.kind === 'choreography' || d.kind === 'sequence') return 'choreography'; // 'sequence' = old files
  return validState(d) ? 'all' : null;
}
// Wrap a single item in a state-shaped shell so the same normalize() validates it.
function normalizeOne(kind, d) {
  const base = { version: 4, settings: {}, patterns: [], choreographies: [], songs: [] };
  if (kind === 'pattern') base.patterns = [d.pattern];
  if (kind === 'patterns') base.patterns = Array.isArray(d.patterns) ? d.patterns : [];
  if (kind === 'choreography') { base.patterns = Array.isArray(d.patterns) ? d.patterns : []; base.choreographies = [d.choreography || d.sequence]; }
  if (kind === 'song') base.songs = [d.song];
  return normalize(base);
}
/* Adds the imported item(s) to the live state. Items are matched by ID: an imported pattern
   updates the one with the same ID, while a choreography or song with a known ID gets a fresh one. */
function importPayload(d, mode) {
  const kind = importKind(d);
  if (!kind) { toast('This file is not a planner export'); return null; }
  if (kind !== 'all') {
    const ok = kind === 'patterns' ? d.patterns : { pattern: d.pattern, song: d.song, choreography: d.choreography || d.sequence }[kind];
    if (!ok || (kind !== 'patterns' && (typeof ok !== 'object' || Array.isArray(ok)))) { toast(`No ${kind} in that file`); return null; }
    const nd = normalizeOne(kind, d);
    if (kind === 'pattern' || kind === 'patterns') {
      if (!nd.patterns.length) { toast('No patterns in that file'); return null; }
      let added = 0, updated = 0;
      nd.patterns.forEach(p => {
        const i = state.patterns.findIndex(x => x.id === p.id);
        if (i >= 0) { state.patterns[i] = p; updated++; } else { state.patterns.push(p); added++; }
      });
      ui.tab = 'patterns';
      if (kind === 'pattern') return (updated ? 'Updated pattern ' : 'Imported pattern ') + `"${nd.patterns[0].name}"`;
      return `Imported pattern library: ${added} new, ${updated} updated`;
    }
    if (kind === 'choreography') {
      if (!nd.choreographies.length) { toast('No choreography in that file'); return null; }
      let added = 0;
      nd.patterns.forEach(p => { if (!state.patterns.some(x => x.id === p.id)) { state.patterns.push(p); added++; } });
      const choreo = nd.choreographies[0];
      if (state.choreographies.some(c => c.id === choreo.id)) choreo.id = uid();
      state.choreographies.push(choreo); state.currentChoreo = choreo.id; ui.sel = null;
      if (isNarrow()) ui.tab = 'timeline';
      return `Imported choreography "${choreo.name}"` + (added ? ` (+${added} pattern${added === 1 ? '' : 's'})` : '');
    }
    if (!nd.songs.length) { toast('No song structure in that file'); return null; }
    const song = nd.songs[0];
    if (state.songs.some(s => s.id === song.id)) song.id = uid();
    state.songs.push(song); state.currentSong = song.id; ui.tab = 'song';
    return `Imported song structure "${song.name}"`;
  }
  const nd = normalize(d);
  if (mode === 'merge') {
    const pids = new Set(state.patterns.map(p => p.id));
    nd.patterns.forEach(p => { if (!pids.has(p.id)) state.patterns.push(p); });
    const choreoIds = new Set(state.choreographies.map(c => c.id));
    nd.choreographies.forEach(c => { if (choreoIds.has(c.id)) c.id = uid(); state.choreographies.push(c); });
    const songIds = new Set(state.songs.map(s => s.id));
    nd.songs.forEach(s => { if (songIds.has(s.id)) s.id = uid(); state.songs.push(s); });
    return 'Merged import';
  }
  state = nd;
  ui.sel = null;
  return 'Imported';
}
function doImport() {
  const txt = document.getElementById('impTxt').value.trim();
  const mode = (document.querySelector('input[name=impMode]:checked') || {}).value;
  let d; try { d = JSON.parse(txt); } catch (e) { toast('Invalid JSON'); return; }
  if (!importKind(d)) { toast('This file is not a planner export'); return; }
  if (metro.playing) metroStop();
  const msg = importPayload(d, mode);
  if (!msg) return;
  closeModal(); ui.sel = null; changed(); toast(msg);
}
/* ---------- EVENTS ---------- */
function findItem(u) { const c = curChoreo(); const i = c.items.findIndex(x => x.uid === u); return [c, i]; }

document.addEventListener('click', ev => {
  // Clicks on beats while playing (or right after a seek) only seek; they don't select patterns.
  if (ev.target.closest('.cell[data-g]') && (metro.playing || performance.now() - lastSeek < 800)) return;
  const el = ev.target.closest('[data-a]');
  if (ui.menu && !ev.target.closest('.menuwrap')) { ui.menu = false; render(); }
  if (!el) return;
  const a = el.dataset.a; const choreo = curChoreo();
  if (a !== 'choreo-del' && ui.delChoreoArm) { ui.delChoreoArm = false; }
  if (a !== 'song-del' && ui.delSongArm) { ui.delSongArm = false; }
  if (a !== 'reset' && ui.resetArm) { ui.resetArm = false; }
  if (a !== 'choreo-fill' && ui.fillArm) { ui.fillArm = false; render(); }
  if (a !== 'choreo-clear' && ui.choreoClearArm) { ui.choreoClearArm = false; render(); }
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
      if (!plan.items.length) { toast('Add patterns to the library first'); render(); break; }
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
    case 'choreo-new': { const n = { id: uid(), name: 'Choreography ' + (state.choreographies.length + 1), start: 1, items: [] }; state.choreographies.push(n); state.currentChoreo = n.id; ui.sel = null; changed(); break; }
    case 'choreo-dup': { const n = JSON.parse(JSON.stringify(choreo)); n.id = uid(); n.name = choreo.name + ' (copy)'; n.items.forEach(it => it.uid = uid()); state.choreographies.push(n); state.currentChoreo = n.id; changed(); break; }
    case 'choreo-ren': ui.choreoRenaming = true; render(); setTimeout(() => { const i = document.getElementById('choreoRenameInp'); if (i) { i.focus(); i.select(); } }, 0); break;
    case 'choreo-ren-ok': { const i = document.getElementById('choreoRenameInp'); if (i && i.value.trim()) choreo.name = i.value.trim(); ui.choreoRenaming = false; changed(); break; }
    case 'choreo-del':
      if (!ui.delChoreoArm) { ui.delChoreoArm = true; render(); break; }
      ui.delChoreoArm = false;
      if (state.choreographies.length <= 1) { choreo.items = []; choreo.name = 'Choreography 1'; }
      else { state.choreographies = state.choreographies.filter(x => x.id !== choreo.id); state.currentChoreo = state.choreographies[0].id; }
      ui.sel = null; changed(); break;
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
    case 'song-new': { const song = { id: uid(), name: 'Song ' + (state.songs.length + 1), bpm: curSong().bpm, sections: [1, 2, 3, 4].map(() => ({ len: 32 })) }; state.songs.push(song); state.currentSong = song.id; ui.songRenaming = false; changed(); break; }
    case 'song-dup': {
      const song = JSON.parse(JSON.stringify(curSong()));
      song.id = uid(); song.name = curSong().name + ' (copy)';
      state.songs.push(song); state.currentSong = song.id; ui.songRenaming = false; changed(); break; }
    case 'song-ren': ui.tab = 'song'; ui.songRenaming = true; render(); setTimeout(() => { const i = document.getElementById('songRenameInp'); if (i) { i.focus(); i.select(); } }, 0); break;
    case 'song-ren-ok': { const i = document.getElementById('songRenameInp'); if (i && i.value.trim()) curSong().name = i.value.trim(); ui.songRenaming = false; changed(); break; }
    case 'song-ren-cancel': ui.songRenaming = false; render(); break;
    case 'song-del':
      if (!ui.delSongArm) { ui.delSongArm = true; render(); break; }
      ui.delSongArm = false;
      if (state.songs.length <= 1) { const song = curSong(); song.name = 'Song 1'; song.sections = [{ len: 32 }]; }
      else { state.songs = state.songs.filter(x => x.id !== state.currentSong); state.currentSong = state.songs[0].id; }
      ui.songRenaming = false; changed(); break;
    case 'song-exp': exportPayload('Export song structure', `wcs-song-${slug(curSong().name)}.json`, songBundle(curSong())); break;
    case 'reset':
      if (!ui.resetArm) { ui.resetArm = true; render(); break; }
      ui.resetArm = false; ui.menu = false; state = defaultState(); ui.sel = null; ui.songRenaming = false; ui.choreoRenaming = false; changed(); toast('Reset to defaults'); break;
    case 'm-play': case 'm-tap': case 'm-count':
      // Pointer presses are handled on pointerdown (see PRESS_ACTIONS). Only keyboard
      // activation (Enter/Space on the focused button, ev.detail === 0) gets here.
      unlockAudio();
      if (ev.detail > 0 && performance.now() - lastPress < 1500) break;
      if (a === 'm-play') metroToggle(); else if (a === 'm-count') metroCountIn(); else tapTempo();
      break;
    case 'm-bpm-step': setBpm(curSong().bpm + (+el.dataset.v)); break;
    case 'menu': ui.menu = !ui.menu; render(); break;
    case 'import': ui.menu = false; render(); openImport(); break;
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
      closeModal(); changed(); break;
    case 'e-save': {
      syncEditFields();
      if (!edit.name.trim()) { toast('Please enter a name'); break; }
      const obj = { id: edit.id || uid(), name: edit.name.trim(), len: edit.len, hits: edit.hits.slice().sort((a, b) => a - b), color: edit.color, note: edit.note.trim() };
      if (edit.id) { const i = state.patterns.findIndex(p => p.id === edit.id); state.patterns[i] = obj; } else state.patterns.push(obj);
      closeModal(); changed(); break; }
  }
});

document.addEventListener('change', ev => {
  const el = ev.target;
  if (el.id === 'songSel') { state.currentSong = el.value; ui.sel = null; ui.songRenaming = false; changed(); if (metro.playing) metroRestart(); return; }
  if (el.id === 'choreoSel') { state.currentChoreo = el.value; ui.sel = null; ui.choreoRenaming = false; ui.choreoClearArm = false; ui.fillArm = false; changed(); return; }
  const a = el.dataset.a; if (!a) return;
  if (a === 'choreo-start') { curChoreo().start = Math.max(1, Math.min(512, +el.value || 1)); changed(); }
  else if (a === 'sec-len') { curSong().sections[+el.dataset.i].len = Math.max(1, Math.min(128, +el.value || 8)); changed(); }
  else if (a === 'sec-name') {
    const s = curSong().sections[+el.dataset.i]; if (!s) return;
    const name = el.value.trim().slice(0, 64);
    if (name) s.name = name; else delete s.name;
    changed();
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
/* Play and Tap react on press (pointerdown), not on release, so starting and tapping are
   in time with the moment the button goes down. */
const PRESS_ACTIONS = { 'm-play': () => metroToggle(), 'm-count': () => metroCountIn(), 'm-tap': () => tapTempo() };
let lastPress = 0, lastSeek = 0;
document.addEventListener('pointerdown', ev => {
  if (ev.button !== 0) return;
  // While playing, pressing a beat in the timeline jumps playback there.
  const cell = metro.playing && ev.target.closest && ev.target.closest('.cell[data-g]');
  if (cell) { ev.preventDefault(); lastSeek = performance.now(); metroSeek(+cell.dataset.g); return; }
  const el = ev.target.closest && ev.target.closest('[data-a]');
  if (!el || !PRESS_ACTIONS[el.dataset.a]) return;
  lastPress = performance.now();
  PRESS_ACTIONS[el.dataset.a]();
});
// Touch browsers only unlock audio on release, so resume the context there too.
document.addEventListener('pointerup', unlockAudio);
document.addEventListener('touchend', unlockAudio, { passive: true });

document.addEventListener('input', ev => {
  const el = ev.target; const a = el.dataset && el.dataset.a;
  if (el.id === 'repTitle' && ui.report && ui.report.titleError) {
    ui.report.titleError = false; ui.report.title = el.value;
    const er = document.getElementById('repTitleErr'); if (er) er.remove();
  }
  if (a === 'm-vol') { state.settings.volume = +el.value; if (metro.master) metro.master.gain.value = state.settings.volume; }
  else if (a === 'm-bpm-range') { curSong().bpm = clampBpm(el.value); const n = document.getElementById('mBpmNum'); if (n) n.value = curSong().bpm; }
});
document.addEventListener('change', ev => { if (ev.target.dataset && ev.target.dataset.a === 'm-bpm-range') { setBpm(ev.target.value); } });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && ev.target.id === 'songRenameInp') { ui.songRenaming = false; render(); return; }
  if (ev.key === 'Escape') {
    if (ui.menu) { ui.menu = false; render(); }
    syncReportFields(); closeModal(); if (countInActive()) resetCountIn(false);
  }
  if ((ev.code === 'Space' || ev.key === ' ') && !ev.target.closest('input, textarea, select, button, [contenteditable]') && !document.querySelector('#modal-root .ov')) {
    ev.preventDefault(); metroToggle();
  }
  if ((ev.key === 'c' || ev.key === 'C') && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.repeat &&
      !ev.target.closest('input, textarea, select, [contenteditable]') && !document.querySelector('#modal-root .ov')) {
    ev.preventDefault(); metroCountIn();
  }
  if (ev.key === 'Enter' && ev.target.id === 'choreoRenameInp') document.querySelector('[data-a="choreo-ren-ok"]').click();
  if (ev.key === 'Enter' && ev.target.id === 'songRenameInp') document.querySelector('[data-a="song-ren-ok"]').click();
});

function bindDnD() {
  document.querySelectorAll('.chip[draggable]').forEach(ch => {
    ch.addEventListener('dragstart', e => { ui.dragUid = ch.dataset.uid; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', ch.dataset.uid); } catch (x) {} });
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
window.addEventListener('beforeunload', e => { if (ui.dirty && !storage) { e.preventDefault(); e.returnValue = ''; } });

render();
