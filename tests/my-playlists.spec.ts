import sharp from 'sharp';
import { LibraryPage } from './pages/app-pages';
import { openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

test('created and edited playlists reach discovery and another student can save and unsave them', async ({ page, browser, library }) => {
  await login(page, library.email);
  await page.getByRole('link', { name: 'Create Playlist', exact: true }).last().click();
  await page.getByLabel('Name', { exact: true }).fill(`Campus integration ${library.username}`);
  await page.getByLabel('Category', { exact: true }).selectOption('Commuting');
  await page.getByLabel('Song Name', { exact: true }).fill('Campus song');
  await page.getByLabel('Artist', { exact: true }).fill('Campus artist');
  await page.getByLabel('Spotify track link', { exact: true }).fill('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  await page.getByRole('button', { name: 'Add song to list', exact: true }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(new LibraryPage(page).dialog).toContainText('Campus song');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  const mine = page.getByRole('region', { name: 'My Playlists' });
  const card = mine.locator('article').filter({ hasText: `Campus integration ${library.username}` });
  await card.getByRole('button', { name: 'Edit', exact: true }).click();
  const title = `Edited campus ${library.username}`;
  await page.getByLabel('Name', { exact: true }).fill(title);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(new LibraryPage(page).dialog).toContainText(title);
  const otherContext = await browser.newContext();
  try {
    const other = await otherContext.newPage();
    await login(other, library.otherEmail);
    await openAppPage(other, `${baseUrl}/discover`);
    await other.getByLabel('Search playlists across all categories', { exact: true }).fill(title);
    const discovered = other.locator('article.playlist-card').filter({ hasText: title });
    await expect(discovered).toHaveCount(1);
    await discovered.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(discovered.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await openAppPage(other, `${baseUrl}/my-playlists`);
    const saved = other.getByRole('region', { name: 'Saved Playlists' });
    await expect(saved.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await saved.getByRole('button', { name: `Preview ${title}`, exact: true }).click();
    const savedDialog = new LibraryPage(other).dialog;
    await expect(savedDialog.locator('.library-track-list li')).toHaveText(/Campus song/);
    const { id: playlistId } = await library.db.playlist.findFirstOrThrow({ where: { name: title, owner: library.email } });
    await savedDialog.getByRole('link', { name: 'View playlist details' }).click();
    await expect(other).toHaveURL(`${baseUrl}/playlist-details?playlist=${playlistId}`);
    await expect(other.getByRole('button', { name: 'Like playlist' })).toBeVisible();
    await openAppPage(other, `${baseUrl}/my-playlists`);
    await saved.locator('article').filter({ hasText: title }).getByRole('link', { name: 'View', exact: true }).click();
    await expect(other).toHaveURL(`${baseUrl}/playlist-details?playlist=${playlistId}`);
    await openAppPage(other, `${baseUrl}/my-playlists`);
    await other.reload();
    await saved.getByRole('button', { name: `Remove ${title} from saved playlists`, exact: true }).click();
    await expect(saved.getByRole('heading', { name: title, exact: true })).toHaveCount(0);
    await other.reload();
    await expect(saved.getByRole('heading', { name: title, exact: true })).toHaveCount(0);
    await openAppPage(other, `${baseUrl}/discover`);
    await other.getByLabel('Search playlists across all categories', { exact: true }).fill(title);
    await expect(other.locator('article.playlist-card').filter({ hasText: title }).getByRole('button', { name: 'Save', exact: true })).toHaveAttribute('aria-pressed', 'false');
  } finally { await otherContext.close(); }
});

test('library is owned by the session, searchable, sorted and linked to the selected edit ID', async ({ page, library: data }) => {
  await data.db.playlist.create({ data: { name: 'Alphabet mix', category: 'Chill', owner: data.email, numSongs: 0 } });
  await data.db.playlist.update({ where: { id: data.ownId }, data: { likes: 5 } });
  await login(page, data.email);
  const mine = page.getByRole('region', { name: 'My Playlists' });
  await expect(mine.getByRole('heading', { name: 'My test mix' })).toBeVisible();
  await expect(mine.getByText('Campus shared mix', { exact: true })).toHaveCount(0);
  await page.getByLabel('Search your playlists').fill('nonsense');
  await expect(page.getByText('No playlists found')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.getByLabel('Sort your playlists').selectOption('name');
  await expect(mine.locator('.playlist-card h3')).toHaveText(['Alphabet mix', 'My test mix']);
  await page.getByLabel('Sort your playlists').selectOption('likes');
  await expect(mine.locator('.playlist-card h3')).toHaveText(['My test mix', 'Alphabet mix']);
  await page.getByLabel('Search your playlists').fill('throwbacks');
  await expect(mine.locator('.playlist-card h3')).toHaveText(['My test mix']);
  await mine.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page).toHaveURL((url) =>
    url.origin === new URL(baseUrl).origin &&
    url.pathname === '/edit-playlist' &&
    url.searchParams.get('playlist') === String(data.ownId));
});

test('save, unsave, undo, refresh and another account remain independent', async ({ page, browser, library }) => {
  await login(page, library.email);
  const saved = page.getByRole('region', { name: 'Saved Playlists' });
  await saved.getByRole('button', { name: 'Remove Campus shared mix from saved playlists' }).click();
  await expect(saved.getByRole('heading', { name: 'Campus shared mix' })).toHaveCount(0);
  await page.reload();
  await expect(saved.getByText('A little room for discovery')).toBeVisible();
  await openAppPage(page, `${baseUrl}/my-playlists?playlist=${library.otherId}`);
  await new LibraryPage(page).dialog.getByRole('button', { name: 'Save playlist', exact: true }).click();
  await expect(new LibraryPage(page).dialog.getByRole('button', { name: 'Unsave playlist' })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(saved.getByRole('heading', { name: 'Campus shared mix' })).toBeVisible();
  await saved.getByRole('button', { name: 'Remove Campus shared mix from saved playlists' }).click();
  await saved.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(saved.getByRole('heading', { name: 'Campus shared mix' })).toBeVisible();
  for (let i = 0; i < 2; i++) expect((await page.request.put(`${baseUrl}/api/library/saved`, { data: { playlistId: String(library.otherId) } })).ok()).toBeTruthy();
  const persisted = await page.request.get(`${baseUrl}/api/library`);
  expect((await persisted.json()).saved.filter((p: { id: string }) => p.id === String(library.otherId))).toHaveLength(1);
  const freshContext = await browser.newContext();
  try {
    const fresh = await freshContext.newPage(); await login(fresh, library.email);
    await expect(fresh.getByRole('region', { name: 'Saved Playlists' }).getByRole('heading', { name: 'Campus shared mix' })).toBeVisible();
  } finally { await freshContext.close(); }
  const otherContext = await browser.newContext();
  try {
    const other = await otherContext.newPage(); await login(other, library.otherEmail);
    await expect(other.getByRole('region', { name: 'My Playlists' }).getByText('My test mix', { exact: true })).toHaveCount(0);
    await expect(other.getByRole('region', { name: 'Saved Playlists' }).getByText('Campus shared mix', { exact: true })).toHaveCount(0);
  } finally { await otherContext.close(); }
});

test('shuffle preserves duplicate-titled tracks and database order; empty and one-song lists work', async ({ page, library }) => {
  await login(page, library.email);
  await page.getByRole('region', { name: 'My Playlists' }).getByRole('button', { name: 'View', exact: true }).click();
  const dialog = new LibraryPage(page).dialog;
  const tracks = dialog.locator('[data-track-id]');
  const original = await tracks.evaluateAll((items) => items.map((el) => el.getAttribute('data-track-id')));
  expect(original).toHaveLength(3);
  await dialog.getByRole('button', { name: 'Shuffle song order' }).click();
  const shuffled = await tracks.evaluateAll((items) => items.map((el) => el.getAttribute('data-track-id')));
  expect([...shuffled].sort()).toEqual([...original].sort());
  await expect(dialog.getByText('Same title', { exact: true })).toHaveCount(2);
  await expect(dialog.locator('a[href^="javascript:"]')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Original order' }).click();
  expect(await tracks.evaluateAll((items) => items.map((el) => el.getAttribute('data-track-id')))).toEqual(original);
  const persisted = await library.db.song.findMany({ where: { playlistId: library.ownId }, orderBy: [{ order: 'asc' }, { songId: 'asc' }] });
  expect(persisted.map((song) => String(song.songId))).toEqual(original);
  await openAppPage(page, `${baseUrl}/my-playlists?playlist=${library.otherId}`);
  await expect(dialog.getByText('This playlist has no songs yet.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Shuffle song order' })).toBeDisabled();
  await library.db.song.create({ data: { playlistId: library.otherId, name: 'Only song', artist: 'Solo', link: 'https://open.spotify.com/track/solo', duration: 30 } });
  await page.reload();
  await expect(dialog.getByText('Only song', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Shuffle song order' })).toBeDisabled();
});

test('private playlists and unauthenticated writes are blocked', async ({ page, request, library }) => {
  expect((await request.get(`${baseUrl}/api/library`)).status()).toBe(401);
  expect((await request.put(`${baseUrl}/api/library/saved`, { data: { playlistId: String(library.otherId) } })).status()).toBe(401);
  expect((await request.put(`${baseUrl}/api/library/profile`, { data: { name: 'No', username: 'no' } })).status()).toBe(401);
  await login(page, library.email);
  expect((await page.request.put(`${baseUrl}/api/library/saved`, { data: { playlistId: String(library.privateId) } })).status()).toBe(404);
  const privateResponse = await page.request.get(`${baseUrl}/api/library?playlist=${library.privateId}`);
  expect((await privateResponse.json()).selected).toBeNull();
});

test('uploads a large cover, reports invalid files, and keeps the cover after reload', async ({ page, library }) => {
  const title = `Large cover ${library.username}`;
  const png = await sharp({
    create: { width: 720, height: 720, channels: 3, background: '#29765d' },
  }).png({ compressionLevel: 0 }).toBuffer();
  expect(png.byteLength).toBeGreaterThan(1024 * 1024);

  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/create-playlist`);
  await page.getByLabel('Name', { exact: true }).fill(title);
  await page.getByLabel('Song Name', { exact: true }).fill('Campus song');
  await page.getByLabel('Artist', { exact: true }).fill('Campus artist');
  await page.getByLabel('Spotify track link', { exact: true }).fill('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  await page.getByRole('button', { name: 'Add song to list', exact: true }).click();

  const input = page.getByLabel('Choose playlist cover image');
  await input.setInputFiles({ name: 'invalid.txt', mimeType: 'text/plain', buffer: Buffer.from('invalid') });
  await expect(input).toHaveAccessibleDescription('Please choose a JPEG, PNG, or WebP image.');
  await expect(page.locator('#playlist-cover-upload-error')).toHaveText('Please choose a JPEG, PNG, or WebP image.');
  await input.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByRole('img', { name: `${title} cover`, exact: true })).toBeVisible();
  await expect(page.locator('main form').getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(new LibraryPage(page).dialog).toContainText(title);
  await page.reload();

  const playlist = await library.db.playlist.findFirstOrThrow({
    where: { owner: library.email, name: title },
  });
  expect(playlist.coverImage).toMatch(/^data:image\/webp;base64,/);
  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${playlist.id}`);
  await expect(page.getByRole('img', { name: `${title} cover`, exact: true })).toHaveAttribute('src', playlist.coverImage!);
});

test('mobile JPEG uploads and Spotify controls work in the playlist flow', async ({ page, library }) => {
  const spotify = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';
  const jpeg = await sharp({ create: { width: 3200, height: 2200, channels: 3, background: '#356856' } }).jpeg().toBuffer();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const create = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => blob instanceof Blob && blob.type === 'image/jpeg'
      ? 'blob:unavailable-mobile-upload' : create(blob);
  });
  await page.route('**/api/spotify/track?*', (route) => route.fulfill({ json: { name: 'Never Gonna Give You Up', artist: 'Rick Astley' } }));
  // The assertions cover our embed URL and layout without depending on Spotify playback.
  await page.route('https://open.spotify.com/embed/**', (route) => route.fulfill({ body: '' }));

  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/edit-profile`);
  const profile = page.getByRole('form', { name: 'Edit profile' });
  await profile.getByLabel('Profile picture').setInputFiles({ name: 'phone.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await expect(profile.getByRole('img', { name: 'Profile picture preview' })).toBeVisible();
  await profile.getByRole('button', { name: 'Add a meaningful song' }).click();
  await expect(profile.getByText('Spotify track link 1 *', { exact: true })).toBeVisible();
  await profile.getByRole('button', { name: 'Remove life song 1' }).click();
  await profile.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page).toHaveURL(/\/my-playlists$/);

  await openAppPage(page, `${baseUrl}/create-playlist`);
  await page.getByLabel('Name', { exact: true }).fill('Phone mix');
  await page.getByLabel('Choose playlist cover image').setInputFiles({ name: 'phone.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await expect(page.getByRole('img', { name: 'Phone mix cover' })).toBeVisible();
  await page.getByLabel('Spotify track link', { exact: true }).fill(spotify);
  await page.getByRole('button', { name: 'Fill from Spotify' }).click();
  await expect(page.getByLabel('Song Name', { exact: true })).toHaveValue('Never Gonna Give You Up');
  await expect(page.getByLabel('Artist', { exact: true })).toHaveValue('Rick Astley');
  await page.getByRole('button', { name: 'Add song to list' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  const dialog = new LibraryPage(page).dialog;
  await dialog.getByRole('button', { name: 'Preview Never Gonna Give You Up on Spotify' }).click();
  await expect(dialog.locator('iframe')).toHaveAttribute('src', spotify.replace('/track/', '/embed/track/'));
  expect(await dialog.locator('.library-track-row').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
