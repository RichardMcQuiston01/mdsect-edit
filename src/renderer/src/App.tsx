import { useCallback, useEffect, useRef, useState } from 'react';

import type {
  AppSettings,
  ChangeKind,
  ChangeReport,
  CreatedFile,
  MarkdownFile,
  ProjectInfo,
  SectionEdit,
  TextAnalysis,
} from '../../shared/ipc.ts';
import { AboutDialog } from './components/AboutDialog.tsx';
import { AddSectionForm } from './components/AddSectionForm.tsx';
import {
  ChoiceDialog,
  type DialogRequest,
} from './components/ChoiceDialog.tsx';
import {
  Editor,
  type InsertRequest,
  type RevealRequest,
} from './components/Editor.tsx';
import { FileList } from './components/FileList.tsx';
import { LinkDialog } from './components/LinkDialog.tsx';
import { MoveDialog } from './components/MoveDialog.tsx';
import { NewFileDialog } from './components/NewFileDialog.tsx';
import { NewProjectDialog } from './components/NewProjectDialog.tsx';
import { OutlineTree } from './components/OutlineTree.tsx';
import { Preview, type ScrollRequest } from './components/Preview.tsx';
import { ProblemsPanel } from './components/ProblemsPanel.tsx';
import { ReadingPanel } from './components/ReadingPanel.tsx';
import { RestyleDialog } from './components/RestyleDialog.tsx';
import { SettingsDialog } from './components/SettingsDialog.tsx';

/** A section open in the editor on its own. */
interface SectionDraft {
  heading: string;
  /** What the editor holds now. */
  draft: string;
  /** The body the draft started from, or was last applied as. */
  base: string;
}

/** The open file: as saved, as edited, and what mdsect makes of the edit. */
interface EditSession {
  saved: MarkdownFile;
  text: string;
  analysis: TextAnalysis;
  /** The text `analysis` describes. */
  analyzedText: string;
  section: SectionDraft | null;
  /** Changes when a file is (re)loaded, to give the editor a fresh undo. */
  loadId: number;
}

type UnsavedChoice = 'save' | 'discard' | 'cancel';
type RemoveChoice = 'remove' | 'cancel';
type SaveFirstChoice = 'save' | 'cancel';

/** The section being moved, and the file it was dropped on, if any. */
interface MoveTarget {
  selector: string;
  destination: string | null;
}

/** Dialogs that open from a toolbar button. */
type ToolDialog =
  'about' | 'link' | 'newFile' | 'newProject' | 'restyle' | 'settings';

/** Used until the saved settings load. Matches the main process default. */
const defaultGradeLimit = 8;

/** Wait after typing before mdsect re-reads the outline. */
const analyzeDelayMs = 250;

function isDirty(session: EditSession | null): boolean {
  if (session === null) return false;
  return (
    session.text !== session.saved.text ||
    (session.section !== null && session.section.draft !== session.section.base)
  );
}

