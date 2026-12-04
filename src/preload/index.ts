import { contextBridge, ipcRenderer } from 'electron';

import {
  ipcChannels,
  type EditorApi,
  type IpcResult,
  type MdsectProbe,
} from '../shared/ipc.ts';

/** Turns a failed IPC call into an error result, so callers never see a throw. */
async function invoke<T>(channel: string): Promise<IpcResult<T>> {
  try {
    return (await ipcRenderer.invoke(channel)) as IpcResult<T>;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `The call to ${channel} failed: ${reason}` };
  }
}

const api: EditorApi = {
  probe: () => invoke<MdsectProbe>(ipcChannels.mdsectProbe),
};

contextBridge.exposeInMainWorld('mdsect', api);
