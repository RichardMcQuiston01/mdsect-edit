import { rm } from 'node:fs/promises';

import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from '@playwright/test';

import type { EditorApi } from '../../src/shared/ipc.ts';
import { createProjectFixture } from './projectFixture.ts';

/** The page's global object, as the preload script sets it up. */
type EditorWindow = { mdsect: EditorApi; require?: unknown };

let app: ElectronApplication;
let page: Page;
let projectRoot: string;

test.beforeAll(async () => {
  projectRoot = await createProjectFixture();
  // Chromium refuses to run as root (CI containers) without --no-sandbox.
  const asRoot = process.getuid?.() === 0;
  app = await electron.launch({
    args: [...(asRoot ? ['--no-sandbox'] : []), '.'],
  });
  // Answer the folder dialog with the fixture, since tests cannot click it.
  await app.evaluate(({ dialog }, root) => {
    dialog.showOpenDialog = () =>
      Promise.resolve({ canceled: false, filePaths: [root] });
  }, projectRoot);
  page = await app.firstWindow();
  await page.getByRole('button', { name: 'Open Folder' }).click();
});

test.afterAll(async () => {
  await app.close();
  await rm(projectRoot, { recursive: true, force: true });
});

test('lists the project files with README.md first', async () => {
  await expect(page.getByTestId('file-list').getByRole('button')).toHaveText([
    'README.md',
    'docs/NOTES.md',
    'GUIDE.md',
    'untitled.md',
    'WINDOWS.md',
  ]);
  await expect(page.getByTestId('preview').locator('h1')).toHaveText(
    'Fixture Project'
  );
  await expect(page.getByTestId('problems')).toContainText(
    'No problems found.'
  );
});

test('scrolls the preview to a section from the outline', async () => {
  await page
    .getByTestId('file-list')
    .getByRole('button', { name: 'GUIDE.md' })
    .click();
  const outline = page.getByTestId('outline').getByRole('button');
  await expect(outline).toHaveText(['Guide', 'Setup', 'Usage']);

  const usage = page.getByTestId('preview').locator('[id="usage"]');
  await expect(usage).toHaveText('Usage');
  await outline.filter({ hasText: 'Usage' }).click();
  await expect(usage).toBeInViewport();
});

test('follows a preview link to a section in another file', async () => {
  await page
    .getByTestId('file-list')
    .getByRole('button', { name: 'README.md' })
    .click();
  await page
    .getByTestId('preview')
    .getByRole('link', { name: 'the usage guide' })
    .click();
  await expect(
    page.getByTestId('outline').getByRole('button').first()
  ).toHaveText('Guide');
  await expect(
    page.getByTestId('preview').locator('[id="usage"]')
  ).toBeInViewport();
});

test('shows CRLF files as CRLF', async () => {
  await page
    .getByTestId('file-list')
    .getByRole('button', { name: 'WINDOWS.md' })
    .click();
  await expect(page.locator('header')).toContainText('CRLF');
  await expect(page.getByTestId('problems')).toContainText(
    'No problems found.'
  );
});

test('shows problems for a file mdsect cannot parse', async () => {
  await page
    .getByTestId('file-list')
    .getByRole('button', { name: 'untitled.md' })
    .click();
  await expect(page.getByTestId('problems')).toContainText(
    'No "# Title" heading found.'
  );
  await expect(page.getByRole('alert').first()).toContainText('No outline');
  await expect(page.getByTestId('preview')).toContainText(
    'This file has no title.'
  );
});

test('refuses to read files outside the project', async () => {
  const result = await page.evaluate(() =>
    (globalThis as unknown as EditorWindow).mdsect.readFile('../outside.md')
  );
  expect(result).toEqual({
    ok: false,
    error: '../outside.md is outside the project folder.',
  });
  expect(
    await page.evaluate(
      () => typeof (globalThis as unknown as EditorWindow).require
    )
  ).toBe('undefined');
});
