import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import type { ChangePreview, IpcResult, MoveRequest } from '../shared/ipc.ts';
import { ChangeSession } from './changes.ts';
import { parseMoveRequest, planMove } from './moves.ts';

function standardDoc(title: string, sections: string[][], eol = '\n'): string {
  const slug = title.toLowerCase();
  const menu = sections
    .map(([heading]) => `[${heading ?? ''}](#${(heading ?? '').toLowerCase()})`)
    .join(' | ');
  const lines = [
    `# ${title}`,
    '',
    '[Back to README](./README.md)',
    '',
    `| ${menu} |`,
    '',
  ];
  for (const [heading, body] of sections) {
    lines.push(
      `## ${heading ?? ''}`,
      '',
      body ?? '',
      '',
      `[Back to Top](#${slug})`,
      ''
    );
  }
  lines.push('---', '', '[Back to README](./README.md)', '');
  return lines.join(eol);
}

const guide = standardDoc('Guide', [
  ['Setup', 'Install it.'],
  ['Usage', 'Use it.'],
]);
const notes = standardDoc('Notes', [['Ideas', 'Some ideas.']]);
const windows = standardDoc('Windows', [['Intro', 'Hello.']], '\r\n');
const links = standardDoc('Links', [
  ['See', 'Read [usage](./GUIDE.md#usage).'],
]);

const moveUsage: MoveRequest = {
  source: 'GUIDE.md',
  destination: 'NOTES.md',
  selectors: ['Usage'],
  placement: { kind: 'end' },
  stub: false,
  copy: false,
};

