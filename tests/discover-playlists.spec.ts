import { DiscoverPage, SignInPage, openAppPage } from './pages/app-pages';
import { test, expect, baseUrl } from './discover-fixtures';

test('navbar Discover link redirects to /discover and renders the Discover page', async ({ page }) => {
  await openAppPage(page, baseUrl);
  const discover = new DiscoverPage(page);
  await expect(discover.navLink).toBeVisible();
  await discover.navLink.click();

  await expect(page).toHaveURL(`${baseUrl}/discover`);
  await expect(discover.heading).toBeVisible();
  await expect(discover.heroHeading).toBeVisible();
});

test('displays dedicated category sections ranked by popularity, excludes private playlists, and toggles expansion', async ({
  page,
  discoverData: data,
}) => {
  const discover = new DiscoverPage(page);
  await discover.open();

  // Private playlists must never appear on Discover.
  await expect(page.getByText(data.privatePlaylistTitle, { exact: true })).toHaveCount(0);
  await expect(discover.section(data.privateCategory)).toHaveCount(0);

  // Quick jump bar includes the public categories.
  await expect(discover.categories.getByRole('button', { name: new RegExp(data.primaryCategory) })).toBeVisible();
  await expect(discover.categories.getByRole('button', { name: new RegExp(data.secondaryCategory) })).toBeVisible();

  // Primary category initially renders only top 3 playlists ordered by likes.
  const primarySection = discover.section(data.primaryCategory);
  await expect(primarySection).toBeVisible();
  await expect(primarySection.getByRole('heading', { level: 2 })).toContainText(data.primaryCategory);
  await expect(discover.cards(data.primaryCategory).locator('h3')).toHaveText([
    data.topPlaylistTitle,
    `Mid Focus ${data.topPlaylistTitle.split(' ').pop()}`,
    `Third Focus ${data.topPlaylistTitle.split(' ').pop()}`,
  ]);
  await expect(primarySection.getByText(data.fourthPlaylistTitle, { exact: true })).toHaveCount(0);

  // Expand to reveal all 4 playlists, then collapse back to 3.
  await discover.expandCategory(data.primaryCategory, 4);
  await expect(discover.cards(data.primaryCategory).locator('h3')).toHaveText([
    data.topPlaylistTitle,
    `Mid Focus ${data.topPlaylistTitle.split(' ').pop()}`,
    `Third Focus ${data.topPlaylistTitle.split(' ').pop()}`,
    data.fourthPlaylistTitle,
  ]);

  await discover.collapseCategory(data.primaryCategory);
  await expect(discover.cards(data.primaryCategory)).toHaveCount(3);
  await expect(primarySection.getByText(data.fourthPlaylistTitle, { exact: true })).toHaveCount(0);
});

test('preserves creator links, liking, and saving playlists', async ({ page, discoverData: data }) => {
  await new SignInPage(page).signIn(data.email, 'DiscoverTest123!');
  await expect(page).toHaveURL(`${baseUrl}/my-playlists`);
  await expect(page.locator('#login-dropdown')).not.toHaveText(/^\s*sign in\s*$/i);

  const discover = new DiscoverPage(page);
  await discover.open();

  const topCard = discover.cards(data.primaryCategory).first();

  // Creator attribution and profile link.
  const creatorLink = topCard.locator('a.creator-profile-link');
  await expect(creatorLink).toHaveText(data.displayName);
  await expect(creatorLink).toHaveAttribute('href', `/profiles/${encodeURIComponent(data.username)}`);

  // Like and unlike playlist.
  await expect(topCard.locator('.card-likes')).toContainText('45');
  await topCard.getByRole('button', { name: 'Like', exact: true }).click();
  await expect(topCard.getByRole('button', { name: 'Liked', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(topCard.locator('.card-likes')).toContainText('46');

  await topCard.getByRole('button', { name: 'Liked', exact: true }).click();
  await expect(topCard.getByRole('button', { name: 'Like', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(topCard.locator('.card-likes')).toContainText('45');

  // Save and unsave playlist.
  await topCard.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(topCard.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await topCard.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(topCard.getByRole('button', { name: 'Save', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('supports searching across categories and clearing the search filter', async ({ page, discoverData: data }) => {
  const discover = new DiscoverPage(page);
  await discover.open();

  const secondarySection = discover.section(data.secondaryCategory);

  // Searching reveals even a previously collapsed 4th playlist.
  await discover.search.fill(data.fourthPlaylistTitle);
  await expect(discover.cards(data.primaryCategory).locator('h3')).toHaveText([data.fourthPlaylistTitle]);
  await expect(secondarySection.getByText(`No ${data.secondaryCategory} playlists found`)).toBeVisible();

  // Clear search restores normal category view.
  await discover.clearSearch();
  await expect(discover.search).toHaveValue('');
  await expect(discover.cards(data.primaryCategory)).toHaveCount(3);
  await expect(discover.cards(data.secondaryCategory)).toHaveCount(2);
});

test('opens PlaylistDialog with track list, links to PlaylistDetails, and opens Share modal', async ({
  page,
  discoverData: data,
}) => {
  const discover = new DiscoverPage(page);
  await discover.open();

  const topCard = discover.cards(data.primaryCategory).first();

  // Open Share modal and verify share URL.
  await discover.openShare(topCard);
  await expect(discover.dialog).toContainText(`Share ${data.topPlaylistTitle}`);
  await expect(discover.dialog.getByLabel('Playlist link')).toHaveValue(`${baseUrl}/discover?playlist=${data.topPlaylistId}`);
  await discover.closeDialog();
  await expect(discover.dialog).toHaveCount(0);

  // Open View dialog and verify ordered tracks from the database.
  await discover.openView(topCard);
  await expect(discover.dialog.getByRole('heading', { name: data.topPlaylistTitle })).toBeVisible();
  const key = data.topPlaylistTitle.split(' ').pop();
  await expect(discover.dialog.locator('.track-list li strong')).toHaveText([
    `First Track ${key}`,
    `Second Track ${key}`,
  ]);

  await expect(discover.dialog.getByRole('link', { name: 'View playlist details' })).toBeVisible();
  await discover.dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(discover.dialog).toHaveCount(0);
  await data.db.song.createMany({ data: Array.from({ length: 4 }, (_, index) => ({
    playlistId: data.topPlaylistId, name: `More track ${index + 3}`, artist: 'Fixture artist',
    link: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', order: index + 3,
  })) });
  await page.reload();
  await discover.openView(topCard);
  await expect(discover.dialog.locator('.track-list li')).toHaveCount(5);
  await expect(discover.dialog.getByText('More track 6')).toHaveCount(0);
  const detailsLink = discover.dialog.getByRole('link', { name: 'View full list of songs (6 tracks)' });
  await expect(detailsLink).toHaveAttribute('href', `/playlist-details?playlist=${data.topPlaylistId}`);
  await detailsLink.click();
  const detailsUrl = `/playlist-details?playlist=${data.topPlaylistId}`;
  await expect(page).toHaveURL(`${baseUrl}${detailsUrl}`);
  await expect(page.getByText('More track 6', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Save playlist', exact: true }).click();
  await expect(page).toHaveURL(`${baseUrl}/auth/signin?callbackUrl=${encodeURIComponent(detailsUrl)}`);
  const signIn = new SignInPage(page);
  await signIn.fill(data.email, 'DiscoverTest123!');
  await signIn.submit();
  await expect(page).toHaveURL(`${baseUrl}${detailsUrl}`);
});
