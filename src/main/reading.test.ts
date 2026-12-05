import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readingGrade } from './reading.ts';

const text = [
  '# Notes',
  '',
  'Short one.',
  '',
  '```',
  'This code line is long but it is code and not prose at all.',
  '```',
  '',
  'This sentence is the longest one in the [whole](./A.md#x) file by far.',
  '',
].join('\r\n');

describe('readingGrade', () => {
  it('grades prose and finds the line of each long sentence', () => {
    const grade = readingGrade(text);
    assert.equal(grade.sentences, 2);
    assert.ok(grade.grade > 0);
    const first = grade.longest.at(0);
    const second = grade.longest.at(1);
    assert.ok(first);
    assert.equal(first.line, 9);
    assert.match(first.text, /^This sentence is the longest/);
    assert.equal(second?.line, 3);
  });

  it('gives grade 0 for a file with no prose', () => {
    const grade = readingGrade('# Title\n');
    assert.equal(grade.grade, 0);
    assert.deepEqual(grade.longest, []);
  });
});
