import { readFileSync } from 'node:fs';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

/** The pinned mdsect version, shown in the About dialog. */
const packageJson = JSON.parse(readFileSync('package.json', 'utf8')) as {
  dependencies: Record<string, string>;
};
const mdsectVersion =
  packageJson.dependencies['@richardmcquiston01/mdsect'] ?? 'unknown';

export default defineConfig({
  main: {
    define: { __MDSECT_VERSION__: JSON.stringify(mdsectVersion) },
    build: {
      rolldownOptions: {
        input: { index: 'src/main/index.ts' },
      },
    },
  },
  preload: {
    build: {
      rolldownOptions: {
        input: { index: 'src/preload/index.ts' },
        // A sandboxed preload must be CommonJS, even in an ESM package.
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    root: 'src/renderer',
    build: {
      rolldownOptions: {
        input: { index: 'src/renderer/index.html' },
      },
    },
    plugins: [react(), tailwindcss()],
  },
});
