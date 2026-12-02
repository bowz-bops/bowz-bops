import { PlaylistFormPage } from './pages/app-pages';
import { openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

const spotify = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';
test('Create validates Spotify links, saves ordered tracks and exposes the selected playlist in My Playlists', async ({ page, library }) => {
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/create-playlist`);
  await new PlaylistFormPage(page, '').name.fill('Created campus mix');
  await page.getByLabel('Category', { exact: true }).selectOption('Commuting');
  await page.getByLabel('Song Name', { exact: true }).fill('First track');
  await page.getByLabel('Artist', { exact: true }).fill('First artist');
  await page.getByLabel('Spotify track link', { exact: true }).fill('https://youtube.com/watch?v=bad');
  await page.getByRole('button', { name: 'Add song to list', exact: true }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText('valid Spotify track link');
  await page.getByLabel('Spotify track link', { exact: true }).fill(spotify);
  await page.getByLabel('Duration in seconds (optional)', { exact: true }).fill('185');
  await page.getByRole('button', { name: 'Add song to list', exact: true }).click();
  for (const title of ['Second track', 'Third track']) {
    await page.getByLabel('Song Name', { exact: true }).fill(title);
    await page.getByLabel('Artist', { exact: true }).fill('Another artist');
    await page.getByLabel('Spotify track link', { exact: true }).fill(spotify);
    await page.getByRole('button', { name: 'Add song to list', exact: true }).click();
  }
  const tracks = new PlaylistFormPage(page, '').tracks;
  await page.getByRole('button', { name: 'Move up track 3', exact: true }).click();
  await expect(tracks.getByRole('heading')).toHaveText(['1. First track', '2. Third track', '3. Second track']);
  await tracks.first().dragTo(tracks.last());
  await expect(tracks.getByRole('heading')).toHaveText(['1. Third track', '2. Second track', '3. First track']);
  await new PlaylistFormPage(page, '').finish();
  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);
  const saved = await library.db.playlist.findFirstOrThrow({ where: { name: 'Created campus mix', owner: library.email }, include: { songs: { orderBy: { order: 'asc' } } } });
  expect(saved.numSongs).toBe(3);
  expect(saved.songs.map((s) => s.name)).toEqual(['Third track', 'Second track', 'First track']);
  expect(saved.songs.map((s) => s.duration)).toEqual([null, null, 185]);
  expect(saved.songs.every((s) => s.year === null && s.genre === null)).toBe(true);
  await expect(page.getByRole('dialog')).toContainText('Created campus mix');
  await openAppPage(page, `${baseUrl}/playlist-details?playlist=${saved.id}`);
  await expect(page.locator('.chart-table tbody tr .table-playlist strong')).toHaveText(['Third track', 'Second track', 'First track']);
});

test('playlist APIs reject unauthenticated, malformed and invalid writes and derive ownership from the session', async ({ page, library, browser }) => {
  const valid = { name: 'API mix', category: 'Throwbacks', visibility: 'private', owner: library.otherEmail, likes: 99999,
    songs: [{ name: 'Real song', artist: 'Artist', link: spotify, duration: 90, year: null, genre: null }] };
  expect((await page.request.post(`${baseUrl}/api/playlists`, { data: valid })).status()).toBe(401);
  await login(page, library.email);
  for (const data of [{ ...valid, songs: [null] }, { ...valid, songs: [{ ...valid.songs[0], link: 'javascript:alert(1)' }] }, { ...valid, category: 'Unknown' }, { ...valid, songs: [{ ...valid.songs[0], duration: -1 }] }, { ...valid, songs: [] }]) {
    expect((await page.request.post(`${baseUrl}/api/playlists`, { data })).status()).toBe(400);
  }
  expect((await page.request.post(`${baseUrl}/api/playlists`, { data: '{', headers: { 'Content-Type': 'application/json' } })).status()).toBe(400);
  expect(await library.db.playlist.count({ where: { owner: library.email, name: valid.name } })).toBe(0);
  const response = await page.request.post(`${baseUrl}/api/playlists`, { data: valid });
  expect(response.status()).toBe(201);
  const { playlistId } = await response.json();
  const record = await library.db.playlist.findUniqueOrThrow({ where: { id: playlistId } });
  expect(record.owner).toBe(library.email); expect(record.likes).toBe(0);
  await openAppPage(page, `${baseUrl}/playlist-details?playlist=${playlistId}`);
  await expect(page.getByRole('heading', { name: 'API mix', exact: true })).toBeVisible();
  // A separate browser context cannot inherit a refreshed auth cookie from the owner page.
  const guest = await browser.newContext();
  try {
    const guestPage = await guest.newPage();
    await openAppPage(guestPage, `${baseUrl}/playlist-details?playlist=${playlistId}`);
    await expect(guestPage.getByRole('heading', { name: 'Playlist unavailable', exact: true })).toBeVisible();
  } finally { await guest.close(); }
});
