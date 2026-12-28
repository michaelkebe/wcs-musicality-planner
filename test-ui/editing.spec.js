// Editing the choreography and songs: two-click buttons, number fields, selection.
const { test, expect, makeState, openApp, savedState, sidebarTab } = require('./fixtures');

const plain = id => ({ id, name: 'Song ' + id, bpm: 120, sections: [{ len: 32 }] });

test('picking another song disarms Delete', async ({ page }) => {
  await openApp(page, makeState([plain('a'), plain('b')]));
  const del = page.locator('[data-a=song-del]');
  await del.click();
  await expect(del).toHaveText('Delete?');
  await page.locator('#songSel').selectOption('b');
  await expect(del).toHaveText('✕');
  await del.click();
  expect((await savedState(page)).songs).toHaveLength(2);
  await del.click();
  expect((await savedState(page)).songs.map(s => s.id)).toEqual(['a']);
});

test('a click on empty space or a beat disarms Clear', async ({ page }) => {
  await openApp(page, makeState());
  const clear = page.locator('[data-a=choreo-clear]');
  for (const other of ['.stats', '.cell[data-g="0"]', '.cell[data-g="40"]']) {
    await clear.click();
    await expect(clear).toHaveText('Click again to clear');
    await page.locator(other).click({ position: { x: 3, y: 3 } });
    await expect(clear).toHaveText('Clear');
  }
  await expect(page.locator('.chip')).toHaveCount(2);
});

test('disarming keeps the text typed into a rename field', async ({ page }) => {
  await openApp(page, makeState());
  await page.locator('[data-a=choreo-ren]').click();
  await page.locator('#choreoRenameInp').fill('New name');
  await page.locator('[data-a=choreo-ren-ok]').focus(); // the field's change event comes before arming
  await page.evaluate(() => { ui.choreoClearArm = true; });
  await page.locator('[data-a=choreo-ren-ok]').click();
  expect((await savedState(page)).choreographies[0].name).toBe('New name');
});

test('another click in the pattern editor disarms Delete', async ({ page }) => {
  await openApp(page, makeState());
  await page.locator('[data-a=pat-edit]').first().click();
  const del = page.locator('[data-a=e-del]');
  await del.click();
  await expect(del).toHaveText('Click again: delete everywhere');
  await page.locator('[data-a=e-hit]').first().click();
  await expect(del).toHaveText('Delete');
});

test('decimals in number fields are rounded', async ({ page }) => {
  await openApp(page, makeState());
  const enter = async (sel, v) => { await page.locator(sel).first().fill(v); await page.locator(sel).first().press('Tab'); };
  await enter('[data-a=choreo-start]', '2.5');
  await expect(page.locator('[data-a=choreo-start]')).toHaveValue('3');
  await expect(page.locator('.stats')).toContainText('from count 3');
  await sidebarTab(page, 'song');
  await enter('[data-a=sec-len]', '12.4');
  await expect(page.locator('.sec-h').first()).toContainText('counts 1–12');
  await sidebarTab(page, 'patterns');
  await page.locator('[data-a=pat-edit]').first().click();
  await enter('#pLen', '7.6');
  await page.locator('[data-a=e-save]').click();
  const s = await savedState(page);
  expect([s.choreographies[0].start, s.songs[0].sections[0].len, s.patterns[0].len]).toEqual([3, 12, 8]);
});

test('the timeline is not left dimmed when the selected card is gone', async ({ page }) => {
  await openApp(page, makeState());
  const select = () => page.locator('.chip .t').first().click();
  await select();
  await expect(page.locator('.cell.dim')).toHaveCount(6);
  await page.locator('[data-a=choreo-dup]').click();
  await expect(page.locator('.cell.dim')).toHaveCount(0);
  await select();
  await page.locator('[data-a=pat-edit][data-id=eight]').click();
  await page.locator('[data-a=e-del]').click();
  await page.locator('[data-a=e-del]').click();
  await expect(page.locator('.chip')).toHaveCount(1);
  await expect(page.locator('.cell.dim')).toHaveCount(0);
});

