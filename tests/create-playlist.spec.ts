
import { test, expect } from '@playwright/test';

test('user can create a playlist', async ({ page }) => {
  // Pretend the API successfully creates the playlist.
  // This avoids needing a working database.
  await page.route('**/api/playlists', async (route) => {
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        message: 'Playlist created successfully!',
        playlistId: 123,
      }),
    });
  });

  await page.goto('/create-playlist');

  await page.getByLabel('Name', { exact: true }).fill('My Test Playlist');

  await page.getByLabel('Song Name').fill('Yellow');
  await page.getByLabel('Artist').fill('Coldplay');

  await page.getByRole('button', { name: 'Add song to list' }).click();

  await expect(page.getByText('Playlist Tracks (1)')).toBeVisible();
  await expect(page.getByText(/Yellow/)).toBeVisible();

  await page.getByRole('button', { name: 'Finish' }).click();

  await expect(page).toHaveURL(/\/my-playlists/);
});

test('user cannot finish a playlist without adding songs', async ({ page }) => {
  await page.goto('/create-playlist');

  await page.getByLabel('Name', { exact: true }).fill('Empty Playlist');
  await page.getByRole('button', { name: 'Finish' }).click();

  await expect(
    page.getByRole('alert')
  ).toContainText('Please add at least one song');
});

test('user cannot add a song without a name and artist', async ({ page }) => {
  await page.goto('/create-playlist');

  await page.getByRole('button', { name: 'Add song to list' }).click();

  await expect(
    page.getByRole('alert')
  ).toContainText('Please enter a song name and artist');
});
