import { PlaylistFormPage, openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

const spotify = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';

test('owner edits tracks, resets changes, and reloads persisted values', async ({
  page,
  library,
}) => {
  // The fixture songs need valid Spotify links for editing.
  await library.db.song.updateMany({
    where: { playlistId: library.ownId },
    data: { link: spotify },
  });

  await login(page, library.email);

  await openAppPage(
    page,
    `${baseUrl}/edit-playlist?playlist=${library.ownId}`,
  );

  const editor = new PlaylistFormPage(page, '');

  await expect(editor.name).toHaveValue('My test mix');

  const tracks = editor.tracks;

  // Open the first track's editing fields.
  await tracks.first().getByText('Edit track 1', { exact: true }).click();

  await expect(
    editor.songField('Duration in seconds (optional)', 1),
  ).toHaveValue('120');

  // Make temporary changes.
  await editor.songField(
    'Duration in seconds (optional)',
    1,
  ).fill('150');

  await editor.name.fill('Discarded changes');

  // Reset should restore the original values.
  await editor.reset();

  await expect(editor.name).toHaveValue('My test mix');

  await expect(
    editor.songField('Duration in seconds (optional)', 1),
  ).toHaveValue('120');

  // Make the actual changes.
  await editor.name.fill('Updated campus mix');

  await editor.songField('Song Name', 1).fill('Updated first song');

  await editor.songField(
    'Duration in seconds (optional)',
    1,
  ).fill('150');

  // Reorder using the keyboard-accessible button.
  const moveDown = page.getByRole('button', {
    name: 'Move down track 1',
    exact: true,
  });

  await moveDown.focus();
  await moveDown.press('Enter');

  await expect(tracks.getByRole('heading')).toHaveText([
    '1. Same title',
    '2. Updated first song',
    '3. Last song',
  ]);

  await editor.finish();

  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);

  // Verify the saved database values.
  const saved = await library.db.playlist.findUniqueOrThrow({
    where: { id: library.ownId },
    include: {
      songs: {
        orderBy: { order: 'asc' },
      },
    },
  });

  expect(saved.name).toBe('Updated campus mix');

  expect(saved.songs.map((song) => song.name)).toEqual([
    'Same title',
    'Updated first song',
    'Last song',
  ]);

  expect(saved.songs.map((song) => song.duration)).toEqual([
    60,
    150,
    null,
  ]);

  // Reload the edit page and verify persistence through the UI.
  await openAppPage(
    page,
    `${baseUrl}/edit-playlist?playlist=${library.ownId}`,
  );

  await page.reload();

  const reloadedEditor = new PlaylistFormPage(page, '');

  await expect(reloadedEditor.name).toHaveValue('Updated campus mix');

  await expect(reloadedEditor.tracks.getByRole('heading')).toHaveText([
    '1. Same title',
    '2. Updated first song',
    '3. Last song',
  ]);

  await expect(
    reloadedEditor.songField(
      'Duration in seconds (optional)',
      1,
    ),
  ).toHaveValue('60');

  await expect(
    reloadedEditor.songField(
      'Duration in seconds (optional)',
      2,
    ),
  ).toHaveValue('150');
});

test('missing IDs, unauthenticated reads and cross-account edits cannot modify another playlist', async ({
  page,
  library,
}) => {
  expect(
    (
      await page.request.get(
        `${baseUrl}/api/playlists/${library.ownId}`,
      )
    ).status(),
  ).toBe(401);

  await login(page, library.email);

  await openAppPage(page, `${baseUrl}/edit-playlist`);

  await expect(
    page.locator('main').getByRole('alert'),
  ).toContainText('select a valid playlist');

  await openAppPage(
    page,
    `${baseUrl}/edit-playlist?playlist=${library.otherId}`,
  );

  await expect(
    page.locator('main').getByRole('alert'),
  ).toContainText('do not own it');

  const before = await library.db.playlist.findUniqueOrThrow({
    where: { id: library.otherId },
  });

  const response = await page.request.put(
    `${baseUrl}/api/playlists/${library.otherId}`,
    {
      data: {
        name: 'Forged update',
        category: 'Chill',
        visibility: 'private',
        songs: [
          {
            name: 'Track',
            artist: 'Artist',
            link: spotify,
          },
        ],
      },
    },
  );

  expect(response.status()).toBe(404);

  expect(
    await library.db.playlist.findUniqueOrThrow({
      where: { id: library.otherId },
    }),
  ).toEqual(before);

  expect(
    (
      await page.request.put(
        `${baseUrl}/api/playlists/${library.ownId}`,
        {
          data: {
            name: 'Bad update',
            songs: [],
          },
        },
      )
    ).status(),
  ).toBe(400);

  expect(
    (
      await library.db.playlist.findUniqueOrThrow({
        where: { id: library.ownId },
      })
    ).name,
  ).toBe('My test mix');
});