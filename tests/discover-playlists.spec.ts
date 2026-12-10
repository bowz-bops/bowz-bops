import { DiscoverPage } from './pages/app-pages';
import { openAppPage } from './pages/app-pages';
import { test, expect, baseUrl } from './discover-fixtures';

test('navbar Discover link redirects to /discover and renders the Discover page', async ({ page }) => {
  await openAppPage(page, baseUrl);
  const discoverNavLink = page.locator('.music-navbar').getByRole('link', { name: 'Discover Music', exact: true });
  await expect(discoverNavLink).toBeVisible();
  await discoverNavLink.click();

  await expect(page).toHaveURL(`${baseUrl}/discover`);
  await expect(page.getByRole('heading', { level: 1, name: /Discover\s+Playlists/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Find the sound for/i })).toBeVisible();
});

test('displays dedicated category sections ranked by popularity, excludes private playlists, and toggles expansion', async ({
  page,
  discoverData: data,
}) => {
  await openAppPage(page, `${baseUrl}/discover`);

  // Private playlists must never appear on Discover.
  await expect(page.getByText(data.privatePlaylistTitle, { exact: true })).toHaveCount(0);
  await expect(page.locator(`#category-${data.privateCategory.toLowerCase()}`)).toHaveCount(0);

  // Quick jump bar includes the public categories.
  const jumpNav = new DiscoverPage(page).categories;
  await expect(jumpNav.getByRole('button', { name: new RegExp(data.primaryCategory) })).toBeVisible();
  await expect(jumpNav.getByRole('button', { name: new RegExp(data.secondaryCategory) })).toBeVisible();

  // Primary category initially renders only top 3 playlists ordered by likes.
  const primarySection = page.locator(`#category-${data.primaryCategory.toLowerCase()}`);
  await expect(primarySection).toBeVisible();
  await expect(primarySection.getByRole('heading', { level: 2 })).toContainText(data.primaryCategory);
  await expect(primarySection.locator('article.playlist-card h3')).toHaveText([
    data.topPlaylistTitle,
    `Mid Focus ${data.topPlaylistTitle.split(' ').pop()}`,
    `Third Focus ${data.topPlaylistTitle.split(' ').pop()}`,
  ]);
  await expect(primarySection.getByText(data.fourthPlaylistTitle, { exact: true })).toHaveCount(0);

  // Expand to reveal all 4 playlists, then collapse back to 3.
  await primarySection.getByRole('button', { name: `Expand all 4 playlists` }).click();
  await expect(primarySection.locator('article.playlist-card h3')).toHaveText([
    data.topPlaylistTitle,
    `Mid Focus ${data.topPlaylistTitle.split(' ').pop()}`,
    `Third Focus ${data.topPlaylistTitle.split(' ').pop()}`,
    data.fourthPlaylistTitle,
  ]);

  await primarySection.getByRole('button', { name: `Show fewer ${data.primaryCategory} playlists` }).click();
  await expect(primarySection.locator('article.playlist-card')).toHaveCount(3);
  await expect(primarySection.getByText(data.fourthPlaylistTitle, { exact: true })).toHaveCount(0);
});

