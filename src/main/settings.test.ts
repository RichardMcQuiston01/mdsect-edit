import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  defaultSettings,
  loadSettings,
  parseSettings,
  saveAuthor,
  saveSettings,
} from './settings.ts';

const author = {
  authorName: 'Test Author',
  authorEmail: 'author@example.com',
  website: 'https://example.com/',
  license: 'MIT',
};

describe('settings', () => {
  let folder = '';
  let file = '';

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'mdsect-settings-'));
    file = join(folder, 'profile', 'settings.json');
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  it('gives defaults when there is no file or it is broken', async () => {
    assert.deepEqual(loadSettings(file), defaultSettings);
    assert.ok(saveSettings(file, defaultSettings).ok);
    await writeFile(file, '{ not json');
    assert.deepEqual(loadSettings(file), defaultSettings);
  });

  it('saves and loads settings, and keeps them when saving the author', () => {
    assert.ok(saveSettings(file, { gradeLimit: 10, author }).ok);
    assert.deepEqual(loadSettings(file), { gradeLimit: 10, author });
    assert.ok(saveAuthor(file, { ...author, license: 'Apache 2' }).ok);
    const loaded = loadSettings(file);
    assert.equal(loaded.gradeLimit, 10);
    assert.equal(loaded.author.license, 'Apache 2');
  });

  it('drops bad fields from a saved file', async () => {
    assert.ok(saveSettings(file, defaultSettings).ok);
    await writeFile(
      file,
      JSON.stringify({ gradeLimit: 99, author: { authorName: 3 } })
    );
    assert.deepEqual(loadSettings(file), defaultSettings);
  });

  it('checks settings from the window', () => {
    assert.ok(parseSettings({ gradeLimit: 6, author }).ok);
    const bad = parseSettings({ gradeLimit: 0, author });
    assert.ok(!bad.ok);
    assert.match(bad.error, /from 1 to 20/);
    assert.equal(parseSettings('x').ok, false);
  });
});
