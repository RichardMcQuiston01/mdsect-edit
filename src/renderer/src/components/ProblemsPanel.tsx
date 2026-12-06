import type { IpcResult } from '../../../shared/ipc.ts';

interface ProblemsPanelProps {
  problems: IpcResult<string[]> | null;
  /** True when the editor has changes the problems do not cover yet. */
  stale: boolean;
  onJumpToLine: (line: number) => void;
  /** Re-renders the file in the editor. Null when no file is open. */
  onFixLayout: (() => void) | null;
}

/** The line a problem names. mdsect starts those with `Line N:`. */
export function problemLine(problem: string): number | null {
  const match = /^Line (\d+):/.exec(problem);
  return match ? Number(match[1]) : null;
}

/**
 * True for mdsect's layout problem, which re-rendering the file fixes.
 * mdsect reports problems as text, so this matches its wording.
 */
export function isLayoutProblem(problem: string): boolean {
  return problem.includes('differ from the standard layout');
}

export function ProblemsPanel({
  problems,
  stale,
  onJumpToLine,
  onFixLayout,
}: ProblemsPanelProps) {
  const count = problems?.ok ? problems.value.length : 0;
  return (
    <section
      aria-label="Problems"
      data-testid="problems"
      className="flex min-w-0 flex-1 flex-col"
    >
      <h2 className="border-b border-slate-200 px-3 py-1 text-xs font-semibold tracking-wide text-slate-600 uppercase">
        Problems{count > 0 ? ` (${count})` : ''}
        {stale && (
          <span className="ml-2 font-normal tracking-normal normal-case">
            as of the last save
          </span>
        )}
      </h2>
      <div className="flex-1 overflow-auto px-3 py-1 text-sm">
        {problems === null && <p className="text-slate-500">No file open.</p>}
        {problems?.ok === false && (
          <p className="text-red-700">
            Could not check the file: {problems.error}
          </p>
        )}
        {problems?.ok === true && problems.value.length === 0 && (
          <p className="text-green-700">No problems found.</p>
        )}
        {problems?.ok === true && problems.value.length > 0 && (
          <ul className="list-disc pl-5 text-amber-800">
            {problems.value.map((problem, index) => {
              const line = problemLine(problem);
              return (
                <li key={index}>
                  {line === null ? (
                    problem
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToLine(line);
                      }}
                      className="text-left hover:underline"
                    >
                      {problem}
                    </button>
                  )}
                  {isLayoutProblem(problem) && onFixLayout && (
                    <button
                      type="button"
                      onClick={onFixLayout}
                      className="ml-2 rounded border border-slate-300 px-1.5 text-xs text-slate-800 hover:bg-slate-100"
                    >
                      Fix layout
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
