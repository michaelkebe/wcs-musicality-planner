// Does everything open and work at all? Also runs on the unbuilt source and on a phone layout.
const { test, expect, makeState, openApp, savedState, sidebarTab, menu } = require('./fixtures');

test('first visit shows the default library, choreography and video song', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#songSel option:checked')).toHaveText('Devil in a Dress - Teddy Swims');
  await expect(page.locator('#choreoSel option:checked')).toHaveText('Classic 6-6-6-8');
  await expect(page.locator('.chip')).toHaveCount(4);
  await expect(page.locator('.cell.hit').first()).toBeVisible();
  await expect(page.locator('.notice')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling').toBe(true);
});

test('every tab and dialog opens', async ({ page }) => {
  await openApp(page, makeState());
  await sidebarTab(page, 'song');
  await expect(page.locator('[data-a=sec-add]')).toBeVisible();
  await sidebarTab(page, 'help');
  await expect(page.locator('.side')).toContainText('Saving:');
  await sidebarTab(page, 'patterns');
  await page.locator('[data-a=pat-new]').first().click();
  await expect(page.locator('#modal-root h3')).toHaveText('New pattern');
  await page.keyboard.press('Escape');
  for (const [action, title] of [['import', 'Import'], ['export', 'Export everything']]) {
    await menu(page, action);
    await expect(page.locator('#modal-root h3')).toHaveText(title);
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-root .modal')).toHaveCount(0);
  }
  await menu(page, 'report-bug');
  await expect(page.locator('.report-modal')).toBeVisible();
});

test('a new pattern can be added to the choreography', async ({ page }) => {
  await openApp(page, makeState());
  await sidebarTab(page, 'patterns');
  await page.locator('[data-a=pat-new]').first().click();
  await page.locator('#pName').fill('<b>Tuck & Turn</b>');
  await page.locator('[data-a=e-save]').click();
  const card = page.locator('.side').getByText('<b>Tuck & Turn</b>', { exact: true });
  await expect(card, 'the name is shown as text, not HTML').toBeVisible();
  await card.click();
  const s = await savedState(page);
  const added = s.patterns.find(p => p.name === '<b>Tuck & Turn</b>');
  expect(s.choreographies[0].items.map(i => i.pid)).toEqual(['eight', 'six', added.id]);
});

test('the metronome plays, moves the playhead and stops', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'headless WebKit has no audio device, so its audio clock never starts');
  await openApp(page, makeState());
  await page.locator('[data-a=m-play]').click();
  await expect(page.locator('[data-a=m-play]')).toContainText('Stop');
  // Real time: a beat lasts only 0.5 s, so wait for this one or any later one.
  const playhead = () => page.evaluate(() => Number(document.querySelector('.cell.now')?.dataset.g ?? -1));
  await expect.poll(playhead).toBeGreaterThanOrEqual(2);
  await page.locator('[data-a=m-play]').click();
  await expect(page.locator('.cell.now')).toHaveCount(0);
});

test('a song without a video makes no external requests', async ({ page, external }) => {
  await openApp(page, makeState());
  for (const v of ['song', 'help', 'patterns']) await sidebarTab(page, v);
  expect(external).toEqual([]);
});
