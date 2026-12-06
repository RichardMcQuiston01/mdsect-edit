import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

import type { IpcResult } from '../shared/ipc.ts';

/** Folders that never hold project docs and can be very large. */
const skippedFolders = new Set(['node_modules', 'out', 'dist', 'release']);

/** Stops a scan of a huge folder, such as a drive root, from hanging the app. */
export const maxProjectFiles = 5000;

function toPosix(path: string): string {
  return path.split(sep).join('/');
}

/** Sorts `README.md` at the root first, then the rest by path. */
export function sortProjectFiles(files: string[]): string[] {
  const isRootReadme = (file: string) => file.toLowerCase() === 'readme.md';
  return [...files].sort((a, b) => {
    if (isRootReadme(a) !== isRootReadme(b)) return isRootReadme(a) ? -1 : 1;
    return a.localeCompare(b, undefined, { sensitivity: 'base' });
  });
}

/**
 * Lists the `.md` files under `root`, as `/`-separated relative paths.
 * Hidden folders and build folders are skipped.
 */
export async function listMarkdownFiles(
  root: string
): Promise<IpcResult<string[]>> {
  const found: string[] = [];
  const pending = [root];
  try {
    while (pending.length > 0) {
      const folder = pending.pop() as string;
      const entries: Dirent[] = await readdir(folder, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = join(folder, entry.name);
        if (entry.isDirectory()) {
          if (!entry.name.startsWith('.') && !skippedFolders.has(entry.name)) {
            pending.push(fullPath);
          }
        } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
          found.push(toPosix(relative(root, fullPath)));
          if (found.length > maxProjectFiles) {
            return {
              ok: false,
              error: `${root} has more than ${maxProjectFiles} Markdown files. Open a smaller folder.`,
            };
          }
        }
      }
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error: `Could not list the files in ${root}: ${reason}`,
    };
  }
  return { ok: true, value: sortProjectFiles(found) };
}

/**
 * Turns a path from the renderer into an absolute path inside `root`.
 * Rejects anything that is not a relative `.md` path inside the project.
 */
export function resolveProjectFile(
  root: string,
  relativePath: unknown
): IpcResult<string> {
  if (typeof relativePath !== 'string' || relativePath.length === 0) {
    return { ok: false, error: 'No file path was given.' };
  }
  if (isAbsolute(relativePath) || !relativePath.toLowerCase().endsWith('.md')) {
    return {
      ok: false,
      error: `${relativePath} is not a Markdown file path inside the project.`,
    };
  }
  const fullPath = resolve(root, relativePath);
  const fromRoot = relative(root, fullPath);
  if (fromRoot.startsWith('..') || isAbsolute(fromRoot)) {
    return {
      ok: false,
      error: `${relativePath} is outside the project folder.`,
    };
  }
  return { ok: true, value: fullPath };
}
