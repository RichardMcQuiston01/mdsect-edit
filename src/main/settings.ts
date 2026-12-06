import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { writeText } from '@richardmcquiston01/mdsect';

import type { AppSettings, AuthorDefaults, IpcResult } from '../shared/ipc.ts';
import { errorText } from './changes.ts';

/** The repo's own docs aim for grade 8, so that is the default. */
export const defaultGradeLimit = 8;
const minGradeLimit = 1;
const maxGradeLimit = 20;

export const defaultSettings: AppSettings = {
  gradeLimit: defaultGradeLimit,
  author: { authorName: '', authorEmail: '', website: '', license: '' },
};

const authorFields = [
  'authorName',
  'authorEmail',
  'website',
  'license',
] as const;

function isGradeLimit(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= minGradeLimit &&
    value <= maxGradeLimit
  );
}

/** Keeps the fields that are valid and fills the rest with defaults. */
function withDefaults(value: unknown): AppSettings {
  if (typeof value !== 'object' || value === null) return defaultSettings;
  const { gradeLimit, author } = value as Record<string, unknown>;
  const fields =
    typeof author === 'object' && author !== null
      ? (author as Record<string, unknown>)
      : {};
  const merged = { ...defaultSettings.author };
  for (const name of authorFields) {
    const field = fields[name];
    if (typeof field === 'string') merged[name] = field.trim();
  }
  return {
    gradeLimit: isGradeLimit(gradeLimit)
      ? gradeLimit
      : defaultSettings.gradeLimit,
    author: merged,
  };
}

/** Reads the settings. A missing or broken file gives the defaults. */
export function loadSettings(file: string): AppSettings {
  try {
    return withDefaults(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    return defaultSettings;
  }
}

/** Checks settings from the renderer, which is not trusted. */
export function parseSettings(value: unknown): IpcResult<AppSettings> {
  if (typeof value !== 'object' || value === null) {
    return { ok: false, error: 'The settings are not valid. Try again.' };
  }
  const { gradeLimit } = value as Record<string, unknown>;
  if (!isGradeLimit(gradeLimit)) {
    return {
      ok: false,
      error: `The grade limit must be a number from ${String(minGradeLimit)} to ${String(maxGradeLimit)}.`,
    };
  }
  return { ok: true, value: withDefaults(value) };
}

/** Writes the settings and returns them as stored. */
export function saveSettings(
  file: string,
  settings: AppSettings
): IpcResult<AppSettings> {
  try {
    mkdirSync(dirname(file), { recursive: true });
  } catch (error) {
    return {
      ok: false,
      error: `Could not save settings: ${errorText(error)}`,
    };
  }
  const written = writeText(file, `${JSON.stringify(settings, null, 2)}\n`);
  return written.ok ? { ok: true, value: settings } : written;
}

/** Remembers the author of a new project, keeping the other settings. */
export function saveAuthor(
  file: string,
  author: AuthorDefaults
): IpcResult<AppSettings> {
  return saveSettings(file, { ...loadSettings(file), author });
}