test('preserves creator links, liking, and saving playlists', async ({ page, discoverData: data }) => {
  await openAppPage(page, `${baseUrl}/auth/signin`);
  await page.locator('input[name="email"]').fill(data.email);
  await page.locator('input[name="password"]').fill('DiscoverTest123!');
  await page.locator('form').getByRole('button', { name: /^sign[ -]?in$/i }).click();
  await expect(page).toHaveURL(`${baseUrl}/my-playlists`);
  await expect(page.locator('#login-dropdown')).not.toHaveText(/^\s*sign in\s*$/i);
  await openAppPage(page, `${baseUrl}/discover`);

  const primarySection = page.locator(`#category-${data.primaryCategory.toLowerCase()}`);
  const topCard = primarySection.locator('article.playlist-card').first();

  // Creator attribution and profile link.
  const creatorLink = topCard.locator('a.creator-profile-link');
  await expect(creatorLink).toHaveText(data.displayName);
  await expect(creatorLink).toHaveAttribute('href', `/profiles/${encodeURIComponent(data.username)}`);

  // Like and unlike playlist.
  await expect(topCard.locator('.card-likes')).toContainText('45');
  const likeButton = topCard.getByRole('button', { name: 'Like', exact: true });
  await likeButton.click();
  await expect(topCard.getByRole('button', { name: 'Liked', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(topCard.locator('.card-likes')).toContainText('46');

  await topCard.getByRole('button', { name: 'Liked', exact: true }).click();
  await expect(topCard.getByRole('button', { name: 'Like', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(topCard.locator('.card-likes')).toContainText('45');

  // Save and unsave playlist.
  const saveButton = topCard.getByRole('button', { name: 'Save', exact: true });
  await saveButton.click();
  await expect(topCard.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await topCard.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(topCard.getByRole('button', { name: 'Save', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('supports searching across categories and clearing the search filter', async ({ page, discoverData: data }) => {
  await openAppPage(page, `${baseUrl}/discover`);

  const searchInput = new DiscoverPage(page).search;
  const primarySection = page.locator(`#category-${data.primaryCategory.toLowerCase()}`);
  const secondarySection = page.locator(`#category-${data.secondaryCategory.toLowerCase()}`);

  // Searching reveals even a previously collapsed 4th playlist.
  await searchInput.fill(data.fourthPlaylistTitle);
  await expect(primarySection.locator('article.playlist-card h3')).toHaveText([data.fourthPlaylistTitle]);
  await expect(secondarySection.getByText(`No ${data.secondaryCategory} playlists found`)).toBeVisible();

  // Clear search restores normal category view.
  await page.locator('.library-toolbar').getByRole('button', { name: 'Clear search filter', exact: true }).click();
  await expect(searchInput).toHaveValue('');
  await expect(primarySection.locator('article.playlist-card')).toHaveCount(3);
  await expect(secondarySection.locator('article.playlist-card')).toHaveCount(2);
});

test('opens PlaylistDialog with track list, links to PlaylistDetails, and opens Share modal', async ({
  page,
  discoverData: data,
}) => {
  await openAppPage(page, `${baseUrl}/discover`);

  const primarySection = page.locator(`#category-${data.primaryCategory.toLowerCase()}`);
  const topCard = primarySection.locator('article.playlist-card').first();

  // Open Share modal and verify share URL.
  await topCard.getByRole('button', { name: 'Share', exact: true }).click();
  const shareDialog = page.getByRole('dialog');
  await expect(shareDialog).toContainText(`Share ${data.topPlaylistTitle}`);
  await expect(shareDialog.getByLabel('Playlist link')).toHaveValue(`${baseUrl}/discover?playlist=${data.topPlaylistId}`);
  await shareDialog.locator('.modal-footer').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(shareDialog).toHaveCount(0);

  // Open View dialog and verify ordered tracks from the database.
  await topCard.getByRole('button', { name: 'View', exact: true }).click();
  const viewDialog = page.getByRole('dialog');
  await expect(viewDialog.getByRole('heading', { name: data.topPlaylistTitle })).toBeVisible();
  const key = data.topPlaylistTitle.split(' ').pop();
  await expect(viewDialog.locator('.track-list li strong')).toHaveText([
    `First Track ${key}`,
    `Second Track ${key}`,
  ]);

  // Follow link to PlaylistDetails page.
  const detailsLink = viewDialog.getByRole('link', { name: /View full list of songs/i });
  await expect(detailsLink).toHaveAttribute('href', `/playlist-details?playlist=${data.topPlaylistId}`);
  await detailsLink.click();
  await expect(page).toHaveURL(`${baseUrl}/playlist-details?playlist=${data.topPlaylistId}`);
});
