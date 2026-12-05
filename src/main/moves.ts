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

import { moveSections, type MoveOptions } from '@richardmcquiston01/mdsect';

import type { IpcResult, MovePlacement, MoveRequest } from '../shared/ipc.ts';
import { errorText, type FileTexts, type PlannedChange } from './changes.ts';
import { resolveProjectFile } from './project.ts';

function toPosix(path: string): string {
  return path.split(sep).join('/');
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

function moveSummary(request: MoveRequest, moved: string[]): string {
  const verb = request.copy ? 'Copied' : 'Moved';
  return `${verb} ${moved.join(', ')} to ${request.destination}`;
}

/**
 * Works out a move on a copy of the files. Committing it runs the same
 * `moveSections` call on the project.
 */
export function planMove(
  root: string,
  request: MoveRequest
): IpcResult<PlannedChange> {
  for (const path of [request.source, request.destination]) {
    const resolved = resolveProjectFile(root, path);
    if (!resolved.ok) return resolved;
  }
  const preview = previewOnCopy(root, request);
  if (!preview.ok) return preview;
  return {
    ok: true,
    value: {
      kind: 'move',
      summary: moveSummary(request, preview.value.moved),
      files: preview.value.files,
      warnings: preview.value.warnings,
      commit: () =>
        moveSections(
          join(root, request.source),
          join(root, request.destination),
          request.selectors,
          toMoveOptions(request)
        ),
    },
  };
}
