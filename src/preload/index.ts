import { contextBridge, ipcRenderer } from 'electron';

import {
  ipcChannels,
  type EditorApi,
  type AppInfo,
  type AppSettings,
  type ChangePreview,
  type ChangeReport,
  type CreatedFile,
  type IpcResult,
  type EditedText,
  type MarkdownFile,
  type ProjectInfo,
  type TextAnalysis,
  type UndoReport,
} from '../shared/ipc.ts';

/** Turns a failed IPC call into an error result, so callers never see a throw. */
async function invoke<T>(
  channel: string,
  ...args: unknown[]
): Promise<IpcResult<T>> {
  try {
    return (await ipcRenderer.invoke(channel, ...args)) as IpcResult<T>;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `The call to ${channel} failed: ${reason}` };
  }
}

const api: EditorApi = {
  openProject: () => invoke<ProjectInfo | null>(ipcChannels.openProject),
  readFile: (relativePath) =>
    invoke<MarkdownFile>(ipcChannels.readFile, relativePath),
  saveFile: (relativePath, text) =>
    invoke<MarkdownFile>(ipcChannels.saveFile, relativePath, text),
  analyzeText: (text) => invoke<TextAnalysis>(ipcChannels.analyzeText, text),
  applyEdit: (text, edit) =>
    invoke<EditedText>(ipcChannels.applyEdit, text, edit),
  setDirty: (dirty) => {
    ipcRenderer.send(ipcChannels.setDirty, dirty);
  },
  onCloseRequested: (listener) => {
    const handler = () => {
      listener();
    };
    ipcRenderer.on(ipcChannels.closeRequested, handler);
    return () => {
      ipcRenderer.off(ipcChannels.closeRequested, handler);
    };
  },
  closeWindow: () => {
    ipcRenderer.send(ipcChannels.closeWindow);
  },
  previewMove: (request) =>
    invoke<ChangePreview>(ipcChannels.previewMove, request),
  previewRestyle: (request) =>
    invoke<ChangePreview>(ipcChannels.previewRestyle, request),
  applyChange: (previewId) =>
    invoke<ChangeReport>(ipcChannels.applyChange, previewId),
  undoChange: () => invoke<UndoReport>(ipcChannels.undoChange),
  linkTarget: (from, to, slug) =>
    invoke<string>(ipcChannels.linkTarget, from, to, slug),
  createFile: (request) => invoke<CreatedFile>(ipcChannels.createFile, request),
  newProject: (request) =>
    invoke<CreatedFile | null>(ipcChannels.newProject, request),
  initialProject: () => invoke<ProjectInfo | null>(ipcChannels.initialProject),
  appInfo: () => invoke<AppInfo>(ipcChannels.appInfo),
  onUpdateReady: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, version: unknown) => {
      if (typeof version === 'string') listener(version);
    };
    ipcRenderer.on(ipcChannels.updateReady, handler);
    return () => {
      ipcRenderer.off(ipcChannels.updateReady, handler);
    };
  },
  installUpdate: () => invoke<null>(ipcChannels.installUpdate),
  getSettings: () => invoke<AppSettings>(ipcChannels.getSettings),
  saveSettings: (settings) =>
    invoke<AppSettings>(ipcChannels.saveSettings, settings),
};

contextBridge.exposeInMainWorld('mdsect', api);
