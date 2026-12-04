import { contextBridge, ipcRenderer } from 'electron';

import {
  ipcChannels,
  type EditorApi,
  type IpcResult,
  type MarkdownFile,
  type ProjectInfo,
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
};

contextBridge.exposeInMainWorld('mdsect', api);
