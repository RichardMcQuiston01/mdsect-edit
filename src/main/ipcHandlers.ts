import { basename } from 'node:path';

import { writeText } from '@richardmcquiston01/mdsect';
import { BrowserWindow, dialog, ipcMain } from 'electron';

import {
  ipcChannels,
  type IpcResult,
  type ProjectInfo,
} from '../shared/ipc.ts';
import { analyzeText, applySectionEdit, parseSectionEdit } from './editing.ts';
import { loadMarkdownFile } from './markdownFile.ts';
import { MoveSession, parseMoveRequest } from './moves.ts';
import { listMarkdownFiles, resolveProjectFile } from './project.ts';

/** The folder the user opened. Only files inside it can be read. */
let projectRoot: string | null = null;

/** Move previews and undo for the open project. Reset with the project. */
let moveSession: MoveSession | null = null;

const noProject = {
  ok: false,
  error: 'No project is open. Open a folder first.',
} as const;

async function openProject(
  sender: Electron.WebContents
): Promise<IpcResult<ProjectInfo | null>> {
  const window = BrowserWindow.fromWebContents(sender);
  const options: Electron.OpenDialogOptions = {
    title: 'Open Markdown Project',
    properties: ['openDirectory'],
  };
  try {
    const choice = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);
    const root = choice.filePaths[0];
    if (choice.canceled || root === undefined) return { ok: true, value: null };

    const files = await listMarkdownFiles(root);
    if (!files.ok) return files;
    projectRoot = root;
    moveSession = new MoveSession(root);
    return {
      ok: true,
      value: { name: basename(root), root, files: files.value },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Could not open the folder: ${reason}` };
  }
}

export function registerIpcHandlers(): void {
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
    if (moveSession === null) return noProject;
    const parsed = parseMoveRequest(request);
    return parsed.ok ? moveSession.preview(parsed.value) : parsed;
  });

  ipcMain.handle(ipcChannels.applyMove, (_event, previewId: unknown) =>
    moveSession === null ? noProject : moveSession.apply(previewId)
  );

  ipcMain.handle(ipcChannels.undoMove, () =>
    moveSession === null ? noProject : moveSession.undo()
  );
}
