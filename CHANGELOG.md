# CHANGELOG

[Back to README](./README.md)

| [Unreleased](#unreleased) |

## Unreleased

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
