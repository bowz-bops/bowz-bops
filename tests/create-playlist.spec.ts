import { PlaylistFormPage, openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

const spotify = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';

test('owner creates a playlist, reloads it, edits it, and verifies persisted values', async ({
  page,
  library,
}) => {
  await login(page, library.email);

  // CREATE PLAYLIST
  await openAppPage(page, `${baseUrl}/create-playlist`);

  const editor = new PlaylistFormPage(page, '');

  await editor.name.fill('Created campus mix');
  await editor.category.selectOption('Commuting');

  // Verify that invalid Spotify links are rejected.
  await editor.fillSong({
    name: 'First track',
    artist: 'First artist',
    link: 'https://youtube.com/watch?v=bad',
  });

  await editor.addSong();

  await expect(
    page.locator('form').getByRole('alert'),
  ).toContainText('valid Spotify track link');

  // Add the first valid song.
  await editor.fillSong({
    name: 'First track',
    artist: 'First artist',
    link: spotify,
    duration: '185',
  });

  await editor.addSong();

  // Add two more songs.
  for (const title of ['Second track', 'Third track']) {
    await editor.fillSong({
      name: title,
      artist: 'Another artist',
      link: spotify,
    });

    await editor.addSong();
  }

  // Test moving songs using the editor controls.
  await editor.moveTrackUp(3);

  await expect(editor.tracks.getByRole('heading')).toHaveText([
    '1. First track',
    '2. Third track',
    '3. Second track',
  ]);

  // Test drag-and-drop reordering.
  await editor.tracks.first().dragTo(editor.tracks.last());

  await expect(editor.tracks.getByRole('heading')).toHaveText([
    '1. Third track',
    '2. Second track',
    '3. First track',
  ]);

  await editor.finish();

  await expect(page).toHaveURL(/\/my-playlists\?playlist=\d+$/);

  // Verify the playlist was saved to the database.
  const created = await library.db.playlist.findFirstOrThrow({
    where: {
      name: 'Created campus mix',
      owner: library.email,
    },
    include: {
      songs: {
        orderBy: { order: 'asc' },
      },
    },
  });

  expect(created.numSongs).toBe(3);

  expect(created.songs.map((song) => song.name)).toEqual([
    'Third track',
    'Second track',
    'First track',
  ]);

  expect(created.songs.map((song) => song.duration)).toEqual([
    null,
    null,
    185,
  ]);

  expect(
    created.songs.every(
      (song) => song.year === null && song.genre === null,
    ),
  ).toBe(true);

  // RELOAD AND VERIFY THE CREATED PLAYLIST.
  await openAppPage(
    page,
    `${baseUrl}/edit-playlist?playlist=${created.id}`,
  );

  await page.reload();

  const editPage = new PlaylistFormPage(page, '');

  await expect(editPage.name).toHaveValue('Created campus mix');

  await expect(editPage.tracks.getByRole('heading')).toHaveText([
    '1. Third track',
    '2. Second track',
    '3. First track',
  ]);

  // EDIT THE SAME PLAYLIST.
  await editPage.name.fill('Updated campus mix');

  await editPage.songField('Song Name', 1).fill('Updated third track');

  await editPage.songField(
    'Duration in seconds (optional)',
    1,
  ).fill('200');

  await editPage.category.selectOption('Chill');

  await editPage.finish();

  // Verify the edit was saved.
  const updated = await library.db.playlist.findUniqueOrThrow({
    where: { id: created.id },
    include: {
      songs: {
        orderBy: { order: 'asc' },
      },
    },
  });

  expect(updated.name).toBe('Updated campus mix');
  expect(updated.category).toBe('Chill');

  expect(updated.songs.map((song) => song.name)).toEqual([
    'Updated third track',
    'Second track',
    'First track',
  ]);

  expect(updated.songs.map((song) => song.duration)).toEqual([
    200,
    null,
    185,
  ]);

  // RELOAD AGAIN AND VERIFY THE EDITED VALUES.
  await openAppPage(
    page,
    `${baseUrl}/edit-playlist?playlist=${created.id}`,
  );

  await page.reload();

  const reloadedEditor = new PlaylistFormPage(page, '');

  await expect(reloadedEditor.name).toHaveValue('Updated campus mix');

  await expect(reloadedEditor.category).toHaveValue('Chill');

  await expect(reloadedEditor.tracks.getByRole('heading')).toHaveText([
    '1. Updated third track',
    '2. Second track',
    '3. First track',
  ]);

  await expect(
    reloadedEditor.songField(
      'Duration in seconds (optional)',
      1,
    ),
  ).toHaveValue('200');
});

test('playlist APIs reject unauthenticated, malformed and invalid writes and derive ownership from the session', async ({
  page,
  library,
  browser,
}) => {
  const valid = {
    name: 'API mix',
    category: 'Throwbacks',
    visibility: 'private',
    owner: library.otherEmail,
    likes: 99999,
    songs: [
      {
        name: 'Real song',
        artist: 'Artist',
        link: spotify,
        duration: 90,
        year: null,
        genre: null,
      },
    ],
  };

  expect(
    (
      await page.request.post(`${baseUrl}/api/playlists`, {
        data: valid,
      })
    ).status(),
  ).toBe(401);

  await login(page, library.email);

  for (const data of [
    { ...valid, songs: [null] },
    {
      ...valid,
      songs: [{ ...valid.songs[0], link: 'javascript:alert(1)' }],
    },
    { ...valid, category: 'Unknown' },
    {
      ...valid,
      songs: [{ ...valid.songs[0], duration: -1 }],
    },
    { ...valid, songs: [] },
  ]) { expect( ( await page.request.post(`${baseUrl}/api/playlists`, { data, }) ).status(), ).toBe(400);  }

  expect( ( await page.request.post(`${baseUrl}/api/playlists`, { data: '{', headers: { 'Content-Type': 'application/json' }, }) ).status(), ).toBe(400);

  expect( await library.db.playlist.count({ where: { owner: library.email, name: valid.name, },  }), ).toBe(0);

  const response = await page.request.post( `${baseUrl}/api/playlists`, { data: valid }, );
  expect(response.status()).toBe(201);
  const { playlistId } = await response.json();
  const record = await library.db.playlist.findUniqueOrThrow({ where: { id: playlistId },
  });

  expect(record.owner).toBe(library.email);
  expect(record.likes).toBe(0);

  await openAppPage( page, `${baseUrl}/playlist-details?playlist=${playlistId}`, );

  await expect( page.getByRole('heading', { name: 'API mix', exact: true, }), ).toBeVisible();
   const guest = await browser.newContext();
  try {
    const guestPage = await guest.newPage(); 
    await openAppPage( guestPage, `${baseUrl}/playlist-details?playlist=${playlistId}`, );
    await expect( guestPage.getByRole('heading', { name: 'Playlist unavailable', exact: true  }), ).toBeVisible(); } finally { await guest.close(); }
});