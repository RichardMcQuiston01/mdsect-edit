# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

MDSect Editor is a planned Windows desktop app for creating and editing a "Markdown Project": a folder of linked Markdown files with `README.md` as the default. It is a thin UI over the `@richardmcquiston01/mdsect` npm library. Read `ROADMAP.md` for the plan, decisions, and milestones. Keep it current as work lands.

## Rules that matter most

- **Do not reimplement mdsect.** Layout, top menus, Back to Top links, anchors, moves, link rewriting, checks, and grading all live in mdsect. If the app needs something the library lacks, say so and propose a change to the mdsect repo instead of copying logic here.
- **Check mdsect's real API.** Read `node_modules/@richardmcquiston01/mdsect/dist/index.d.ts` before calling anything. Do not guess names or signatures.
- **Pin the mdsect version** in `package.json`. Update it deliberately and note it in `CHANGELOG.md`.
- **Never change a file's line endings.** Files may be CRLF or LF, and the app must write back what it read.
- **Disk access only in the main process.** The renderer talks to it through the typed preload API. Keep context isolation on and Node integration off.
- **Preview before writing** for moves and restyles (use mdsect's dry run), and snapshot affected files so the user can undo.

## Stack

- Electron, Vite, React, TypeScript (strict).
- CodeMirror 6 for editing, markdown-it for preview.
- electron-builder (NSIS) for Windows installers.
- Tests: `node:test` for logic, Playwright for the UI.

## Code style

- TypeScript follows the Google TypeScript Style Guide. Annotate types, but omit ones that are trivially inferred. Use descriptive camelCase names.
- Format with Prettier (`.prettierrc.json`): single quotes, 80 columns, `es5` trailing commas, always-parenthesized arrow params.
- Functions return a value the caller checks (a result with `ok` and a value or an error). Error messages say what failed and what to do. Catch errors at boundaries, then continue if possible or exit gracefully.
- JSON for messages between processes.

## Git

Follow `.claude/skills/git-workflow/SKILL.md`.

- Branches: `main` and `dev`. There is no `staging` branch, so `dev` merges straight into `main`. New work goes on `feature/<name>` off `dev`, and fixes on `hotfix/<name>`.
- Merge PRs with a merge commit. Never squash or rebase. Never delete branches.
- Conventional Commits, summary 50 characters or less, a body that explains why.
- Author commits as Richard McQuiston <richard.mcquiston01@gmail.com>. The user pushes; do not try to push.
- Tags use `vX.Y.Z` on `main`.

## Docs

- Markdown files use the repo layout: title, Back to README link, one-row top menu, `##` sections that each end with Back to Top, then `---` and Back to README.
- Maintain them with the `mdsect` CLI (`mdsect add`, `move`, `check`, `grade`) instead of editing menus by hand.
- Prose should read at Flesch-Kincaid grade 8 or lower.
- Keep `README.md` in the same layout and in step with `ROADMAP.md`.

## Commands

- `npm ci`: install dependencies.
- `npm run dev`: run the app with hot reload. `predev` runs `install-electron`, since Electron 45 has no install script and electron-vite needs the binary. Set `MDSECT_DEV_PORT` in `.env` (see `.env.example`) to change the dev server port.
- `npm run build`: build `out/` with electron-vite.
- `npm test`: run `node:test` on `src/**/*.test.ts` (Node 22 strips types, so there is no build step).
- `npm run test:e2e`: build, then run the Playwright tests in `tests/e2e` against Electron. On Linux without a display, wrap it in `xvfb-run -a`.
- `npm run lint`, `npm run typecheck`, `npm run format:check`: the same checks CI runs.
- `npm run dist:win`: build the NSIS installer into `release/`.
- Release: push a `vX.Y.Z` tag on `main` that matches `package.json`. `.github/workflows/release.yml` builds and publishes the GitHub release. See README Releasing.
- `npx mdsect check README.md ROADMAP.md CHANGELOG.md`: check the docs layout, as CI does.

## Layout and conventions

- `src/main`: main process (ESM). The only code that touches disk or imports mdsect.
- `src/preload`: builds to CommonJS (`index.cjs`) because the window is sandboxed.
- `src/renderer`: the React UI. It reaches the main process only through `window.mdsect`.
- `src/shared/ipc.ts`: channel names, `IpcResult<T>`, and the `EditorApi` type. Change it first when adding a call.
- The renderer sends paths relative to the open project. `src/main/project.ts` checks every path stays inside the project before main reads it.
- UI tests stub the folder dialog with `app.evaluate` and build their fixture project in a temp folder at run time. `tests/e2e/launchApp.ts` does both.
- Section edits go through `src/main/editing.ts`: `parseDoc`, one mdsect op, `renderDoc`. The renderer never edits Markdown structure itself.
- Moves and restyles go through `ChangeSession` in `src/main/changes.ts`. `planMove` (`moves.ts`) runs `moveSections` on a temp copy, and `planRestyle` (`restyle.ts`) runs `restyle` in memory. Apply checks each file against the preview, and undo only restores files that still match the change.
- New files and projects are made in `src/main/newFiles.ts`. It never overwrites a file.
- `build/` holds the app icon and `installer.nsh`, the NSIS include for the Explorer entry. Auto-update lives in `src/main/updates.ts` and only runs in the installed app.
- Settings (grade limit, author details) are read and written by `src/main/settings.ts`. Reading grades come from `src/main/reading.ts`.
- Fix layout is a `sync` section edit: it changes the editor text, not the file.
- The e2e fixture has `TARGET.md` (CRLF) as a move destination and `OLD.md` (old layout, a long sentence, and a broken link) for restyle and the quality panels. `launchApp.ts` points the app's settings at a temp folder, and `viaCommandLine` starts the app with the folder as an argument, as the Explorer entry does.
- Read CodeMirror text with `state.sliceDoc()`. `doc.toString()` always joins lines with LF and would break CRLF files.
- The window will not close while there are unsaved changes (`src/main/closeGuard.ts`). Scripts that type into the editor must answer the prompt before closing.
- Relative imports use the `.ts` extension, so `node --test` can run sources directly.
- Prettier skips `*.md`. mdsect owns Markdown layout.
- TypeScript is pinned to 6.0 until typescript-eslint supports 7.
- `overrides` in `package.json` force `tar` 8 and `semver` 7.8.6 (in `electron-updater` and `app-builder-lib`) for audit fixes. Drop each one once its parent package ships the fix. Never run `npm audit fix --force`: it downgrades electron-builder and electron-updater.
