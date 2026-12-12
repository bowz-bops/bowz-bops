import { RegistrationPage, SignInPage, SignOutPage } from './pages/app-pages';
import { test, expect, baseUrl } from './library-fixtures';
import { randomUUID } from 'node:crypto';

const password = 'Registration123!';

test('registration creates the linked profile, then sign-out and sign-in return to My Playlists', async ({ page, library }) => {
  const email = `signup-${randomUUID()}@example.test`;
  const username = `${library.username}_new`;
  try {
    const registration = new RegistrationPage(page);
    await registration.open();
    await registration.fill(email.toUpperCase(), username, password);
    await registration.submit();
    await expect(page).toHaveURL(`${baseUrl}/my-playlists`);
    await expect(page.getByRole('region', { name: 'Your profile' }).getByRole('heading', { name: 'New Student', exact: true })).toBeVisible();
    const user = await library.db.user.findUniqueOrThrow({ where: { email }, include: { Profile: true } });
    expect(user.role).toBe('USER');
    expect(user.password).not.toBe(password);
    expect(user.Profile?.username).toBe(username);
    expect(user.Profile?.profileId).toBe(user.id);
    expect(user.Profile?.bio).toBeNull();
    const signOut = new SignOutPage(page);
    await signOut.openFromMenu();
    await expect(page).toHaveURL(`${baseUrl}/auth/signout`);
    await signOut.confirm();
    await expect(page).toHaveURL(`${baseUrl}/discover`);
    await expect(page.locator('#login-dropdown')).toHaveText(/^\s*sign in\s*$/i);
    await expect.poll(async () => (await page.request.get(`${baseUrl}/api/library`)).status()).toBe(401);
    await new SignInPage(page).signIn(email.toUpperCase(), password);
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
    const registration = new RegistrationPage(page);
    await registration.open();
    await registration.fill(email, library.username, password);
    await registration.submit();
    await expect(registration.error).toContainText('username is already taken');
    expect(await library.db.user.findUnique({ where: { email } })).toBeNull();
    await registration.fill(library.email.toUpperCase(), `${library.username}_free`, password);
    await registration.submit();
    await expect(registration.error).toContainText('email already exists');
    expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).username).toBe(library.username);
  } finally {
    const user = await library.db.user.findUnique({ where: { email } });
    if (user) { await library.db.profile.deleteMany({ where: { profileId: user.id } }); await library.db.user.delete({ where: { id: user.id } }); }
  }
});

test('invalid registration inputs and password mismatch are explained and Reset clears the form', async ({ page, library }) => {
  const email = `invalid-${randomUUID()}@example.test`;
  const registration = new RegistrationPage(page);
  await registration.open();
  await registration.fill(email, 'bad username', password);
  await registration.field('Display Name').fill('');
  await registration.field('Password').fill('short');
  await registration.field('Confirm Password').fill('different');
  await registration.submit();
  await expect(page.getByText('Display name is required', { exact: true })).toBeVisible();
  await expect(page.getByText('Username can contain only letters, numbers and underscores', { exact: true })).toBeVisible();
  await expect(page.getByText('Password must be at least 6 characters', { exact: true })).toBeVisible();
  await expect(page.getByText('Confirm Password does not match', { exact: true })).toBeVisible();
  expect(await library.db.user.findUnique({ where: { email } })).toBeNull();
  await registration.reset();
  await expect(registration.field('Email')).toHaveValue('');
  await expect(registration.field('Username')).toHaveValue('');
});

test('sign-in rejects blank and incorrect credentials without creating a session', async ({ page, library }) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.submit();
  await expect(signIn.error).toContainText('Enter your email and password');
  await signIn.fill(library.email, 'WrongPassword!');
  await signIn.submit();
  await expect(signIn.error).toContainText('Incorrect email or password');
  expect((await page.request.get(`${baseUrl}/api/library`)).status()).toBe(401);
});
