/**
 * Types and channel names shared by the main process, the preload script, and
 * the renderer. Every message is plain JSON, and every call resolves to a
 * result the caller checks. Errors never cross the boundary as exceptions.
 */

/** A value the caller must check. Mirrors mdsect's own `Result`. */
export type IpcResult<T> =
  { ok: true; value: T } | { ok: false; error: string };

/** An open Markdown Project: a folder and the `.md` files inside it. */
export interface ProjectInfo {
  /** Folder name, for display. */
  name: string;
  /** Absolute folder path, for display only. Calls use relative paths. */
  root: string;
  /** Paths relative to the root, with `/` separators. `README.md` first. */
  files: string[];
}

/** One heading, in page order, with the anchor mdsect gives it. */
export interface OutlineHeading {
  text: string;
  level: number;
  slug: string;
}

/** Everything the UI shows for one file. */
export interface MarkdownFile {
  /** Path relative to the project root, with `/` separators. */
  path: string;
  text: string;
  eol: 'LF' | 'CRLF';
  /** Headings from mdsect, or an error when mdsect cannot parse the file. */
  outline: IpcResult<OutlineHeading[]>;
  /** Problems from mdsect's check. An empty list means the file is clean. */
  problems: IpcResult<string[]>;
}

export const ipcChannels = {
  openProject: 'project:open',
  readFile: 'project:read-file',
} as const;

/** The API the preload script exposes to the renderer as `window.mdsect`. */
export interface EditorApi {
  /** Asks the user for a folder. Resolves to `null` if they cancel. */
  openProject(): Promise<IpcResult<ProjectInfo | null>>;
  /** Reads one file of the open project. */
  readFile(relativePath: string): Promise<IpcResult<MarkdownFile>>;
}
