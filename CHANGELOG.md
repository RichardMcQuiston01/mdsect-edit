# CHANGELOG

[Back to README](./README.md)

| [Unreleased](#unreleased) |

## Unreleased

- M0 scaffold: Electron 45, electron-vite 6, React 19, and TypeScript 6 (strict).
- Main, preload, and renderer split. Context isolation and the sandbox are on. Node access is off in the UI.
- mdsect pinned at `0.1.0` (`@richardmcquiston01/mdsect`). The main process calls it once at start-up to prove the wiring.
- Logic tests with `node:test`, lint with ESLint and typescript-eslint, and formatting with Prettier.
- Windows CI on `windows-latest`: format, lint, typecheck, tests, a docs layout check, and an unsigned NSIS build.
- Rulesets in `.github/rulesets` now point at this repo and require the new CI check.

[Back to Top](#changelog)

---

[Back to README](./README.md)
