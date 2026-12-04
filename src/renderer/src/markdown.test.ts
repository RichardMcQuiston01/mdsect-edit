import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveLink } from './links.ts';
import { renderMarkdown } from './markdown.ts';

describe('renderMarkdown', () => {
  it('gives headings the ids from the mdsect outline', () => {
    const html = renderMarkdown(
      '# Guide\n\n## Set up, fast!\n\n## Set up, fast!\n',
      [
        { text: 'Guide', level: 1, slug: 'guide', section: -2 },
        { text: 'Set up, fast!', level: 2, slug: 'set-up-fast', section: 0 },
        { text: 'Set up, fast!', level: 2, slug: 'set-up-fast-1', section: 1 },
      ]
    );
    assert.match(html, /<h1 id="guide">Guide<\/h1>/);
    assert.match(html, /<h2 id="set-up-fast">/);
    assert.match(html, /<h2 id="set-up-fast-1">/);
  });

  it('skips headings inside code fences, as mdsect does', () => {
    const html = renderMarkdown('# A\n\n```\n## Not a heading\n```\n\n## B\n', [
      { text: 'A', level: 1, slug: 'a', section: -2 },
      { text: 'B', level: 2, slug: 'b', section: 0 },
    ]);
    assert.match(html, /<h2 id="b">B<\/h2>/);
  });

  it('escapes raw HTML instead of rendering it', () => {
    const html = renderMarkdown('# T\n\n<img src=x onerror=alert(1)>\n', []);
    assert.doesNotMatch(html, /<img/);
  });
});

describe('resolveLink', () => {
  it('reads in-page anchors', () => {
    assert.deepEqual(resolveLink('README.md', '#usage'), {
      kind: 'anchor',
      slug: 'usage',
    });
  });

  it('resolves links to other files relative to the current file', () => {
    assert.deepEqual(resolveLink('docs/GUIDE.md', '../README.md#setup'), {
      kind: 'file',
      path: 'README.md',
      slug: 'setup',
    });
    assert.deepEqual(resolveLink('README.md', './docs/NOTES.md'), {
      kind: 'file',
      path: 'docs/NOTES.md',
      slug: null,
    });
  });

  it('treats http and https links as external', () => {
    assert.deepEqual(resolveLink('README.md', 'https://example.com/'), {
      kind: 'external',
      url: 'https://example.com/',
    });
  });

  it('rejects links that leave the project or are not Markdown', () => {
    assert.equal(
      resolveLink('README.md', '../other/README.md').kind,
      'unsupported'
    );
    assert.equal(resolveLink('README.md', 'image.png').kind, 'unsupported');
    assert.equal(resolveLink('README.md', 'mailto:a@b.c').kind, 'unsupported');
    assert.equal(
      resolveLink('README.md', 'file:///c:/x.md').kind,
      'unsupported'
    );
  });
});
