import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

import { loadMarkdownFile } from './markdownFile.ts';

const standardDoc = [
  '# Guide',
  '',
  '[Back to README](./README.md)',
  '',
  '| [Setup](#setup) | [Usage](#usage) |',
  '',
  '## Setup',
  '',
  'Install it.',
  '',
  '### Windows',
  '',
  'Run the installer.',
  '',
  '[Back to Top](#guide)',
  '',
  '## Usage',
  '',
  'Use it.',
  '',
  '[Back to Top](#guide)',
  '',
  '---',
  '',
  '[Back to README](./README.md)',
  '',
];

describe('loadMarkdownFile', () => {
  let root = '';

  before(async () => {
    root = await mkdtemp(join(tmpdir(), 'mdsect-file-'));
    await writeFile(join(root, 'README.md'), '# Readme\n');
    await writeFile(join(root, 'GUIDE.md'), standardDoc.join('\n'));
    await writeFile(join(root, 'CRLF.md'), standardDoc.join('\r\n'));
    await writeFile(join(root, 'untitled.md'), 'No title here.\n');
  });

  after(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('returns the text, outline, and problems of a clean file', () => {
    const result = loadMarkdownFile(join(root, 'GUIDE.md'), 'GUIDE.md');
    assert.ok(result.ok, result.ok ? '' : result.error);
    assert.equal(result.value.path, 'GUIDE.md');
    assert.equal(result.value.eol, 'LF');
    assert.deepEqual(result.value.outline, {
      ok: true,
      value: [
        { text: 'Guide', level: 1, slug: 'guide', section: -2 },
        { text: 'Setup', level: 2, slug: 'setup', section: 0 },
        { text: 'Windows', level: 3, slug: 'windows', section: 0 },
        { text: 'Usage', level: 2, slug: 'usage', section: 1 },
      ],
    });
    assert.deepEqual(result.value.problems, { ok: true, value: [] });
  });

  it('keeps the text of a CRLF file exactly as it is on disk', () => {
    const result = loadMarkdownFile(join(root, 'CRLF.md'), 'CRLF.md');
    assert.ok(result.ok);
    assert.equal(result.value.eol, 'CRLF');
    assert.equal(result.value.text, standardDoc.join('\r\n'));
  });

  it('still loads a file mdsect cannot parse', () => {
    const result = loadMarkdownFile(join(root, 'untitled.md'), 'untitled.md');
    assert.ok(result.ok);
    assert.equal(result.value.outline.ok, false);
    assert.ok(result.value.problems.ok);
    assert.ok(result.value.problems.value.length > 0);
  });

  it('returns an error for a missing file', () => {
    const result = loadMarkdownFile(join(root, 'missing.md'), 'missing.md');
    assert.equal(result.ok, false);
  });
});
