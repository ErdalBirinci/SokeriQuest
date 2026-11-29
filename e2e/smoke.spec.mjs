import { expect, test } from '@playwright/test';

/**
 * A smoke test, not a test suite: if these fail, the site is broken for a
 * visitor, not merely imperfect. Each test also fails on an uncaught page
 * error, which is how a missing module or a typo in a selector usually shows up.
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
  // the first-visit safety gate is a real screen; the smoke test is not a first visit
  await page.addInitScript(() => localStorage.setItem('sq:gate', '1'));
});

test('landing page renders and links into the game', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/index.html');
  await expect(page).toHaveTitle(/SokeriQuest/);
  await expect(page.getByRole('link', { name: /Play the demo/i }).first()).toBeVisible();
  await expect(page.locator('#landingScenarios .scenario').first()).toBeVisible({ timeout: 10_000 });
  expect(errors).toEqual([]);
});

test('a day starts, the CGM answers and the engine advances', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/game.html');
  await page.locator('.scen-card').first().click();
  await page.locator('#introStart').click();
  await expect(page.getByText(/mg\/dL/).first()).toBeVisible();
  await expect(page.locator('#chart svg, svg').first()).toBeVisible();
  // the clock moves: read it twice with a pause in between
  const clock = page.locator('#clock');
  const before = await clock.innerText();
  await page.waitForTimeout(1500);
  expect(await clock.innerText()).not.toBe(before);
  expect(errors).toEqual([]);
});

test('the carb trainer runs five rounds and scores them', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/trainer.html');
  await expect(page.locator('#roundLabel')).toHaveText(/Round 1 \/ 5/);

  for (let round = 1; round <= 5; round += 1) {
    await expect(page.locator('#roundLabel')).toHaveText(new RegExp(`Round ${round} / 5`));
    await expect(page.locator('.plate-item').first()).toBeVisible();
    await page.locator('#guess').fill(String(15 * round));
    await page.locator('#check').click();
    await expect(page.locator('#feedback')).toContainText('of carbohydrate');
    if (round < 5) await page.locator('#next').click();
  }

  await expect(page.locator('.trainer-summary')).toContainText('average error');
  await expect(page.locator('#again')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the accuracy page lists its sources', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/accuracy.html');
  await expect(page.getByRole('heading', { name: /How real is this/i })).toBeVisible();
  await expect(page.locator('.acc-table tbody tr')).toHaveCount(9);
  await expect(page.locator('.acc-refs li')).toHaveCount(7);
  await expect(page.getByText(/Not a medical device/i).first()).toBeVisible();
  expect(errors).toEqual([]);
});
