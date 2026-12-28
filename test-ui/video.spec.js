// Video songs, played by fake-youtube.js on a simulated clock: nothing here waits in real time.
const { test, expect, makeState, openApp, savedState, sidebarTab } = require('./fixtures');

// 32 counts, first 1 at 2 s, 0.5 s per count: count g starts at 2 + g / 2 seconds; the song ends at 18 s.
const VIDEO = { id: 'fakeVideo01', anchor: 2, beat: 0.5 };
const song = (video, id = 'v') => ({ id, name: 'Song ' + id, bpm: 120, sections: [{ len: 32 }], ...(video ? { video } : {}) });

async function openVideo(page, songs = [song(VIDEO)], settings) {
  await page.clock.install({ time: 0 });
  await openApp(page, makeState(songs, settings));
  await page.clock.pauseAt(60000);
  await page.clock.runFor(100);
}
const run = (page, ms) => page.clock.runFor(ms);
const now = page => page.locator('.cell.now');
const player = (page, expr) => page.evaluate(`fakeYT.player.${expr}`);
const press = (page, key) => page.keyboard.press(key);
const expectCount = (page, g) => expect(now(page)).toHaveAttribute('data-g', String(g));

test('the playhead follows the video through the lead-in and the counts', async ({ page }) => {
  await openVideo(page);
  await page.locator('[data-a=m-play]').click();
  await run(page, 1000);
  await expect(page.locator('#mPos')).toContainText('Lead-in');
  await expect(now(page)).toHaveAttribute('data-g', /^-[23]$/);
  await run(page, 1250); // 2.25 s: middle of count 1
  await expectCount(page, 0);
  await run(page, 2000); // 4.25 s
  await expectCount(page, 4);
  await press(page, 'Space');
  await run(page, 100);
  await expect(now(page)).toHaveCount(0);
  expect(await player(page, 'state')).toBe(2);
});

test('the playhead holds while the video buffers', async ({ page }) => {
  await openVideo(page);
  await page.locator('[data-a=m-play]').click();
  await run(page, 4250);
  await expectCount(page, 4);
  await player(page, 'set(3)');
  await run(page, 3000);
  await expectCount(page, 4);
  await expect(page.locator('[data-a=m-play]')).toContainText('Stop');
  await player(page, 'playVideo()');
  await run(page, 1000);
  await expectCount(page, 6);
});

test('pressing a beat jumps, and keeps a paused video paused', async ({ page }) => {
  await openVideo(page);
  await page.locator('.cell[data-g="20"]').click(); // never played: the real player would start here
  await run(page, 1000);
  expect(await player(page, 'state')).toBe(2);
  expect(await player(page, 'getCurrentTime()')).toBeCloseTo(12, 1);
  await press(page, 'Escape');
  await page.locator('[data-a=m-play]').click();
  await run(page, 500);
  await page.locator('.cell[data-g="10"]').click();
  await run(page, 700);
  await expectCount(page, 11);
  expect(await player(page, 'state')).toBe(1);
});

test('Play starts at the selected pattern', async ({ page }) => {
  await openVideo(page);
  await page.locator('.cell[data-g="9"]').click(); // selects the second pattern, counts 9-14
  await run(page, 1000);
  await expect(page.locator('[data-a=m-play]')).toContainText('#2');
  await page.locator('[data-a=m-play]').click();
  await run(page, 300);
  await expectCount(page, 8);
});

test('at the end the video loops, or stops with Loop off', async ({ page }) => {
  await openVideo(page, undefined, { loop: true });
  await page.locator('[data-a=m-play]').click();
  await run(page, 17800);
  await expectCount(page, 31);
  await run(page, 700);
  await expect(page.locator('#mPos')).toContainText('Lead-in');
  await run(page, 2000);
  await expectCount(page, 0);
  await page.locator('[data-a=m-loop]').uncheck();
  await run(page, 17000);
  await expect(page.locator('[data-a=m-play]')).toContainText('Play');
  expect(await player(page, 'state')).toBe(2);
});

