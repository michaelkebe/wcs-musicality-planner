'use strict';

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
