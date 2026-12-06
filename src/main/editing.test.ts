import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { analyzeText, applySectionEdit, parseSectionEdit } from './editing.ts';

const lines = [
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
const lfText = lines.join('\n');
const crlfText = lines.join('\r\n');

function headingsOf(text: string): string[] {
  return analyzeText(text).sections.map((section) => section.heading);
}

describe('analyzeText', () => {
  it('returns the outline and section bodies', () => {
    const analysis = analyzeText(lfText);
    assert.ok(analysis.outline.ok);
    assert.deepEqual(analysis.sections, [
      { heading: 'Setup', body: 'Install it.' },
      { heading: 'Usage', body: 'Use it.' },
    ]);
  });

  it('reports why it cannot parse a file without a title', () => {
    const analysis = analyzeText('No title.\n');
    assert.equal(analysis.outline.ok, false);
    assert.deepEqual(analysis.sections, []);
  });
});

describe('applySectionEdit', () => {
  it('replaces one section body and keeps the rest of the file', () => {
    const result = applySectionEdit(lfText, {
      kind: 'setBody',
      heading: 'Usage',
      body: 'Run it.\n\n### Tips\n\nRead the docs.',
    });
    assert.ok(result.ok, result.ok ? '' : result.error);
    assert.equal(
      result.value.text,
      lfText.replace('Use it.', 'Run it.\n\n### Tips\n\nRead the docs.')
    );
  });

  it('keeps CRLF line endings, even for a body typed with LF', () => {
    const result = applySectionEdit(crlfText, {
      kind: 'setBody',
      heading: 'Setup',
      body: 'Line one.\nLine two.',
    });
    assert.ok(result.ok);
    assert.doesNotMatch(result.value.text, /[^\r]\n/);
    assert.match(result.value.text, /Line one\.\r\nLine two\./);
  });

  it('adds a section and updates the top menu', () => {
    const result = applySectionEdit(lfText, {
      kind: 'add',
      heading: 'Install',
      body: 'Get it.',
      after: 'Setup',
    });
    assert.ok(result.ok);
    assert.deepEqual(headingsOf(result.value.text), [
      'Setup',
      'Install',
      'Usage',
    ]);
    assert.match(
      result.value.text,
      /\| \[Setup\]\(#setup\) \| \[Install\]\(#install\) \| \[Usage\]\(#usage\) \|/
    );
  });

  it('adds a section at the end when no place is given', () => {
    const result = applySectionEdit(lfText, {
      kind: 'add',
      heading: 'FAQ',
      body: '',
      after: null,
    });
    assert.ok(result.ok);
    assert.deepEqual(headingsOf(result.value.text), ['Setup', 'Usage', 'FAQ']);
  });

  it('refuses a duplicate heading', () => {
    const result = applySectionEdit(lfText, {
      kind: 'add',
      heading: 'setup',
      body: '',
      after: null,
    });
    assert.equal(result.ok, false);
  });

  it('removes a section and its menu entry', () => {
    const result = applySectionEdit(lfText, {
      kind: 'remove',
      heading: 'Setup',
    });
    assert.ok(result.ok);
    assert.deepEqual(headingsOf(result.value.text), ['Usage']);
    assert.doesNotMatch(result.value.text, /#setup/);
  });

  it('moves a section up and down', () => {
    const up = applySectionEdit(lfText, {
      kind: 'move',
      heading: 'Usage',
      direction: 'up',
    });
    assert.ok(up.ok);
    assert.deepEqual(headingsOf(up.value.text), ['Usage', 'Setup']);
    assert.match(
      up.value.text,
      /\| \[Usage\]\(#usage\) \| \[Setup\]\(#setup\) \|/
    );

    const down = applySectionEdit(up.value.text, {
      kind: 'move',
      heading: 'Usage',
      direction: 'down',
    });
    assert.ok(down.ok);
    assert.equal(down.value.text, lfText);
  });

  it('refuses to move past either end', () => {
    assert.equal(
      applySectionEdit(lfText, {
        kind: 'move',
        heading: 'Setup',
        direction: 'up',
      }).ok,
      false
    );
    assert.equal(
      applySectionEdit(lfText, {
        kind: 'move',
        heading: 'Usage',
        direction: 'down',
      }).ok,
      false
    );
  });

  it('explains that a file without a title can only be edited whole', () => {
    const result = applySectionEdit('No title.\n', {
      kind: 'remove',
      heading: 'X',
    });
    assert.ok(!result.ok);
    assert.match(result.error, /Edit the whole file instead/);
  });
});

describe('parseSectionEdit', () => {
  it('accepts well-formed edits', () => {
    assert.ok(parseSectionEdit({ kind: 'remove', heading: 'Setup' }).ok);
    assert.ok(
      parseSectionEdit({ kind: 'add', heading: ' New ', body: '', after: null })
        .ok
    );
  });

  it('rejects anything else', () => {
    assert.equal(parseSectionEdit(null).ok, false);
    assert.equal(
      parseSectionEdit({ kind: 'delete-all', heading: 'x' }).ok,
      false
    );
    assert.equal(parseSectionEdit({ kind: 'remove', heading: '' }).ok, false);
    assert.equal(
      parseSectionEdit({ kind: 'move', heading: 'x', direction: 'sideways' })
        .ok,
      false
    );
    assert.equal(parseSectionEdit({ kind: 'setBody', heading: 'x' }).ok, false);
  });
});

describe('sync edit', () => {
  it('rebuilds a stale menu and keeps CRLF', () => {
    const stale = crlfText.replace(
      '| [Setup](#setup) | [Usage](#usage) |',
      '| [Setup](#setup) |'
    );
    assert.ok(parseSectionEdit({ kind: 'sync' }).ok);
    const result = applySectionEdit(stale, { kind: 'sync' });
    assert.ok(result.ok, result.ok ? '' : result.error);
    assert.equal(result.value.text, crlfText);
    assert.ok(result.value.analysis.grade.words > 0);
  });
});
