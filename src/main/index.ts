import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app, BrowserWindow, shell } from 'electron';

import { registerCloseGuard } from './closeGuard.ts';
import { registerIpcHandlers } from './ipcHandlers.ts';
import { folderFromArgs } from './launchArgs.ts';
import { startUpdates } from './updates.ts';

const mainDir = fileURLToPath(new URL('.', import.meta.url));

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    title: 'MDSect Editor',
    webPreferences: {
      preload: join(mainDir, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  registerCloseGuard(window);

  window.once('ready-to-show', () => {
    window.show();
  });

  // Open web links in the user's browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // The page never navigates away. Links are handled by the UI.
  window.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  const devServerUrl = process.env['ELECTRON_RENDERER_URL'];
  const loaded = devServerUrl
    ? window.loadURL(devServerUrl)
    : window.loadFile(join(mainDir, '../renderer/index.html'));
  loaded.catch((error: unknown) => {
    console.error(`Could not load the editor window: ${String(error)}`);
  });

  return window;
}

app
  .whenReady()
  .then(() => {
    registerIpcHandlers(
      folderFromArgs(process.argv, app.isPackaged, process.cwd())
    );
    startUpdates(createMainWindow());
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  })
  .catch((error: unknown) => {
    console.error(`MDSect Editor could not start: ${String(error)}`);
    app.exit(1);
  });

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
