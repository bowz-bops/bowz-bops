import { test, expect, baseUrl, login } from './library-fixtures';

test('Details respects missing/private IDs and persists public playlist interactions', async ({ page, library }) => {
  await login(page, library.email);
  await page.goto(`${baseUrl}/playlist-details?playlist=${library.privateId}`);
  await expect(page.getByRole('heading', { name: 'Playlist unavailable', exact: true })).toBeVisible();
  await page.goto(`${baseUrl}/playlist-details?playlist=invalid`);
  await expect(page.getByRole('heading', { name: 'Playlist unavailable', exact: true })).toBeVisible();
  await page.goto(`${baseUrl}/playlist-details?playlist=${library.otherId}`);
  await expect(page.getByRole('heading', { name: 'Campus shared mix', exact: true })).toBeVisible();
  const like = page.getByRole('button', { name: 'Like playlist', exact: true });
  await like.click();
  await expect(page.getByRole('button', { name: 'Unlike playlist', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Unlike playlist', exact: true })).toBeVisible();
});
