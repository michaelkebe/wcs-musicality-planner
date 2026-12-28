// Editing the choreography and songs: two-click buttons, number fields, selection.
const { test, expect, makeState, openApp, savedState, sidebarTab } = require('./fixtures');

const plain = id => ({ id, name: 'Song ' + id, bpm: 120, sections: [{ len: 32 }] });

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
