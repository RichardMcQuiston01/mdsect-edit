import { basename, join } from 'node:path';

import { writeText } from '@richardmcquiston01/mdsect';
import { app, BrowserWindow, dialog, ipcMain } from 'electron';

import {
  ipcChannels,
  type CreatedFile,
  type IpcResult,
  type ProjectInfo,
} from '../shared/ipc.ts';
import { ChangeSession, errorText, type PlannedChange } from './changes.ts';
import { analyzeText, applySectionEdit, parseSectionEdit } from './editing.ts';
import { loadMarkdownFile } from './markdownFile.ts';
import { parseMoveRequest, planMove } from './moves.ts';
import {
  createLinkedFile,
  createProjectReadme,
  linkTarget,
  parseNewFileRequest,
  parseNewProjectRequest,
} from './newFiles.ts';
import { listMarkdownFiles, resolveProjectFile } from './project.ts';
import { parseRestyleRequest, planRestyle } from './restyle.ts';
import {
  loadSettings,
  parseSettings,
  saveAuthor,
  saveSettings,
} from './settings.ts';

/** The folder the user opened. Only files inside it can be read. */
let projectRoot: string | null = null;

/** A folder from the command line, opened once when the window asks. */
let initialFolder: string | null = null;

/** Previews and undo for moves and restyles. Reset with the project. */
let changeSession: ChangeSession | null = null;

function settingsFile(): string {
  return join(app.getPath('userData'), 'settings.json');
}

const noProject = {
  ok: false,
  error: 'No project is open. Open a folder first.',
} as const;

async function chooseFolder(
  sender: Electron.WebContents,
  options: Electron.OpenDialogOptions
): Promise<string | null> {
  const window = BrowserWindow.fromWebContents(sender);
  const choice = window
    ? await dialog.showOpenDialog(window, options)
    : await dialog.showOpenDialog(options);
  const folder = choice.filePaths[0];
  return choice.canceled || folder === undefined ? null : folder;
}

/** Makes `root` the open project and lists its files. */
async function useProject(root: string): Promise<IpcResult<ProjectInfo>> {
  const files = await listMarkdownFiles(root);
  if (!files.ok) return files;
  projectRoot = root;
  changeSession = new ChangeSession(root);
  return {
    ok: true,
    value: { name: basename(root), root, files: files.value },
  };
}

async function openProject(
  sender: Electron.WebContents
): Promise<IpcResult<ProjectInfo | null>> {
  try {
    const root = await chooseFolder(sender, {
      title: 'Open Markdown Project',
      properties: ['openDirectory'],
    });
    return root === null ? { ok: true, value: null } : await useProject(root);
  } catch (error) {
    return {
      ok: false,
      error: `Could not open the folder: ${errorText(error)}`,
    };
  }
}

async function newProject(
  sender: Electron.WebContents,
  request: unknown
): Promise<IpcResult<CreatedFile | null>> {
  const parsed = parseNewProjectRequest(request);
  if (!parsed.ok) return parsed;
  try {
    const folder = await chooseFolder(sender, {
      title: 'Choose a folder for the new project',
      properties: ['openDirectory', 'createDirectory', 'promptToCreate'],
    });
    if (folder === null) return { ok: true, value: null };
    const created = createProjectReadme(folder, parsed.value);
    if (!created.ok) return created;
    // The README is written, so a failed settings save is not worth an error.
    const { authorName, authorEmail, website, license } = parsed.value;
    saveAuthor(settingsFile(), {
      authorName,
      authorEmail,
      website,
      license,
    });
    const project = await useProject(folder);
    return project.ok
      ? { ok: true, value: { project: project.value, path: created.value } }
      : project;
  } catch (error) {
    return {
      ok: false,
      error: `Could not make the project: ${errorText(error)}`,
    };
  }
}

async function createFile(request: unknown): Promise<IpcResult<CreatedFile>> {
  if (projectRoot === null) return noProject;
  const parsed = parseNewFileRequest(request);
  if (!parsed.ok) return parsed;
  const created = createLinkedFile(projectRoot, parsed.value);
  if (!created.ok) return created;
  const project = await useProject(projectRoot);
  return project.ok
    ? { ok: true, value: { project: project.value, path: created.value } }
    : project;
}

/** Keeps a planned change for apply and returns its preview. */
function stage(planned: IpcResult<PlannedChange>) {
  if (changeSession === null) return noProject;
  return planned.ok
    ? { ok: true, value: changeSession.stage(planned.value) }
    : planned;
}

