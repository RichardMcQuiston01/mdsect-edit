import { gradeMarkdown, proseLines } from '@richardmcquiston01/mdsect';

import type { ReadingGrade } from '../shared/ipc.ts';

/** How many of the longest sentences the panel lists. */
const longestShown = 5;

const fenceRe = /^\s*(```|~~~)/;

/**
 * The 1-based line of `text` whose prose holds `sentence`, or null. mdsect
 * grades whole files, so this maps each sentence back to its line by
 * running mdsect's `proseLines` on one line at a time.
 */
function lineOf(lines: readonly string[], sentence: string): number | null {
  let inFence = false;
  for (const [index, line] of lines.entries()) {
    if (fenceRe.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence && proseLines(line).join(' ').includes(sentence)) {
      return index + 1;
    }
  }
  return null;
}

/** mdsect's reading grade of a text, with the line of each long sentence. */
export function readingGrade(text: string): ReadingGrade {
  const normalized = text.replace(/\r\n/g, '\n');
  const grade = gradeMarkdown(normalized, longestShown);
  const lines = normalized.split('\n');
  return {
    grade: grade.grade,
    words: grade.words,
    sentences: grade.sentences,
    longest: grade.longest.map(({ words, text: sentence }) => ({
      words,
      text: sentence,
      line: lineOf(lines, sentence),
    })),
  };
}
