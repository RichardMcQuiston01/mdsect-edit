import type { FileChange } from '../../../shared/ipc.ts';

const lineClass = {
  ' ': 'text-slate-600',
  '-': 'bg-red-50 text-red-800',
  '+': 'bg-green-50 text-green-800',
} as const;

/** The per-file diff and link changes of a move. */
export function FileChanges({ changes }: { changes: readonly FileChange[] }) {
  return (
    <div className="space-y-2" data-testid="move-changes">
      {changes.map((change) => {
        const added = change.hunks.flatMap((hunk) =>
          hunk.lines.filter((line) => line.kind === '+')
        ).length;
        const removed = change.hunks.flatMap((hunk) =>
          hunk.lines.filter((line) => line.kind === '-')
        ).length;
        return (
          <details
            key={change.path}
            open
            className="rounded border border-slate-200"
          >
            <summary className="cursor-pointer px-2 py-1 text-sm font-medium">
              {change.path}{' '}
              <span className="font-normal text-green-700">+{added}</span>{' '}
              <span className="font-normal text-red-700">-{removed}</span>
              {change.links.length > 0 && (
                <span className="font-normal text-slate-500">
                  {' '}
                  · {change.links.length} link change
                  {change.links.length === 1 ? '' : 's'}
                </span>
              )}
            </summary>
            {change.links.length > 0 && (
              <ul
                className="border-t border-slate-200 px-3 py-1 text-xs"
                data-testid="link-changes"
              >
                {change.links.map((link, index) => (
                  <li key={index}>
                    Line {link.line}:{' '}
                    {link.kind === 'added'
                      ? 'now links to'
                      : 'no longer links to'}{' '}
                    <code>{link.link}</code>
                  </li>
                ))}
              </ul>
            )}
            <div className="max-h-56 overflow-auto border-t border-slate-200 font-mono text-xs">
              {change.hunks.map((hunk, hunkIndex) => (
                <div
                  key={hunkIndex}
                  className="border-b border-slate-100 last:border-b-0"
                >
                  <div className="bg-slate-50 px-2 text-slate-500">
                    @@ line {hunk.newStart} @@
                  </div>
                  {hunk.lines.map((line, lineIndex) => (
                    <div
                      key={lineIndex}
                      className={`px-2 whitespace-pre-wrap ${lineClass[line.kind]}`}
                    >
                      {line.kind} {line.text}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}
