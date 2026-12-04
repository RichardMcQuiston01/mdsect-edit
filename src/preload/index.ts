import { contextBridge, ipcRenderer } from 'electron';

import {
  ipcChannels,
  type EditorApi,
  type IpcResult,
  type EditedText,
  type MarkdownFile,
  type MovePreview,
  type MoveReport,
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
    invoke<MovePreview>(ipcChannels.previewMove, request),
  applyMove: (previewId) =>
    invoke<MoveReport>(ipcChannels.applyMove, previewId),
  undoMove: () => invoke<UndoReport>(ipcChannels.undoMove),
};

contextBridge.exposeInMainWorld('mdsect', api);
