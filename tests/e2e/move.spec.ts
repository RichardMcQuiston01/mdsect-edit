import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { launchWithProject, type LaunchedApp } from './launchApp.ts';

let launched: LaunchedApp;
let page: Page;
let originals: Record<string, string>;
const fixtureFiles = ['README.md', 'GUIDE.md', 'TARGET.md'];

function readProjectFile(name: string): Promise<string> {
  return readFile(join(launched.projectRoot, name), 'utf8');
}

async function readAll(): Promise<Record<string, string>> {
  const entries = await Promise.all(
    fixtureFiles.map(async (name) => [name, await readProjectFile(name)])
  );
  return Object.fromEntries(entries) as Record<string, string>;
}

test.beforeAll(async () => {
  launched = await launchWithProject();
  page = launched.page;
  originals = await readAll();
});

test.afterAll(async () => {
  await launched.close();
});

async function openFile(name: string): Promise<void> {
  await page.getByTestId('file-list').getByRole('button', { name }).click();
  await expect(page.locator('header')).toContainText(name);
}

test('previews a move, applies it, then undoes it', async () => {
  await openFile('GUIDE.md');
  await page
    .getByRole('button', { name: 'Move Usage to another file' })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('To file').selectOption('TARGET.md');
  await dialog.getByRole('button', { name: 'Preview' }).click();

  const changes = dialog.getByTestId('file-changes');
  await expect(changes.locator('summary')).toHaveCount(3);
  await expect(changes).toContainText('README.md');
  const readmeChange = changes.locator('details', {
    has: page.locator('summary', { hasText: /^README\.md/ }),
  });
  await expect(readmeChange.getByTestId('link-changes')).toContainText(
    'now links to ./TARGET.md#usage'
  );
  expect(await readAll()).toEqual(originals);

  await dialog.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(dialog.getByRole('heading')).toHaveText('Move done');

  const target = await readProjectFile('TARGET.md');
  expect(target).toContain('## Usage\r\n\r\nUsage line 1.\r\n');
  expect(target).not.toMatch(/[^\r]\n/);
  expect(await readProjectFile('README.md')).toContain('(./TARGET.md#usage)');
  expect(await readProjectFile('GUIDE.md')).not.toContain('## Usage');

  await dialog.getByRole('button', { name: 'Undo move' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status')).toContainText('Undid the move');
  expect(await readAll()).toEqual(originals);
  await expect(
    page
      .getByTestId('outline')
      .getByRole('button', { name: 'Usage', exact: true })
  ).toBeVisible();
});

test('copies a section dragged onto another file', async () => {
  await openFile('GUIDE.md');
  const setupRow = page
    .getByTestId('outline')
    .locator('li')
    .filter({ has: page.getByRole('button', { name: 'Setup', exact: true }) });
  await setupRow.dragTo(
    page.getByTestId('file-list').getByRole('button', { name: 'TARGET.md' })
  );

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('To file')).toHaveValue('TARGET.md');
  await dialog.getByLabel('Copy, and keep the original').check();
  await dialog.getByRole('button', { name: 'Preview' }).click();
  await dialog.getByRole('button', { name: 'Copy', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close' }).click();

  expect(await readProjectFile('GUIDE.md')).toBe(originals['GUIDE.md']);
  expect(await readProjectFile('TARGET.md')).toContain('## Setup\r\n');

  await page.getByRole('button', { name: 'Undo move' }).click();
  await expect(page.getByRole('status')).toContainText('Undid the move');
  expect(await readAll()).toEqual(originals);
  await expect(page.getByRole('button', { name: 'Undo move' })).toBeHidden();
});

test('asks to save before a move', async () => {
  await openFile('GUIDE.md');
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('Unsaved.');
  await page
    .getByRole('button', { name: 'Move Setup to another file' })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Moves and restyles work on saved files.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(await readProjectFile('GUIDE.md')).toBe(originals['GUIDE.md']);

  // Leave the file clean so the app can close without a prompt.
  await page.keyboard.press('Control+Z');
  await expect(page.getByTestId('dirty')).toBeHidden();
});
