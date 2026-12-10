import { DiscoverPage, LeaderboardPage, openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

test('Leaderboard ranks public database playlists, persists likes/saves, filters all categories and links real creators', async ({ page, library }) => {
  await library.db.playlist.update({ where: { id: library.ownId }, data: { likes: 9000 } });
  await library.db.playlist.update({ where: { id: library.otherId }, data: { likes: 9000 } });
  await library.db.playlist.update({ where: { id: library.privateId }, data: { likes: 999999 } });
  const categories = ['Studying', 'Commuting', 'Beach', 'Workout', 'Chill', 'Party', 'Throwbacks'];
  for (const category of categories) await library.db.playlist.create({ data: { name: `Category mix ${category}`, category, visibility: 'public', numSongs: 0, owner: library.email, likes: 8000 } });
  await login(page, library.email);
  const leaderboard = new LeaderboardPage(page);
  await leaderboard.open();
  const { rows } = leaderboard;
  await expect(rows.first()).toContainText('My test mix');
  await expect(rows.nth(1)).toContainText('Campus shared mix');
  await expect(page.getByText('Hidden mix', { exact: true })).toHaveCount(0);
  const title = 'Campus shared mix';
  const other = leaderboard.row(title);
  async function toggleAndWait(action: string, kind: 'likes' | 'saved', method: 'PUT' | 'DELETE') {
    const [response] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === `/api/library/${kind}`
        && response.request().method() === method),
      other.getByRole('button', { name: `${action} ${title}`, exact: true }).click(),
    ]);
    expect(response.ok()).toBe(true);
  }
  await leaderboard.viewPlaylist(title);
  await expect(leaderboard.dialog).toContainText(title);
  await leaderboard.dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await toggleAndWait('Like', 'likes', 'PUT');
  await expect(rows.first()).toContainText('Campus shared mix');
  await expect(other.getByRole('button', { name: 'Unlike Campus shared mix', exact: true })).toContainText('9001');
  await toggleAndWait('Unsave', 'saved', 'DELETE');
  await toggleAndWait('Save', 'saved', 'PUT');
  await expect(other.getByRole('button', { name: 'Unsave Campus shared mix', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(rows.first()).toContainText('Campus shared mix');
  await expect(other.getByRole('button', { name: 'Unsave Campus shared mix', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const discover = new DiscoverPage(page);
  await discover.open();
  const card = discover.cards('Commuting').first();
  await expect(card).toContainText(title);
  await expect(card.locator('.card-likes')).toHaveText('9001');
  await openAppPage(page, `${baseUrl}/playlist-details?playlist=${library.otherId}`);
  await expect(page.getByRole('button', { name: 'Unlike playlist', exact: true })).toContainText('9001');
  await leaderboard.open();
  await toggleAndWait('Unlike', 'likes', 'DELETE');
  await expect(other.getByRole('button', { name: 'Like Campus shared mix', exact: true })).toContainText('9000');
  await page.reload();
  await expect(rows.first()).toContainText('My test mix');
  for (const category of categories) {
    await leaderboard.filter(category);
    await expect(rows.filter({ hasText: `Category mix ${category}` })).toHaveCount(1);
    for (const label of await rows.locator('td.category-column').allTextContents()) expect(label).toBe(category);
  }
  // Hide only the rows in the disposable test database and restore their original visibility.
  const publicBeach = await library.db.playlist.findMany({
    where: { visibility: 'public', category: 'Beach' },
    select: { id: true },
  });
  const ids = publicBeach.map(({ id }) => id);
  try {
    await library.db.playlist.updateMany({ where: { id: { in: ids } }, data: { visibility: 'private' } });
    await page.reload();
    await leaderboard.filter('Beach');
    await expect(leaderboard.emptyMessage).toBeVisible();
    await expect(rows).toHaveCount(0);
  } finally {
    await library.db.playlist.updateMany({ where: { id: { in: ids } }, data: { visibility: 'public' } });
  }
  await leaderboard.filter('Commuting');
  await other.getByRole('link', { name: 'Other curator', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Other curator', exact: true })).toBeVisible();
  expect((await library.db.playlist.findUniqueOrThrow({ where: { id: library.otherId } })).likes).toBe(9000);
});
