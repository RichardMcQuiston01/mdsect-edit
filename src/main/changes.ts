import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { findLinks, writeText } from '@richardmcquiston01/mdsect';
import { structuredPatch } from 'diff';

import type {
  ChangeKind,
  ChangePreview,
  ChangeReport,
  DiffHunk,
  FileChange,
  IpcResult,
  LinkChange,
  UndoReport,
} from '../shared/ipc.ts';

/** Lines of context around each change in a preview. */
const diffContextLines = 2;

/** Changes that can be undone, newest last. */
const maxUndoDepth = 20;

/** The text of one file before and after a change. */
export interface FileTexts {
  /** Path relative to the project root, with `/` separators. */
  path: string;
  before: string;
  after: string;
}

/**
 * A change worked out but not yet made. `commit` makes it on disk. It must
 * leave every file in `files` holding its `after` text.
 */
export interface PlannedChange {
  kind: ChangeKind;
  /** What the change does, such as `Moved Setup to NOTES.md`. */
  summary: string;
  files: FileTexts[];
  warnings: string[];
  commit: () => IpcResult<unknown>;
}

interface PendingChange extends PlannedChange {
  id: number;
}

interface DoneChange {
  kind: ChangeKind;
  summary: string;
  files: FileTexts[];
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function toDiffHunks(path: string, before: string, after: string): DiffHunk[] {
  const patch = structuredPatch(path, path, before, after, '', '', {
    context: diffContextLines,
  });
  return patch.hunks.map((hunk) => ({
    oldStart: hunk.oldStart,
    newStart: hunk.newStart,
    lines: hunk.lines
      .filter((line) => !line.startsWith('\\'))
      .map((line) => ({
        kind: line[0] === '+' ? '+' : line[0] === '-' ? '-' : ' ',
        text: line.slice(1).replace(/\r$/, ''),
      })),
  }));
}

/** Links found in one text but not the other, by mdsect's `findLinks`. */
function linkChanges(before: string, after: string): LinkChange[] {
  const linkText = (target: string, slug: string) => `${target}#${slug}`;
  const unmatched = (
    from: string,
    against: string,
    kind: LinkChange['kind']
  ): LinkChange[] => {
    const remaining = new Map<string, number>();
    for (const { target, slug } of findLinks(against)) {
      const key = linkText(target, slug);
      remaining.set(key, (remaining.get(key) ?? 0) + 1);
    }
    const changes: LinkChange[] = [];
    for (const { line, target, slug } of findLinks(from)) {
      const key = linkText(target, slug);
      const count = remaining.get(key) ?? 0;
      if (count > 0) {
        remaining.set(key, count - 1);
      } else {
        changes.push({ kind, line, link: key });
      }
    }
    return changes;
  };
  return [
    ...unmatched(before, after, 'removed'),
    ...unmatched(after, before, 'added'),
  ];
}

/** The diff and link changes for one file. */
export function describeChange(file: FileTexts): FileChange {
  return {
    path: file.path,
    hunks: toDiffHunks(file.path, file.before, file.after),
    links: linkChanges(file.before, file.after),
  };
}

function readOrNull(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

/**
 * Previews, applies, and undoes multi-file changes in one open project.
 * Apply checks that no file changed since the preview. After the change,
 * every file must match the preview, or all of them are put back. Undo
 * only restores files that still hold what the change wrote.
 */
export class ChangeSession {
  private nextPreviewId = 1;
  private pending: PendingChange | null = null;
  private readonly undoStack: DoneChange[] = [];
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  /** Keeps a planned change until `apply`, and describes it. */
  stage(change: PlannedChange): ChangePreview {
    this.pending = { ...change, id: this.nextPreviewId++ };
    return {
      previewId: this.pending.id,
      summary: change.summary,
      changes: change.files.map(describeChange),
      warnings: change.warnings,
    };
  }

  apply(previewId: unknown): IpcResult<ChangeReport> {
    const pending = this.pending;
    if (pending === null || pending.id !== previewId) {
      return {
        ok: false,
        error: 'This preview is out of date. Preview the change again.',
      };
    }
    this.pending = null;

    for (const file of pending.files) {
      if (this.read(file.path) !== file.before) {
        return {
          ok: false,
          error: `${file.path} changed after the preview. Preview the change again.`,
        };
      }
    }

    let result: IpcResult<unknown>;
    try {
      result = pending.commit();
    } catch (error) {
      result = { ok: false, error: errorText(error) };
    }
    const mismatch = result.ok
      ? pending.files.find((file) => this.read(file.path) !== file.after)
      : undefined;
    if (!result.ok || mismatch !== undefined) {
      const failed = this.restore(pending.files);
      const reason = result.ok
        ? `${mismatch?.path ?? 'A file'} did not match the preview`
        : result.error;
      const restoreNote =
        failed.length === 0
          ? 'All files were put back as they were.'
          : `These files could not be put back: ${failed.join(', ')}.`;
      return {
        ok: false,
        error: `The change failed: ${reason}. ${restoreNote}`,
      };
    }

    this.undoStack.push({
      kind: pending.kind,
      summary: pending.summary,
      files: pending.files,
    });
    if (this.undoStack.length > maxUndoDepth) this.undoStack.shift();
    return {
      ok: true,
      value: {
        summary: pending.summary,
        changes: pending.files.map(describeChange),
        warnings: pending.warnings,
        undoDepth: this.undoStack.length,
        undoKind: pending.kind,
      },
    };
  }

  undo(): IpcResult<UndoReport> {
    const done = this.undoStack.at(-1);
    if (done === undefined) {
      return { ok: false, error: 'There is nothing to undo.' };
    }
    const changed = done.files.find(
      (file) => this.read(file.path) !== file.after
    );
    if (changed !== undefined) {
      return {
        ok: false,
        error: `${changed.path} changed after the ${done.kind}, so undo would lose those changes. Nothing was undone.`,
      };
    }
    this.undoStack.pop();
    const failed = this.restore(done.files);
    if (failed.length > 0) {
      return {
        ok: false,
        error: `Undo could not write ${failed.join(', ')}. Check that the files are not open elsewhere.`,
      };
    }
    return {
      ok: true,
      value: {
        kind: done.kind,
        restored: done.files.map((file) => file.path),
        undoDepth: this.undoStack.length,
        undoKind: this.undoStack.at(-1)?.kind ?? null,
      },
    };
  }

  get undoDepth(): number {
    return this.undoStack.length;
  }

  private read(path: string): string | null {
    return readOrNull(join(this.root, path));
  }

  /** Writes each file's `before` text back. Returns the paths it could not. */
  private restore(files: FileTexts[]): string[] {
    return files
      .filter((file) => !writeText(join(this.root, file.path), file.before).ok)
      .map((file) => file.path);
  }
}
