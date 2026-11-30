import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * axe sees what the smoke test cannot: a control without a name, a heading
 * order that skips, a contrast pair that fails. Both screens are checked on the
 * phone viewport the game is designed for.
 */

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sq:gate', '1'));
});

async function violations(page, path) {
  await page.goto(path);
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.help} — ${violation.nodes
        .map((node) => node.target.join(' '))
        .join(', ')}`,
  );
}

test('the landing page has no WCAG A/AA violations', async ({ page }) => {
  expect(await violations(page, '/index.html')).toEqual([]);
});

test('the game screen has no WCAG A/AA violations', async ({ page }) => {
  expect(await violations(page, '/game.html')).toEqual([]);
});
