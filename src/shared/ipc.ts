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
  /** Index of the `##` section it is in. -1 for the menu, -2 for the title. */
  section: number;
}

/** One `##` section as mdsect parsed it. The body has LF line breaks. */
export interface SectionText {
  heading: string;
  body: string;
}

/** A long sentence, to shorten first. */
export interface LongSentence {
  words: number;
  text: string;
  /** 1-based line in the file, or null if it could not be found. */
  line: number | null;
}

/** mdsect's Flesch-Kincaid grade of the prose in a text. */
export interface ReadingGrade {
  grade: number;
  words: number;
  sentences: number;
  longest: LongSentence[];
}

/** What mdsect makes of a text, saved or not. */
export interface TextAnalysis {
  /** Headings from mdsect, or an error when mdsect cannot parse the text. */
  outline: IpcResult<OutlineHeading[]>;
  /** The `##` sections. Empty when mdsect cannot parse the text. */
  sections: SectionText[];
  /** Reading level. Works even when mdsect cannot parse the layout. */
  grade: ReadingGrade;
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
  | { kind: 'move'; heading: string; direction: 'up' | 'down' }
  /** Re-render the whole file, which fixes its menu and links. */
  | { kind: 'sync' };

/** The text after an edit, with mdsect's view of it. */
export interface EditedText {
  text: string;
  analysis: TextAnalysis;
}

/** Where moved text goes in the destination file. */
export type MovePlacement =
  { kind: 'end' } | { kind: 'after' | 'before' | 'into'; heading: string };

/** A move or copy of sections from one project file to another. */
export interface MoveRequest {
  /** Source and destination, relative to the project root. */
  source: string;
  destination: string;
  /** Section headings, or `Section > Subsection` for an H3. */
  selectors: string[];
  placement: MovePlacement;
  /** Leave the heading behind with a link to the new place. */
  stub: boolean;
  /** Copy instead of move. */
  copy: boolean;
}

/** One line of a diff: ' ' same, '-' removed, '+' added. */
export interface DiffLine {
  kind: ' ' | '-' | '+';
  text: string;
}

export interface DiffHunk {
  oldStart: number;
  newStart: number;
  lines: DiffLine[];
}

/**
 * A link that a move added to or removed from a file, as found by mdsect's
 * `findLinks`. A rewritten link shows as one removed and one added.
 */
export interface LinkChange {
  kind: 'added' | 'removed';
  /** 1-based line, in the new text for added links, the old for removed. */
  line: number;
  /** The link target, such as `./GUIDE.md#usage`. */
  link: string;
}

/** How one file changes in a move. */
export interface FileChange {
  path: string;
  hunks: DiffHunk[];
  links: LinkChange[];
}

/** The kinds of change that can be previewed and undone. */
export type ChangeKind = 'move' | 'restyle';

/** What a change will do. Nothing is written until it is applied. */
export interface ChangePreview {
  /** Pass to `applyChange` to make exactly this change. */
  previewId: number;
  /** Such as `Moved Setup to NOTES.md`. */
  summary: string;
  changes: FileChange[];
  warnings: string[];
}

/** What an applied change did. */
export interface ChangeReport {
  summary: string;
  changes: FileChange[];
  warnings: string[];
  /** How many changes can be undone. */
  undoDepth: number;
  /** The kind of change the next undo takes back. */
  undoKind: ChangeKind | null;
}

export interface UndoReport {
  /** The kind of change that was undone. */
  kind: ChangeKind;
  restored: string[];
  undoDepth: number;
  undoKind: ChangeKind | null;
}

/** Brings an older file into the standard layout with mdsect's `restyle`. */
export interface RestyleRequest {
  path: string;
  /** Add a Back to README link with this label, or keep the file's own. */
  backLabel: string | null;
  /** Put the top menu in a `## Table of Contents` section. */
  toc: boolean;
}

/** A new linked file in the open project. */
export interface NewFileRequest {
  /** Relative path ending in `.md`. Folders are created as needed. */
  path: string;
  title: string;
}

/** The author details for a new project's README. */
export interface NewProjectRequest {
  /** README title. Empty means the folder name. */
  title: string;
  authorName: string;
  authorEmail: string;
  website: string;
  license: string;
}

/** Author details that fill in a new project's README. */
export type AuthorDefaults = Omit<NewProjectRequest, 'title'>;

/** The app's settings, kept in the user's profile. */
export interface AppSettings {
  /** Files that read above this grade are flagged. */
  gradeLimit: number;
  author: AuthorDefaults;
}

/** About the running app, for the About dialog. */
export interface AppInfo {
  version: string;
  mdsectVersion: string;
  electronVersion: string;
}

/** A project and the file to open first. */
export interface CreatedFile {
  project: ProjectInfo;
  path: string;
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
  previewMove: 'change:preview-move',
  previewRestyle: 'change:preview-restyle',
  applyChange: 'change:apply',
  undoChange: 'change:undo',
  linkTarget: 'project:link-target',
  createFile: 'project:create-file',
  newProject: 'project:new',
  initialProject: 'project:initial',
  appInfo: 'app:info',
  updateReady: 'app:update-ready',
  installUpdate: 'app:install-update',
  getSettings: 'settings:get',
  saveSettings: 'settings:save',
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
  /** Shows what a move will change. Writes nothing in the project. */
  previewMove(request: MoveRequest): Promise<IpcResult<ChangePreview>>;
  /** Shows what a restyle will change. Writes nothing in the project. */
  previewRestyle(request: RestyleRequest): Promise<IpcResult<ChangePreview>>;
  /** Makes the previewed change, after checking the files did not change. */
  applyChange(previewId: number): Promise<IpcResult<ChangeReport>>;
  /** Puts back the files of the last change. */
  undoChange(): Promise<IpcResult<UndoReport>>;
  /**
   * The link target from one project file to another, such as
   * `./docs/NOTES.md#ideas`, or `#ideas` within one file. Slug may be empty.
   */
  linkTarget(
    from: string,
    to: string,
    slug: string
  ): Promise<IpcResult<string>>;
  /** Creates a linked file with a Back to README link. */
  createFile(request: NewFileRequest): Promise<IpcResult<CreatedFile>>;
  /**
   * Asks for a folder and writes a README from mdsect's template there.
   * Resolves to `null` if the user cancels.
   */
  newProject(
    request: NewProjectRequest
  ): Promise<IpcResult<CreatedFile | null>>;
  /**
   * The folder the app was started with, such as from the Explorer menu,
   * opened as the project. Null when there is none, or after the first call.
   */
  initialProject(): Promise<IpcResult<ProjectInfo | null>>;
  /** Versions for the About dialog. */
  appInfo(): Promise<IpcResult<AppInfo>>;
  /** Called with the new version once an update has downloaded. */
  onUpdateReady(listener: (version: string) => void): () => void;
  /** Restarts into the downloaded update. Save or discard changes first. */
  installUpdate(): Promise<IpcResult<null>>;
  /** The saved settings, or defaults. */
  getSettings(): Promise<IpcResult<AppSettings>>;
  /** Saves the settings and returns them as stored. */
  saveSettings(settings: AppSettings): Promise<IpcResult<AppSettings>>;
}
