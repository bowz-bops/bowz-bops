import { spotifyPlaylistTracks, spotifyWebPlaylistTracks } from '../src/lib/spotify-playlist-tracks';
import { PlaylistFormPage, openAppPage } from './pages/app-pages';
import { baseUrl, expect, login, test } from './library-fixtures';

const playlistId = '37i9dQZF1DX4WYpdgoIcn6';
const spotify = `https://open.spotify.com/playlist/${playlistId}`;
const embed = `https://open.spotify.com/embed/playlist/${playlistId}`;

test('share a Spotify playlist without entering tracks and edit its description', async ({ page, library }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.route('https://open.spotify.com/embed/**', (route) => route.fulfill({
    contentType: 'text/html',
    body: '<p>Spotify player test fixture</p>',
  }));
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/create-playlist`);
  const form = new PlaylistFormPage(page, '/create-playlist');
  const title = 'Spotify-linked campus mix';
  const description = 'A playlist for the walk across campus.';
  const player = page.getByTitle(`Spotify playlist for ${title}`);
  async function checkPlayerFit() {
    await expect(player).toHaveAttribute('src', embed);
    await expect.poll(async () => {
      const box = await player.boundingBox();
      return !!box && box.width >= 280 && box.x >= 0 && box.x + box.width <= 321;
    }).toBe(true);
  }
  const linkField = form.spotifyPlaylistLink;
  const descriptionField = form.description;
  await form.name.fill(title);
  await form.finish();
  await expect(form.error).toContainText('Add at least one song or paste a Spotify playlist link');
  await linkField.fill('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  await form.finish();
  await expect(form.error).toContainText('Enter a valid Spotify playlist link');
  await linkField.fill(`${spotify}?si=shared`);
  await descriptionField.fill(description);
  await form.finish();
  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(description)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save playlist', exact: true })).toHaveCount(0);
  await checkPlayerFit();

  const saved = await library.db.playlist.findFirstOrThrow({
    where: { owner: library.email, name: title },
    include: { songs: true },
  });
  expect(saved).toMatchObject({ spotifyUrl: spotify, description, numSongs: 0, songs: [] });

  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${saved.id}`);
  await expect(linkField).toHaveValue(spotify);
  await expect(descriptionField).toHaveValue(description);
  await descriptionField.fill('Updated campus walk mix.');
  await new PlaylistFormPage(page, '/edit-playlist').finish();
  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);

  // Rank the new public playlist in the initial category results despite seeded playlists.
  await library.db.playlist.update({ where: { id: saved.id }, data: { likes: 1000000 } });
  await openAppPage(page, `${baseUrl}/discover`);
  await page.getByRole('button', { name: `View ${title} playlist` }).click();
  await checkPlayerFit();
  await dialog.getByRole('link', { name: 'View playlist details' }).click();
  await expect(page).toHaveURL(`${baseUrl}/playlist-details?playlist=${saved.id}`);
  await expect(page.getByText('Updated campus walk mix.')).toBeVisible();
  await checkPlayerFit();
  await expect(page.getByRole('link', { name: 'Open in Spotify' })).toHaveAttribute('href', spotify);
  await expect(page.getByRole('heading', { name: 'All Songs' })).toHaveCount(0);
});

