/**
 * Writes status.json next to the published pages. The Sokeri Labs hub fetches it
 * for the version chip on its SokeriQuest card, so the file has to carry the
 * version in package.json. It used to be committed by hand, which meant a
 * release could leave the chip on the previous number.
 *
 * Usage: node scripts/status.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export async function buildStatus(root = ROOT) {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  return `${JSON.stringify(
    {
      name: 'SokeriQuest',
      title: 'SokeriQuest',
      url: 'https://erdalbirinci.github.io/SokeriQuest/',
      version: pkg.version,
    },
    null,
    2,
  )}\n`;
}

export async function writeStatus(root = ROOT) {
  const json = await buildStatus(root);
  await writeFile(join(root, 'status.json'), json);
  return json;
}

// Importing the module from a test must not touch the disk.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeStatus();
}
