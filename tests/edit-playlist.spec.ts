import { PlaylistFormPage } from './pages/app-pages';
import { openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';
const spotify = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';

test('owner edits tracks, preserves optional metadata and duration on reset/save, and reloads persisted order', async ({ page, library }) => {
  await library.db.song.updateMany({ where: { playlistId: library.ownId }, data: { link: spotify } });
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${library.ownId}`);
  const form = new PlaylistFormPage(page, '/edit-playlist');
  await expect(form.name).toHaveValue('My test mix');
  await form.editTrack(1);
  await expect(form.songField('Duration in seconds (optional)', 1)).toHaveValue('120');
  await form.songField('Duration in seconds (optional)', 1).fill('150');
  await form.name.fill('Discarded changes');
  await form.reset();
  await expect(form.name).toHaveValue('My test mix');
  await expect(form.songField('Duration in seconds (optional)', 1)).toHaveValue('120');
  await form.name.fill('Updated campus mix');
  await form.songField('Song Name', 1).fill('Updated first song');
  await form.songField('Duration in seconds (optional)', 1).fill('150');
  await form.moveTrackDown(1);
  await form.finish();
  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);
  const saved = await library.db.playlist.findUniqueOrThrow({ where: { id: library.ownId }, include: { songs: { orderBy: { order: 'asc' } } } });
  expect(saved.name).toBe('Updated campus mix');
  expect(saved.songs.map((s) => s.name)).toEqual(['Same title', 'Updated first song', 'Last song']);
  expect(saved.songs.map((s) => s.duration)).toEqual([60, 150, null]);
  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${library.ownId}`);
  await expect(form.name).toHaveValue('Updated campus mix');
  await expect(form.tracks.getByRole('heading')).toHaveText(['1. Same title', '2. Updated first song', '3. Last song']);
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
