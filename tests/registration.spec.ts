import { test, expect, baseUrl } from './library-fixtures';
import { randomUUID } from 'node:crypto';

const password = 'Registration123!';
async function fillRegistration(page: import('@playwright/test').Page, email: string, username: string) {
  const form = page.locator('form');
  await form.getByLabel('Email', { exact: true }).fill(email);
  await form.getByLabel('Username', { exact: true }).fill(username);
  await form.getByLabel('Display Name', { exact: true }).fill('New Student');
  await form.getByLabel('Password', { exact: true }).fill(password);
  await form.getByLabel('Confirm Password', { exact: true }).fill(password);
}

test('registration creates the linked profile, then sign-out and sign-in return to My Playlists', async ({ page, library }) => {
  const email = `signup-${randomUUID()}@example.test`;
  const username = `${library.username}_new`;
  try {
    await page.goto(`${baseUrl}/auth/signup`);
    await fillRegistration(page, email.toUpperCase(), username);
    await page.locator('form').getByRole('button', { name: 'Create Account', exact: true }).click();
    await expect(page).toHaveURL(`${baseUrl}/my-playlists`);
    await expect(page.getByRole('region', { name: 'Your profile' }).getByRole('heading', { name: 'New Student', exact: true })).toBeVisible();
    const user = await library.db.user.findUniqueOrThrow({ where: { email }, include: { Profile: true } });
    expect(user.role).toBe('USER');
    expect(user.password).not.toBe(password);
    expect(user.Profile?.username).toBe(username);
    expect(user.Profile?.profileId).toBe(user.id);
    expect(user.Profile?.bio).toBeNull();
    await page.locator('#login-dropdown').click();
    await page.getByRole('link', { name: 'Sign Out', exact: true }).click();
    await expect(page).toHaveURL(`${baseUrl}/auth/signout`);
    await page.getByRole('button', { name: 'Sign Out', exact: true }).click();
    await expect(page).toHaveURL(`${baseUrl}/`);
    await expect(page.locator('#login-dropdown')).toHaveText(/^\s*sign in\s*$/i);
    await expect.poll(async () => (await page.request.get(`${baseUrl}/api/library`)).status()).toBe(401);
    await page.goto(`${baseUrl}/auth/signin`);
    await page.getByLabel('Email', { exact: true }).fill(email.toUpperCase());
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page).toHaveURL(`${baseUrl}/my-playlists`);
    await expect(page.getByText(`@${username}`, { exact: true })).toBeVisible();
  } finally {
    const user = await library.db.user.findUnique({ where: { email } });
    if (user) { await library.db.profile.deleteMany({ where: { profileId: user.id } }); await library.db.user.delete({ where: { id: user.id } }); }
  }
});

test('duplicate username rolls back the User; duplicate email shows useful feedback', async ({ page, library }) => {
  const email = `conflict-${randomUUID()}@example.test`;
  try {
    await page.goto(`${baseUrl}/auth/signup`);
    await fillRegistration(page, email, library.username);
    await page.locator('form').getByRole('button', { name: 'Create Account', exact: true }).click();
    await expect(page.locator('form').getByRole('alert')).toContainText('username is already taken');
    expect(await library.db.user.findUnique({ where: { email } })).toBeNull();
    await fillRegistration(page, library.email.toUpperCase(), `${library.username}_free`);
    await page.locator('form').getByRole('button', { name: 'Create Account', exact: true }).click();
    await expect(page.locator('form').getByRole('alert')).toContainText('email already exists');
    expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).username).toBe(library.username);
  } finally {
    const user = await library.db.user.findUnique({ where: { email } });
    if (user) { await library.db.profile.deleteMany({ where: { profileId: user.id } }); await library.db.user.delete({ where: { id: user.id } }); }
  }
});

test('invalid registration inputs and password mismatch are explained and Reset clears the form', async ({ page, library }) => {
  const email = `invalid-${randomUUID()}@example.test`;
  await page.goto(`${baseUrl}/auth/signup`);
  await fillRegistration(page, email, 'bad username');
  await page.getByLabel('Display Name', { exact: true }).fill('');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByLabel('Confirm Password', { exact: true }).fill('different');
  await page.locator('form').getByRole('button', { name: 'Create Account', exact: true }).click();
  await expect(page.getByText('Display name is required', { exact: true })).toBeVisible();
  await expect(page.getByText('Username can contain only letters, numbers and underscores', { exact: true })).toBeVisible();
  await expect(page.getByText('Password must be at least 6 characters', { exact: true })).toBeVisible();
  await expect(page.getByText('Confirm Password does not match', { exact: true })).toBeVisible();
  expect(await library.db.user.findUnique({ where: { email } })).toBeNull();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Username', { exact: true })).toHaveValue('');
});

test('sign-in rejects blank and incorrect credentials without creating a session', async ({ page, library }) => {
  await page.goto(`${baseUrl}/auth/signin`);
  await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText('Enter your email and password');
  await page.getByLabel('Email', { exact: true }).fill(library.email);
  await page.getByLabel('Password', { exact: true }).fill('WrongPassword!');
  await page.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText('Incorrect email or password');
  expect((await page.request.get(`${baseUrl}/api/library`)).status()).toBe(401);
});
