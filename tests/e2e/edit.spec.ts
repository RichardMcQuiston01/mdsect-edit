import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { launchWithProject, type LaunchedApp } from './launchApp.ts';

let launched: LaunchedApp;
let page: Page;

test.beforeAll(async () => {
  launched = await launchWithProject();
  page = launched.page;
});

test.afterAll(async () => {
  await launched.close();
});

function readProjectFile(name: string): Promise<string> {
  return readFile(join(launched.projectRoot, name), 'utf8');
}

async function openFile(name: string): Promise<void> {
  await page.getByTestId('file-list').getByRole('button', { name }).click();
  await expect(page.locator('header')).toContainText(name);
}

async function typeAtEnd(text: string): Promise<void> {
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(text);
}

test('edits the whole file and saves with Ctrl+S', async () => {
  await openFile('GUIDE.md');
  await typeAtEnd('Edited at the end.');
  await expect(page.getByTestId('dirty')).toBeVisible();
  await expect(page.getByTestId('problems')).toContainText(
    'as of the last save'
  );

  await page.keyboard.press('Control+S');
  await expect(page.getByTestId('dirty')).toBeHidden();
  expect(await readProjectFile('GUIDE.md')).toMatch(/Edited at the end\.$/);
});

test('keeps CRLF line endings when saving', async () => {
  await openFile('WINDOWS.md');
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('A new line.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('dirty')).toBeHidden();

  const saved = await readProjectFile('WINDOWS.md');
  expect(saved).toContain('# Guide\r\nA new line.\r\n');
  expect(saved).not.toMatch(/[^\r]\n/);
});

test('edits one section, then applies and saves it', async () => {
  await openFile('docs/NOTES.md');
  await page.getByLabel('Edit', { exact: true }).selectOption('Setup');
  const editor = page.locator('.cm-content');
  await expect(editor).toHaveText('Install it.');

  await editor.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Run the setup script.');
  await page.getByRole('button', { name: 'Apply section' }).click();
  await expect(page.getByTestId('preview')).toContainText(
    'Run the setup script.'
  );

  await page.keyboard.press('Control+S');
  await expect(page.getByTestId('dirty')).toBeHidden();
  const saved = await readProjectFile('docs/NOTES.md');
  expect(saved).toContain('## Setup\n\nRun the setup script.\n\n[Back to Top]');
  await expect(page.getByTestId('problems')).toContainText(
    'No problems found.'
  );
});

test('adds, moves, and removes sections with the menu kept in step', async () => {
  await openFile('GUIDE.md');
  await page.getByLabel('Edit', { exact: true }).selectOption('');
  const outline = page.getByTestId('outline');

  await page.getByLabel('New section heading').fill('FAQ');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(
    outline.getByRole('button', { name: 'FAQ', exact: true })
  ).toBeVisible();

  await page.getByRole('button', { name: 'Move FAQ up' }).click();
  await page.getByRole('button', { name: 'Remove Setup' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Remove' })
    .click();

  await expect(outline.locator('li > button:first-child')).toHaveText([
    'Guide',
    'FAQ',
    'Usage',
  ]);

  await page.keyboard.press('Control+S');
  await expect(page.getByTestId('dirty')).toBeHidden();
  const saved = await readProjectFile('GUIDE.md');
  expect(saved).toContain('| [FAQ](#faq) | [Usage](#usage) |');
  expect(saved).not.toContain('## Setup');
  await expect(page.getByTestId('problems')).toContainText(
    'No problems found.'
  );
});

test('asks before leaving a file with unsaved changes', async () => {
  await openFile('GUIDE.md');
  await typeAtEnd(' More.');
  await page
    .getByTestId('file-list')
    .getByRole('button', { name: 'README.md' })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Save your changes to GUIDE.md?');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('header')).toContainText('GUIDE.md');

  await page
    .getByTestId('file-list')
    .getByRole('button', { name: 'README.md' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: "Don't Save" })
    .click();
  await expect(page.locator('header')).toContainText('README.md');
  expect(await readProjectFile('GUIDE.md')).not.toContain('More.');
});

test('asks before closing the window with unsaved changes', async () => {
  await typeAtEnd('Unsaved.');
  await expect(page.getByTestId('dirty')).toBeVisible();

  const closeWindow = () =>
    launched.app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.close();
    });
  await closeWindow();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Save your changes to README.md?');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(launched.app.windows()).toHaveLength(1);

  await closeWindow();
  const closed = launched.app.waitForEvent('close');
  // The click closes the window, so fire it from inside the page instead of
  // letting Playwright wait on a page that is going away.
  await page
    .getByRole('dialog')
    .getByRole('button', { name: "Don't Save" })
    .evaluate((button) => {
      // Click after evaluate returns, so the call does not race the close.
      setTimeout(() => {
        (button as unknown as { click: () => void }).click();
      }, 0);
    });
  await closed;
});
