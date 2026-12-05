import {
  parseDoc,
  readText,
  relativeLink,
  renderDoc,
  restyle,
  writeText,
  type RestyleOptions,
} from '@richardmcquiston01/mdsect';

import type { IpcResult, RestyleRequest } from '../shared/ipc.ts';
import type { PlannedChange } from './changes.ts';
import { resolveProjectFile } from './project.ts';

/** The project's main file, which other files link back to. */
export const readmePath = 'README.md';

/** Checks a restyle request from the renderer, which is not trusted. */
export function parseRestyleRequest(value: unknown): IpcResult<RestyleRequest> {
  if (typeof value === 'object' && value !== null) {
    const { path, backLabel, toc } = value as Record<string, unknown>;
    if (
      typeof path === 'string' &&
      (backLabel === null || typeof backLabel === 'string') &&
      typeof toc === 'boolean'
    ) {
      return { ok: true, value: { path, backLabel, toc } };
    }
  }
  return {
    ok: false,
    error: 'The restyle is not valid. Close the dialog and try again.',
  };
}

/** True for the project's own README, which has no Back to README link. */
export function isRootReadme(path: string): boolean {
  return path.toLowerCase() === readmePath.toLowerCase();
}

/**
 * Works out mdsect's `restyle` of one file in memory. Committing it writes
 * the new text. The file keeps its line endings, since `renderDoc` uses the
 * doc's own `eol`.
 */
export function planRestyle(
  root: string,
  request: RestyleRequest
): IpcResult<PlannedChange> {
  const fullPath = resolveProjectFile(root, request.path);
  if (!fullPath.ok) return fullPath;
  const before = readText(fullPath.value);
  if (!before.ok) return before;
  const doc = parseDoc(before.value);
  if (!doc.ok) {
    return {
      ok: false,
      error: `mdsect cannot read ${request.path}: ${doc.error}`,
    };
  }

  const label = request.backLabel?.trim() ?? '';
  const options: RestyleOptions = { toc: request.toc };
  if (label !== '' && !isRootReadme(request.path)) {
    options.back = {
      target: relativeLink(request.path, readmePath),
      label,
    };
  }
  restyle(doc.value, options);
  const after = renderDoc(doc.value);
  const fullPathValue = fullPath.value;
  return {
    ok: true,
    value: {
      kind: 'restyle',
      summary: `Restyled ${request.path}`,
      files:
        after === before.value
          ? []
          : [{ path: request.path, before: before.value, after }],
      warnings: [],
      commit: () =>
        after === before.value
          ? { ok: true, value: null }
          : writeText(fullPathValue, after),
    },
  };
}
