import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'electron-vite';

import { devPortVariable, parseDevPort } from './src/shared/devPort.ts';

/** The pinned mdsect version, shown in the About dialog. */
const packageJson = JSON.parse(readFileSync('package.json', 'utf8')) as {
  dependencies: Record<string, string>;
};
const mdsectVersion =
  packageJson.dependencies['@richardmcquiston01/mdsect'] ?? 'unknown';

export default defineConfig(({ mode }) => {
  // Reads MDSECT_DEV_PORT from .env files, or from the shell, to move the
  // renderer dev server off port 5173. See .env.example.
  const env = loadEnv(mode, process.cwd(), 'MDSECT_');
  const devPort = parseDevPort(env[devPortVariable]);
  if (!devPort.ok) throw new Error(devPort.error);

  return {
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
      // A set port is strict, so a port in use stops dev with a clear error.
      server:
        devPort.value === null ? {} : { port: devPort.value, strictPort: true },
      build: {
        rolldownOptions: {
          // Absolute, since Vite resolves the dev dependency scan from `root`.
          input: { index: resolve('src/renderer/index.html') },
        },
      },
      plugins: [react(), tailwindcss()],
    },
  };
});
