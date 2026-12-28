// Shared setup: every test gets a page with a fake YouTube, no other internet access, and a
// check at the end that the page threw no errors.
const { test: base, expect } = require('@playwright/test');
const { join } = require('node:path');

const KEY = 'wcs-musicality-planner:state:v1';

const test = base.extend({
  // Requests that left localhost. The app may only contact YouTube, and only for video songs.
  external: async ({}, use) => { await use([]); },
  page: async ({ page, external }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack || e.message));
    await page.route(url => url.hostname !== 'localhost', route => {
      const url = route.request().url();
      external.push(url);
      return url === 'https://www.youtube.com/iframe_api'
        ? route.fulfill({ contentType: 'text/javascript', path: join(__dirname, 'fake-youtube.js') })
        : route.abort();
    });
    await use(page);
    expect(errors, 'errors thrown by the page').toEqual([]);
  }
});

const PATTERNS = [
  { id: 'six', name: 'Six', len: 6, hits: [5], color: '#4f8cff', note: '' },
  { id: 'eight', name: 'Eight', len: 8, hits: [5], color: '#2bb673', note: '' }
];
// A small state: `songs` override the default song without a video (64 counts at 120 BPM).
const makeState = (songs, settings = {}) => ({
  version: 4, patterns: PATTERNS.map(p => ({ ...p })), // copies: tests may change them
  songs: songs || [{ id: 'plain', name: 'Plain song', bpm: 120, sections: [{ len: 32 }, { len: 32 }] }],
  choreographies: [{ id: 'ch', name: 'Test choreo', start: 1, items: [
    { uid: 'u1', pid: 'eight', rg: false, ext: 0 }, { uid: 'u2', pid: 'six', rg: false, ext: 0 }
  ] }],
  currentChoreo: 'ch', currentSong: (songs || [{ id: 'plain' }])[0].id, settings: { volume: 0, ...settings }
});

// Opens the app with `saved` (object or raw text) in localStorage; it is written once, so
// a reload sees what the app saved itself.
async function openApp(page, saved) {
  if (saved !== undefined) {
    await page.goto('/styles.css').catch(() => {}); // any page of this origin, without running the app
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, typeof saved === 'string' ? saved : JSON.stringify(saved)]);
  }
  await page.goto('/');
  await expect(page.locator('#app header')).toBeVisible();
}
const savedState = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const sidebarTab = (page, v) => page.locator(`[data-a=tab][data-v=${v}]:visible`).click();
const menu = async (page, action) => {
  await page.locator('[data-a=menu]').click();
  await page.locator(`.menu [data-a=${action}]`).click();
};

module.exports = { test, expect, KEY, makeState, openApp, savedState, sidebarTab, menu };