test('calibrate a new link: load, set the first 1, tap the tempo, nudge', async ({ page }) => {
  await openVideo(page, [song(null)]);
  await sidebarTab(page, 'song');
  await page.locator('#ytUrl').fill('https://youtu.be/fakeVideo02');
  await page.locator('[data-a=yt-load]').click();
  await run(page, 200);
  expect((await savedState(page)).songs[0].video).toEqual({ id: 'fakeVideo02' });

  await page.locator('[data-a=m-play]').click();
  await run(page, 3000);
  await press(page, '1');
  let s = (await savedState(page)).songs[0];
  expect(s.video.anchor).toBeCloseTo(3, 1);
  expect(s.video.beat, '100 BPM placeholder').toBeCloseTo(0.6, 5);
  expect(s.bpm, 'the placeholder leaves the tempo alone').toBe(120);

  for (let i = 0; i < 12; i++) { await run(page, 640); await press(page, 't'); }
  s = (await savedState(page)).songs[0];
  expect(Math.abs(s.video.beat - 0.64)).toBeLessThan(0.005);
  expect(s.video.anchor, 'tapping keeps the first 1').toBeCloseTo(3, 1);
  expect(s.bpm).toBe(Math.round(60 / s.video.beat));

  await page.locator('[data-a=yt-nudge-beat][data-v="0.02"]').click();
  await page.locator('[data-a=yt-nudge-len][data-v="0.001"]').click();
  const n = (await savedState(page)).songs[0].video;
  expect(n.anchor - s.video.anchor).toBeCloseTo(0.02, 5);
  expect(n.beat - s.video.beat).toBeCloseTo(0.001, 5);
});

test('tapping before the first 1 is set keeps the tempo for later', async ({ page }) => {
  await openVideo(page, [song({ id: 'fakeVideo01' })]);
  await sidebarTab(page, 'song');
  await page.locator('[data-a=m-play]').click();
  await run(page, 100);
  for (let i = 0; i < 12; i++) { await run(page, 500); await press(page, 't'); }
  expect((await savedState(page)).songs[0].video, 'not calibrated yet').toEqual({ id: 'fakeVideo01' });
  await press(page, '1');
  expect(Math.abs((await savedState(page)).songs[0].video.beat - 0.5)).toBeLessThan(0.005);
});

test('editing keeps the video running, switching songs stops it', async ({ page }) => {
  await openVideo(page, [song(VIDEO), song({ ...VIDEO, id: 'fakeVideo02' }, 'w'), song(null, 'plain')]);
  await page.locator('[data-a=m-play]').click();
  await run(page, 3250);
  await page.locator('.side [data-a=add]').first().click();
  await run(page, 1000);
  await expectCount(page, 4);
  expect(await page.evaluate('fakeYT.created'), 'the player was not reloaded').toEqual(['fakeVideo01']);

  await page.evaluate('window.firstPlayer = fakeYT.player');
  await page.locator('#songSel').selectOption('w');
  await run(page, 200);
  expect(await page.evaluate('fakeYT.created')).toEqual(['fakeVideo01', 'fakeVideo02']);
  expect(await page.evaluate('firstPlayer.destroyed')).toBe(true);
  await page.evaluate("firstPlayer.emit('onStateChange', 1)"); // a late event of the old player
  await expect(page.locator('[data-a=m-play]')).toContainText('Play');

  await page.locator('#songSel').selectOption('plain');
  await expect(page.locator('#ytHost')).toBeHidden();
  await expect(page.locator('[data-a=m-count]')).toBeVisible();
});

test('removing the video returns the song to the metronome', async ({ page }) => {
  await openVideo(page);
  await expect(page.locator('[data-a=m-count]')).toHaveCount(0);
  await sidebarTab(page, 'song');
  await page.locator('[data-a=yt-remove]').click();
  await page.locator('[data-a=yt-remove]').click();
  await expect(page.locator('[data-a=m-count]')).toBeVisible();
  const s = (await savedState(page)).songs[0];
  expect(s.video).toBeUndefined();
  expect(s.bpm).toBe(120);
});

