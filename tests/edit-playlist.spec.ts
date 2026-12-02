import { PlaylistFormPage } from './pages/app-pages';
import { openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';
const spotify = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';

test('owner edits tracks, preserves optional metadata and duration on reset/save, and reloads persisted order', async ({ page, library }) => {
  await library.db.song.updateMany({ where: { playlistId: library.ownId }, data: { link: spotify } });
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${library.ownId}`);
  await expect(new PlaylistFormPage(page, '').name).toHaveValue('My test mix');
  const tracks = new PlaylistFormPage(page, '').tracks;
  await tracks.first().getByText('Edit track 1', { exact: true }).click();
  await expect(page.getByLabel('Duration in seconds (optional) for track 1', { exact: true })).toHaveValue('120');
  await page.getByLabel('Duration in seconds (optional) for track 1', { exact: true }).fill('150');
  await new PlaylistFormPage(page, '').name.fill('Discarded changes');
  await new PlaylistFormPage(page, '').reset();
  await expect(new PlaylistFormPage(page, '').name).toHaveValue('My test mix');
  await expect(page.getByLabel('Duration in seconds (optional) for track 1', { exact: true })).toHaveValue('120');
  await new PlaylistFormPage(page, '').name.fill('Updated campus mix');
  await page.getByLabel('Song Name for track 1', { exact: true }).fill('Updated first song');
  await page.getByLabel('Duration in seconds (optional) for track 1', { exact: true }).fill('150');
  await page.getByRole('button', { name: 'Move down track 1', exact: true }).click();
  await new PlaylistFormPage(page, '').finish();
  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);
  const saved = await library.db.playlist.findUniqueOrThrow({ where: { id: library.ownId }, include: { songs: { orderBy: { order: 'asc' } } } });
  expect(saved.name).toBe('Updated campus mix');
  expect(saved.songs.map((s) => s.name)).toEqual(['Same title', 'Updated first song', 'Last song']);
  expect(saved.songs.map((s) => s.duration)).toEqual([60, 150, null]);
  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${library.ownId}`);
  await expect(new PlaylistFormPage(page, '').name).toHaveValue('Updated campus mix');
  await expect(tracks.getByRole('heading')).toHaveText(['1. Same title', '2. Updated first song', '3. Last song']);
});

test('missing IDs, unauthenticated reads and cross-account edits cannot modify another playlist', async ({ page, library }) => {
  expect((await page.request.get(`${baseUrl}/api/playlists/${library.ownId}`)).status()).toBe(401);
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/edit-playlist`);
  await expect(page.locator('main').getByRole('alert')).toContainText('select a valid playlist');
  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${library.otherId}`);
  await expect(page.locator('main').getByRole('alert')).toContainText('do not own it');
  const before = await library.db.playlist.findUniqueOrThrow({ where: { id: library.otherId } });
  const response = await page.request.put(`${baseUrl}/api/playlists/${library.otherId}`, { data: { name: 'Forged update', category: 'Chill', visibility: 'private', songs: [{ name: 'Track', artist: 'Artist', link: spotify }] } });
  expect(response.status()).toBe(404);
  expect(await library.db.playlist.findUniqueOrThrow({ where: { id: library.otherId } })).toEqual(before);
  expect((await page.request.put(`${baseUrl}/api/playlists/${library.ownId}`, { data: { name: 'Bad update', songs: [] } })).status()).toBe(400);
  expect((await library.db.playlist.findUniqueOrThrow({ where: { id: library.ownId } })).name).toBe('My test mix');
});
