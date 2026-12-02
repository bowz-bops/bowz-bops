import { test, expect, login, baseUrl } from './library-fixtures';
import { ChangePasswordPage, StuffFormPage, SignInPage, openAppPage } from './pages/app-pages';
import bcrypt from 'bcrypt';

test('retained Add/Edit Stuff forms persist legal input and list/admin routes remain available', async ({ page, library }) => {
  await login(page, library.email);
  try {
    const add = new StuffFormPage(page, '/add');
    await add.open();
    await add.fill(`Test item ${library.username}`, 3, 'excellent');
    await add.submit();
    await expect(page).toHaveURL(`${baseUrl}/list`);
    const row = page.getByRole('row').filter({ hasText: `Test item ${library.username}` });
    await expect(row).toContainText('excellent');
    const item = await library.db.stuff.findFirstOrThrow({ where: { owner: library.email } });
    const edit = new StuffFormPage(page, `/edit/${item.id}`);
    await edit.open();
    await edit.fill(`Edited ${library.username}`, 7, 'fair');
    await edit.submit();
    await expect(page).toHaveURL(`${baseUrl}/list`);
    await expect(page.getByRole('row').filter({ hasText: `Edited ${library.username}` })).toContainText('7');
    expect(await library.db.stuff.findUnique({ where: { id: item.id } })).toMatchObject({ quantity: 7, condition: 'fair' });
  } finally { await library.db.stuff.deleteMany({ where: { owner: library.email } }); }
});

test('password change rejects incorrect current password, saves a legal password and permits reauthentication', async ({ page, library }) => {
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
  await page.context().clearCookies();
  await openAppPage(page, `${baseUrl}/auth/change-password`);
  await expect(page.getByRole('link', { name: 'Sign in to change your password' })).toBeVisible();
});

test('authorization and missing-page states are available without leaking admin data', async ({ page, library }) => {
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/admin`);
  await expect(page).toHaveURL(`${baseUrl}/not-authorized`);
  await expect(page.getByRole('heading', { name: /not authorized/i })).toBeVisible();
  await openAppPage(page, `${baseUrl}/this-page-does-not-exist`);
  await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
});
