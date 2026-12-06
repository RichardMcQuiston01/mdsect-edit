# Roadmap

[Back to README](./README.md)

| [Vision](#vision) | [Decisions](#decisions) | [Architecture](#architecture) | [Milestones](#milestones) | [Open Questions](#open-questions) |

## Vision

MDSect Editor is a Windows app for working on a "Markdown Project": a folder of linked Markdown files. `README.md` is the default file. Other files, such as `GETTING_STARTED.md`, link back to it.

The app is a thin shell over the [mdsect](https://www.npmjs.com/package/@richardmcquiston01/mdsect) library. mdsect owns every rule about layout, menus, anchors, moves, and checks. The app only adds a way to see and drive them.

The app should let a user:

- Open a project folder and jump between its files.
- Edit a file, one section or the whole file.
- Add, remove, and reorder sections, with the top menu updated each time.
- Move sections between files, with menus and links updated in both.
- Insert a link to another file or section from a picker.
- See link and layout problems, and reading-level scores, as they work.

**Status:** M0 to M6 are done. Version 0.1.1 is the first release with an installer.

[Back to Top](#roadmap)

## Decisions

These are the starting choices. Change them here if they stop fitting.

| Area | Choice | Why |
|---|---|---|
| Shell | Electron | mdsect is Node and TypeScript, so it runs in the main process with no bridge. |
| Build | electron-vite | One Vite config builds main, preload, and renderer. Main is ESM, which mdsect needs. |
| UI | Vite, React, TypeScript, Tailwind CSS 4 | Matches the usual stack. A single-page app needs no server. |
| TypeScript | 6.0, pinned | typescript-eslint does not support TypeScript 7 yet. |
| Lint | ESLint with typescript-eslint (strict, type-checked) and eslint-config-prettier | Catches bugs. Prettier owns formatting. |
| Editor | CodeMirror 6 | Small, fast, and good Markdown support. Monaco is heavier. |
| Preview | markdown-it, raw HTML off | Renders GitHub-style Markdown. Heading ids come from mdsect's `outline`, matched by level and text, so the renderer never makes its own slugs. |
| mdsect | Import as a library, pin the version | Faster than running the CLI, and returns structured results. |
| Packaging | electron-builder, NSIS installer | Standard for Windows. |
| Tests | `node:test` for logic, Playwright for the UI | Keeps logic tests free of the UI. Node 22 runs `.ts` tests with no build step. |
| Formatting | Prettier for code, mdsect for Markdown | Prettier would reflow the tables and menus that mdsect owns. |

Tauri was considered. It makes a smaller app, but it needs Rust and a Node sidecar to run mdsect. Revisit only if install size becomes a problem.

[Back to Top](#roadmap)

## Architecture

- **Main process** reads and writes files, watches the project folder, and calls mdsect. It is the only code that touches disk.
- **Preload script** exposes a small, typed API to the UI as `window.mdsect`. Context isolation and the sandbox stay on, and Node access stays off in the UI. The preload is built as CommonJS, since a sandboxed preload cannot be ESM.
- **Shared types** for messages live in `src/shared/ipc.ts`. Both sides import them.
- **Renderer** holds UI state and never imports mdsect directly.
- **Messages** are JSON. Every call returns a result the UI checks (`ok` with a value, or an error with a clear message). Errors never cross the boundary as thrown exceptions.
- **Line endings** are kept as mdsect keeps them. The app never rewrites a file's CRLF or LF.
- **Undo** for multi-file operations uses a snapshot of the affected files taken before the change.
- **Edits are text in, text out.** The renderer sends its unsaved text and a section edit. Main runs `parseDoc`, the mdsect op, then `renderDoc`, and sends the new text back. Only Save writes to disk.
- **The editor keeps line endings.** CodeMirror's line separator is set to the file's own ending, and the text is read back with `sliceDoc`, never `doc.toString()`, which always uses LF.
- **Dry run first.** Moves and restyles show the planned change before they write. Restyle renders the changed doc in memory. Moves run the real `moveSections` on a temp copy of the folders it reads, then show the diff. Nothing in the project is written until the user clicks Move.
- **Moves are checked and undoable.** Apply first checks that no file changed since the preview. After the move, each file must match the preview, or the app puts every file back. Undo restores the old text only if the files still match the move, so it never loses later changes. Restyles work the same way. `ChangeSession` in `src/main/changes.ts` holds this logic for both.
- **Fix layout edits text, not the file.** The Problems panel's fix runs `parseDoc` then `renderDoc` on the editor text, like a section edit. You see the change in the editor, Save writes it, and Ctrl+Z undoes it. This is safer than writing the file at once with `readDoc`, `renderDoc`, and `writeText`.
- **Settings live in the user's profile** as `settings.json`: the grade limit (8 by default) and the author details for new projects.
- **Releases publish on their own.** A `vX.Y.Z` tag on `main` runs the Release workflow. It runs every check, builds the NSIS installer, and publishes it with `latest.yml` as a GitHub release. Then it checks that the files are there. Releases were drafts at first, but that added a manual step and broke v0.1.0, so 0.1.1 dropped it.
- **Updates come from GitHub releases** through `electron-updater`. The installed app checks at start and downloads in the background. A banner offers a restart, or the update installs on quit. Development runs never update.
- **The Explorer entry** is written by the installer (`build/installer.nsh`) for the current user. It starts the app with the folder as its argument, and the app opens it as the project.
- **mdsect is ESM only.** It runs in the main process, which is built as ESM. The renderer never imports it, not even its types.

Check the exact function names and signatures in mdsect's `dist/index.d.ts` before wiring each one. Do not guess. The milestones below name the library calls from mdsect 0.1.0. CLI-only commands such as `list` and `sync` map to library calls.

[Back to Top](#roadmap)

## Milestones

| [M0: Scaffold](#m0-scaffold) | [M1: Open and browse](#m1-open-and-browse) | [M2: Edit](#m2-edit) | [M3: Move between files](#m3-move-between-files) | [M4: Links and new files](#m4-links-and-new-files) | [M5: Quality](#m5-quality) | [M6: Ship](#m6-ship) | [Later](#later) |

### M0: Scaffold

- Electron, Vite, React, and TypeScript project with the Prettier settings from this repo.
- Main, preload, and renderer split, with context isolation on.
- A Windows build in GitHub Actions (`windows-latest`) that runs lint, tests, and a packaged build.
- mdsect installed and called once from the main process to prove the wiring.

### M1: Open and browse

- Open a folder as a project. Show its `.md` files, with `README.md` first.
- Outline tree for the selected file, from `readDoc` and `outline`.
- Read-only preview, with clicks on the outline scrolling to the section.
- Problems panel from `checkFile`.

### M2: Edit

- CodeMirror editor with save, dirty markers, and a prompt on close.
- Edit one section at a time (`setBody`) or the whole file.
- Add, remove, and reorder sections (`addSection`, `removeSections`, and `removeSections` then `insertSections` to reorder). The top menu updates after each change. `moveSections` is not used here, since it works on files and the edit is not saved yet.
- Save keeps line endings exactly as they were (`renderDoc` uses the doc's `eol`).

### M3: Move between files

- Drag a section from one file's outline to another, or use a Move dialog.
- `moveSections` options `stub`, `into`, and `copy`, with a preview of what changes in each file.
- A report of the links that were rewritten, in both files and in sibling files.
- Undo for the whole move.

### M4: Links and new files

- Link picker: choose a file, then a section, and insert a correct relative link.
- New file from the linked-file style, with Back to README links already in place.
- Restyle an existing file (`restyle`) after showing the preview.
- New project from the README template (`readmeTemplate`).

### M5: Quality

- Reading-level panel (`gradeMarkdown`) that lists the longest sentences and jumps to them.
- Problems panel items jump to the line. A one-click fix re-renders the file (`readDoc`, `renderDoc`, `writeText`) where it applies.
- Settings for the grade limit and for default author, email, and website.

### M6: Ship

- NSIS installer, with a decision on code signing.
- Release workflow on a `vX.Y.Z` tag that builds the installer and attaches it to a GitHub release.
- Auto-update from GitHub releases.
- "Open folder in MDSect Editor" Explorer menu entry.
- Donate link in an About dialog, using the Ko-fi default.

### Later

- Git status in the file list.
- A Claude hand-off: copy a section as a prompt, and paste the result back with `set`.
- Recent projects and multi-window.
- Dark theme.

[Back to Top](#roadmap)

## Open Questions

- **Unsaved edits and file-based moves.** Settled by the API. Edits inside one file work on an in-memory `Doc`. `moveSections` takes file paths, so the app saves both files before a move.
- **Auto-save.** Off by default, or on with snapshots?
- **File watching.** If another tool changes a file, how does the app reload without losing edits?
- **Code signing.** The first release ships unsigned, so SmartScreen warns on first run. The Release workflow signs when the `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` secrets are set. Still open: which certificate to buy.
- **mdsect gaps.** Anything the app needs that the library does not expose becomes an issue on the mdsect repo first. The app does not reimplement layout rules. Known gaps:
  - A `moveSections` dry run lists the files it would write, but not their new text. M3 works around this by running the move on a temp copy. A dry run that returns the new text would remove the copy.
  - `checkFile` only reads a saved file. The Problems panel shows results as of the last save until a text-based check exists.
  - There is no op to rename a section. Rename it by editing the whole file for now.
  - There is no library call for a new linked file. The app fills in a `Doc` the way `mdsect new` does, and `renderDoc` lays it out. The title default from the file name (`titleFromFile`) is also CLI-only.
  - `checkFile` returns problems as text. The app reads the `Line N:` prefix to jump, and matches the layout message to offer Fix layout. Problems with a code and a line would be sturdier.
  - `gradeMarkdown` lists the longest sentences without their lines. The app finds each one by running `proseLines` on one line at a time.
- **Images in the preview.** Relative images do not show yet. The window's security policy blocks local files. Decide how to serve them, for example a custom protocol limited to the project folder.
- **Reload.** M1 reads a file each time it is opened. There is no folder watch or refresh button yet. This ties into the file watching question above.

[Back to Top](#roadmap)

---

[Back to README](./README.md)
