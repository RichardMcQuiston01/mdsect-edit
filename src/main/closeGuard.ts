import { ipcMain, type BrowserWindow } from 'electron';

import { ipcChannels } from '../shared/ipc.ts';

/** Set when the app quits to install an update, after the user agreed. */
let quitAllowed = false;

/** Lets windows close even with unsaved changes. */
export function allowQuit(): void {
  quitAllowed = true;
}

/**
 * Stops the window from closing while the editor has unsaved changes. The
 * renderer asks the user, then calls `closeWindow` to close for real.
 */
export function registerCloseGuard(window: BrowserWindow): void {
  let dirty = false;
  let closeConfirmed = false;

  const onSetDirty = (event: Electron.IpcMainEvent, value: unknown) => {
    if (event.sender === window.webContents) dirty = value === true;
  };
  const onCloseWindow = (event: Electron.IpcMainEvent) => {
    if (event.sender !== window.webContents) return;
    closeConfirmed = true;
    window.close();
  };
  ipcMain.on(ipcChannels.setDirty, onSetDirty);
  ipcMain.on(ipcChannels.closeWindow, onCloseWindow);

  window.on('close', (event) => {
    if (!dirty || closeConfirmed || quitAllowed) return;
    event.preventDefault();
    window.webContents.send(ipcChannels.closeRequested);
  });
  window.on('closed', () => {
    ipcMain.off(ipcChannels.setDirty, onSetDirty);
    ipcMain.off(ipcChannels.closeWindow, onCloseWindow);
  });
}
