import type { ReadingGrade } from '../../../shared/ipc.ts';

interface ReadingPanelProps {
  grade: ReadingGrade | null;
  limit: number;
  onJumpToLine: (line: number) => void;
}

/** mdsect's reading grade of the text as edited, and its longest sentences. */
export function ReadingPanel({
  grade,
  limit,
  onJumpToLine,
}: ReadingPanelProps) {
  const over = grade !== null && grade.grade > limit;
  return (
    <section
      aria-label="Reading level"
      data-testid="reading-level"
      className="flex w-[28rem] shrink-0 flex-col border-l border-slate-200"
    >
      <h2 className="border-b border-slate-200 px-3 py-1 text-xs font-semibold tracking-wide text-slate-600 uppercase">
        Reading level
      </h2>
      <div className="flex-1 overflow-auto px-3 py-1 text-sm">
        {grade === null ? (
          <p className="text-slate-500">No file open.</p>
        ) : grade.words === 0 ? (
          <p className="text-slate-500">No prose to grade.</p>
        ) : (
          <>
            <p data-testid="grade-summary">
              <span
                className={
                  over ? 'font-semibold text-amber-800' : 'text-green-700'
                }
              >
                Grade {grade.grade.toFixed(1)}
              </span>
              <span className="text-slate-600">
                {' '}
                ({over ? 'above' : 'within'} the limit of {limit}).{' '}
                {grade.words} words, {grade.sentences} sentences.
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Longest sentences, to shorten first:
            </p>
            <ol className="list-decimal pl-5">
              {grade.longest.map((sentence, index) => (
                <li key={index}>
                  <button
                    type="button"
                    disabled={sentence.line === null}
                    onClick={() => {
                      if (sentence.line !== null) onJumpToLine(sentence.line);
                    }}
                    title={
                      sentence.line === null
                        ? undefined
                        : `Go to line ${String(sentence.line)}`
                    }
                    className="line-clamp-2 text-left enabled:hover:underline"
                  >
                    <span className="text-slate-500">
                      {sentence.words} word{sentence.words === 1 ? '' : 's'}:
                    </span>{' '}
                    {sentence.text}
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}
