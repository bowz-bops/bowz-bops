import { test, expect, baseUrl, login } from './library-fixtures';

test('profile changes persist and optional bio can be cleared', async ({ page, library }) => {
  await login(page, library.email);
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Display name', { exact: true }).fill('My campus name');
  await form.getByLabel('Username', { exact: true }).fill(`${library.username}_new`);
  await form.getByLabel('Bio', { exact: true }).fill('Music for the bus ride');
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(form).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Your profile' }).getByRole('heading', { name: 'My campus name' })).toBeVisible();
  await expect(page.getByText('Music for the bus ride', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await form.getByLabel('Bio', { exact: true }).fill('');
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(form).toHaveCount(0);
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).bio).toBeNull();
});

test('taken usernames show feedback; invalid and forged profile writes cannot change another user', async ({ page, library }) => {
  await login(page, library.email);
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Username', { exact: true }).fill(library.otherUsername);
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(form.getByRole('alert')).toContainText('already taken');
  expect((await page.request.put(`${baseUrl}/api/library/profile`, { data: { name: ' ', username: 'bad user', bio: '' } })).status()).toBe(400);
  const result = await page.request.put(`${baseUrl}/api/library/profile`, { data: { name: 'Updated myself', username: library.username, bio: '', profileId: library.otherUserId, owner: library.otherEmail } });
  expect(result.ok()).toBeTruthy();
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.otherUserId } })).displayName).toBe('Other curator');
});

test('existing accounts without a profile can finish setup without changing signup', async ({ page, library }) => {
  await library.db.profile.delete({ where: { profileId: library.userId } });
  await login(page, library.email);
  await expect(page.getByText('Add your username in Edit Profile')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Display name', { exact: true }).fill('Existing student');
  await page.getByRole('dialog').getByLabel('Username', { exact: true }).fill(library.username);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(`@${library.username}`, { exact: true })).toBeVisible();
});

test('profile picture uploads persist on private/public profiles, reject invalid files and can be removed', async ({ page, library }) => {
  const { default: sharp } = await import('sharp');
  const photo = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#335342' } }).png().toBuffer();
  await login(page, library.email);
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Profile picture', { exact: true }).setInputFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: photo });
  await expect(form.getByAltText('Profile picture preview')).toBeVisible();
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(form).toHaveCount(0);
  const saved = await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } });
  expect(saved.profilePicture).toMatch(/^data:image\/webp;base64,/);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Your profile' }).getByRole('img', { name: 'Library owner’s profile photo' })).toHaveAttribute('src', saved.profilePicture!);
  await page.goto(`${baseUrl}/profiles/${library.username}`);
  await expect(page.getByRole('img', { name: 'Library owner’s profile photo' })).toHaveAttribute('src', saved.profilePicture!);
  const fields = { name: 'Library owner', username: library.username, bio: '' };
  for (const bad of ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', 'data:image/png;base64,aW52YWxpZA==', 'https://example.com/picture.jpg']) {
    expect((await page.request.put(`${baseUrl}/api/library/profile`, { data: { ...fields, photo: bad } })).status()).toBe(400);
  }
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).profilePicture).toBe(saved.profilePicture);
  expect((await page.request.put(`${baseUrl}/api/library/profile`, { data: fields })).ok()).toBeTruthy();
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).profilePicture).toBe(saved.profilePicture);
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.otherUserId } })).profilePicture).toBeNull();
  await page.goto(`${baseUrl}/my-playlists`);
  await page.getByRole('button', { name: 'Edit Profile', exact: true }).click();
  await form.getByLabel('Profile picture', { exact: true }).setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(form.getByRole('alert')).toContainText('up to 10 MB');
  await form.getByRole('button', { name: 'Remove picture' }).click();
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(form).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Profile initials')).toBeVisible();
  expect((await library.db.profile.findUniqueOrThrow({ where: { profileId: library.userId } })).profilePicture).toBeNull();
  await page.goto(`${baseUrl}/profiles/${library.username}`);
  await expect(page.getByRole('img', { name: 'Library owner’s profile photo' })).toHaveCount(0);
});
