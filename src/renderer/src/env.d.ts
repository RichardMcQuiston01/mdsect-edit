/// <reference types="vite/client" />

import type { EditorApi } from '../../shared/ipc.ts';

declare global {
  interface Window {
    /** Typed API from the preload script. The only way to reach the main process. */
    mdsect: EditorApi;
  }
}
