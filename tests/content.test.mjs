import test from 'node:test';
import assert from 'node:assert/strict';

import { validate, languageProblems } from '../tools/validate.mjs';

test('scenario content is internally consistent', () => {
  const problems = validate();
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('no non-English text is left in the project', () => {
  const problems = languageProblems();
  assert.deepEqual(problems, [], problems.join('\n'));
});
