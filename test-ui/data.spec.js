// The user's data must survive reloads, exports, old versions and storage problems.
const { readFileSync } = require('node:fs');
const { test, expect, KEY, makeState, openApp, savedState, sidebarTab, menu } = require('./fixtures');

const addPattern = page => page.locator('.side [data-a=add]').first().click();
const importText = async (page, text) => {
  await menu(page, 'import');
  await page.locator('#impTxt').fill(text);
  await page.locator('[data-a=do-import]').click();
};

test('edits are still there after a reload', async ({ page }) => {
  await openApp(page, makeState());
  await addPattern(page);
  await sidebarTab(page, 'song');
  await page.locator('[data-a=sec-name]').first().fill('Intro');
  await page.locator('[data-a=sec-name]').first().press('Tab');
  const before = await savedState(page);
  await page.reload();
  await expect(page.locator('.chip')).toHaveCount(3);
  await sidebarTab(page, 'song');
  await expect(page.locator('[data-a=sec-name]').first()).toHaveValue('Intro');
  expect(await savedState(page)).toEqual(before);
});

test('export everything, reset, import brings all data back', async ({ page }) => {
  const video = { id: 'fakeVideo01', anchor: 1.25, beat: 0.5 };
  await openApp(page, makeState([{ id: 'v', name: 'Video song', bpm: 120, sections: [{ len: 32, name: 'Verse' }], video }]));
  await addPattern(page);
  const before = await savedState(page);
  await menu(page, 'export');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-a=dl-json]').click()]);
  const file = readFileSync(await download.path(), 'utf8');
  await page.locator('[data-a=menu]').click();
  await page.locator('[data-a=reset]').click();
  await page.locator('[data-a=reset]').click();
  await expect(page.locator('#choreoSel option:checked')).toHaveText('Classic 6-6-6-8');
  await importText(page, file);
  await expect(page.locator('#choreoSel option:checked')).toHaveText('Test choreo');
  expect(await savedState(page)).toEqual(before);
});

test('a choreography file brings the patterns it uses', async ({ page }) => {
  await openApp(page, makeState());
  await importText(page, JSON.stringify({
    app: 'wcs-musicality-planner', kind: 'choreography', version: 4,
    choreography: { id: 'other', name: 'From a friend', start: 1, items: [{ uid: 'x', pid: 'ten', rg: true, ext: 0 }] },
    patterns: [{ id: 'ten', name: 'Ten', len: 10, hits: [5], color: '#a463f2', note: '' }]
  }));
  await expect(page.locator('#choreoSel option:checked')).toHaveText('From a friend');
  await expect(page.locator('.chip')).toContainText('Ten');
  expect((await savedState(page)).choreographies).toHaveLength(2);
});

test('data saved by the first version still opens', async ({ page }) => {
  await openApp(page, {
    version: 1, patterns: [{ id: 'p', name: 'Old pattern', len: 6, hits: [3], color: '#4f8cff' }],
    song: [{ type: 'phrase', len: 32 }, { type: 'break', len: 8, name: 'Break' }],
    sequences: [{ id: 's', name: 'Old choreo', start: 1, items: [{ uid: 'a', pid: 'p', rg: false, ext: 0 }] }],
    current: 's', settings: { bpm: 96 }
  });
  await expect(page.locator('#choreoSel option:checked')).toHaveText('Old choreo');
  await expect(page.locator('.chip')).toContainText('Old pattern');
  await expect(page.locator('#mBpmNum')).toHaveValue('96');
  await expect(page.locator('.notice')).toHaveCount(0);
});

test('unreadable saved data is kept until it is discarded', async ({ page }) => {
  const broken = '{"patterns":[{"name":"My wh';
  await openApp(page, broken);
  await addPattern(page); // overwrites the original entry
  await page.reload();
  await expect(page.locator('.notice')).toContainText('could not be read');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-a=unreadable-download]').click()]);
  expect(readFileSync(await download.path(), 'utf8')).toBe(broken);
  const discard = page.locator('[data-a=unreadable-discard]');
  await discard.click();
  await expect(discard).toHaveText('Click again to discard');
  await discard.click();
  await expect(page.locator('.notice')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.notice')).toHaveCount(0);
});

// Every write fails, like in a full storage; reading keeps working.
const breakWrites = page => page.evaluate(() => {
  Storage.prototype.realSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
});
const repairWrites = page => page.evaluate(() => { Storage.prototype.setItem = Storage.prototype.realSetItem; });

test('a failed save is announced, and the notice goes away once saving works', async ({ page }) => {
  await openApp(page, makeState());
  await breakWrites(page);
  await addPattern(page);
  await expect(page.locator('.notice')).toContainText('not being saved');
  await repairWrites(page);
  await addPattern(page);
  await expect(page.locator('.notice')).toHaveCount(0);
  expect((await savedState(page)).choreographies[0].items).toHaveLength(4);
});

test('starting with a full storage loads the saved work', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.full) Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
  });
  await openApp(page, makeState());
  await page.evaluate(() => { sessionStorage.full = '1'; });
  await page.reload();
  await expect(page.locator('#choreoSel option:checked')).toHaveText('Test choreo');
});

test('unreadable data is not overwritten when there is no room for a copy', async ({ page }) => {
  // Only the extra copy doesn't fit; overwriting the original would succeed.
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.includes(':unreadable:')) throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, k, v);
    };
  });
  await openApp(page, 'broken');
  await addPattern(page);
  await expect(page.locator('.notice')).toHaveCount(2);
  expect(await page.evaluate(k => localStorage.getItem(k), KEY)).toBe('broken');
});

test('the metronome uses the volume of imported data', async ({ page }) => {
  await openApp(page, makeState(undefined, { volume: 0.7 }));
  const play = page.locator('[data-a=m-play]');
  await play.click();
  await play.click();
  await importText(page, JSON.stringify(makeState(undefined, { volume: 0.25 })));
  await play.click();
  await expect.poll(() => page.evaluate(() => metro.master.gain.value)).toBeCloseTo(0.25, 3);
});

test('a refused copy of an export is reported', async ({ page }) => {
  await openApp(page, makeState());
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
    document.execCommand = () => false;
  });
  await menu(page, 'export');
  await page.locator('[data-a=copy-exp]').click();
  await expect(page.locator('.toast')).toContainText('Copying failed');
});
