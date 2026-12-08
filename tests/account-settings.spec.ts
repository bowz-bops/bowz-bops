import { test, expect, login, baseUrl } from './library-fixtures';
import { ChangePasswordPage, SignInPage, openAppPage } from './pages/app-pages';
import bcrypt from 'bcrypt';

test('password change rejects incorrect current password, saves a legal password and permits reauthentication', async ({ page, library, browser }) => {
  await login(page, library.email);
  const passwordPage = new ChangePasswordPage(page);
  await passwordPage.open();
  await passwordPage.change('IncorrectPassword!', 'ChangedPassword123!');
  await expect(page.locator('form').getByRole('alert')).toContainText('current password is incorrect');
  expect(await bcrypt.compare('LibraryTest123!', (await library.db.user.findUniqueOrThrow({ where: { id: library.userId } })).password)).toBe(true);
  await passwordPage.change('LibraryTest123!', 'ChangedPassword123!');
  await expect(page.getByText('Your password has been changed', { exact: true })).toBeVisible();
  expect(await bcrypt.compare('ChangedPassword123!', (await library.db.user.findUniqueOrThrow({ where: { id: library.userId } })).password)).toBe(true);
  await page.context().clearCookies();
  await new SignInPage(page).signIn(library.email, 'ChangedPassword123!');
  await expect(page).toHaveURL(`${baseUrl}/my-playlists`);
  const guest = await browser.newContext();
  try {
    const guestPage = await guest.newPage();
    await openAppPage(guestPage, `${baseUrl}/auth/change-password`);
    await expect(guestPage.getByRole('link', { name: 'Sign in to change your password' })).toBeVisible();
  } finally { await guest.close(); }
});

test('removed starter routes and navigation are unavailable to regular users and administrators', async ({ page, library }) => {
  for (const role of ['USER', 'ADMIN'] as const) {
    await library.db.user.update({ where: { id: library.userId }, data: { role } });
    await page.context().clearCookies();
    await login(page, library.email);
    await page.locator('#login-dropdown').click();
    for (const name of ['Add Stuff', 'List Stuff', 'Admin']) {
      await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0);
    }
    await expect(page.getByText('Template tools', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Change Password', exact: true })).toBeVisible();
    for (const path of ['/add', '/list', '/admin', '/edit/1']) {
      const response = await page.goto(`${baseUrl}${path}`);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
    }
  }
  await openAppPage(page, `${baseUrl}/not-authorized`);
  await expect(page.getByRole('heading', { name: /not authorized/i })).toBeVisible();
});
