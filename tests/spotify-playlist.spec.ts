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