test('a video that cannot be embedded shows why, and the song stays editable', async ({ page }) => {
  await openVideo(page, [song({ id: 'errorVideo1' })]);
  await sidebarTab(page, 'song');
  await expect(page.locator('.yt-status')).toContainText('does not allow embedding');
  await page.locator('[data-a=sec-add]').click();
  expect((await savedState(page)).songs[0].sections).toHaveLength(2);
});

test('tapping starts over after the video was rewound', async ({ page }) => {
  await openVideo(page);
  const tap = async (n, ms) => { for (let i = 0; i < n; i++) { await press(page, 't'); await run(page, ms); } };
  await page.locator('[data-a=m-play]').click();
  await run(page, 8000);
  await tap(4, 500);
  await press(page, 'Space');
  await run(page, 300);
  await press(page, 'Space'); // plays from the beginning
  await run(page, 1000);
  await tap(8, 400);
  expect(await page.evaluate('yt.taps.length')).toBe(8);
  expect((await savedState(page)).songs[0].video.beat).toBeCloseTo(0.4, 1);
});

test('setting the first 1 again keeps the nudged beat length', async ({ page }) => {
  await openVideo(page);
  await sidebarTab(page, 'song');
  await page.locator('[data-a=m-play]').click();
  await run(page, 1000);
  for (let i = 0; i < 6; i++) { await press(page, 't'); await run(page, 500); }
  await page.locator('[data-a=yt-nudge-len][data-v="0.001"]').click();
  const { beat } = (await savedState(page)).songs[0].video;
  await press(page, '1');
  const v = (await savedState(page)).songs[0].video;
  expect(v.beat).toBe(beat);
  expect(v.anchor).toBeCloseTo(4, 0);
});

for (const [what, video] of [['ends before the song structure', VIDEO], ['is not calibrated', { id: 'fakeVideo01' }]]) {
  test(`Loop restarts a video that ${what}`, async ({ page }) => {
    await openVideo(page, [song(video)], { loop: true });
    const play = page.locator('[data-a=m-play]');
    await play.click();
    await run(page, 10000);
    await player(page, 'set(0, 10)'); // ended
    await run(page, 1000);
    expect(await player(page, 'state')).toBe(1);
    expect(await player(page, 'getCurrentTime()')).toBeLessThan(1.5);
    await expect(play).toContainText('Stop');
    await page.locator('[data-a=m-loop]').uncheck();
    await player(page, 'set(0, 10)');
    await run(page, 1000);
    expect(await player(page, 'state')).toBe(0);
    await expect(play).toContainText('Play');
  });
}

test('the timeline shows the lead-in, counted back from the first 1', async ({ page }) => {
  await openVideo(page, [song({ ...VIDEO, anchor: 5.2 })]); // 10 full beats and 0.2 s
  const lead = page.locator('.cell.lead');
  await expect(lead).toHaveText(['7', '8', '1', '2', '3', '4', '5', '6', '7', '8']);
  await page.locator('[data-a=m-play]').click();
  await run(page, 100); // before the first full beat
  await expect(page.locator('#mPos')).toContainText('Lead-in');
  await expect(now(page)).toHaveCount(0);
  await run(page, 4850); // 4.95 s
  await expectCount(page, -1);
  await expect(page.locator('#mPos')).toContainText('Lead-in · 8 up');
  await run(page, 500);
  await expectCount(page, 0);
  await page.locator('.cell[data-g="-6"]').click(); // jump back into the lead-in
  await run(page, 300);
  await expectCount(page, -6);
  await press(page, 'Space');
  await run(page, 100);
  await expect(now(page)).toHaveCount(0);
  await page.locator('.cell[data-g="-1"]').click();
  await run(page, 1000);
  expect(await player(page, 'getCurrentTime()')).toBeCloseTo(4.7, 1);
  expect(await player(page, 'state')).toBe(2);
});

test('no lead-in without a calibration', async ({ page }) => {
  await openVideo(page, [song({ id: 'fakeVideo01' })]);
  await expect(page.locator('.cell[data-g="0"]')).toBeVisible();
  await expect(page.locator('.cell.lead')).toHaveCount(0);
});
