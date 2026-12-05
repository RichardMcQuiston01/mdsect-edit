import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  addSection,
  readmeTemplate,
  renderDoc,
} from '@richardmcquiston01/mdsect';

const guideLines = [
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
  ...Array.from({ length: 80 }, (_, i) => [`Usage line ${i + 1}.`, '']).flat(),
  '[Back to Top](#guide)',
  '',
  '---',
  '',
  '[Back to README](./README.md)',
  '',
];

/** Builds a small Markdown Project in a temp folder and returns its path. */
export async function createProjectFixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'mdsect-e2e-'));

  const readme = readmeTemplate({
    title: 'Fixture Project',
    authorName: 'Test Author',
    authorEmail: 'author@example.com',
    website: 'https://example.com/',
    license: 'Apache 2',
    year: 2026,
    eol: '\n',
  });
  const added = addSection(
    readme,
    'Guide',
    'See [the usage guide](./GUIDE.md#usage).',
    {}
  );
  if (!added.ok) throw new Error(`Fixture README failed: ${added.error}`);

  await writeFile(join(root, 'README.md'), renderDoc(readme));
  await writeFile(join(root, 'GUIDE.md'), guideLines.join('\n'));
  await writeFile(join(root, 'WINDOWS.md'), guideLines.join('\r\n'));
  await writeFile(join(root, 'untitled.md'), 'This file has no title.\n');
  // A CRLF file with its own sections, for moves into it.
  await writeFile(
    join(root, 'TARGET.md'),
    [
      '# Target',
      '',
      '[Back to README](./README.md)',
      '',
      '| [Intro](#intro) |',
      '',
      '## Intro',
      '',
      'Moved text lands here.',
      '',
      '[Back to Top](#target)',
      '',
      '---',
      '',
      '[Back to README](./README.md)',
      '',
    ].join('\r\n')
  );
  // An older doc for restyle and the quality panels: no top menu, old-style
  // links, one long sentence, and a broken link.
  await writeFile(
    join(root, 'OLD.md'),
    [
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
      'This sentence is much longer than any other sentence here, so the reading panel lists it first.',
      '',
      'See [the missing page](./MISSING.md#gone).',
      '',
    ].join('\n')
  );
  await mkdir(join(root, 'docs'));
  await writeFile(
    join(root, 'docs', 'NOTES.md'),
    guideLines.join('\n').replaceAll('./README.md', '../README.md')
  );
  return root;
}
