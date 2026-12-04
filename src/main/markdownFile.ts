import { checkFile, readText } from '@richardmcquiston01/mdsect';

import type { IpcResult, MarkdownFile } from '../shared/ipc.ts';
import { analyzeText } from './editing.ts';

/**
 * Reads one Markdown file with mdsect: its text, outline, sections, and
 * problems. A file mdsect cannot parse still loads, with the reason in
 * `outline`.
 */
export function loadMarkdownFile(
  fullPath: string,
  relativePath: string
): IpcResult<MarkdownFile> {
  try {
    const text = readText(fullPath);
    if (!text.ok) return text;
    return {
      ok: true,
      value: {
        path: relativePath,
        text: text.value,
        eol: text.value.includes('\r\n') ? 'CRLF' : 'LF',
        ...analyzeText(text.value),
        problems: checkFile(fullPath),
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Could not read ${relativePath}: ${reason}` };
  }
}
