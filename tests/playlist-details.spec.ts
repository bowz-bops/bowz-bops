import { DiscoverPage, PlaylistDetailsPage, PublicProfilePage, openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

test('Details respects missing/private IDs and persists public playlist interactions', async ({ page, library }) => {
  await login(page, library.email);

  const privateDetails = new PlaylistDetailsPage(page, library.privateId);
  await privateDetails.open();
  await expect(page.getByRole('heading', { name: 'Playlist unavailable', exact: true })).toBeVisible();

  const invalidDetails = new PlaylistDetailsPage(page, 'invalid');
  await invalidDetails.open();
  await expect(page.getByRole('heading', { name: 'Playlist unavailable', exact: true })).toBeVisible();

  const publicDetails = new PlaylistDetailsPage(page, library.otherId);
  await publicDetails.open();
  await expect(page.getByRole('heading', { name: 'Campus shared mix', exact: true })).toBeVisible();
  await publicDetails.likeButton.click();
  await expect(page.getByRole('button', { name: 'Unlike playlist', exact: true })).toBeVisible();
  let releaseLikes!: () => void;
  const pendingLikes = new Promise<void>((resolve) => { releaseLikes = resolve; });
  const likesEndpoint = '**/api/library/likes';
  await page.route(likesEndpoint, async (route) => {
    await pendingLikes;
    await route.continue();
  });
  try {
    await page.reload();
    await expect(page.getByRole('button', { name: 'Checking like status', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Like playlist', exact: true })).toHaveCount(0);
  } finally {
    releaseLikes();
  }
  await expect(page.getByRole('button', { name: 'Unlike playlist', exact: true })).toBeVisible();
  await page.unroute(likesEndpoint);
  await page.getByRole('button', { name: 'Unlike playlist', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Like playlist', exact: true })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Like playlist', exact: true })).toBeEnabled();
});

test('Details loads ordered songs, optional fields, safe Spotify links, search and sort from the database', async ({ page, library }) => {
  const firstId = '4uLU6hMCjMI75M1A2tKUQC';
  const secondId = '0VjIjW4GlUZAMYd2vXMi3b';
  await library.db.song.updateMany({ where: { playlistId: library.ownId, artist: 'Two' }, data: {
    link: `https://open.spotify.com/intl-en/track/${firstId}?si=test`,
    year: null, genre: null,
  } });
  await library.db.song.updateMany({ where: { playlistId: library.ownId, artist: 'One' }, data: {
    link: `https://open.spotify.com/track/${secondId}`, year: 2001, genre: 'Rock',
  } });
  // Do not contact Spotify during app tests; assert the embed's supported URL.
  await page.route('https://open.spotify.com/**', (route) => route.abort());

  const details = new PlaylistDetailsPage(page, library.ownId);
  await details.open();

  await expect(details.songTitles).toHaveText(['Same title', 'Same title', 'Last song']);
  await expect(details.songArtists).toHaveText(['Two', 'One', 'Three']);
  await expect(details.songDurations).toHaveText(['2:00', '1:00', '0:00']);
  await expect(details.songRows.first().locator('td.category-column')).toHaveText('—');
  await expect(details.songRows.nth(1).locator('td.category-column')).toContainText('2001 · Rock');
  await expect(details.songRows.first().getByRole('link', { name: 'Listen to Same title on Spotify' })).toHaveAttribute('href', `https://open.spotify.com/track/${firstId}`);
  await expect(details.songRows.last()).toContainText('Spotify link unavailable');
  await expect(page.locator('a[href^="javascript:"], a[href*="youtube.com"]')).toHaveCount(0);

  await details.songRows.first().getByRole('button', { name: 'Preview Same title on Spotify' }).click();
  await expect(page.getByTitle('Spotify player for Same title')).toHaveAttribute('src', `https://open.spotify.com/embed/track/${firstId}`);
  await page.getByRole('button', { name: 'Close player', exact: true }).click();
  await expect(page.getByTitle('Spotify player for Same title')).toHaveCount(0);

  await details.sortSelect.selectOption('artist');
  await expect(details.songArtists).toHaveText(['One', 'Three', 'Two']);
  await details.sortSelect.selectOption('track');
  await expect(details.songArtists).toHaveText(['Two', 'One', 'Three']);

  await details.searchInput.fill('no matching song');
  await expect(page.getByRole('heading', { name: 'No songs found', exact: true })).toBeVisible();
  await details.clearSongSearch();
  await expect(details.songRows).toHaveCount(3);
  await page.reload();
  await expect(details.songArtists).toHaveText(['Two', 'One', 'Three']);
});

test('Discover and Details creator links open current public database profiles and exclude private playlists', async ({ page, library }) => {
  await library.db.profile.update({ where: { profileId: library.otherUserId }, data: { bio: 'Music for the ride to campus.' } });

  const discover = new DiscoverPage(page);
  await discover.open();
  await discover.search.fill('Campus shared mix');
  const card = discover.cardByTitle('Campus shared mix');
  await card.getByRole('link', { name: 'Other curator', exact: true }).click();

  const otherProfile = new PublicProfilePage(page, library.otherUsername);
  await expect(page).toHaveURL(`${baseUrl}/profiles/${library.otherUsername}`);
  await expect(otherProfile.banner.getByRole('heading', { name: 'Other curator', exact: true })).toBeVisible();
  await expect(page.getByText('Music for the ride to campus.', { exact: true })).toBeVisible();
  await expect(page.locator('article.playlist-card')).toHaveCount(1);
  await expect(page.getByText('Hidden mix', { exact: true })).toHaveCount(0);

  const otherDetails = new PlaylistDetailsPage(page, library.otherId);
  await otherDetails.open();
  await expect(page.getByRole('heading', { name: 'No songs in this playlist yet', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Other curator', exact: true }).click();
  await expect(otherProfile.banner.getByRole('heading', { name: 'Other curator', exact: true })).toBeVisible();

  await openAppPage(page, `${baseUrl}/profiles/missing-${library.username}`);
  await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
});

test('Discussion shows signed-out/empty states, validates input, persists attributed comments safely, and enforces delete ownership', async ({
  page,
  browser,
  request,
  library,
}) => {
  const details = new PlaylistDetailsPage(page, library.ownId);
  await details.open();

  // Signed-out and empty states.
  await expect(details.signInToCommentLink).toBeVisible();
  await expect(details.discussionSection.getByRole('heading', { name: 'No comments yet', exact: true })).toBeVisible();

  // Unauthenticated writes and private playlist access are rejected server-side.
  expect((await request.post(`${baseUrl}/api/playlists/${library.ownId}/comments`, { data: { note: 'Signed out' } })).status()).toBe(401);
  expect((await request.get(`${baseUrl}/api/playlists/${library.privateId}/comments`)).status()).toBe(404);

  // Sign in and validate blank & oversized comments.
  await login(page, library.email);
  await details.open();

  await details.postComment('   ');
  await expect(details.commentError).toContainText('Please enter a comment before posting.');
  await expect(details.commentItems).toHaveCount(0);

  await details.postComment('a'.repeat(501));
  await expect(details.commentError).toContainText('500 characters or fewer');
  await expect(details.commentItems).toHaveCount(0);

  // Post two comments (including an HTML/script payload) and verify persistence & stable order after refresh.
  const firstText = 'First track sets the mood.';
  const xssText = '<script>window.__commentXss = true;</script> Love this mix!';
  await details.postComment(firstText);
  await expect(details.commentStatus).toContainText('Comment posted.');
  await details.postComment(xssText);
  await expect(details.commentStatus).toContainText('Comment posted.');

  await expect(details.commentItems).toHaveCount(2);
  await expect(details.commentItems.nth(0)).toContainText('Library owner');
  await expect(details.commentItems.nth(0)).toContainText(`@${library.username}`);
  await expect(details.commentItems.nth(0)).toContainText(firstText);
  await expect(details.commentItems.nth(1)).toContainText(xssText);
  expect(await page.evaluate(() => (window as unknown as { __commentXss?: boolean }).__commentXss)).toBeUndefined();

  await page.reload();
  await expect(details.commentItems).toHaveCount(2);
  await expect(details.commentItems.nth(0)).toContainText(firstText);
  await expect(details.commentItems.nth(1)).toContainText(xssText);

  // Another user sees the comments without Delete buttons and cannot delete via API or comment on private playlists.
  const otherContext = await browser.newContext();
  try {
    const otherPage = await otherContext.newPage();
    await login(otherPage, library.otherEmail);
    const otherDetails = new PlaylistDetailsPage(otherPage, library.ownId);
    await otherDetails.open();
    await expect(otherDetails.commentItems).toHaveCount(2);
    await expect(otherDetails.discussionSection.getByRole('button', { name: /Delete/i })).toHaveCount(0);

    const seededComment = await library.db.comment.findFirstOrThrow({
      where: { playlistId: library.ownId, note: firstText },
    });
    expect(
      (await otherPage.request.delete(`${baseUrl}/api/playlists/${library.ownId}/comments`, {
        data: { commentId: seededComment.id },
      })).status(),
    ).toBe(403);
    expect(
      (await page.request.post(`${baseUrl}/api/playlists/${library.privateId}/comments`, {
        data: { note: 'Sneaky comment' },
      })).status(),
    ).toBe(404);
  } finally {
    await otherContext.close();
  }

  // Author deletes their first comment and it stays deleted after reload.
  await details.deleteComment('Library owner', 0);
  await expect(details.commentStatus).toContainText('Comment deleted.');
  await expect(details.commentItems).toHaveCount(1);
  await expect(details.commentItems.first()).toContainText(xssText);

  await page.reload();
  await expect(details.commentItems).toHaveCount(1);
  await expect(details.commentItems.first()).toContainText(xssText);
});
