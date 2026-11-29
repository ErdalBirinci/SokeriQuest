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

test('"Play again" keeps the condition today\'s day was handed out with', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/game.html');
  await page.locator('#stripToday').click();
  await page.locator('#introStart').click();

  const before = await page.evaluate(() => window.__sokeri.game.scenario.dailyLabel);
  expect(before).toBeTruthy();

  await finishDay(page);
  await page.locator('#endRetry').click();

  await expect(page.locator('#overlayIntro')).toHaveClass(/open/);
  await expect(page.locator('#introKicker')).toContainText(/Today's day:/i);
  // the label is what the retry used to lose along with the start effect
  expect(await page.evaluate(() => window.__sokeri.game.scenario.dailyLabel)).toBe(before);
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
