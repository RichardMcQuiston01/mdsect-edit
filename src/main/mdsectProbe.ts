import { outline, parseDoc, renderDoc } from '@richardmcquiston01/mdsect';

import type { IpcResult, MdsectProbe } from '../shared/ipc.ts';

/** A small document in the standard layout, used to prove the wiring. */
export function sampleDoc(eol: '\n' | '\r\n' = '\n'): string {
  return [
    '# Sample',
    '',
    '[Back to README](./README.md)',
    '',
    '| [Overview](#overview) | [Usage](#usage) |',
    '',
    '## Overview',
    '',
    'A short overview.',
    '',
    '[Back to Top](#sample)',
    '',
    '## Usage',
    '',
    'How to use it.',
    '',
    '[Back to Top](#sample)',
    '',
    '---',
    '',
    '[Back to README](./README.md)',
    '',
  ].join(eol);
}

/**
 * Parses `text` with mdsect and reports what it found. Used once at start-up
 * to prove that the main process can load and call the library.
 */
export function probeMdsect(text = sampleDoc()): IpcResult<MdsectProbe> {
  try {
    const parsed = parseDoc(text);
    if (!parsed.ok) {
      return {
        ok: false,
        error: `mdsect could not parse the sample: ${parsed.error}`,
      };
    }
    const doc = parsed.value;
    const sections = outline(doc)
      .filter((heading) => heading.level === 2)
      .map((heading) => ({ text: heading.text, slug: heading.slug }));
    return {
      ok: true,
      value: {
        title: doc.title,
        sections,
        eol: doc.eol === '\r\n' ? 'CRLF' : 'LF',
        roundTrips: renderDoc(doc) === text,
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error: `mdsect threw while probing: ${reason}. Check that the pinned version is installed.`,
    };
  }
}