test('the next phrase change after the last section is the end of the song', async ({ page }) => {
  await openApp(page, makeState([plain('a')])); // 14 of 32 counts are used
  await expect(page.locator('.stat').nth(2)).toContainText('18 · 2 to next 1');
});

test('library badges look past the end of the song', async ({ page }) => {
  const s = makeState([{ ...plain('a'), sections: [{ len: 16 }] }]);
  s.patterns.push({ id: 'ten', name: 'Ten', len: 10, hits: [9], color: '#a463f2', note: '' });
  s.choreographies[0].items = [{ uid: 'u1', pid: 'eight', rg: false, ext: 0 }];
  await openApp(page, s);
  await expect(page.locator('.pcard', { hasText: 'Ten' }).locator('.badges')).toHaveText('9 → Phrase change');
  await page.locator('[data-a=add][data-id=ten]').first().click();
  await expect(page.locator('table.hits tr').last()).toContainText('Phrase change');
});

test('Fill for phrases explains why it cannot fill', async ({ page }) => {
  const s = makeState();
  s.choreographies[0].start = 100; // the song has 64 counts
  await openApp(page, s);
  await page.locator('[data-a=choreo-fill]').click();
  await page.locator('[data-a=choreo-fill]').click();
  await expect(page.locator('.toast')).toContainText('after the end of the song');
  await expect(page.locator('.chip')).toHaveCount(2);
});

test('the Song tab shows tempo changes from the player bar', async ({ page }) => {
  await openApp(page, makeState());
  await sidebarTab(page, 'song');
  await page.locator('[data-a=m-bpm-step][data-v="1"]').click();
  await expect(page.locator('.side h2')).toContainText('121 BPM');
  await page.locator('#mBpmRange').fill('90');
  await expect(page.locator('.side h2')).toContainText('90 BPM');
});

test('holding Space starts playback once', async ({ page }) => {
  await openApp(page, makeState());
  await page.keyboard.down('Space');
  await page.keyboard.down('Space'); // a repeat, like a held key sends
  await expect(page.locator('[data-a=m-play]')).toContainText('Stop');
});

test('an open rename field does not move on to another choreography', async ({ page }) => {
  await openApp(page, makeState());
  const field = page.locator('#choreoRenameInp');
  for (const other of ['choreo-new', 'choreo-dup', 'choreo-del']) {
    await page.locator('[data-a=choreo-ren]').click();
    await expect(field).toBeVisible();
    await page.locator(`[data-a=${other}]`).click();
    if (other === 'choreo-del') await page.locator(`[data-a=${other}]`).click();
    await expect(field).toHaveCount(0);
  }
});

test('deleting the only choreography leaves a fresh one', async ({ page }) => {
  const s = makeState();
  s.choreographies[0].start = 9;
  await openApp(page, s);
  await page.locator('[data-a=choreo-del]').click();
  await page.locator('[data-a=choreo-del]').click();
  expect((await savedState(page)).choreographies).toEqual([{ id: 'ch', name: 'Choreography 1', start: 1, items: [] }]);
});

test('on a phone, renaming a choreography shows the name field from any view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openApp(page, makeState());
  await sidebarTab(page, 'patterns');
  await page.locator('[data-a=choreo-ren]').click();
  await expect(page.locator('#choreoRenameInp')).toBeFocused();
});

test('renaming a long imported pattern keeps its length and hit points', async ({ page }) => {
  const s = makeState();
  Object.assign(s.patterns[0], { len: 40, hits: [5, 37] });
  await openApp(page, s);
  await page.locator('[data-a=pat-edit]').first().click();
  await page.locator('#pName').fill('Long one');
  await page.locator('[data-a=e-save]').click();
  expect((await savedState(page)).patterns[0]).toMatchObject({ name: 'Long one', len: 40, hits: [5, 37] });
});