export function App() {
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [session, setSessionState] = useState<EditSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<MoveTarget | null>(null);
  const [undoDepth, setUndoDepth] = useState(0);
  const [undoKind, setUndoKind] = useState<ChangeKind | null>(null);
  const [toolDialog, setToolDialog] = useState<ToolDialog | null>(null);
  const [insertRequest, setInsertRequest] = useState<InsertRequest | null>(
    null
  );
  const [revealRequest, setRevealRequest] = useState<RevealRequest | null>(
    null
  );
  const [settings, setSettings] = useState<AppSettings | null>(null);
  /** The version of a downloaded update, waiting for a restart. */
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const [scrollRequest, setScrollRequest] = useState<ScrollRequest | null>(
    null
  );
  const [dialog, setDialog] = useState<{
    request: DialogRequest<string>;
    resolve: (value: string) => void;
  } | null>(null);

  // Async handlers read the latest session from here, not from a closure.
  const sessionRef = useRef<EditSession | null>(null);
  const loadCounterRef = useRef(0);

  const setSession = useCallback((next: EditSession | null) => {
    sessionRef.current = next;
    setSessionState(next);
  }, []);

  const updateSession = useCallback(
    (change: (current: EditSession) => EditSession) => {
      const current = sessionRef.current;
      if (current) setSession(change(current));
    },
    [setSession]
  );

  const dirty = isDirty(session);

  const ask = useCallback(
    <T extends string>(request: DialogRequest<T>) =>
      new Promise<T>((resolve) => {
        setDialog({
          request: request as unknown as DialogRequest<string>,
          resolve: (value) => {
            setDialog(null);
            resolve(value as T);
          },
        });
      }),
    []
  );

  const scrollTo = useCallback((slug: string) => {
    setScrollRequest((previous) => ({
      slug,
      requestId: (previous?.requestId ?? 0) + 1,
    }));
  }, []);

  /**
   * Applies the open section draft to the file text. Returns false, and
   * shows why, if mdsect refuses it.
   */
  const commitSectionDraft = useCallback(async (): Promise<boolean> => {
    const current = sessionRef.current;
    if (!current?.section || current.section.draft === current.section.base) {
      return true;
    }
    const { heading, draft } = current.section;
    const result = await window.mdsect.applyEdit(current.text, {
      kind: 'setBody',
      heading,
      body: draft,
    });
    if (!result.ok) {
      setError(`Could not apply the section "${heading}": ${result.error}`);
      return false;
    }
    setError(null);
    updateSession((latest) => ({
      ...latest,
      text: result.value.text,
      analysis: result.value.analysis,
      analyzedText: result.value.text,
      section: latest.section && { ...latest.section, base: draft },
    }));
    return true;
  }, [updateSession]);

  const save = useCallback(async (): Promise<boolean> => {
    if (!(await commitSectionDraft())) return false;
    const current = sessionRef.current;
    if (!current) return true;
    const result = await window.mdsect.saveFile(
      current.saved.path,
      current.text
    );
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError(null);
    updateSession((latest) => ({
      ...latest,
      saved: result.value,
      // Typing during the save stays unsaved.
      text: latest.text === current.text ? result.value.text : latest.text,
    }));
    return true;
  }, [commitSectionDraft, updateSession]);

  /** Asks what to do with unsaved changes. True means go ahead. */
  const resolveUnsaved = useCallback(async (): Promise<boolean> => {
    const current = sessionRef.current;
    if (!isDirty(current)) return true;
    const choice = await ask<UnsavedChoice>({
      title: 'Unsaved changes',
      message: `Save your changes to ${current?.saved.path ?? 'this file'}?`,
      choices: [
        { value: 'save', label: 'Save', primary: true },
        { value: 'discard', label: "Don't Save" },
        { value: 'cancel', label: 'Cancel' },
      ],
      cancelValue: 'cancel',
    });
    if (choice === 'cancel') return false;
    if (choice === 'discard') return true;
    return save();
  }, [ask, save]);

  /**
   * Moves and restyles work on saved files. Asks to save first. True means
   * go ahead.
   */
  const ensureSaved = useCallback(async (): Promise<boolean> => {
    const current = sessionRef.current;
    if (!isDirty(current)) return true;
    const choice = await ask<SaveFirstChoice>({
      title: 'Save first',
      message: `Moves and restyles work on saved files. Save your changes to ${current?.saved.path ?? 'this file'} first?`,
      choices: [
        { value: 'save', label: 'Save', primary: true },
        { value: 'cancel', label: 'Cancel' },
      ],
      cancelValue: 'cancel',
    });
    return choice === 'save' && save();
  }, [ask, save]);

  const loadFile = useCallback(
    async (path: string, slug: string | null = null) => {
      const result = await window.mdsect.readFile(path);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      loadCounterRef.current += 1;
      setSession({
        saved: result.value,
        text: result.value.text,
        analysis: {
          outline: result.value.outline,
          sections: result.value.sections,
          grade: result.value.grade,
        },
        analyzedText: result.value.text,
        section: null,
        loadId: loadCounterRef.current,
      });
      setScrollRequest(null);
      if (slug !== null) scrollTo(slug);
    },
    [scrollTo, setSession]
  );

  const openFile = useCallback(
    async (path: string, slug: string | null = null) => {
      if (path === sessionRef.current?.saved.path) {
        if (slug !== null) scrollTo(slug);
        return;
      }
      if (await resolveUnsaved()) await loadFile(path, slug);
    },
    [loadFile, resolveUnsaved, scrollTo]
  );

  async function openProject(): Promise<void> {
    if (!(await resolveUnsaved())) return;
    const result = await window.mdsect.openProject();
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.value === null) return;
    await showProject(result.value, result.value.files[0] ?? null);
  }

  /** Shows a newly opened project, and opens one of its files. */
  async function showProject(
    next: ProjectInfo,
    firstFile: string | null
  ): Promise<void> {
    setError(null);
    setNotice(null);
    setUndoDepth(0);
    setUndoKind(null);
    setProject(next);
    setSession(null);
    if (firstFile !== null) await loadFile(firstFile);
  }

  /** Restarts into a downloaded update, after dealing with unsaved work. */
  async function installUpdate(): Promise<void> {
    if (!(await resolveUnsaved())) return;
    const result = await window.mdsect.installUpdate();
    if (!result.ok) setError(result.error);
  }

  /** Opens a tool dialog that leaves the open file, after asking to save. */
  async function openLeavingDialog(kind: ToolDialog): Promise<void> {
    if (await resolveUnsaved()) setToolDialog(kind);
  }

  async function handleProjectCreated(created: CreatedFile): Promise<void> {
    setToolDialog(null);
    await showProject(created.project, created.path);
    setNotice(`Made a new project in ${created.project.root}.`);
    // The new project saved its author details as the defaults.
    const latest = await window.mdsect.getSettings();
    if (latest.ok) setSettings(latest.value);
  }

  async function handleFileCreated(created: CreatedFile): Promise<void> {
    setToolDialog(null);
    setProject(created.project);
    await loadFile(created.path);
    setNotice(`Made ${created.path}.`);
  }

  async function openRestyleDialog(): Promise<void> {
    if (await ensureSaved()) setToolDialog('restyle');
  }

  function insertLink(markdown: string): void {
    setToolDialog(null);
    setInsertRequest((previous) => ({
      text: markdown,
      id: (previous?.id ?? 0) + 1,
    }));
  }

  /** Opens one section in the editor, or the whole file for null. */
  async function editSection(heading: string | null): Promise<void> {
    if (!(await commitSectionDraft())) return;
    updateSession((latest) => {
      if (heading === null) return { ...latest, section: null };
      const section = latest.analysis.sections.find(
        (candidate) => candidate.heading === heading
      );
      if (!section) return latest;
      return {
        ...latest,
        section: { heading, draft: section.body, base: section.body },
      };
    });
  }

  /** Shows a line of the whole file in the editor. */
  async function jumpToLine(line: number): Promise<void> {
    const inSection = () => Boolean(sessionRef.current?.section);
    if (inSection()) {
      await editSection(null);
      // The section draft could not be applied, so stay in the section.
      if (inSection()) return;
    }
    setRevealRequest((previous) => ({
      line,
      id: (previous?.id ?? 0) + 1,
    }));
  }

  /** Re-renders the file in the editor. Saving writes it. */
  async function fixLayout(): Promise<void> {
    if (await applyEdit({ kind: 'sync' })) {
      setNotice(
        'Rebuilt the top menu and links in the editor. Save to keep the change, or press Ctrl+Z to undo it.'
      );
    }
  }

  async function applyEdit(edit: SectionEdit): Promise<boolean> {
    if (!(await commitSectionDraft())) return false;
    const current = sessionRef.current;
    if (!current) return false;
    const result = await window.mdsect.applyEdit(current.text, edit);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError(null);
    updateSession((latest) => ({
      ...latest,
      text: result.value.text,
      analysis: result.value.analysis,
      analyzedText: result.value.text,
      section:
        edit.kind === 'sync' ||
        (edit.kind === 'remove' && latest.section?.heading === edit.heading)
          ? null
          : latest.section,
    }));
    return true;
  }

  async function removeSection(heading: string): Promise<void> {
    const choice = await ask<RemoveChoice>({
      title: 'Remove section',
      message: `Remove "${heading}" and its text? You can undo with Ctrl+Z until you save.`,
      choices: [
        { value: 'remove', label: 'Remove', primary: true },
        { value: 'cancel', label: 'Cancel' },
      ],
      cancelValue: 'cancel',
    });
    if (choice === 'remove') await applyEdit({ kind: 'remove', heading });
  }

  async function openMoveDialog(
    selector: string,
    destination: string | null
  ): Promise<void> {
    if (await ensureSaved()) setMoveTarget({ selector, destination });
  }

  /** Reloads the open file after other code changed it on disk. */
  async function reloadOpenFile(): Promise<void> {
    const path = sessionRef.current?.saved.path;
    if (path !== undefined) await loadFile(path);
  }

  function handleChangeApplied(report: ChangeReport): void {
    setUndoDepth(report.undoDepth);
    setUndoKind(report.undoKind);
    const count = report.changes.length;
    setNotice(
      `${report.summary}. ${String(count)} file${count === 1 ? '' : 's'} changed.`
    );
    void reloadOpenFile();
  }

  async function undoChange(): Promise<boolean> {
    if (!(await ensureSaved())) return false;
    const result = await window.mdsect.undoChange();
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError(null);
    setUndoDepth(result.value.undoDepth);
    setUndoKind(result.value.undoKind);
    setNotice(
      `Undid the ${result.value.kind}. Put back ${result.value.restored.join(', ')}.`
    );
    await reloadOpenFile();
    return true;
  }

  function handleEditorChange(value: string): void {
    updateSession((latest) =>
      latest.section
        ? { ...latest, section: { ...latest.section, draft: value } }
        : { ...latest, text: value }
    );
  }

  // Re-read the outline a moment after typing in the whole file.
  const text = session?.text;
  const analyzedText = session?.analyzedText;
  useEffect(() => {
    if (text === undefined || text === analyzedText) return;
    const timer = setTimeout(() => {
      void window.mdsect.analyzeText(text).then((result) => {
        if (!result.ok) return;
        updateSession((latest) =>
          latest.text === text
            ? { ...latest, analysis: result.value, analyzedText: text }
            : latest
        );
      });
    }, analyzeDelayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [text, analyzedText, updateSession]);

  useEffect(() => {
    window.mdsect.setDirty(dirty);
  }, [dirty]);

  useEffect(() => window.mdsect.onUpdateReady(setUpdateVersion), []);

  // A folder from the command line (the Explorer menu) opens at start.
  const showProjectRef = useRef(showProject);
  useEffect(() => {
    showProjectRef.current = showProject;
  });
  useEffect(() => {
    let active = true;
    void window.mdsect.initialProject().then((result) => {
      if (!active) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.value !== null) {
        void showProjectRef.current(
          result.value,
          result.value.files[0] ?? null
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void window.mdsect.getSettings().then((result) => {
      if (active && result.ok) setSettings(result.value);
    });
    return () => {
      active = false;
    };
  }, []);

  // Ctrl+S saves wherever the focus is, not only in the editor.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (isDirty(sessionRef.current)) void save();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [save]);

  useEffect(
    () =>
      window.mdsect.onCloseRequested(() => {
        void resolveUnsaved().then((proceed) => {
          if (proceed) window.mdsect.closeWindow();
        });
      }),
    [resolveUnsaved]
  );

  const sectionHeadings =
    session?.analysis.sections.map((section) => section.heading) ?? [];
  const sectionsEditable = session?.analysis.outline.ok === true;
  const activeSection = session?.section?.heading ?? null;
  const lineSeparator = session?.saved.eol === 'CRLF' ? '\r\n' : '\n';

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
        <button
          type="button"
          onClick={() => void openLeavingDialog('newProject')}
          className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100"
        >
          New Project
        </button>
        {project && (
          <span className="truncate text-sm" title={project.root}>
            <span className="font-semibold" data-testid="project-name">
              {project.name}
            </span>
            {session && (
              <span className="text-slate-500"> / {session.saved.path}</span>
            )}
            {session && (
              <span className="ml-2 rounded bg-slate-100 px-1.5 text-xs text-slate-600">
                {session.saved.eol}
              </span>
            )}
          </span>
        )}
        <span className="flex-1" />
        <button
          type="button"
          disabled={settings === null}
          onClick={() => {
            setToolDialog('settings');
          }}
          className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-40"
        >
          Settings
        </button>
        <button
          type="button"
          onClick={() => {
            setToolDialog('about');
          }}
          className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100"
        >
          About
        </button>
        {undoDepth > 0 && undoKind !== null && (
          <button
            type="button"
            onClick={() => void undoChange()}
            className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100"
          >
            Undo {undoKind}
          </button>
        )}
      </header>

      {updateVersion && (
        <p
          data-testid="update-ready"
          className="flex items-center gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-1 text-sm text-emerald-900"
        >
          <span className="flex-1">
            Version {updateVersion} is ready. It installs when you quit, or now
            with a restart.
          </span>
          <button
            type="button"
            onClick={() => void installUpdate()}
            className="rounded bg-emerald-700 px-2 py-0.5 font-medium text-white hover:bg-emerald-800"
          >
            Restart to update
          </button>
        </p>
      )}

      {notice && !error && (
        <p
          role="status"
          className="flex border-b border-sky-200 bg-sky-50 px-4 py-1 text-sm text-sky-900"
        >
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => {
              setNotice(null);
            }}
          >
            ✕
          </button>
        </p>
      )}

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
              <div className="flex items-center px-3 py-1">
                <h2 className="flex-1 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  Files
                </h2>
                <button
                  type="button"
                  onClick={() => void openLeavingDialog('newFile')}
                  className="rounded px-1.5 text-sm text-slate-700 hover:bg-slate-100"
                >
                  + New file
                </button>
              </div>
              <div className="flex-1 overflow-auto">
                <FileList
                  files={project.files}
                  selectedPath={session?.saved.path ?? null}
                  dirty={dirty}
                  onSelect={(path) => void openFile(path)}
                  onDropSection={(path, selector) =>
                    void openMoveDialog(selector, path)
                  }
                />
              </div>
            </section>
            <section className="flex min-h-0 flex-1 flex-col border-t border-slate-200">
              <h2 className="px-3 py-1 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                Outline
              </h2>
              <div className="flex-1 overflow-auto">
                <OutlineTree
                  outline={session?.analysis.outline ?? null}
                  sectionHeadings={sectionHeadings}
                  activeSection={activeSection}
                  onSelect={scrollTo}
                  onEditSection={(heading) => void editSection(heading)}
                  onMoveSection={(heading, direction) =>
                    void applyEdit({ kind: 'move', heading, direction })
                  }
                  onRemoveSection={(heading) => void removeSection(heading)}
                  onMoveToFile={(selector) =>
                    void openMoveDialog(selector, null)
                  }
                />
              </div>
              {session && (
                <AddSectionForm
                  after={activeSection}
                  disabled={!sectionsEditable}
                  onAdd={(heading) =>
                    applyEdit({
                      kind: 'add',
                      heading,
                      body: '',
                      after: activeSection,
                    })
                  }
                />
              )}
            </section>
          </aside>

          <main className="flex min-w-0 flex-1 flex-col">
            {session ? (
              <>
                <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-1 text-sm">
                  <label htmlFor="edit-scope" className="text-slate-600">
                    Edit
                  </label>
                  <select
                    id="edit-scope"
                    value={activeSection ?? ''}
                    disabled={!sectionsEditable}
                    onChange={(event) =>
                      void editSection(event.target.value || null)
                    }
                    className="rounded border border-slate-300 px-1 py-0.5"
                  >
                    <option value="">Whole file</option>
                    {sectionHeadings.map((heading) => (
                      <option key={heading} value={heading}>
                        Section: {heading}
                      </option>
                    ))}
                  </select>
                  {session.section &&
                    session.section.draft !== session.section.base && (
                      <button
                        type="button"
                        onClick={() => void commitSectionDraft()}
                        className="rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-100"
                      >
                        Apply section
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => {
                      setToolDialog('link');
                    }}
                    className="rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-100"
                  >
                    Insert link
                  </button>
                  <button
                    type="button"
                    onClick={() => void openRestyleDialog()}
                    className="rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-100"
                  >
                    Restyle
                  </button>
                  <span className="flex-1" />
                  {dirty && (
                    <span className="text-amber-700" data-testid="dirty">
                      Unsaved changes
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => void save()}
                    disabled={!dirty}
                    className="rounded bg-sky-700 px-3 py-0.5 font-medium text-white hover:bg-sky-800 disabled:bg-slate-300"
                  >
                    Save
                  </button>
                </div>
                <div className="flex min-h-0 flex-1">
                  <div className="flex min-w-0 flex-1 flex-col border-r border-slate-200">
                    <Editor
                      documentKey={`${String(session.loadId)}:${activeSection ?? ''}`}
                      value={session.section?.draft ?? session.text}
                      lineSeparator={session.section ? '\n' : lineSeparator}
                      label={
                        activeSection
                          ? `Section ${activeSection}`
                          : `File ${session.saved.path}`
                      }
                      insertRequest={insertRequest}
                      revealRequest={revealRequest}
                      onChange={handleEditorChange}
                    />
                  </div>
                  <Preview
                    path={session.saved.path}
                    text={session.text}
                    headings={
                      session.analysis.outline.ok
                        ? session.analysis.outline.value
                        : []
                    }
                    scrollRequest={scrollRequest}
                    onScrollTo={scrollTo}
                    onOpenFile={(path, slug) => void openFile(path, slug)}
                  />
                </div>
              </>
            ) : (
              <p className="flex-1 p-6 text-slate-500">Choose a file.</p>
            )}
            <div className="flex h-40 shrink-0 border-t border-slate-200">
              <ProblemsPanel
                problems={session?.saved.problems ?? null}
                stale={dirty}
                onJumpToLine={(line) => void jumpToLine(line)}
                onFixLayout={
                  session && sectionsEditable ? () => void fixLayout() : null
                }
              />
              <ReadingPanel
                grade={session?.analysis.grade ?? null}
                limit={settings?.gradeLimit ?? defaultGradeLimit}
                onJumpToLine={(line) => void jumpToLine(line)}
              />
            </div>
          </main>
        </div>
      )}

      {moveTarget && project && session && (
        <MoveDialog
          source={session.saved.path}
          selector={moveTarget.selector}
          files={project.files}
          initialDestination={moveTarget.destination}
          onApplied={handleChangeApplied}
          onUndo={undoChange}
          onClose={() => {
            setMoveTarget(null);
          }}
        />
      )}

      {toolDialog === 'link' && project && session && (
        <LinkDialog
          source={session.saved.path}
          sourceHeadings={
            session.analysis.outline.ok ? session.analysis.outline.value : []
          }
          files={project.files}
          onInsert={insertLink}
          onClose={() => {
            setToolDialog(null);
          }}
        />
      )}

      {toolDialog === 'restyle' && session && (
        <RestyleDialog
          path={session.saved.path}
          onApplied={handleChangeApplied}
          onUndo={undoChange}
          onClose={() => {
            setToolDialog(null);
          }}
        />
      )}

      {toolDialog === 'newFile' && project && (
        <NewFileDialog
          onCreated={(created) => void handleFileCreated(created)}
          onClose={() => {
            setToolDialog(null);
          }}
        />
      )}

      {toolDialog === 'about' && (
        <AboutDialog
          onClose={() => {
            setToolDialog(null);
          }}
        />
      )}

      {toolDialog === 'settings' && settings && (
        <SettingsDialog
          settings={settings}
          onSaved={(saved) => {
            setSettings(saved);
            setToolDialog(null);
            setNotice('Saved the settings.');
          }}
          onClose={() => {
            setToolDialog(null);
          }}
        />
      )}

      {toolDialog === 'newProject' && (
        <NewProjectDialog
          onCreated={(created) => void handleProjectCreated(created)}
          onClose={() => {
            setToolDialog(null);
          }}
        />
      )}

      {dialog && (
        <ChoiceDialog request={dialog.request} onChoose={dialog.resolve} />
      )}
    </div>
  );
}
