import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { EOL } from 'node:os';
import { basename, dirname, join } from 'node:path';

import {
  readmeTemplate,
  relativeLink,
  renderDoc,
  writeText,
  type Doc,
} from '@richardmcquiston01/mdsect';

import type {
  AuthorDefaults,
  IpcResult,
  NewFileRequest,
  NewProjectRequest,
} from '../shared/ipc.ts';
import { errorText } from './changes.ts';
import { resolveProjectFile } from './project.ts';
import { isRootReadme, readmePath } from './restyle.ts';

type LineEnding = '\n' | '\r\n';

function systemEol(): LineEnding {
  return EOL === '\r\n' ? '\r\n' : '\n';
}

/**
 * The line ending for a new file: the one the project's README uses, so the
 * project stays consistent, or the system's when there is no README.
 */
export function projectEol(root: string): LineEnding {
  try {
    const readme = readFileSync(join(root, readmePath), 'utf8');
    if (readme.includes('\n')) {
      return readme.includes('\r\n') ? '\r\n' : '\n';
    }
  } catch {
    // No README yet. Fall through to the system default.
  }
  return systemEol();
}

/** Checks a new file request from the renderer, which is not trusted. */
export function parseNewFileRequest(value: unknown): IpcResult<NewFileRequest> {
  if (typeof value === 'object' && value !== null) {
    const { path, title } = value as Record<string, unknown>;
    if (typeof path === 'string' && typeof title === 'string') {
      return { ok: true, value: { path: path.trim(), title: title.trim() } };
    }
  }
  return {
    ok: false,
    error: 'The new file is not valid. Close the dialog and try again.',
  };
}

/**
 * The text of a new linked file, laid out by mdsect: a title and a Back to
 * README link, with no sections yet. This matches `mdsect new <file>`.
 */
export function linkedFileText(
  path: string,
  title: string,
  eol: LineEnding
): string {
  const doc: Doc = {
    lead: '',
    title,
    toc: isRootReadme(path) ? 'Table of Contents' : null,
    backTarget: isRootReadme(path) ? null : relativeLink(path, readmePath),
    backLabel: 'README',
    introBefore: '',
    introAfter: '',
    sections: [],
    eol,
  };
  return renderDoc(doc);
}

/** Creates a new linked file in the project. Never overwrites a file. */
export function createLinkedFile(
  root: string,
  request: NewFileRequest
): IpcResult<string> {
  if (request.title === '') {
    return { ok: false, error: 'Give the new file a title.' };
  }
  const fullPath = resolveProjectFile(root, request.path);
  if (!fullPath.ok) return fullPath;
  if (existsSync(fullPath.value)) {
    return {
      ok: false,
      error: `${request.path} already exists. Pick another name.`,
    };
  }
  const path = request.path.split('\\').join('/');
  try {
    mkdirSync(dirname(fullPath.value), { recursive: true });
  } catch (error) {
    return {
      ok: false,
      error: `Could not make the folder for ${path}: ${errorText(error)}`,
    };
  }
  const written = writeText(
    fullPath.value,
    linkedFileText(path, request.title, projectEol(root))
  );
  return written.ok ? { ok: true, value: path } : written;
}

/** Checks a new project request from the renderer, which is not trusted. */
export function parseNewProjectRequest(
  value: unknown
): IpcResult<NewProjectRequest> {
  const invalid = {
    ok: false,
    error: 'The new project is not valid. Close the dialog and try again.',
  } as const;
  if (typeof value !== 'object' || value === null) return invalid;
  const fields = value as Record<string, unknown>;
  const names = [
    'title',
    'authorName',
    'authorEmail',
    'website',
    'license',
  ] as const;
  const request: Partial<NewProjectRequest> = {};
  for (const name of names) {
    const field = fields[name];
    if (typeof field !== 'string') return invalid;
    request[name] = field.trim();
  }
  const complete = request as NewProjectRequest;
  if (complete.authorName === '' || complete.authorEmail === '') {
    return {
      ok: false,
      error: 'Fill in the author name and email. The README lists them.',
    };
  }
  return { ok: true, value: complete };
}

/** True when the folder already has a README, in any letter case. */
function hasReadme(folder: string): boolean {
  return readdirSync(folder).some((name) => isRootReadme(name));
}

/**
 * Writes mdsect's README template into `folder`. Refuses a folder that
 * already has a README, so it never overwrites one.
 */
export function createProjectReadme(
  folder: string,
  request: NewProjectRequest,
  year = new Date().getFullYear()
): IpcResult<string> {
  try {
    if (hasReadme(folder)) {
      return {
        ok: false,
        error: `${folder} already has a README.md. Use Open Folder to open it.`,
      };
    }
  } catch (error) {
    return {
      ok: false,
      error: `Could not read ${folder}: ${errorText(error)}`,
    };
  }
  const doc = readmeTemplate({
    title: request.title === '' ? basename(folder) : request.title,
    authorName: request.authorName,
    authorEmail: request.authorEmail,
    website: request.website,
    license: request.license,
    year,
    eol: systemEol(),
  });
  const written = writeText(join(folder, readmePath), renderDoc(doc));
  return written.ok ? { ok: true, value: readmePath } : written;
}

const emptyDefaults: AuthorDefaults = {
  authorName: '',
  authorEmail: '',
  website: '',
  license: '',
};

/** Reads the saved author details. Missing or broken settings give blanks. */
export function loadAuthorDefaults(settingsFile: string): AuthorDefaults {
  try {
    const saved = JSON.parse(readFileSync(settingsFile, 'utf8')) as unknown;
    if (typeof saved !== 'object' || saved === null) return emptyDefaults;
    const author = (saved as Record<string, unknown>).author;
    if (typeof author !== 'object' || author === null) return emptyDefaults;
    const fields = author as Record<string, unknown>;
    const text = (name: keyof AuthorDefaults) =>
      typeof fields[name] === 'string' ? fields[name] : '';
    return {
      authorName: text('authorName'),
      authorEmail: text('authorEmail'),
      website: text('website'),
      license: text('license'),
    };
  } catch {
    return emptyDefaults;
  }
}

/** Saves the author details for the next new project. */
export function saveAuthorDefaults(
  settingsFile: string,
  author: AuthorDefaults
): IpcResult<null> {
  try {
    mkdirSync(dirname(settingsFile), { recursive: true });
  } catch (error) {
    return {
      ok: false,
      error: `Could not save settings: ${errorText(error)}`,
    };
  }
  const written = writeText(
    settingsFile,
    `${JSON.stringify({ author }, null, 2)}\n`
  );
  return written.ok ? { ok: true, value: null } : written;
}

/** Checks a link request and works out the target with mdsect's path math. */
export function linkTarget(
  root: string,
  from: unknown,
  to: unknown,
  slug: unknown
): IpcResult<string> {
  for (const path of [from, to]) {
    const resolved = resolveProjectFile(root, path);
    if (!resolved.ok) return resolved;
  }
  if (typeof slug !== 'string') {
    return { ok: false, error: 'The link is not valid. Pick it again.' };
  }
  const anchor = slug === '' ? '' : `#${slug}`;
  if (from === to) {
    return slug === ''
      ? { ok: false, error: 'Pick a section to link within the same file.' }
      : { ok: true, value: anchor };
  }
  return {
    ok: true,
    value: `${relativeLink(from as string, to as string)}${anchor}`,
  };
}
