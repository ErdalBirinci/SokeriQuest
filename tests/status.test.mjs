/**
 * The hub reads this next to the deployed site to show which build a visitor is
 * looking at. The version is the one in the manifests, so the two cannot drift:
 * validate-site.js fails when they differ.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

test('status.json names the tool and the page it describes', () => {
  const status = read('status.json');
  assert.equal(status.name, 'SokeriQuest');
  assert.equal(status.url, 'https://erdalbirinci.github.io/SokeriQuest/');
  assert.match(status.version, /^\d+\.\d+\.\d+$/);
});

test('status.json version matches package.json', () => {
  assert.equal(read('status.json').version, read('package.json').version);
});
