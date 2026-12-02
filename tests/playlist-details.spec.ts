import { openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

test('Details respects missing/private IDs and persists public playlist interactions', async ({ page, library }) => {
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/playlist-details?playlist=${library.privateId}`);
  await expect(page.getByRole('heading', { name: 'Playlist unavailable', exact: true })).toBeVisible();
  await openAppPage(page, `${baseUrl}/playlist-details?playlist=invalid`);
  await expect(page.getByRole('heading', { name: 'Playlist unavailable', exact: true })).toBeVisible();
  await openAppPage(page, `${baseUrl}/playlist-details?playlist=${library.otherId}`);
  await expect(page.getByRole('heading', { name: 'Campus shared mix', exact: true })).toBeVisible();
  const like = page.getByRole('button', { name: 'Like playlist', exact: true });
  await like.click();
  await expect(page.getByRole('button', { name: 'Unlike playlist', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Unlike playlist', exact: true })).toBeVisible();
});

test('Details loads ordered songs, optional fields, safe Spotify links, search and sort from the database', async ({ page, library }) => {
  const firstId = '4uLU6hMCjMI75M1A2tKUQC';
  const secondId = '0VjIjW4GlUZAMYd2vXMi3b';
  await library.db.song.updateMany({ where: { playlistId: library.ownId, artist: 'Two' }, data: {
    link: `https://open.spotify.com/intl-en/track/${firstId}?si=test`,
    year: null, genre: null,
  } });
  await library.db.song.updateMany({ where: { playlistId: library.ownId, artist: 'One' }, data: {
    link: `https://open.spotify.com/track/${secondId}`, year: 2001, genre: 'Rock',
  } });
  // Do not contact Spotify during app tests; assert the embed's supported URL.
  await page.route('https://open.spotify.com/**', (route) => route.abort());
  await openAppPage(page, `${baseUrl}/playlist-details?playlist=${library.ownId}`);
  const rows = page.locator('.chart-table tbody tr');
  await expect(rows.locator('.table-playlist strong')).toHaveText(['Same title', 'Same title', 'Last song']);
  await expect(rows.locator('.table-playlist span span')).toHaveText(['Two', 'One', 'Three']);
  await expect(rows.locator('td.songs-column')).toHaveText(['2:00', '1:00', '0:00']);
  await expect(rows.first().locator('td.category-column')).toHaveText('—');
  await expect(rows.nth(1).locator('td.category-column')).toContainText('2001 · Rock');
  await expect(rows.first().getByRole('link', { name: 'Listen to Same title on Spotify' })).toHaveAttribute('href', `https://open.spotify.com/track/${firstId}`);
  await expect(rows.last()).toContainText('Spotify link unavailable');
  await expect(page.locator('a[href^="javascript:"], a[href*="youtube.com"]')).toHaveCount(0);
  await rows.first().getByRole('button', { name: 'Preview Same title on Spotify' }).click();
  await expect(page.getByTitle('Spotify player for Same title')).toHaveAttribute('src', `https://open.spotify.com/embed/track/${firstId}`);
  await page.getByRole('button', { name: 'Close player', exact: true }).click();
  await expect(page.getByTitle('Spotify player for Same title')).toHaveCount(0);
  await page.getByLabel('Sort songs in playlist').selectOption('artist');
  await expect(rows.locator('.table-playlist span span')).toHaveText(['One', 'Three', 'Two']);
  await page.getByLabel('Sort songs in playlist').selectOption('track');
  await expect(rows.locator('.table-playlist span span')).toHaveText(['Two', 'One', 'Three']);
  await page.getByLabel('Search songs in playlist').fill('no matching song');
  await expect(page.getByRole('heading', { name: 'No songs found', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(rows).toHaveCount(3);
  await page.reload();
  await expect(rows.locator('.table-playlist span span')).toHaveText(['Two', 'One', 'Three']);
});

test('Discover and Details creator links open current public database profiles and exclude private playlists', async ({ page, library }) => {
  await library.db.profile.update({ where: { profileId: library.otherUserId }, data: { bio: 'Music for the ride to campus.' } });
  await openAppPage(page, `${baseUrl}/discover`);
  await page.getByLabel('Search playlists across all categories').fill('Campus shared mix');
  const card = page.locator('article.playlist-card').filter({ has: page.getByRole('heading', { name: 'Campus shared mix', exact: true }) });
  await card.getByRole('link', { name: 'Other curator', exact: true }).click();
  await expect(page).toHaveURL(`${baseUrl}/profiles/${library.otherUsername}`);
  await expect(page.getByRole('heading', { name: 'Other curator', exact: true })).toBeVisible();
  await expect(page.getByText('Music for the ride to campus.', { exact: true })).toBeVisible();
  await expect(page.locator('article.playlist-card')).toHaveCount(1);
  await expect(page.getByText('Hidden mix', { exact: true })).toHaveCount(0);
  await openAppPage(page, `${baseUrl}/playlist-details?playlist=${library.otherId}`);
  await expect(page.getByRole('heading', { name: 'No songs in this playlist yet', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Other curator', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Other curator', exact: true })).toBeVisible();
  await openAppPage(page, `${baseUrl}/profiles/missing-${library.username}`);
  await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
});
