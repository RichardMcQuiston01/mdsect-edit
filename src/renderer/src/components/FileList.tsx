interface FileListProps {
  files: readonly string[];
  selectedPath: string | null;
  /** True when the selected file has unsaved changes. */
  dirty: boolean;
  onSelect: (path: string) => void;
}

export function FileList({
  files,
  selectedPath,
  dirty,
  onSelect,
}: FileListProps) {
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
            aria-current={file === selectedPath ? 'page' : undefined}
            title={file}
            className="block w-full truncate px-3 py-1 text-left text-sm hover:bg-slate-100 aria-[current=page]:bg-sky-100 aria-[current=page]:font-medium"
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
