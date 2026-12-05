import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  _electron as electron,
  type ElectronApplication,
  type Page,
} from '@playwright/test';

import type { EditorApi } from '../../src/shared/ipc.ts';
import { createProjectFixture } from './projectFixture.ts';

/** The page's global object, as the preload script sets it up. */
export type EditorWindow = { mdsect: EditorApi; require?: unknown };

export interface LaunchedApp {
  app: ElectronApplication;
  page: Page;
  projectRoot: string;
  /** Where the app keeps its settings in this run. */
  userData: string;
  close: () => Promise<void>;
}

export interface LaunchOptions {
  /**
   * Pass the project folder on the command line, as the Explorer entry
   * does, instead of choosing it with Open Folder.
   */
  viaCommandLine?: boolean;
}

/** Starts the built app and opens a fresh fixture project in it. */
export async function launchWithProject(
  options: LaunchOptions = {}
): Promise<LaunchedApp> {
  const projectRoot = await createProjectFixture();
  // Chromium refuses to run as root (CI containers) without --no-sandbox.
  const asRoot = process.getuid?.() === 0;
  const app = await electron.launch({
    args: [
      ...(asRoot ? ['--no-sandbox'] : []),
      '.',
      ...(options.viaCommandLine ? [projectRoot] : []),
    ],
  });
  // Answer the folder dialog with the fixture, since tests cannot click it.
  await answerFolderDialog(app, projectRoot);
  // Keep settings out of the real profile.
  const userData = await mkdtemp(join(tmpdir(), 'mdsect-user-data-'));
  await app.evaluate(({ app: electronApp }, folder) => {
    electronApp.setPath('userData', folder);
  }, userData);
  const page = await app.firstWindow();
  if (!options.viaCommandLine) {
    await page.getByRole('button', { name: 'Open Folder' }).click();
  }
  await page.getByTestId('file-list').waitFor();
  return {
    app,
    page,
    projectRoot,
    userData,
    close: async () => {
      if (app.windows().length > 0) await app.close();
      await rm(projectRoot, { recursive: true, force: true });
      await rm(userData, { recursive: true, force: true });
    },
  };
}

/** Makes the next folder dialogs pick `folder`. */
export async function answerFolderDialog(
  app: ElectronApplication,
  folder: string
): Promise<void> {
  await app.evaluate(({ dialog }, root) => {
    dialog.showOpenDialog = () =>
      Promise.resolve({ canceled: false, filePaths: [root] });
  }, folder);
}
