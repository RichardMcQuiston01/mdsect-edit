import { useState } from 'react';

import { sectionDragType } from './OutlineTree.tsx';

interface FileListProps {
  files: readonly string[];
  selectedPath: string | null;
  /** True when the selected file has unsaved changes. */
  dirty: boolean;
  onSelect: (path: string) => void;
  /** A section was dragged from the outline onto another file. */
  onDropSection: (path: string, selector: string) => void;
}

export function FileList({
  files,
  selectedPath,
  dirty,
  onSelect,
  onDropSection,
}: FileListProps) {
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  if (files.length === 0) {
    return <p className="px-3 py-2 text-sm text-slate-500">No .md files.</p>;
  }
  return (
    <ul aria-label="Files" data-testid="file-list">
      {files.map((file) => (
        <li key={file}>
          <button
            type="button"
            onClick={() => {
              onSelect(file);
            }}
            onDragOver={(event) => {
              if (
                file === selectedPath ||
                !event.dataTransfer.types.includes(sectionDragType)
              ) {
                return;
              }
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
              setDropTarget(file);
            }}
            onDragLeave={() => {
              setDropTarget(null);
            }}
            onDrop={(event) => {
              setDropTarget(null);
              const selector = event.dataTransfer.getData(sectionDragType);
              if (selector !== '' && file !== selectedPath) {
                event.preventDefault();
                onDropSection(file, selector);
              }
            }}
            data-drop-target={file === dropTarget ? 'true' : undefined}
            aria-current={file === selectedPath ? 'page' : undefined}
            title={file}
            className="block w-full truncate px-3 py-1 text-left text-sm hover:bg-slate-100 data-[drop-target=true]:bg-sky-200 data-[drop-target=true]:outline-2 data-[drop-target=true]:outline-sky-600 aria-[current=page]:bg-sky-100 aria-[current=page]:font-medium"
          >
            {file}
            {dirty && file === selectedPath && (
              <span className="ml-1 text-amber-700" aria-label="unsaved">
                ●
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
