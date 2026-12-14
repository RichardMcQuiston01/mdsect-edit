# MDSect Editor

- Author: [Richard McQuiston](mailto:richard.mcquiston01@gmail.com)
- Website: https://richardmcquiston.com/

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

## Table of Contents

| [Overview](#overview) | [Getting Started](#getting-started) | [Releasing](#releasing) | [Buy Me a Coffee](#buy-me-a-coffee) | [License](#license) | [Copyright](#copyright) |

## Overview

Windows application for creating and editing Markdown files using the mdsect NPM library.

Work happens in a "Markdown Project": a folder of linked Markdown files. `README.md` is the default file, and it can link to others such as `GETTING_STARTED.md`. You can jump between the files in a project, move sections from one file to another with every menu and link updated, and add links between files without typing paths. See [ROADMAP.md](./ROADMAP.md) for the plan.

[Back to Top](#table-of-contents)

## Getting Started

To install the app, download `MDSect-Editor-Setup-<version>.exe` from the [latest release](https://github.com/RichardMcQuiston01/mdsect-edit/releases/latest) and run it. The installer is not signed yet, so Windows SmartScreen may warn you. Choose **More info**, then **Run anyway**. The app updates itself when a new release comes out.

The steps below run it from source, for development.

### Prerequisites

- Windows 10 or 11 for the packaged app. Development also works on macOS and Linux.
- [Node.js](https://nodejs.org/) 22.18 or later, with npm.

### Installation

```bash
git clone https://github.com/RichardMcQuiston01/mdsect-edit.git
cd mdsect-edit
npm ci
```

### Usage

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app with hot reload. |
| `npm run build` | Builds the main, preload, and renderer code into `out/`. |
| `npm test` | Runs the logic tests with `node:test`. |
| `npm run test:e2e` | Builds the app and runs the Playwright UI tests. |
| `npm run lint` | Runs ESLint. |
| `npm run typecheck` | Checks types without building. |
| `npm run format:check` | Checks code formatting with Prettier. |
| `npm run dist:win` | Builds the Windows installer into `release/`. |

`npm run dev` downloads the Electron app the first time, if it is missing.

### Settings

To change a local setting, copy `.env.example` to `.env` and edit it. The `.env` file is not committed.

| Setting | What it does |
|---|---|
| `MDSECT_DEV_PORT` | The port for the dev server in `npm run dev`. The default is 5173. Use a number from 1024 to 65535. If the port is in use, dev stops with an error. |

### Examples

1. Start the app and choose **Open Folder**. Pick a folder of Markdown files.
2. The **Files** list shows every `.md` file, with `README.md` first.
3. Pick a file. The editor and the preview show it, and the **Outline** lists its headings.
4. Click a heading in the outline to jump to it in the preview. Links to other files in the project open those files.
5. Edit the whole file, or pick one section in the **Edit** list to work on it alone. Click **Apply section** to put it back in the file.
6. Use the buttons beside each section in the outline to edit, move, or remove it. Add a section with the box under the outline. The top menu updates each time.
7. Press **Ctrl+S** to save. The file keeps its line endings. The app asks before you leave a file with unsaved changes.
8. The **Problems** panel lists what `mdsect check` finds in the saved file.
9. To move a section to another file, click its move button in the outline. Pick the file and where it goes, then click **Preview**. The preview shows each file that will change and the links that change.
10. You can also drag a section from the outline onto a file in the **Files** list.
11. Click **Undo move** to put every file back.
12. Click **Insert link** to link to a file or a section. The link goes at the cursor, with the right relative path.
13. Click **+ New file** to start a linked file. It has a title and a Back to README link.
14. Click **Restyle** to bring an older file into the layout. Preview the change first. **Undo restyle** puts it back.
15. Click **New Project** to start a project from the standard README.
16. The **Reading level** panel shows the grade as you type. Click a long sentence to jump to it.
17. Click a problem with a line number to jump to it. Click **Fix layout** to rebuild the menu and links, then save.
18. Click **Settings** to set the grade limit and your author details.
19. In Explorer, right-click a folder and choose **Open folder in MDSect Editor**.
20. When an update has downloaded, click **Restart to update**, or let it install when you quit.
21. Click **About** for the version and the donate link.

[Back to Top](#table-of-contents)

## Releasing

Releases are built by the Release workflow when a `vX.Y.Z` tag is pushed on `main`.

1. On `dev`, set `version` in `package.json` and rename `Unreleased` in `CHANGELOG.md` to the new version.
2. Merge `dev` into `main` with a pull request. Use a merge commit, not squash.
3. Tag the merge commit on `main`, such as `git tag v0.1.0`, and push the tag.
4. The workflow checks that the tag matches `package.json` and is on `main`. It runs every check, builds the installer, and publishes it with `latest.yml` as a GitHub release.
5. Installed apps find the update the next time they start. Edit the release notes on GitHub if you like.

Push the tag, and let the workflow make the release. A release made by hand on GitHub only gets the files if the workflow runs within two hours of it.

The installer is not signed yet, so Windows SmartScreen warns on first run. Add the `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` secrets to sign it.

[Back to Top](#table-of-contents)

## Buy Me a Coffee

If this app, code, or repository has helped you or someone you know, please consider donating. I appreciate any help to offset the costs of development and/or AI Credits.

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

[Back to Top](#table-of-contents)

## License

Apache 2

[Back to Top](#table-of-contents)

## Copyright

(c)2026 Richard McQuiston. All rights reserved.

[Back to Top](#table-of-contents)
