import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { folderFromArgs } from './launchArgs.ts';

const folders = new Set([resolve('/docs'), resolve('/work/app')]);
const isFolder = (path: string) => folders.has(path);

describe('folderFromArgs', () => {
  it('opens the folder the Explorer entry passes to the installed app', () => {
    assert.equal(
      folderFromArgs(['MDSect Editor.exe', '/docs'], true, '/', isFolder),
      resolve('/docs')
    );
  });

  it('skips flags, and the app path in development', () => {
    assert.equal(
      folderFromArgs(
        ['electron', '--no-sandbox', 'app', '/docs'],
        false,
        '/work',
        isFolder
      ),
      resolve('/docs')
    );
    assert.equal(
      folderFromArgs(
        ['electron', '--no-sandbox', 'app'],
        false,
        '/work',
        isFolder
      ),
      null
    );
  });

  it('ignores paths that are not folders', () => {
    assert.equal(
      folderFromArgs(['MDSect Editor.exe', 'README.md'], true, '/', isFolder),
      null
    );
  });
});
