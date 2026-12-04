import {
  checkFile,
  outline,
  parseDoc,
  readText,
} from '@richardmcquiston01/mdsect';

import type { IpcResult, MarkdownFile, OutlineHeading } from '../shared/ipc.ts';

function outlineOf(text: string): IpcResult<OutlineHeading[]> {
  const doc = parseDoc(text);
  if (!doc.ok) return doc;
  return {
    ok: true,
    value: outline(doc.value).map(({ text, level, slug }) => ({
      text,
      level,
      slug,
    })),
  };
}

/**
 * Reads one Markdown file with mdsect: its text, outline, and problems.
 * A file mdsect cannot parse still loads, with the reason in `outline`.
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
        outline: outlineOf(text.value),
        problems: checkFile(fullPath),
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Could not read ${relativePath}: ${reason}` };
  }
}
