import { PlaylistFormPage } from './pages/app-pages';
import { openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

const spotify = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';
test('Create validates Spotify links, saves ordered tracks and exposes the selected playlist in My Playlists', async ({ page, library }) => {
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/create-playlist`);
  const form = new PlaylistFormPage(page, '/create-playlist');
  await expect(form.name).toHaveAttribute('required', '');
  await expect(page.getByLabel('Category')).toHaveAttribute('required', '');
  await expect(page.getByLabel('Visibility')).toHaveAttribute('required', '');
  await expect(page.getByLabel('Song Name', { exact: true })).toHaveAttribute('required', '');
  await expect(page.getByLabel('Artist')).toHaveAttribute('required', '');
  await expect(page.getByLabel('Spotify track link')).toHaveAttribute('required', '');
  await form.name.fill('Created campus mix');
  await expect(form.category.locator('option')).toHaveText([
    'Studying', 'Commuting', 'Beach', 'Workout', 'Chill', 'Party', 'Throwbacks',
  ]);
  await form.category.selectOption('Commuting');
  await form.visibility.selectOption('private');
  const first = { name: 'First track', artist: 'First artist', link: spotify, duration: '185', year: '2024', genre: 'Indie' };
  await form.fillSong({ ...first, name: '' });
  await form.addSong();
  await expect(form.songError).toContainText('needs a title and artist');
  await form.fillSong({ ...first, artist: '' });
  await form.addSong();
  await expect(form.songError).toContainText('needs a title and artist');
  await form.fillSong({ ...first, link: 'https://youtube.com/watch?v=bad' });
  await form.addSong();
  await expect(form.songError).toContainText('valid Spotify track link');
  await form.fillSong(first);
  await expect(form.songError).toBeHidden();
  await form.addSong();
  for (const name of ['Second track', 'Third track']) {
    await form.fillSong({ name, artist: 'Another artist', link: spotify });
    await form.addSong();
  }
  await form.moveTrackUp(3);
  await expect(form.tracks.getByRole('heading')).toHaveText(['1. First track', '2. Third track', '3. Second track']);
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
  await form.tracks.first().dispatchEvent('dragstart', { dataTransfer });
  await form.tracks.last().dispatchEvent('dragover', { dataTransfer });
  await form.tracks.last().dispatchEvent('drop', { dataTransfer });
  await dataTransfer.dispose();
  await expect(form.tracks.getByRole('heading')).toHaveText(['1. Third track', '2. Second track', '3. First track']);
  await form.finish();
  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);
  const saved = await library.db.playlist.findFirstOrThrow({ where: { name: 'Created campus mix', owner: library.email }, include: { songs: { orderBy: { order: 'asc' } } } });
  expect(saved.numSongs).toBe(3);
  expect(saved.songs.map((s) => s.name)).toEqual(['Third track', 'Second track', 'First track']);
  expect(saved.songs.map((s) => s.duration)).toEqual([null, null, 185]);
  expect(saved.visibility).toBe('private');
  expect(saved.songs.map(({ year, genre }) => ({ year, genre }))).toEqual([
    { year: null, genre: null }, { year: null, genre: null }, { year: 2024, genre: 'Indie' },
  ]);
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

test('Create supports keyboard reordering and preserves song data after validation errors', async ({ page, library }) => {
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/create-playlist`);
  const form = new PlaylistFormPage(page, '/create-playlist');
  await form.name.fill('Keyboard test mix');
  // Missing required song fields should show an Add Song error.
  await form.fillSong({ name: '', artist: 'Test artist', link: spotify, });
  await form.addSong();
  await expect(form.songError).toBeVisible();

  // Correcting the fields should clear the error.
  await form.fillSong({ name: 'First keyboard song', artist: 'Test artist', link: spotify, });

  await expect(form.songError).toBeHidden();
  await form.addSong();
  await form.fillSong({ name: 'Second keyboard song', artist: 'Test artist', link: spotify, });
  await form.addSong();

  const moveUp = page.getByRole('button', { name: 'Move up track 2' });
  await moveUp.focus();
  await expect(moveUp).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(form.tracks.getByRole('heading')).toHaveText([ '1. Second keyboard song', '2. First keyboard song', ]);
  await form.finish();
  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);
  const saved = await library.db.playlist.findFirstOrThrow({ where: { name: 'Keyboard test mix', owner: library.email }, include: { songs: { orderBy: { order: 'asc' } } }, });
  expect(saved.songs.map((s) => s.name)).toEqual([ 'Second keyboard song', 'First keyboard song', ]);
});

for (const width of [1280, 375]) {
  test(`Create playlist is usable at ${width}px width`, async ({ page, library }) => {
    await page.setViewportSize({ width, height: 900 });
    await login(page, library.email);
    await openAppPage(page, `${baseUrl}/create-playlist`);

    await expect(page.getByRole('heading', { name: 'Create a new playlist' })).toBeVisible();
    await expect(page.getByLabel('Name', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Song Name', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add song to list' })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate( () => document.documentElement.scrollWidth > window.innerWidth );
  expect(hasHorizontalOverflow).toBe(false); });
}
