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
  page.once('dialog', (dialog) => dialog.dismiss());
  await form.reset();
  await expect(form.name).toHaveValue('Discarded changes');
  page.once('dialog', (dialog) => dialog.accept());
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

test('Edit preserves all changes when saving fails', async ({ page, library }) => {
  await library.db.song.updateMany({ where: { playlistId: library.ownId }, data: { link: spotify } });
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${library.ownId}`);
  const form = new PlaylistFormPage(page, '/edit-playlist');

  await form.name.fill('Changes should be preserved');
  await form.editTrack(1);
  await form.songField('Song Name', 1).fill('Edited song title');
  await form.songField('Duration in seconds (optional)', 1).fill('180');

  await page.route(`**/api/playlists/${library.ownId}`, async (route) => {
    if (route.request().method() === 'PUT') { await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Test save failure.' }), });
  } else { await route.continue(); }  });

  await form.finish();
  await expect(form.error).toContainText('Test save failure.');

  await expect(form.name).toHaveValue('Changes should be preserved');
  await expect(form.songField('Song Name', 1)).toHaveValue('Edited song title');
  await expect(form.songField('Duration in seconds (optional)', 1)).toHaveValue('180');

  const saved = await library.db.playlist.findUniqueOrThrow({ where: { id: library.ownId }, include: { songs: { orderBy: { order: 'asc' } } }, });
  expect(saved.name).toBe('My test mix');
  expect(saved.songs[0].name).toBe('Same title');
  expect(saved.songs[0].duration).toBe(120);
});

for (const width of [1280, 375]) {
  test(`Edit playlist is usable at ${width}px width`, async ({ page, library }) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page, library.email);
    await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${library.ownId}`);

    await expect(page.getByRole('heading', { name: 'Edit playlist' })).toBeVisible();
    await expect(page.getByLabel('Name', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Song Name', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate( () => document.documentElement.scrollWidth > window.innerWidth );
    expect(hasHorizontalOverflow).toBe(false);
  });
}
