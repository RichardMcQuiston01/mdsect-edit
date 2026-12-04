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

- Branches: `main`, `dev`, `staging`. New work goes on `feature/<name>` off `dev`, and fixes on `hotfix/<name>`.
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

None yet. Add the real install, dev, test, and build commands here once M0 creates them.