describe('moves in a ChangeSession', () => {
  let root = '';
  let session: ChangeSession;
  const read = (name: string) => readFile(join(root, name), 'utf8');
  const previewMove = (request: MoveRequest): IpcResult<ChangePreview> => {
    const planned = planMove(root, request);
    return planned.ok
      ? { ok: true, value: session.stage(planned.value) }
      : planned;
  };

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mdsect-moves-'));
    await writeFile(
      join(root, 'README.md'),
      standardDoc('Readme', [['About', 'Hi.']])
    );
    await writeFile(join(root, 'GUIDE.md'), guide);
    await writeFile(join(root, 'NOTES.md'), notes);
    await writeFile(join(root, 'WINDOWS.md'), windows);
    await writeFile(join(root, 'LINKS.md'), links);
    await mkdir(join(root, 'docs'));
    session = new ChangeSession(root);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('previews every changed file without writing any', async () => {
    const preview = previewMove(moveUsage);
    assert.ok(preview.ok, preview.ok ? '' : preview.error);
    assert.equal(preview.value.summary, 'Moved Usage to NOTES.md');
    assert.deepEqual(
      preview.value.changes.map((change) => change.path).sort(),
      ['GUIDE.md', 'LINKS.md', 'NOTES.md']
    );
    const linksChange = preview.value.changes.find(
      (c) => c.path === 'LINKS.md'
    );
    assert.deepEqual(linksChange?.links, [
      { kind: 'removed', line: 9, link: './GUIDE.md#usage' },
      { kind: 'added', line: 9, link: './NOTES.md#usage' },
    ]);
    assert.equal(await read('GUIDE.md'), guide);
    assert.equal(await read('LINKS.md'), links);
  });

  it('applies exactly the previewed change, then undoes it', async () => {
    const preview = previewMove(moveUsage);
    assert.ok(preview.ok);
    const report = session.apply(preview.value.previewId);
    assert.ok(report.ok, report.ok ? '' : report.error);
    assert.equal(report.value.undoDepth, 1);
    assert.doesNotMatch(await read('GUIDE.md'), /## Usage/);
    assert.match(await read('NOTES.md'), /## Usage\n\nUse it\./);
    assert.match(await read('LINKS.md'), /\(\.\/NOTES\.md#usage\)/);

    const undo = session.undo();
    assert.ok(undo.ok, undo.ok ? '' : undo.error);
    assert.equal(undo.value.undoDepth, 0);
    assert.equal(await read('GUIDE.md'), guide);
    assert.equal(await read('NOTES.md'), notes);
    assert.equal(await read('LINKS.md'), links);
  });

  it('keeps CRLF in a CRLF destination', async () => {
    const preview = previewMove({
      ...moveUsage,
      destination: 'WINDOWS.md',
    });
    assert.ok(preview.ok);
    assert.ok(session.apply(preview.value.previewId).ok);
    const saved = await read('WINDOWS.md');
    assert.match(saved, /## Usage\r\n\r\nUse it\.\r\n/);
    assert.doesNotMatch(saved, /[^\r]\n/);
  });

  it('leaves a stub, or copies, when asked', async () => {
    const stub = previewMove({ ...moveUsage, stub: true });
    assert.ok(stub.ok);
    assert.ok(session.apply(stub.value.previewId).ok);
    assert.match(
      await read('GUIDE.md'),
      /## Usage\n\nSee \[Usage\]\(\.\/NOTES\.md#usage\)/
    );

    const copy = previewMove({
      ...moveUsage,
      selectors: ['Setup'],
      copy: true,
    });
    assert.ok(copy.ok);
    assert.ok(session.apply(copy.value.previewId).ok);
    assert.match(await read('GUIDE.md'), /## Setup/);
    assert.match(await read('NOTES.md'), /## Setup/);
  });

  it('puts moved text into a section of the destination', async () => {
    const preview = previewMove({
      ...moveUsage,
      placement: { kind: 'into', heading: 'Ideas' },
    });
    assert.ok(preview.ok);
    assert.ok(session.apply(preview.value.previewId).ok);
    assert.match(
      await read('NOTES.md'),
      /## Ideas\n\nSome ideas\.\n\n### Usage\n\nUse it\./
    );
  });

  it('refuses a stale preview and a file changed since the preview', async () => {
    const first = previewMove(moveUsage);
    assert.ok(first.ok);
    const second = previewMove(moveUsage);
    assert.ok(second.ok);
    assert.equal(session.apply(first.value.previewId).ok, false);

    await writeFile(join(root, 'NOTES.md'), `${notes}Edited.\n`);
    const result = session.apply(second.value.previewId);
    assert.ok(!result.ok);
    assert.match(result.error, /NOTES\.md changed after the preview/);
    assert.equal(await read('GUIDE.md'), guide);
  });

  it('will not undo over changes made after the move', async () => {
    const preview = previewMove(moveUsage);
    assert.ok(preview.ok);
    assert.ok(session.apply(preview.value.previewId).ok);
    await writeFile(join(root, 'NOTES.md'), 'Rewritten.\n');
    const undo = session.undo();
    assert.ok(!undo.ok);
    assert.match(undo.error, /NOTES\.md changed after the move/);
    assert.equal(session.undoDepth, 1);
  });

  it('moves a subsection out as a section of its own', async () => {
    await writeFile(
      join(root, 'GUIDE.md'),
      guide.replace(
        'Install it.',
        'Install it.\n\n### Windows\n\nRun the installer.'
      )
    );
    const preview = previewMove({
      ...moveUsage,
      selectors: ['Setup > Windows'],
    });
    assert.ok(preview.ok, preview.ok ? '' : preview.error);
    assert.ok(session.apply(preview.value.previewId).ok);
    assert.doesNotMatch(await read('GUIDE.md'), /### Windows/);
    assert.match(await read('NOTES.md'), /## Windows\n\nRun the installer\./);
  });

  it('passes on mdsect errors, such as a missing section', () => {
    const preview = previewMove({ ...moveUsage, selectors: ['Nope'] });
    assert.ok(!preview.ok);
    assert.match(preview.error, /No section matches "Nope"/);
  });

  it('refuses paths outside the project', () => {
    const preview = previewMove({ ...moveUsage, destination: '../x.md' });
    assert.ok(!preview.ok);
  });
});

describe('parseMoveRequest', () => {
  it('accepts a well-formed request', () => {
    assert.ok(parseMoveRequest(moveUsage).ok);
  });

  it('rejects a same-file move and malformed input', () => {
    assert.equal(
      parseMoveRequest({ ...moveUsage, destination: 'GUIDE.md' }).ok,
      false
    );
    assert.equal(parseMoveRequest({ ...moveUsage, selectors: [] }).ok, false);
    assert.equal(
      parseMoveRequest({ ...moveUsage, placement: { kind: 'into' } }).ok,
      false
    );
    assert.equal(parseMoveRequest({ ...moveUsage, stub: 'yes' }).ok, false);
    assert.equal(parseMoveRequest(null).ok, false);
  });
});