declare const __MDSECT_VERSION__: string;

export function registerIpcHandlers(startFolder: string | null): void {
  initialFolder = startFolder;

  ipcMain.handle(ipcChannels.initialProject, async () => {
    const folder = initialFolder;
    initialFolder = null;
    if (folder === null) return { ok: true, value: null };
    try {
      return await useProject(folder);
    } catch (error) {
      return {
        ok: false,
        error: `Could not open ${folder}: ${errorText(error)}`,
      };
    }
  });

  ipcMain.handle(ipcChannels.appInfo, () => ({
    ok: true,
    value: {
      version: app.getVersion(),
      mdsectVersion: __MDSECT_VERSION__,
      electronVersion: process.versions.electron,
    },
  }));

  ipcMain.handle(ipcChannels.openProject, (event) => openProject(event.sender));

  ipcMain.handle(ipcChannels.readFile, (_event, relativePath: unknown) => {
    if (projectRoot === null) {
      return { ok: false, error: 'No project is open. Open a folder first.' };
    }
    const fullPath = resolveProjectFile(projectRoot, relativePath);
    if (!fullPath.ok) return fullPath;
    return loadMarkdownFile(fullPath.value, relativePath as string);
  });

  ipcMain.handle(
    ipcChannels.saveFile,
    (_event, relativePath: unknown, text: unknown) => {
      if (projectRoot === null) {
        return { ok: false, error: 'No project is open. Open a folder first.' };
      }
      if (typeof text !== 'string') {
        return { ok: false, error: 'Nothing to save: the text is missing.' };
      }
      const fullPath = resolveProjectFile(projectRoot, relativePath);
      if (!fullPath.ok) return fullPath;
      // The text is written exactly as the editor holds it, so its line
      // endings stay as they were read.
      const written = writeText(fullPath.value, text);
      if (!written.ok) {
        return { ok: false, error: `${written.error} The file was not saved.` };
      }
      return loadMarkdownFile(fullPath.value, relativePath as string);
    }
  );

  ipcMain.handle(ipcChannels.analyzeText, (_event, text: unknown) =>
    typeof text === 'string'
      ? { ok: true, value: analyzeText(text) }
      : { ok: false, error: 'There is no text to read.' }
  );

  ipcMain.handle(
    ipcChannels.applyEdit,
    (_event, text: unknown, edit: unknown) => {
      if (typeof text !== 'string') {
        return { ok: false, error: 'There is no text to edit.' };
      }
      const parsedEdit = parseSectionEdit(edit);
      if (!parsedEdit.ok) return parsedEdit;
      return applySectionEdit(text, parsedEdit.value);
    }
  );

  ipcMain.handle(ipcChannels.previewMove, (_event, request: unknown) => {
    if (projectRoot === null) return noProject;
    const parsed = parseMoveRequest(request);
    return parsed.ok ? stage(planMove(projectRoot, parsed.value)) : parsed;
  });

  ipcMain.handle(ipcChannels.previewRestyle, (_event, request: unknown) => {
    if (projectRoot === null) return noProject;
    const parsed = parseRestyleRequest(request);
    return parsed.ok ? stage(planRestyle(projectRoot, parsed.value)) : parsed;
  });

  ipcMain.handle(ipcChannels.applyChange, (_event, previewId: unknown) =>
    changeSession === null ? noProject : changeSession.apply(previewId)
  );

  ipcMain.handle(ipcChannels.undoChange, () =>
    changeSession === null ? noProject : changeSession.undo()
  );

  ipcMain.handle(
    ipcChannels.linkTarget,
    (_event, from: unknown, to: unknown, slug: unknown) =>
      projectRoot === null ? noProject : linkTarget(projectRoot, from, to, slug)
  );

  ipcMain.handle(ipcChannels.createFile, (_event, request: unknown) =>
    createFile(request)
  );

  ipcMain.handle(ipcChannels.newProject, (event, request: unknown) =>
    newProject(event.sender, request)
  );

  ipcMain.handle(ipcChannels.getSettings, () => ({
    ok: true,
    value: loadSettings(settingsFile()),
  }));

  ipcMain.handle(ipcChannels.saveSettings, (_event, settings: unknown) => {
    const parsed = parseSettings(settings);
    return parsed.ok ? saveSettings(settingsFile(), parsed.value) : parsed;
  });
}
