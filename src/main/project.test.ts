import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

import {
  listMarkdownFiles,
  resolveProjectFile,
  sortProjectFiles,
} from './project.ts';

describe('sortProjectFiles', () => {
  it('puts the root README first, then sorts by path', () => {
    assert.deepEqual(
      sortProjectFiles(['b.md', 'docs/README.md', 'A.md', 'README.md']),
      ['README.md', 'A.md', 'b.md', 'docs/README.md']
    );
  });
});

describe('listMarkdownFiles', () => {
  let root = '';

  before(async () => {
    root = await mkdtemp(join(tmpdir(), 'mdsect-project-'));
    await mkdir(join(root, 'docs'));
    await mkdir(join(root, '.git'));
    await mkdir(join(root, 'node_modules', 'pkg'), { recursive: true });
    await writeFile(join(root, 'README.md'), '# Readme\n');
    await writeFile(join(root, 'GUIDE.md'), '# Guide\n');
    await writeFile(join(root, 'notes.txt'), 'not markdown\n');
    await writeFile(join(root, 'docs', 'NOTES.md'), '# Notes\n');
    await writeFile(join(root, '.git', 'HIDDEN.md'), '# Hidden\n');
    await writeFile(join(root, 'node_modules', 'pkg', 'README.md'), '# Pkg\n');
  });

  after(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('lists .md files, skipping hidden and build folders', async () => {
    const result = await listMarkdownFiles(root);
    assert.ok(result.ok, result.ok ? '' : result.error);
    assert.deepEqual(result.value, ['README.md', 'docs/NOTES.md', 'GUIDE.md']);
  });

  it('returns an error for a folder that does not exist', async () => {
    const result = await listMarkdownFiles(join(root, 'missing'));
    assert.equal(result.ok, false);
  });
});

describe('resolveProjectFile', () => {
  const root = join(tmpdir(), 'project');

  it('accepts a relative .md path inside the root', () => {
    const result = resolveProjectFile(root, 'docs/NOTES.md');
    assert.ok(result.ok);
    assert.equal(result.value, join(root, 'docs', 'NOTES.md'));
  });

  it('rejects paths that leave the root', () => {
    assert.equal(resolveProjectFile(root, '../other/README.md').ok, false);
    assert.equal(resolveProjectFile(root, 'docs/../../x.md').ok, false);
  });

  it('rejects absolute paths, other file types, and non-strings', () => {
    assert.equal(resolveProjectFile(root, join(root, 'README.md')).ok, false);
    assert.equal(resolveProjectFile(root, 'secrets.txt').ok, false);
    assert.equal(resolveProjectFile(root, 42).ok, false);
    assert.equal(resolveProjectFile(root, '').ok, false);
  });
});
