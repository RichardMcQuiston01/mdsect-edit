import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';

import {
  findLinks,
  moveSections,
  writeText,
  type MoveOptions,
} from '@richardmcquiston01/mdsect';
import { structuredPatch } from 'diff';

import type {
  DiffHunk,
  FileChange,
  IpcResult,
  LinkChange,
  MovePlacement,
  MovePreview,
  MoveReport,
  MoveRequest,
  UndoReport,
} from '../shared/ipc.ts';
import { resolveProjectFile } from './project.ts';

/** Lines of context around each change in a preview. */
const diffContextLines = 2;

/** Moves that can be undone, newest last. */
const maxUndoDepth = 20;

/** The text of one file before and after a move. */
interface FileTexts {
  /** Path relative to the project root, with `/` separators. */
  path: string;
  before: string;
  after: string;
}

interface PendingPreview {
  id: number;
  request: MoveRequest;
  files: FileTexts[];
  moved: string[];
  warnings: string[];
}

function toPosix(path: string): string {
  return path.split(sep).join('/');
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function parsePlacement(value: unknown): MovePlacement | null {
  if (typeof value !== 'object' || value === null) return null;
  const { kind, heading } = value as Record<string, unknown>;
  if (kind === 'end') return { kind };
  if (
    (kind === 'after' || kind === 'before' || kind === 'into') &&
    isString(heading)
  ) {
    return { kind, heading };
  }
  return null;
}

/** Checks a move request from the renderer, which is not trusted. */
export function parseMoveRequest(value: unknown): IpcResult<MoveRequest> {
  const invalid = {
    ok: false,
    error: 'The move is not valid. Close the dialog and try again.',
  } as const;
  if (typeof value !== 'object' || value === null) return invalid;
  const { source, destination, selectors, placement, stub, copy } =
    value as Record<string, unknown>;
  const parsedPlacement = parsePlacement(placement);
  if (
    !isString(source) ||
    !isString(destination) ||
    !Array.isArray(selectors) ||
    selectors.length === 0 ||
    !selectors.every(isString) ||
    parsedPlacement === null ||
    typeof stub !== 'boolean' ||
    typeof copy !== 'boolean'
  ) {
    return invalid;
  }
  if (source === destination) {
    return {
      ok: false,
      error:
        'Pick a different file. Use the outline arrows to reorder sections in one file.',
    };
  }
  return {
    ok: true,
    value: {
      source,
      destination,
      selectors,
      placement: parsedPlacement,
      stub,
      copy,
    },
  };
}

function toMoveOptions(request: MoveRequest): MoveOptions {
  const options: MoveOptions = { stub: request.stub, copy: request.copy };
  const { placement } = request;
  if (placement.kind === 'into') options.into = placement.heading;
  if (placement.kind === 'after') options.after = placement.heading;
  if (placement.kind === 'before') options.before = placement.heading;
  return options;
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

/**
 * Runs `moveSections` on a copy of the two folders it reads, and returns
 * the text of every file it wrote. mdsect only reads the source, the
 * destination, and `.md` files directly in their folders, and its link
 * rewriting is path math, so the copy gives the same result as the real
 * move. Nothing in the project is written.
 */
export function previewOnCopy(
  root: string,
  request: MoveRequest
): IpcResult<{ files: FileTexts[]; moved: string[]; warnings: string[] }> {
  let mirror: string | null = null;
  try {
    mirror = mkdtempSync(join(tmpdir(), 'mdsect-move-'));
    const folders = new Set([
      dirname(request.source),
      dirname(request.destination),
    ]);
    for (const folder of folders) {
      mkdirSync(join(mirror, folder), { recursive: true });
      for (const entry of readdirSync(join(root, folder), {
        withFileTypes: true,
      })) {
        if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
          copyFileSync(
            join(root, folder, entry.name),
            join(mirror, folder, entry.name)
          );
        }
      }
    }
    const report = moveSections(
      join(mirror, request.source),
      join(mirror, request.destination),
      request.selectors,
      toMoveOptions(request)
    );
    if (!report.ok) return report;
    const mirrorRoot = mirror;
    const files = report.value.written.map((written) => {
      const path = toPosix(relative(mirrorRoot, written));
      return {
        path,
        before: readFileSync(join(root, path), 'utf8'),
        after: readFileSync(written, 'utf8'),
      };
    });
    return {
      ok: true,
      value: {
        files,
        moved: report.value.moved,
        warnings: report.value.warnings,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: `Could not preview the move: ${errorText(error)}`,
    };
  } finally {
    if (mirror !== null) rmSync(mirror, { recursive: true, force: true });
  }
}

/** Writes each file's `before` text back. Returns the paths it could not. */
function restore(root: string, files: FileTexts[]): string[] {
  return files
    .filter((file) => !writeText(join(root, file.path), file.before).ok)
    .map((file) => file.path);
}

function readOrNull(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

/** Previews, applies, and undoes moves in one open project. */
export class MoveSession {
  private nextPreviewId = 1;
  private pending: PendingPreview | null = null;
  private readonly undoStack: FileTexts[][] = [];
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  preview(request: MoveRequest): IpcResult<MovePreview> {
    for (const path of [request.source, request.destination]) {
      const resolved = resolveProjectFile(this.root, path);
      if (!resolved.ok) return resolved;
    }
    const result = previewOnCopy(this.root, request);
    if (!result.ok) return result;
    this.pending = {
      id: this.nextPreviewId++,
      request,
      ...result.value,
    };
    return {
      ok: true,
      value: {
        previewId: this.pending.id,
        moved: result.value.moved,
        changes: result.value.files.map(describeChange),
        warnings: result.value.warnings,
      },
    };
  }

  apply(previewId: unknown): IpcResult<MoveReport> {
    const pending = this.pending;
    if (pending === null || pending.id !== previewId) {
      return {
        ok: false,
        error: 'This preview is out of date. Preview the move again.',
      };
    }
    this.pending = null;

    for (const file of pending.files) {
      if (readOrNull(join(this.root, file.path)) !== file.before) {
        return {
          ok: false,
          error: `${file.path} changed after the preview. Preview the move again.`,
        };
      }
    }

    const { request } = pending;
    let result: ReturnType<typeof moveSections>;
    try {
      result = moveSections(
        join(this.root, request.source),
        join(this.root, request.destination),
        request.selectors,
        toMoveOptions(request)
      );
    } catch (error) {
      result = { ok: false, error: errorText(error) };
    }
    const mismatch = result.ok
      ? pending.files.find(
          (file) => readOrNull(join(this.root, file.path)) !== file.after
        )
      : undefined;
    if (!result.ok || mismatch !== undefined) {
      const failed = restore(this.root, pending.files);
      const reason = result.ok
        ? `${mismatch?.path ?? 'A file'} did not match the preview`
        : result.error;
      const restoreNote =
        failed.length === 0
          ? 'All files were put back as they were.'
          : `These files could not be put back: ${failed.join(', ')}.`;
      return { ok: false, error: `The move failed: ${reason}. ${restoreNote}` };
    }

    this.undoStack.push(pending.files);
    if (this.undoStack.length > maxUndoDepth) this.undoStack.shift();
    return {
      ok: true,
      value: {
        moved: pending.moved,
        changes: pending.files.map(describeChange),
        warnings: pending.warnings,
        undoDepth: this.undoStack.length,
      },
    };
  }

  undo(): IpcResult<UndoReport> {
    const files = this.undoStack.at(-1);
    if (files === undefined) {
      return { ok: false, error: 'There is no move to undo.' };
    }
    const changed = files.find(
      (file) => readOrNull(join(this.root, file.path)) !== file.after
    );
    if (changed !== undefined) {
      return {
        ok: false,
        error: `${changed.path} changed after the move, so undo would lose those changes. Nothing was undone.`,
      };
    }
    this.undoStack.pop();
    const failed = restore(this.root, files);
    if (failed.length > 0) {
      return {
        ok: false,
        error: `Undo could not write ${failed.join(', ')}. Check that the files are not open elsewhere.`,
      };
    }
    return {
      ok: true,
      value: {
        restored: files.map((file) => file.path),
        undoDepth: this.undoStack.length,
      },
    };
  }

  get undoDepth(): number {
    return this.undoStack.length;
  }
}
