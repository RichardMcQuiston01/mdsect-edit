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

/** One `##` section as mdsect parsed it. The body has LF line breaks. */
export interface SectionText {
  heading: string;
  body: string;
}

/** What mdsect makes of a text, saved or not. */
export interface TextAnalysis {
  /** Headings from mdsect, or an error when mdsect cannot parse the text. */
  outline: IpcResult<OutlineHeading[]>;
  /** The `##` sections. Empty when mdsect cannot parse the text. */
  sections: SectionText[];
}

/** Everything the UI shows for one file, as it is on disk. */
export interface MarkdownFile extends TextAnalysis {
  /** Path relative to the project root, with `/` separators. */
  path: string;
  text: string;
  eol: 'LF' | 'CRLF';
  /** Problems from mdsect's check of the saved file. Empty means clean. */
  problems: IpcResult<string[]>;
}

/** A change to the sections of a file. Sections are named by heading. */
export type SectionEdit =
  | { kind: 'setBody'; heading: string; body: string }
  | { kind: 'add'; heading: string; body: string; after: string | null }
  | { kind: 'remove'; heading: string }
  | { kind: 'move'; heading: string; direction: 'up' | 'down' };

/** The text after an edit, with mdsect's view of it. */
export interface EditedText {
  text: string;
  analysis: TextAnalysis;
}

export const ipcChannels = {
  openProject: 'project:open',
  readFile: 'project:read-file',
  saveFile: 'project:save-file',
  analyzeText: 'editor:analyze-text',
  applyEdit: 'editor:apply-edit',
  setDirty: 'editor:set-dirty',
  closeRequested: 'app:close-requested',
  closeWindow: 'app:close-window',
} as const;

/** The API the preload script exposes to the renderer as `window.mdsect`. */
export interface EditorApi {
  /** Asks the user for a folder. Resolves to `null` if they cancel. */
  openProject(): Promise<IpcResult<ProjectInfo | null>>;
  /** Reads one file of the open project. */
  readFile(relativePath: string): Promise<IpcResult<MarkdownFile>>;
  /** Writes `text` exactly as given, then reads the file back. */
  saveFile(
    relativePath: string,
    text: string
  ): Promise<IpcResult<MarkdownFile>>;
  /** Outline and sections of unsaved text. Does not touch disk. */
  analyzeText(text: string): Promise<IpcResult<TextAnalysis>>;
  /** Applies a section edit to unsaved text. Does not touch disk. */
  applyEdit(text: string, edit: SectionEdit): Promise<IpcResult<EditedText>>;
  /** Tells the main process whether there are unsaved changes. */
  setDirty(dirty: boolean): void;
  /** Called when the user closes the window with unsaved changes. */
  onCloseRequested(listener: () => void): () => void;
  /** Closes the window without asking again. */
  closeWindow(): void;
}
