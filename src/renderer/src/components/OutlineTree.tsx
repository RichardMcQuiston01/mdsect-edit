import type { IpcResult, OutlineHeading } from '../../../shared/ipc.ts';

interface OutlineTreeProps {
  outline: IpcResult<OutlineHeading[]> | null;
  onSelect: (slug: string) => void;
}

/** Indent per heading level below the title. */
const indentRem = 0.75;

export function OutlineTree({ outline, onSelect }: OutlineTreeProps) {
  if (outline === null) return null;
  if (!outline.ok) {
    return (
      <p className="px-3 py-2 text-sm text-red-700" role="alert">
        No outline: {outline.error}
      </p>
    );
  }
  return (
    <ul aria-label="Outline" data-testid="outline">
      {outline.value.map((heading) => (
        <li key={heading.slug}>
          <button
            type="button"
            onClick={() => {
              onSelect(heading.slug);
            }}
            title={`#${heading.slug}`}
            style={{
              paddingLeft: `${0.75 + (heading.level - 1) * indentRem}rem`,
            }}
            className="block w-full truncate py-0.5 pr-3 text-left text-sm hover:bg-slate-100"
          >
            {heading.text}
          </button>
        </li>
      ))}
    </ul>
  );
}
