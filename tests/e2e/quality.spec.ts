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

async function openFile(name: string): Promise<void> {
  await page.getByTestId('file-list').getByRole('button', { name }).click();
  await expect(page.locator('header')).toContainText(name);
}

const activeLine = () => page.locator('.cm-activeLine');

test('grades the text and jumps to the longest sentence', async () => {
  await openFile('OLD.md');
  const panel = page.getByTestId('reading-level');
  await expect(panel.getByTestId('grade-summary')).toContainText('limit of 8');
  const longest = panel.getByRole('button', {
    name: /^17 words: This sentence is much longer/,
  });
  await expect(longest).toContainText('This sentence is much longer');
  await longest.click();
  await expect(activeLine()).toContainText('This sentence is much longer');
});

test('jumps to a problem line and fixes the layout in the editor', async () => {
  await openFile('OLD.md');
  const problems = page.getByTestId('problems');
  await problems.getByRole('button', { name: /MISSING\.md not found/ }).click();
  await expect(activeLine()).toContainText('the missing page');

  await problems.getByRole('button', { name: 'Fix layout' }).click();
  await expect(page.getByRole('status')).toContainText('Save to keep');
  await expect(page.locator('.cm-content')).toContainText(
    '| [First](#first) | [Second](#second) |'
  );
  await expect(page.getByTestId('dirty')).toBeVisible();

  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+Z');
  await expect(page.getByTestId('dirty')).toBeHidden();
});

test('saves settings and uses the grade limit', async () => {
  await openFile('OLD.md');
  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Grade limit').fill('1');
  await dialog.getByLabel('Author name').fill('Settings Author');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('grade-summary')).toContainText(
    'above the limit of 1'
  );

  await page.getByRole('button', { name: 'New Project' }).click();
  await expect(dialog.getByLabel('Author name')).toHaveValue('Settings Author');
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'Settings' }).click();
  await dialog.getByLabel('Grade limit').fill('');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toContainText('from 1 to 20');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
});
