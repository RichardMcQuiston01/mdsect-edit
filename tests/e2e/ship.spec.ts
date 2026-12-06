import { basename } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { launchWithProject, type LaunchedApp } from './launchApp.ts';

let launched: LaunchedApp;
let page: Page;

test.beforeAll(async () => {
  // As the Explorer entry starts it: the folder on the command line.
  launched = await launchWithProject({ viaCommandLine: true });
  page = launched.page;
});

test.afterAll(async () => {
  await launched.close();
});

test('opens a folder given on the command line', async () => {
  await expect(page.getByTestId('project-name')).toHaveText(
    basename(launched.projectRoot)
  );
  await expect(page.locator('header')).toContainText('README.md');
});

test('shows versions and the donate link in About', async () => {
  await page.getByRole('button', { name: 'About' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('about-versions')).toContainText('mdsect');
  await expect(dialog.getByTestId('about-versions')).toContainText('0.1.0');
  await expect(
    dialog.getByRole('link', { name: 'Buy Me a Coffee on Ko-fi' })
  ).toHaveAttribute('href', 'https://ko-fi.com/P1V529Z7ZP');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
});

test('offers a restart when an update has downloaded', async () => {
  await launched.app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.webContents.send(
      'app:update-ready',
      '9.9.9'
    );
  });
  const banner = page.getByTestId('update-ready');
  await expect(banner).toContainText('Version 9.9.9 is ready');
  // A development run cannot install, and says so.
  await banner.getByRole('button', { name: 'Restart to update' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Updates only work in the installed app.'
  );
});
