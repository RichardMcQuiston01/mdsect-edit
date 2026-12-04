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

**Status:** planned. Nothing is built yet.

[Back to Top](#roadmap)

## Decisions

These are the starting choices. Change them here if they stop fitting.

| Area | Choice | Why |
|---|---|---|
| Shell | Electron | mdsect is Node and TypeScript, so it runs in the main process with no bridge. |
| UI | Vite, React, TypeScript | Matches the usual stack. A single-page app needs no server. |
| Editor | CodeMirror 6 | Small, fast, and good Markdown support. Monaco is heavier. |
| Preview | markdown-it | Renders GitHub-style Markdown. Heading ids must match mdsect slugs. |
| mdsect | Import as a library, pin the version | Faster than running the CLI, and returns structured results. |
| Packaging | electron-builder, NSIS installer | Standard for Windows. |
| Tests | `node:test` for logic, Playwright for the UI | Keeps logic tests free of the UI. |

Tauri was considered. It makes a smaller app, but it needs Rust and a Node sidecar to run mdsect. Revisit only if install size becomes a problem.

[Back to Top](#roadmap)

## Architecture

- **Main process** reads and writes files, watches the project folder, and calls mdsect. It is the only code that touches disk.
- **Preload script** exposes a small, typed API to the UI. Context isolation stays on and Node access stays off in the UI.
- **Renderer** holds UI state and never imports mdsect directly.
- **Messages** are JSON. Every call returns a result the UI checks (`ok` with a value, or an error with a clear message). Errors never cross the boundary as thrown exceptions.
- **Line endings** are kept as mdsect keeps them. The app never rewrites a file's CRLF or LF.
- **Undo** for multi-file operations uses a snapshot of the affected files taken before the change.
- **Dry run first.** Moves and restyles show the planned change (mdsect `--dry-run`) before they write.

Check the exact function names and signatures in mdsect's `dist/index.d.ts` before wiring each one. Do not guess.

[Back to Top](#roadmap)

## Milestones

### M0: Scaffold

- Electron, Vite, React, and TypeScript project with the Prettier settings from this repo.
- Main, preload, and renderer split, with context isolation on.
- A Windows build in GitHub Actions (`windows-latest`) that runs lint, tests, and a packaged build.
- mdsect installed and called once from the main process to prove the wiring.

### M1: Open and browse

- Open a folder as a project. Show its `.md` files, with `README.md` first.
- Outline tree for the selected file, from mdsect `list`.
- Read-only preview, with clicks on the outline scrolling to the section.
- Problems panel from mdsect `check`.

### M2: Edit

- CodeMirror editor with save, dirty markers, and a prompt on close.
- Edit one section at a time (mdsect `set`) or the whole file.
- Add, remove, and reorder sections. The top menu updates after each change.
- Save keeps line endings exactly as they were.

### M3: Move between files

- Drag a section from one file's outline to another, or use a Move dialog.
- Options for `--stub`, `--into`, and `--copy`, with a preview of what changes in each file.
- A report of the links that were rewritten, in both files and in sibling files.
- Undo for the whole move.

### M4: Links and new files

- Link picker: choose a file, then a section, and insert a correct relative link.
- New file from the linked-file style, with Back to README links already in place.
- Restyle an existing file (mdsect `restyle`) after showing the preview.
- New project from the README template.

### M5: Quality

- Reading-level panel (mdsect `grade`) that lists the longest sentences and jumps to them.
- Problems panel items jump to the line. A one-click fix runs mdsect `sync` where it applies.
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

- **Unsaved edits and file-based moves.** mdsect works on files. Decide whether the app saves before every operation or passes in-memory text. Saving first is simpler.
- **Auto-save.** Off by default, or on with snapshots?
- **File watching.** If another tool changes a file, how does the app reload without losing edits?
- **Code signing.** Which certificate, and is an unsigned first release acceptable?
- **mdsect gaps.** Anything the app needs that the library does not expose becomes an issue on the mdsect repo first. The app does not reimplement layout rules.

[Back to Top](#roadmap)

---

[Back to README](./README.md)
