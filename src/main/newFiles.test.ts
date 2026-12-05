import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { checkFile } from '@richardmcquiston01/mdsect';

import type { NewProjectRequest } from '../shared/ipc.ts';
import {
  createLinkedFile,
  createProjectReadme,
  linkTarget,
  loadAuthorDefaults,
  parseNewProjectRequest,
  projectEol,
  saveAuthorDefaults,
} from './newFiles.ts';

const author: NewProjectRequest = {
  title: '',
  authorName: 'Test Author',
  authorEmail: 'author@example.com',
  website: 'https://example.com/',
  license: 'MIT',
};

describe('new files', () => {
  let root = '';
  const read = (name: string) => readFile(join(root, name), 'utf8');

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mdsect-new-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('writes a README from the template that passes mdsect check', async () => {
    const created = createProjectReadme(root, author, 2026);
    assert.ok(created.ok, created.ok ? '' : created.error);
    const text = await read('README.md');
    assert.match(text, /^# mdsect-new-/);
    assert.match(text, /Author: \[Test Author\]\(mailto:author@example\.com\)/);
    assert.match(text, /\(c\)2026 Test Author/);
    const problems = checkFile(join(root, 'README.md'));
    assert.ok(problems.ok);
    assert.deepEqual(problems.value, []);
  });

  it('uses the given title, and never overwrites a README', async () => {
    assert.ok(createProjectReadme(root, { ...author, title: 'My Docs' }).ok);
    assert.match(await read('README.md'), /^# My Docs/);
    const again = createProjectReadme(root, author);
    assert.ok(!again.ok);
    assert.match(again.error, /already has a README\.md/);
  });

  it('creates a linked file in a new subfolder, in the README line ending', async () => {
    await writeFile(join(root, 'README.md'), '# Readme\r\n');
    assert.equal(projectEol(root), '\r\n');
    const created = createLinkedFile(root, {
      path: 'docs/Setup Guide.md',
      title: 'Setup Guide',
    });
    assert.ok(created.ok, created.ok ? '' : created.error);
    assert.equal(created.value, 'docs/Setup Guide.md');
    assert.equal(
      await read('docs/Setup Guide.md'),
      '# Setup Guide\r\n\r\n[Back to README](../README.md)\r\n'
    );
  });

  it('refuses an existing file, a blank title, and paths outside', async () => {
    await writeFile(join(root, 'TAKEN.md'), '# Taken\n');
    const taken = createLinkedFile(root, { path: 'TAKEN.md', title: 'T' });
    assert.ok(!taken.ok);
    assert.match(taken.error, /already exists/);
    assert.equal(
      createLinkedFile(root, { path: 'NEW.md', title: '' }).ok,
      false
    );
    assert.equal(
      createLinkedFile(root, { path: '../NEW.md', title: 'New' }).ok,
      false
    );
    assert.equal(
      createLinkedFile(root, { path: 'notes.txt', title: 'New' }).ok,
      false
    );
  });

  it('remembers author details, and gives blanks for a broken file', async () => {
    const file = join(root, 'settings', 'settings.json');
    const { authorName, authorEmail, website, license } = author;
    const defaults = { authorName, authorEmail, website, license };
    assert.ok(saveAuthorDefaults(file, defaults).ok);
    assert.deepEqual(loadAuthorDefaults(file), defaults);
    await writeFile(file, '{ not json');
    assert.equal(loadAuthorDefaults(file).authorName, '');
  });
});

describe('linkTarget', () => {
  const root = tmpdir();

  it('links across folders, to the top or a section', () => {
    assert.deepEqual(linkTarget(root, 'docs/A.md', 'README.md', ''), {
      ok: true,
      value: '../README.md',
    });
    assert.deepEqual(linkTarget(root, 'README.md', 'docs/A.md', 'usage'), {
      ok: true,
      value: './docs/A.md#usage',
    });
  });

  it('uses a bare anchor within one file', () => {
    assert.deepEqual(linkTarget(root, 'A.md', 'A.md', 'usage'), {
      ok: true,
      value: '#usage',
    });
    assert.equal(linkTarget(root, 'A.md', 'A.md', '').ok, false);
  });

  it('refuses paths outside the project', () => {
    assert.equal(linkTarget(root, 'A.md', '../B.md', '').ok, false);
  });
});

describe('parseNewProjectRequest', () => {
  it('trims fields and requires the author name and email', () => {
    const parsed = parseNewProjectRequest({ ...author, title: '  Docs ' });
    assert.ok(parsed.ok);
    assert.equal(parsed.value.title, 'Docs');
    assert.equal(
      parseNewProjectRequest({ ...author, authorEmail: ' ' }).ok,
      false
    );
    assert.equal(parseNewProjectRequest({ ...author, license: 3 }).ok, false);
  });
});
