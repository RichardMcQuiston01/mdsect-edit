import { basename } from 'node:path';

import { BrowserWindow, dialog, ipcMain } from 'electron';

import {
  ipcChannels,
  type IpcResult,
  type ProjectInfo,
} from '../shared/ipc.ts';
import { loadMarkdownFile } from './markdownFile.ts';
import { listMarkdownFiles, resolveProjectFile } from './project.ts';

/** The folder the user opened. Only files inside it can be read. */
let projectRoot: string | null = null;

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
}
