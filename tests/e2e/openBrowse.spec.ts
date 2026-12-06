import { expect, test, type Page } from '@playwright/test';

import {
  launchWithProject,
  type EditorWindow,
  type LaunchedApp,
} from './launchApp.ts';

let launched: LaunchedApp;
let page: Page;

test.beforeAll(async () => {
  launched = await launchWithProject();
  page = launched.page;
});

test.afterAll(async () => {
  await launched.close();
});

test('lists the project files with README.md first', async () => {
  await expect(page.getByTestId('file-list').getByRole('button')).toHaveText([
    'README.md',
    'docs/NOTES.md',
    'GUIDE.md',
    'OLD.md',
    'TARGET.md',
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
  const outline = page
    .getByTestId('outline')
    .locator('li > button:first-child');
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
    page.getByTestId('outline').locator('li > button:first-child').first()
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