test('a cancelled drag is forgotten', async ({ page }) => {
  await openApp(page, makeState());
  await page.evaluate(() => {
    const fire = (i, type) => document.querySelectorAll('.chip')[i].dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }));
    fire(1, 'dragstart'); fire(1, 'dragend');
    fire(0, 'drop'); // something from outside the app
  });
  await expect(page.locator('.chip .name')).toHaveText(['Eight', 'Six']);
});

test('the start count can be stepped with the arrow keys', async ({ page }) => {
  await openApp(page, makeState());
  await page.locator('[data-a=choreo-start]').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
  await expect(page.locator('.stats')).toContainText('from count 4');
});

test('the first click after typing into a field counts', async ({ page }) => {
  await openApp(page, makeState());
  await sidebarTab(page, 'song');
  const name = page.locator('[data-a=sec-name]').first(), len = page.locator('[data-a=sec-len]').first();
  await name.fill('Intro');
  await page.locator('[data-a=sec-add]').click();
  await expect(page.locator('[data-a=sec-name]')).toHaveCount(3);
  await expect(name).toHaveValue('Intro');
  await name.fill('Verse');
  await len.click(); // into the next field
  await expect(len).toBeFocused();
  await expect(page.locator('.sec-h').first()).toContainText('Verse');
  await len.fill('16');
  await page.locator('.stats').click(); // empty space
  await expect(page.locator('.sec-h').first()).toContainText('counts 1–16');
});

test('typed text survives an update of the page', async ({ page }) => {
  await openApp(page, makeState());
  await sidebarTab(page, 'song');
  const name = page.locator('[data-a=sec-name]').first();
  await name.pressSequentially('Intro');
  await page.keyboard.press('ArrowLeft');
  await page.evaluate(() => render()); // like the end of playback
  await expect(name).toHaveValue('Intro');
  await expect(name).toBeFocused();
  await page.evaluate(() => render());
  await page.locator('[data-a=sec-add]').click(); // nothing typed since the update
  let s = await savedState(page);
  expect(s.songs[0].sections).toEqual([{ len: 32, name: 'Intro' }, { len: 32 }, { len: 32 }]);
  await name.focus();
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await page.locator('[data-a=m-play]').click();
  await expect(name).toHaveValue('Intro!');
  await expect(page.locator('.sec-h').first()).toContainText('Intro!');
  await page.keyboard.press('Space');
  await expect(page.locator('[data-a=m-play]')).toContainText('Play');

  await page.locator('#mBpmNum').fill('300');
  await page.keyboard.press('Tab');
  await page.evaluate(() => render());
  await expect(page.locator('#mBpmNum')).toHaveValue('220');
  await page.locator('[data-a=choreo-ren]').click();
  await page.locator('#choreoRenameInp').fill('New name');
  await page.locator('[data-a=set-fives]').click();
  await page.locator('[data-a=choreo-ren-ok]').click();
  s = await savedState(page);
  expect([s.songs[0].bpm, s.choreographies[0].name]).toEqual([220, 'New name']);
});

test('with Loop off, making the song shorter than the playhead stops playback', async ({ page }) => {
  await openApp(page, makeState([{ ...plain('a'), sections: [{ len: 32 }, { len: 32 }] }], { loop: false }));
  await sidebarTab(page, 'song');
  await page.locator('[data-a=m-play]').click();
  await page.locator('.cell[data-g="50"]').click();
  await page.locator('[data-a=sec-del]').last().click();
  await expect(page.locator('[data-a=m-play]')).toContainText('Play', { timeout: 3000 });
});

test('on a phone, only the open view is highlighted', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openApp(page, makeState());
  await expect(page.locator('.mnav .on')).toHaveText(['Timeline']);
  await sidebarTab(page, 'patterns');
  await expect(page.locator('.mnav .on')).toHaveText(['Patterns']);
});
