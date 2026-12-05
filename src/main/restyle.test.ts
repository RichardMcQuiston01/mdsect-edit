import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import type { RestyleRequest } from '../shared/ipc.ts';
import { ChangeSession } from './changes.ts';
import { parseRestyleRequest, planRestyle } from './restyle.ts';

/** An older doc: no top menu, old-style links, and a closing rule. */
const oldDoc = [
  '# Old Notes',
  '',
  '[Return to README](./README.md)',
  '',
  '## First',
  '',
  'One.',
  '',
  '[Back to top](#old-notes)',
  '',
  '## Second',
  '',
  'Two.',
  '',
  '---',
  '',
].join('\n');

const restyleOld: RestyleRequest = {
  path: 'OLD.md',
  backLabel: 'README',
  toc: false,
};

describe('planRestyle', () => {
  let root = '';
  let session: ChangeSession;
  const read = (name: string) => readFile(join(root, name), 'utf8');

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mdsect-restyle-'));
    await writeFile(join(root, 'OLD.md'), oldDoc);
    await writeFile(join(root, 'CRLF.md'), oldDoc.split('\n').join('\r\n'));
    await mkdir(join(root, 'docs'));
    await writeFile(join(root, 'docs', 'DEEP.md'), oldDoc);
    session = new ChangeSession(root);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('previews the new layout without writing, then applies and undoes', async () => {
    const planned = planRestyle(root, restyleOld);
    assert.ok(planned.ok, planned.ok ? '' : planned.error);
    const after = planned.value.files[0]?.after ?? '';
    assert.match(after, /\| \[First\]\(#first\) \| \[Second\]\(#second\) \|/);
    assert.match(after, /\[Back to Top\]\(#old-notes\)/);
    assert.doesNotMatch(after, /Return to README|Back to top/);
    assert.equal(await read('OLD.md'), oldDoc);

    const preview = session.stage(planned.value);
    assert.equal(preview.summary, 'Restyled OLD.md');
    const report = session.apply(preview.previewId);
    assert.ok(report.ok, report.ok ? '' : report.error);
    assert.equal(report.value.undoKind, 'restyle');
    assert.equal(await read('OLD.md'), after);

    const undo = session.undo();
    assert.ok(undo.ok, undo.ok ? '' : undo.error);
    assert.equal(undo.value.kind, 'restyle');
    assert.equal(await read('OLD.md'), oldDoc);
  });

  it('keeps CRLF line endings', () => {
    const planned = planRestyle(root, { ...restyleOld, path: 'CRLF.md' });
    assert.ok(planned.ok);
    const after = planned.value.files[0]?.after ?? '';
    assert.match(after, /\r\n/);
    assert.doesNotMatch(after, /[^\r]\n/);
  });

  it('links back to the README from a subfolder', () => {
    const planned = planRestyle(root, { ...restyleOld, path: 'docs/DEEP.md' });
    assert.ok(planned.ok);
    assert.match(
      planned.value.files[0]?.after ?? '',
      /\[Back to README\]\(\.\.\/README\.md\)/
    );
  });

  it('finds nothing to change in a file already in the layout', () => {
    const first = planRestyle(root, restyleOld);
    assert.ok(first.ok);
    const restyled = first.value.files[0]?.after ?? '';
    return writeFile(join(root, 'OLD.md'), restyled).then(() => {
      const again = planRestyle(root, restyleOld);
      assert.ok(again.ok);
      assert.deepEqual(again.value.files, []);
    });
  });

  it('refuses paths outside the project', () => {
    assert.equal(
      planRestyle(root, { ...restyleOld, path: '../x.md' }).ok,
      false
    );
  });
});

describe('parseRestyleRequest', () => {
  it('accepts a request, with or without a back label', () => {
    assert.ok(parseRestyleRequest(restyleOld).ok);
    assert.ok(parseRestyleRequest({ ...restyleOld, backLabel: null }).ok);
  });

  it('rejects malformed input', () => {
    assert.equal(parseRestyleRequest({ ...restyleOld, toc: 1 }).ok, false);
    assert.equal(parseRestyleRequest('OLD.md').ok, false);
  });
});
