import { app, ipcMain, type BrowserWindow } from 'electron';
import electronUpdater from 'electron-updater';

import { ipcChannels, type IpcResult } from '../shared/ipc.ts';
import { allowQuit } from './closeGuard.ts';

const { autoUpdater } = electronUpdater;

/**
 * Checks GitHub releases for a newer version and downloads it in the
 * background. The window then offers a restart. An update the user does
 * not restart for installs when the app quits. Only the installed app
 * updates; development runs skip this.
 */
export function startUpdates(window: BrowserWindow): void {
  ipcMain.handle(ipcChannels.installUpdate, (): IpcResult<null> => {
    if (!app.isPackaged) {
      return { ok: false, error: 'Updates only work in the installed app.' };
    }
    // The renderer has already dealt with unsaved changes.
    allowQuit();
    autoUpdater.quitAndInstall();
    return { ok: true, value: null };
  });

  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', (info) => {
    if (!window.isDestroyed()) {
      window.webContents.send(ipcChannels.updateReady, info.version);
    }
  });
  autoUpdater.on('error', (error) => {
    // Offline or no release yet. Not worth interrupting the user.
    console.warn(`Update check failed: ${error.message}`);
  });
  autoUpdater.checkForUpdates().catch((error: unknown) => {
    console.warn(`Update check failed: ${String(error)}`);
  });
}
