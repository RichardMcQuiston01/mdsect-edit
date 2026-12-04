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
| `npm run lint` | Runs ESLint. |
| `npm run typecheck` | Checks types without building. |
| `npm run format:check` | Checks code formatting with Prettier. |
| `npm run dist:win` | Builds the Windows installer into `release/`. |

### Examples

Right now the app opens one window. It shows a check that the `mdsect` library loaded and parsed a sample file. Opening a project folder comes in milestone M1. See [ROADMAP.md](./ROADMAP.md).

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
