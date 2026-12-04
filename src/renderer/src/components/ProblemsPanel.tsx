import type { IpcResult } from '../../../shared/ipc.ts';

interface ProblemsPanelProps {
  problems: IpcResult<string[]> | null;
  /** True when the editor has changes the problems do not cover yet. */
  stale: boolean;
}

export function ProblemsPanel({ problems, stale }: ProblemsPanelProps) {
  const count = problems?.ok ? problems.value.length : 0;
  return (
    <section
      aria-label="Problems"
      data-testid="problems"
      className="flex h-40 shrink-0 flex-col border-t border-slate-200"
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
            {problems.value.map((problem, index) => (
              <li key={index}>{problem}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
