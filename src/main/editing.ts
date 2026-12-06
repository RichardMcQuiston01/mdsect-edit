import {
  addSection,
  insertSections,
  outline,
  parseDoc,
  removeSections,
  renderDoc,
  setBody,
  type Doc,
} from '@richardmcquiston01/mdsect';

import type {
  EditedText,
  IpcResult,
  SectionEdit,
  TextAnalysis,
} from '../shared/ipc.ts';
import { readingGrade } from './reading.ts';

function analyzeDoc(doc: Doc, text: string): TextAnalysis {
  return {
    outline: {
      ok: true,
      value: outline(doc).map(({ text, level, slug, section }) => ({
        text,
        level,
        slug,
        section,
      })),
    },
    sections: doc.sections.map(({ heading, body }) => ({ heading, body })),
    grade: readingGrade(text),
  };
}

/** Outline and sections of a text, saved or not. Never throws. */
export function analyzeText(text: string): TextAnalysis {
  try {
    const doc = parseDoc(text);
    return doc.ok
      ? analyzeDoc(doc.value, text)
      : { outline: doc, sections: [], grade: readingGrade(text) };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      outline: {
        ok: false,
        error: `mdsect could not read the text: ${reason}`,
      },
      sections: [],
      grade: { grade: 0, words: 0, sentences: 0, longest: [] },
    };
  }
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

/** Checks an edit that came from the renderer, which is not trusted. */
export function parseSectionEdit(value: unknown): IpcResult<SectionEdit> {
  const invalid = {
    ok: false,
    error: 'The edit is not valid. Reload the file and try again.',
  } as const;
  if (typeof value !== 'object' || value === null) return invalid;
  const edit = value as Record<string, unknown>;
  const { kind, heading, body, after, direction } = edit;
  if (kind === 'sync') return { ok: true, value: { kind } };
  if (!isString(heading) || heading.trim() === '') return invalid;
  switch (kind) {
    case 'setBody':
      return isString(body)
        ? { ok: true, value: { kind, heading, body } }
        : invalid;
    case 'add':
      return isString(body) && (after === null || isString(after))
        ? { ok: true, value: { kind, heading: heading.trim(), body, after } }
        : invalid;
    case 'remove':
      return { ok: true, value: { kind, heading } };
    case 'move':
      return direction === 'up' || direction === 'down'
        ? { ok: true, value: { kind, heading, direction } }
        : invalid;
    default:
      return invalid;
  }
}

/** Moves one section up or down one place, with mdsect's section ops. */
function moveSection(
  doc: Doc,
  heading: string,
  direction: 'up' | 'down'
): IpcResult<unknown> {
  const index = doc.sections.findIndex(
    (section) => section.heading.toLowerCase() === heading.toLowerCase()
  );
  const neighbor = doc.sections[direction === 'up' ? index - 1 : index + 1];
  if (index < 0) return { ok: false, error: `No section named "${heading}".` };
  if (neighbor === undefined) {
    return {
      ok: false,
      error: `"${heading}" is already the ${direction === 'up' ? 'first' : 'last'} section.`,
    };
  }
  const removed = removeSections(doc, [heading]);
  if (!removed.ok) return removed;
  return insertSections(
    doc,
    removed.value,
    direction === 'up'
      ? { before: neighbor.heading }
      : { after: neighbor.heading }
  );
}

/**
 * Applies a section edit to `text` and returns the new text. mdsect rebuilds
 * the top menu and Back to Top links, and keeps the text's line endings.
 */
export function applySectionEdit(
  text: string,
  edit: SectionEdit
): IpcResult<EditedText> {
  try {
    const parsed = parseDoc(text);
    if (!parsed.ok) {
      return {
        ok: false,
        error: `mdsect cannot edit sections of this file: ${parsed.error} Edit the whole file instead.`,
      };
    }
    const doc = parsed.value;
    let applied: IpcResult<unknown>;
    switch (edit.kind) {
      case 'setBody':
        applied = setBody(doc, edit.heading, edit.body);
        break;
      case 'add':
        applied = addSection(
          doc,
          edit.heading,
          edit.body,
          edit.after === null ? {} : { after: edit.after }
        );
        break;
      case 'remove':
        applied = removeSections(doc, [edit.heading]);
        break;
      case 'move':
        applied = moveSection(doc, edit.heading, edit.direction);
        break;
      case 'sync':
        // parseDoc then renderDoc is mdsect's sync: menus and links rebuilt.
        applied = { ok: true, value: null };
        break;
    }
    if (!applied.ok) return applied;
    const rendered = renderDoc(doc);
    return {
      ok: true,
      value: { text: rendered, analysis: analyzeDoc(doc, rendered) },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `The edit failed: ${reason}` };
  }
}
