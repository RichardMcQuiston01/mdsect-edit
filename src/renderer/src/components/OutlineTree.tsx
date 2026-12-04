import type { IpcResult, OutlineHeading } from '../../../shared/ipc.ts';

/** Drag data type for a section selector, dropped on the file list. */
export const sectionDragType = 'application/x-mdsect-selector';

interface OutlineTreeProps {
  outline: IpcResult<OutlineHeading[]> | null;
  /** Headings of the `##` sections, in order. Only these can be edited. */
  sectionHeadings: readonly string[];
  /** The section open in the editor, or null for the whole file. */
  activeSection: string | null;
  onSelect: (slug: string) => void;
  onEditSection: (heading: string) => void;
  onMoveSection: (heading: string, direction: 'up' | 'down') => void;
  onRemoveSection: (heading: string) => void;
  /** Opens the Move dialog for a section or `Section > Subsection`. */
  onMoveToFile: (selector: string) => void;
}

/** Indent per heading level below the title. */
const indentRem = 0.75;

const actionClass =
  'rounded px-1 text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent';

export function OutlineTree({
  outline,
  sectionHeadings,
  activeSection,
  onSelect,
  onEditSection,
  onMoveSection,
  onRemoveSection,
  onMoveToFile,
}: OutlineTreeProps) {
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
      {outline.value.map((heading) => {
        const sectionIndex =
          heading.level === 2 ? sectionHeadings.indexOf(heading.text) : -1;
        const isSection = sectionIndex >= 0;
        const parent = sectionHeadings[heading.section];
        // mdsect moves `##` sections and `###` subsections between files.
        const selector = isSection
          ? heading.text
          : heading.level === 3 && parent !== undefined
            ? `${parent} > ${heading.text}`
            : null;
        return (
          <li
            key={heading.slug}
            draggable={selector !== null}
            onDragStart={(event) => {
              if (selector === null) return;
              event.dataTransfer.setData(sectionDragType, selector);
              event.dataTransfer.effectAllowed = 'move';
            }}
            className="group flex items-center hover:bg-slate-100 aria-[current=true]:bg-amber-50"
            aria-current={isSection && heading.text === activeSection}
          >
            <button
              type="button"
              onClick={() => {
                onSelect(heading.slug);
              }}
              title={`#${heading.slug}`}
              style={{
                paddingLeft: `${0.75 + (heading.level - 1) * indentRem}rem`,
              }}
              className="min-w-0 flex-1 truncate py-0.5 pr-1 text-left text-sm"
            >
              {heading.text}
            </button>
            {selector !== null && (
              <button
                type="button"
                aria-label={`Move ${heading.text} to another file`}
                title="Move to another file"
                className={isSection ? actionClass : `${actionClass} mr-2`}
                onClick={() => {
                  onMoveToFile(selector);
                }}
              >
                ⇄
              </button>
            )}
            {isSection && (
              <span className="flex shrink-0 gap-0.5 pr-2">
                <button
                  type="button"
                  aria-label={`Edit section ${heading.text}`}
                  title="Edit this section"
                  className={actionClass}
                  onClick={() => {
                    onEditSection(heading.text);
                  }}
                >
                  ✎
                </button>
                <button
                  type="button"
                  aria-label={`Move ${heading.text} up`}
                  title="Move up"
                  className={actionClass}
                  disabled={sectionIndex === 0}
                  onClick={() => {
                    onMoveSection(heading.text, 'up');
                  }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Move ${heading.text} down`}
                  title="Move down"
                  className={actionClass}
                  disabled={sectionIndex === sectionHeadings.length - 1}
                  onClick={() => {
                    onMoveSection(heading.text, 'down');
                  }}
                >
                  ↓
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${heading.text}`}
                  title="Remove section"
                  className={actionClass}
                  onClick={() => {
                    onRemoveSection(heading.text);
                  }}
                >
                  ✕
                </button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
