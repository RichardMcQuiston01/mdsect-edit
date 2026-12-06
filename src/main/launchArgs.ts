import { statSync } from 'node:fs';
import { resolve } from 'node:path';

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * The folder to open at start, from the command line, or null. The Explorer
 * entry starts the app as `MDSect Editor.exe "<folder>"`. In development the
 * first argument after Electron's own is the app path, so it is skipped.
 */
export function folderFromArgs(
  argv: readonly string[],
  isPackaged: boolean,
  cwd: string,
  checkDirectory: (path: string) => boolean = isDirectory
): string | null {
  const args = argv.slice(1).filter((arg) => !arg.startsWith('-'));
  const candidates = isPackaged ? args : args.slice(1);
  for (const arg of candidates) {
    const folder = resolve(cwd, arg);
    if (checkDirectory(folder)) return folder;
  }
  return null;
}
