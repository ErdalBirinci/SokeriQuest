import fs from 'node:fs';

import { expect, test } from '@playwright/test';

/**
 * The two behaviours that were fixed by hand and would break silently.
 *
 * Neither is visible to the unit tests: one is how the debrief rebuilds the day
 * it was handed ("Play again"), the other is which five checks a fingerstick
 * day has. Both used to be read from whatever the previous screen had set, so
 * they only fail after playing more than one day in the same tab.
 */

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

test.beforeEach(async ({ page }) => {
  // the first-visit safety gate is a real screen; these are not first visits
  await page.addInitScript(() => localStorage.setItem('sq:gate', '1'));
});

/** Plays the rest of the day with the first option at every situation. */
async function finishDay(page) {
  await page.evaluate(() => {
    const g = window.__sokeri.game;
    g.status = 'running';
    let guard = 0;
    while (g.status !== 'ended' && guard++ < 5000) {
      if (g.status === 'event') {
        const ev = g.events.find((e) => e.id === g.pendingEventId);
        g.applyOption(ev.options[0], ev);
        continue;
      }
      g.advanceTime(60);
    }
    // a click on an option closes the situation first; this loop does not
    document.getElementById('overlayEvent')?.classList.remove('open');
  });
  await expect(page.locator('#overlayEnd')).toHaveClass(/open/);
}

test('"Play again" keeps the condition and the effect it starts the day with', async ({ page }) => {
  // a date the pool turns into "A short night behind you" (sens 1.12 for 8 h):
  // the point is a condition with a real start effect, on any calendar day
  await page.clock.install({ time: new Date('2026-01-02T09:00:00') });
  const errors = watchErrors(page);
  await page.goto('/game.html');
  await page.locator('#stripToday').click();
  await page.locator('#introStart').click();

  // read the day the app itself says this date is, not a copy of the pool here
  const condition = await page.evaluate(async () => {
    const { dailyFor } = await import('/js/daily.js');
    return dailyFor(new Date());
  });
  expect(condition.label).toBe('A short night behind you');
  expect(condition.tweak).toBeTruthy();

  const read = () => page.evaluate(() => {
    const sc = window.__sokeri.game.scenario;
    return {
      label: sc.dailyLabel,
      effects: (sc.startEffects || []).map((e) => ({
        type: e.type, value: e.value, dur: e.dur, label: e.label,
      })),
    };
  });

  const before = await read();
  expect(before.label).toBe(condition.label);
  expect(before.effects).toContainEqual(condition.tweak);

  await finishDay(page);
  await page.locator('#endRetry').click();

  await expect(page.locator('#overlayIntro')).toHaveClass(/open/);
  await expect(page.locator('#introKicker')).toContainText(/Today's day:/i);
  // the label alone would pass if the retry rebuilt the plain day under it;
  // the effect the condition adds is the part that changes the run
  const after = await read();
  expect(after).toEqual(before);
  expect(after.effects).toContainEqual(condition.tweak);
  expect(errors).toEqual([]);
});

test('"Play again" keeps what yesterday left behind in the week', async ({ page }) => {
  // day four of a week whose day three was training: the carry is the point
  await page.addInitScript(() => {
    localStorage.setItem('sq:week', JSON.stringify({
      i: 3,
      carry: { type: 'sens', value: 1.15, dur: 720, label: "Yesterday's training" },
      results: [
        { id: 'firstDay', tir: 90 },
        { id: 'workdayStress', tir: 88 },
        { id: 'trainingDay', tir: 80 },
      ],
    }));
  });
  const errors = watchErrors(page);
  await page.goto('/game.html');
  await expect(page.locator('#stripWeek')).toContainText(/day 4 of 5/i);
  await page.locator('#stripWeek').click();
  await page.locator('#introStart').click();

  const read = () => page.evaluate(() => ({
    weekDay: window.__sokeri.game.scenario.weekDay,
    why: window.__sokeri.game.scenario.weekWhy || '',
    carry: (window.__sokeri.game.scenario.startEffects || [])
      .some((e) => e.label === "Yesterday's training"),
  }));

  const before = await read();
  expect(before.weekDay).toBe(4);
  expect(before.carry).toBe(true);
  expect(before.why).toMatch(/glycogen|insulin/i);

  await finishDay(page);
  await page.locator('#endRetry').click();

  await expect(page.locator('#overlayIntro')).toHaveClass(/open/);
  const after = await read();
  expect(after.weekDay).toBe(4);
  expect(after.carry).toBe(true);
  expect(after.why).toMatch(/glycogen|insulin/i);
  expect(errors).toEqual([]);
});

test('the days leave the browser as a file and come back', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/game.html');
  // one finished day, in the shape history.js writes, so the file has content
  await page.evaluate(() => localStorage.setItem('sq:days', JSON.stringify([{ s: 'firstDay', t: 420, g: [110, 120] }])));

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#exportData').click(),
  ]);
  const text = fs.readFileSync(await download.path(), 'utf8');
  expect(JSON.parse(text).app).toBe('sokeriquest-backup');

  page.on('dialog', (dialog) => dialog.accept());
  await page.setInputFiles('#importFile', {
    name: 'sokeriquest.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  });
  await expect(page.locator('#dataNote')).toContainText(/Imported/);
  expect(errors).toEqual([]);
});

test('a day can be chosen and started with the keyboard alone', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/game.html');

  const tabUntil = async (predicate, max = 30) => {
    for (let i = 0; i < max; i += 1) {
      if (await page.evaluate(predicate)) return true;
      await page.keyboard.press('Tab');
    }
    return page.evaluate(predicate);
  };

  expect(await tabUntil(() => Boolean(document.activeElement?.closest?.('#scenGrid')))).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.locator('#overlayIntro')).toHaveClass(/open/);

  expect(await tabUntil(() => document.activeElement?.id === 'introStart')).toBe(true);
  await page.keyboard.press('Enter');

  await expect(page.locator('#overlayIntro')).not.toHaveClass(/open/);
  await expect(page.locator('#clock')).toBeVisible();
  // the spoken glucose value is part of the accessibility promise, not decoration
  await expect(page.locator('#srStatus')).toHaveAttribute('aria-live', 'polite');
  expect(errors).toEqual([]);
});

test('fingerstick checks follow the day being started, not the last one', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/game.html');

  // a four-hour drill first: five checks every sixty minutes
  await page.locator('#mistakeGrid [data-scen="microLateBolus"]').click();
  await page.locator('#introStart').click();
  await page.locator('#btnBlind').click();

  const checks = () => page.evaluate(() => ({
    panel: window.__sokeri.ui.blindChecks,
    chart: window.__sokeri.ui.chart.checkTimes,
  }));
  expect(await checks()).toEqual({ panel: [0, 60, 120, 180, 240], chart: [0, 60, 120, 180, 240] });

  // back to the picker, then a full day with blind mode still on: the checks
  // must stretch to the new duration instead of staying on the drill's
  await page.evaluate(() => window.__sokeri.ui.showSelect());
  await page.locator('#scenGrid .scen-card').first().click();
  await page.locator('#introStart').click();
  expect(await checks()).toEqual({
    panel: [0, 360, 720, 1080, 1440],
    chart: [0, 360, 720, 1080, 1440],
  });
  expect(errors).toEqual([]);
});
