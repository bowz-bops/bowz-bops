
import { test, expect } from '@playwright/test';

test('selected playlist loads, can be edited, and saves', async ({ page }) => {
  const originalPlaylist = {
    id: 123,
    name: 'Summer Favorites',
    category: 'Beach',
    visibility: 'public',
    songs: [
      {
        songId: 1,
        name: 'Island in the Sun',
        artist: 'Weezer',
        year: 2001,
        genre: 'Alternative',
        link: '',
        order: 1,
      },
    ],
  };

  let savedRequest: {
    name: string;
    category: string;
    visibility: string;
    songs: Array<{
      name: string;
      artist: string;
      year: number | null;
      genre: string | null;
      link: string;
    }>;
  } | undefined;

  await page.route('**/api/playlists/123', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ playlist: originalPlaylist }),
      });
      return;
    }

    if (route.request().method() === 'PUT') {
      savedRequest = route.request().postDataJSON();

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Playlist updated successfully!',
          playlist: {
            ...originalPlaylist,
            ...savedRequest,
          },
        }),
      });
      return;
    }

    await route.continue();
  });

  // Open the edit page for the selected playlist.
  await page.goto('/edit-playlist?playlist=123');

  // Check that the original playlist information is prefilled.
  await expect(page.getByLabel('Name', { exact: true }))
    .toHaveValue('Summer Favorites');

  await expect(page.getByLabel('Category'))
    .toHaveValue('Beach');

  await expect(page.getByLabel('Visibility'))
    .toHaveValue('public');

  await expect(page.getByText('Island in the Sun')).toBeVisible();

  // Change the playlist name.
  await page.getByLabel('Name', { exact: true })
    .fill('Updated Summer Favorites');

  // Add another song.
  await page.getByLabel('Song Name').fill('Yellow');
  await page.getByLabel('Artist').fill('Coldplay');
  await page.getByLabel('Year (optional)').fill('2000');
  await page.getByLabel('Genre (optional)').fill('Alternative');

  await page.getByRole('button', { name: 'Add song to list' }).click();

  await expect(page.getByText('Playlist Tracks (2)')).toBeVisible();
  await expect(page.getByText('Yellow')).toBeVisible();

  // Save the updated playlist.
  await page.getByRole('button', { name: 'Finish' }).click();

  // Verify that the correct playlist was updated.
  await expect.poll(() => savedRequest?.name)
    .toBe('Updated Summer Favorites');

  await expect.poll(() => savedRequest?.songs.length)
    .toBe(2);

  await expect(page).toHaveURL(/\/my-playlists/);
});

test('edit page shows an error if the selected playlist cannot be loaded', async ({ page }) => {
  await page.route('**/api/playlists/999', async (route) => {
    await route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({
        error: 'Playlist not found or you do not own it.',
      }),
    });
  });

  await page.goto('/edit-playlist?playlist=999');

  await expect(page.getByRole('alert'))
    .toContainText('Playlist not found or you do not own it.');
});

test('edit page shows an error if no playlist ID is provided', async ({ page }) => {
  await page.goto('/edit-playlist');

  await expect(page.getByRole('alert'))
    .toContainText('Please select a valid playlist to edit.');
});
