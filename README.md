# MDSect Editor

- Author: [Richard McQuiston](mailto:richard.mcquiston01@gmail.com)
- Website: https://richardmcquiston.com/

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

## Table of Contents

| [Overview](#overview) | [Getting Started](#getting-started) | [Buy Me a Coffee](#buy-me-a-coffee) | [License](#license) | [Copyright](#copyright) |

## Overview

Windows application for creating and editing Markdown files using the mdsect NPM library.

Work happens in a "Markdown Project": a folder of linked Markdown files. `README.md` is the default file, and it can link to others such as `GETTING_STARTED.md`. You can jump between the files in a project, move sections from one file to another with every menu and link updated, and add links between files without typing paths. See [ROADMAP.md](./ROADMAP.md) for the plan.

[Back to Top](#table-of-contents)

## Getting Started

MDSect Editor is in early development. There is no installer yet. These steps run it from source.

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