test('import Spotify tracks into the same saved order as manually added songs', async ({ page, library }) => {
  const sourceTracks = [
    { uri: 'spotify:track:4uLU6hMCjMI75M1A2tKUQC', title: 'Imported first', subtitle: 'First artist', duration: 180000 },
    { uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7P', title: 'Imported second', subtitle: 'Second artist', duration: 200000 },
  ];
  const html = `<script id="__NEXT_DATA__">${JSON.stringify({
    props: { pageProps: { state: { data: { entity: { uri: `spotify:playlist:${playlistId}`, trackList: sourceTracks } } } } },
  })}</script>`;
  const tracks = spotifyPlaylistTracks(html, playlistId);
  expect(tracks.map(({ name, artist, duration }) => ({ name, artist, duration }))).toEqual([
    { name: 'Imported first', artist: 'First artist', duration: '180' },
    { name: 'Imported second', artist: 'Second artist', duration: '200' },
  ]);

  await page.route('**/api/spotify/playlist?**', (route) => route.fulfill({ json: { tracks } }));
  await page.route('https://open.spotify.com/embed/**', (route) => route.fulfill({ body: 'Spotify player fixture' }));
  await login(page, library.email);
  const form = new PlaylistFormPage(page, '/create-playlist');
  await form.open();
  const title = 'A combined campus mix';
  await form.name.fill(title);
  await form.description.fill('An imported mix with a bonus song.');
  await form.fillSong({ name: 'Bonus song', artist: 'Manual artist', link: 'https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b' });
  await form.addSong();
  await form.spotifyPlaylistLink.fill(spotify);
  const importButton = page.getByRole('button', { name: 'Import Spotify tracks' });
  await importButton.click();
  await expect(form.tracks.getByRole('heading')).toHaveText(['1. Imported first', '2. Imported second', '3. Bonus song']);
  await importButton.click();
  await expect(page.getByText('These Spotify tracks are already in your list.')).toBeVisible();
  await form.moveTrackUp(3);
  await form.finish();
  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('An imported mix with a bonus song.')).toBeVisible();
  await expect(dialog.getByTitle(`Spotify playlist for ${title}`)).toHaveCount(0);
  await expect(dialog.getByRole('listitem').locator('strong')).toHaveText(['Imported first', 'Bonus song', 'Imported second']);
  await dialog.getByRole('button', { name: 'Preview Bonus song on Spotify' }).click();
  await expect(dialog.getByTitle('Spotify preview for Bonus song')).toBeVisible();

  const saved = await library.db.playlist.findFirstOrThrow({
    where: { name: title, owner: library.email },
    include: { songs: { orderBy: { order: 'asc' } } },
  });
  expect(saved.songs.map(({ name }) => name)).toEqual(['Imported first', 'Bonus song', 'Imported second']);
  await openAppPage(page, `${baseUrl}/edit-playlist?playlist=${saved.id}`);
  await expect(new PlaylistFormPage(page, '/edit-playlist').tracks.getByRole('heading')).toHaveText([
    '1. Imported first', '2. Bonus song', '3. Imported second',
  ]);
  await library.db.playlist.update({ where: { id: saved.id }, data: { likes: 1000000 } });
  await openAppPage(page, `${baseUrl}/discover`);
  await page.getByRole('button', { name: `View ${title} playlist` }).click();
  await expect(dialog.getByTitle(`Spotify playlist for ${title}`)).toHaveCount(0);
  await expect(dialog.getByRole('listitem').locator('strong')).toHaveText(['Imported first', 'Bonus song', 'Imported second']);
  await expect(dialog.getByRole('link', { name: 'View playlist details' })).toBeVisible();

  await openAppPage(page, `${baseUrl}/playlist-details?playlist=${saved.id}`);
  await expect(page.getByTitle(`Spotify playlist for ${title}`)).toHaveCount(0);
  const tracklist = page.getByRole('region', { name: /All Songs/ });
  await expect(tracklist.locator('tbody .table-playlist strong')).toHaveText(['Imported first', 'Bonus song', 'Imported second']);

});

test('Spotify Web API imports past the first 100 entries up to the Bowz Bops limit', async () => {
  const offsets: number[] = [];
  const stub: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.hostname === 'accounts.spotify.com') return Response.json({ access_token: 'fixture-token' });
    const offset = Number(url.searchParams.get('offset'));
    offsets.push(offset);
    const items = Array.from({ length: 100 }, (_, index) => {
      const number = offset + index + 1;
      return { item: {
        uri: `spotify:track:${String(number).padStart(22, '0')}`,
        name: `Track ${number}`, artists: [{ name: 'Fixture artist' }], duration_ms: 120000,
      } };
    });
    return Response.json({ items, next: 'next page' });
  };
  const tracks = await spotifyWebPlaylistTracks(playlistId, 'fixture-id', 'fixture-secret', stub);
  expect(offsets).toEqual([0, 100]);
  expect(tracks).toHaveLength(200);
  expect(tracks.slice(99, 102).map(({ name }) => name)).toEqual(['Track 100', 'Track 101', 'Track 102']);
  expect(tracks.at(-1)?.name).toBe('Track 200');
});
