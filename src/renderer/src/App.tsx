import { useCallback, useState } from 'react';

import type { MarkdownFile, ProjectInfo } from '../../shared/ipc.ts';
import { FileList } from './components/FileList.tsx';
import { OutlineTree } from './components/OutlineTree.tsx';
import { Preview, type ScrollRequest } from './components/Preview.tsx';
import { ProblemsPanel } from './components/ProblemsPanel.tsx';

export function App() {
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [file, setFile] = useState<MarkdownFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scrollRequest, setScrollRequest] = useState<ScrollRequest | null>(
    null
  );

  const scrollTo = useCallback((slug: string) => {
    setScrollRequest((previous) => ({
      slug,
      requestId: (previous?.requestId ?? 0) + 1,
    }));
  }, []);

  const openFile = useCallback(
    async (path: string, slug: string | null = null) => {
      const result = await window.mdsect.readFile(path);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      setFile(result.value);
      if (slug === null) {
        setScrollRequest(null);
      } else {
        scrollTo(slug);
      }
    },
    [scrollTo]
  );

  async function openProject(): Promise<void> {
    const result = await window.mdsect.openProject();
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.value === null) return;
    setError(null);
    setProject(result.value);
    setFile(null);
    const firstFile = result.value.files[0];
    if (firstFile !== undefined) await openFile(firstFile);
  }

  return (
    <div className="flex h-screen flex-col text-slate-900">
      <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-2">
        <button
          type="button"
          onClick={() => void openProject()}
          className="rounded bg-sky-700 px-3 py-1 text-sm font-medium text-white hover:bg-sky-800"
        >
          Open Folder
        </button>
        {project && (
          <span className="truncate text-sm" title={project.root}>
            <span className="font-semibold" data-testid="project-name">
              {project.name}
            </span>
            {file && <span className="text-slate-500"> / {file.path}</span>}
            {file && (
              <span className="ml-2 rounded bg-slate-100 px-1.5 text-xs text-slate-600">
                {file.eol}
              </span>
            )}
          </span>
        )}
      </header>

      {error && (
        <p
          role="alert"
          className="border-b border-red-200 bg-red-50 px-4 py-1 text-sm text-red-800"
        >
          {error}
        </p>
      )}

      {project === null ? (
        <main className="flex flex-1 items-center justify-center text-slate-500">
          Open a folder of Markdown files to start.
        </main>
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200">
            <section className="flex min-h-0 flex-1 flex-col">
              <h2 className="px-3 py-1 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                Files
              </h2>
              <div className="flex-1 overflow-auto">
                <FileList
                  files={project.files}
                  selectedPath={file?.path ?? null}
                  onSelect={(path) => void openFile(path)}
                />
              </div>
            </section>
            <section className="flex min-h-0 flex-1 flex-col border-t border-slate-200">
              <h2 className="px-3 py-1 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                Outline
              </h2>
              <div className="flex-1 overflow-auto">
                <OutlineTree
                  outline={file?.outline ?? null}
                  onSelect={scrollTo}
                />
              </div>
            </section>
          </aside>
          <main className="flex min-w-0 flex-1 flex-col">
            {file ? (
              <Preview
                file={file}
                scrollRequest={scrollRequest}
                onScrollTo={scrollTo}
                onOpenFile={(path, slug) => void openFile(path, slug)}
              />
            ) : (
              <p className="flex-1 p-6 text-slate-500">Choose a file.</p>
            )}
            <ProblemsPanel problems={file?.problems ?? null} />
          </main>
        </div>
      )}
    </div>
  );
}
