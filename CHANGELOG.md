# CHANGELOG

[Back to README](./README.md)

| [0.1.2 - 2026-12-22](#012---2026-12-22) | [0.1.1 - 2026-12-06](#011---2026-12-06) | [0.1.0 - 2026-12-06](#010---2026-12-06) |

## 0.1.2 - 2026-12-22

- `npm run dev` downloads the Electron app first if it is missing. Electron 45 no longer does this on install, so dev failed with "Electron uninstall".
- Set `MDSECT_DEV_PORT` in a `.env` file to run the dev server on another port. `.env.example` shows how.
- Fixed a "failed to resolve" warning from the dev server about `src/renderer/index.html`.
- Security: `package.json` overrides move `tar` to 8.x and `semver` to 7.8.6. This fixes a high `tar` advisory in the build tools and a `semver` advisory in `electron-updater`, which ships in the app. `npm audit --omit=dev` now finds nothing. The 11 moderate findings left are in build tools, with no fix yet but a downgrade.

[Back to Top](#changelog)

## 0.1.1 - 2026-12-06

- The Release workflow now publishes the release itself, instead of a draft. v0.1.0 has no installer, since its release was published by hand and the draft upload was skipped.
- The Release workflow fails if the installer, its blockmap, or `latest.yml` is missing from the release.

[Back to Top](#changelog)

## 0.1.0 - 2026-12-06

- M6 ship: a Release workflow builds the installer on a `vX.Y.Z` tag on `main` and uploads it to a draft GitHub release.
- Auto-update from GitHub releases with `electron-updater` (pinned at 6.8.11). A banner offers **Restart to update**.
- The installer adds **Open folder in MDSect Editor** to Explorer. The app opens a folder passed on its command line.
- An **About** dialog with the app and mdsect versions, and the Ko-fi donate link.
- An app icon. Releases ship unsigned until a certificate is chosen.
- M5 quality: a **Reading level** panel grades the text as you type (`gradeMarkdown`). It lists the longest sentences, and a click jumps to one.
- Problems that name a line jump to it. The layout problem has a **Fix layout** button that rebuilds the menu and links in the editor. Save to keep it, or press Ctrl+Z.
- **Settings** for the grade limit and the author details used by New Project.
- M4 links and new files: **Insert link** picks a file and a section, then puts a correct relative link at the cursor (`relativeLink`).
- **+ New file** makes a linked file with a title and a Back to README link. It uses the README's line ending and can go in a subfolder.
- **Restyle** brings an older file into the layout (`restyle`). It shows a diff first, and **Undo restyle** puts it back.
- **New Project** writes a README from mdsect's template into a folder you pick. It never overwrites a README. The author details are remembered for next time.
- Moves and restyles share one preview, apply, and undo path.
- M3 move between files: move or copy sections to another file with a Move dialog, or drag a section from the outline onto a file in the list.
- Place a section at the end, before or after a section, or inside one. Choose to copy it or to leave a link behind.
- The preview shows a diff for each file that will change, plus the links that change, before anything is written.
- **Undo move** puts every file back. It refuses if a file changed after the move.
- Moves need saved files. The app offers to save first.
- Added the `diff` package (9.0.0) to build the move preview.
- M2 edit: a CodeMirror 6 editor beside the live preview. Edit the whole file or one section at a time (`setBody`).
- Add, remove, and reorder sections from the outline. mdsect rebuilds the top menu and Back to Top links after each change.
- Save with the Save button or Ctrl+S. The file is written exactly as edited, so CRLF and LF files keep their line endings.
- Unsaved changes show a dot in the file list. The app asks before switching files, opening a folder, or closing the window.
- The Problems panel says when its results are from the last save.
- M1 open and browse: open a folder as a project, list its `.md` files with `README.md` first, and show each file's outline, preview, and problems.
- The preview uses markdown-it with raw HTML off. Heading ids come from mdsect's `outline`. Links to other project files open them, and web links open in the browser.
- The main process only reads `.md` files inside the open project folder.
- Added Tailwind CSS 4 and Playwright UI tests, which also run in CI.
- Removed the M0 wiring probe.
- M0 scaffold: Electron 45, electron-vite 6, React 19, and TypeScript 6 (strict).
- Main, preload, and renderer split. Context isolation and the sandbox are on. Node access is off in the UI.
- mdsect pinned at `0.1.0` (`@richardmcquiston01/mdsect`). The main process calls it once at start-up to prove the wiring.
- Logic tests with `node:test`, lint with ESLint and typescript-eslint, and formatting with Prettier.
- Windows CI on `windows-latest`: format, lint, typecheck, tests, a docs layout check, and an unsigned NSIS build.
- Rulesets in `.github/rulesets` now point at this repo and require the new CI check.

[Back to Top](#changelog)

---

[Back to README](./README.md)
