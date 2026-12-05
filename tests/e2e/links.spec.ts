import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { checkFile } from '@richardmcquiston01/mdsect';
import { expect, test, type Page } from '@playwright/test';

import {
  answerFolderDialog,
  launchWithProject,
  type LaunchedApp,
} from './launchApp.ts';

let launched: LaunchedApp;
let page: Page;

function readProjectFile(name: string): Promise<string> {
  return readFile(join(launched.projectRoot, name), 'utf8');
}

test.beforeAll(async () => {
  launched = await launchWithProject();
  page = launched.page;
});

test.afterAll(async () => {
  await launched.close();
});

async function openFile(name: string): Promise<void> {
  await page.getByTestId('file-list').getByRole('button', { name }).click();
  await expect(page.locator('header')).toContainText(name);
}

test('inserts a relative link to a section of another file', async () => {
  await openFile('docs/NOTES.md');
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');

  await page.getByRole('button', { name: 'Insert link' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('File').selectOption('TARGET.md');
  await dialog.getByLabel('Section').selectOption({ label: 'Intro' });
  await expect(dialog.getByLabel('Link text')).toHaveValue('Intro');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.locator('.cm-content')).toContainText(
    '[Intro](../TARGET.md#intro)'
  );
  await page.keyboard.press('Control+S');
  await expect(page.getByTestId('dirty')).toBeHidden();
  expect(await readProjectFile('docs/NOTES.md')).toContain(
    '[Intro](../TARGET.md#intro)'
  );
});

test('links within the open file with a bare anchor', async () => {
  await openFile('GUIDE.md');
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.getByRole('button', { name: 'Insert link' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Insert' })).toBeDisabled();
  await dialog.getByLabel('Section').selectOption({ label: 'Setup' });
  await dialog.getByLabel('Link text').fill('the setup steps');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(page.locator('.cm-content')).toContainText(
    '[the setup steps](#setup)'
  );
  await page.keyboard.press('Control+Z');
  await expect(page.getByTestId('dirty')).toBeHidden();
});

test('makes a new linked file in a subfolder and opens it', async () => {
  await page.getByRole('button', { name: '+ New file' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('File name').fill('docs/setup-guide');
  await expect(dialog.getByLabel('Title')).toHaveValue('Setup Guide');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(dialog).toBeHidden();

  await expect(
    page.getByTestId('file-list').getByRole('button', {
      name: 'docs/setup-guide.md',
    })
  ).toHaveAttribute('aria-current', 'page');
  expect(await readProjectFile('docs/setup-guide.md')).toBe(
    '# Setup Guide\n\n[Back to README](../README.md)\n'
  );

  await page.getByRole('button', { name: '+ New file' }).click();
  await dialog.getByLabel('File name').fill('GUIDE.md');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(dialog.getByRole('alert')).toContainText('already exists');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
});

test('previews a restyle, applies it, then undoes it', async () => {
  const original = await readProjectFile('OLD.md');
  await openFile('OLD.md');
  await page.getByRole('button', { name: 'Restyle' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Preview' }).click();
  await expect(dialog.getByTestId('file-changes')).toContainText('OLD.md');
  expect(await readProjectFile('OLD.md')).toBe(original);

  await dialog.getByRole('button', { name: 'Restyle', exact: true }).click();
  await expect(dialog.getByRole('heading')).toHaveText('Restyle done');
  const restyled = await readProjectFile('OLD.md');
  expect(restyled).toContain('| [First](#first) | [Second](#second) |');
  expect(restyled).not.toContain('Return to README');
  await dialog.getByRole('button', { name: 'Close' }).click();

  await expect(page.getByRole('status')).toContainText('Restyled OLD.md');
  await page.getByRole('button', { name: 'Undo restyle' }).click();
  await expect(page.getByRole('status')).toContainText('Undid the restyle');
  expect(await readProjectFile('OLD.md')).toBe(original);
});

test('makes a new project from the README template', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'mdsect-new-project-'));
  try {
    await answerFolderDialog(launched.app, folder);
    await page.getByRole('button', { name: 'New Project' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Title').fill('Brand New Docs');
    await dialog.getByLabel('Author name').fill('Test Author');
    await dialog.getByLabel('Author email').fill('author@example.com');
    await dialog.getByLabel('Website').fill('https://example.com/');
    await dialog.getByLabel('License').fill('MIT');
    await dialog
      .getByRole('button', { name: 'Choose folder and create' })
      .click();
    await expect(dialog).toBeHidden();

    await expect(page.getByTestId('file-list').getByRole('button')).toHaveText([
      'README.md',
    ]);
    await expect(page.getByTestId('outline')).toContainText('Getting Started');
    const readme = await readFile(join(folder, 'README.md'), 'utf8');
    expect(readme).toMatch(/^# Brand New Docs/);
    const problems = checkFile(join(folder, 'README.md'));
    expect(problems).toEqual({ ok: true, value: [] });

    // The author details fill in the next time.
    await page.getByRole('button', { name: 'New Project' }).click();
    await expect(dialog.getByLabel('Author name')).toHaveValue('Test Author');
    await dialog
      .getByRole('button', { name: 'Choose folder and create' })
      .click();
    await expect(dialog.getByRole('alert')).toContainText(
      'already has a README.md'
    );
    await dialog.getByRole('button', { name: 'Cancel' }).click();
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
