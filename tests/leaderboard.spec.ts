import { test, expect, baseUrl, login } from './library-fixtures';

test('Leaderboard ranks public database playlists, persists likes/saves, filters all categories and links real creators', async ({ page, library }) => {
  await library.db.playlist.update({ where: { id: library.ownId }, data: { likes: 9000 } });
  await library.db.playlist.update({ where: { id: library.otherId }, data: { likes: 9000 } });
  await library.db.playlist.update({ where: { id: library.privateId }, data: { likes: 999999 } });
  const categories = ['Studying', 'Commuting', 'Beach', 'Workout', 'Chill', 'Party', 'Throwbacks'];
  for (const category of categories) await library.db.playlist.create({ data: { name: `Category mix ${category}`, category, visibility: 'public', numSongs: 0, owner: library.email, likes: 8000 } });
  await login(page, library.email);
  await page.goto(`${baseUrl}/leaderboard`);
  const rows = page.locator('.chart-table tbody tr');
  await expect(rows.first()).toContainText('My test mix');
  await expect(rows.nth(1)).toContainText('Campus shared mix');
  await expect(page.getByText('Hidden mix', { exact: true })).toHaveCount(0);
  const other = rows.filter({ hasText: 'Campus shared mix' });
  await other.getByRole('button', { name: 'Like Campus shared mix', exact: true }).click();
  await expect(rows.first()).toContainText('Campus shared mix');
  await expect(other.getByRole('button', { name: 'Unlike Campus shared mix', exact: true })).toContainText('9001');
  await other.getByRole('button', { name: 'Unsave Campus shared mix', exact: true }).click();
  await other.getByRole('button', { name: 'Save Campus shared mix', exact: true }).click();
  await page.reload();
  await expect(rows.first()).toContainText('Campus shared mix');
  await expect(other.getByRole('button', { name: 'Unsave Campus shared mix', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await other.getByRole('button', { name: 'Unlike Campus shared mix', exact: true }).click();
  await expect(rows.first()).toContainText('My test mix');
  for (const category of categories) {
    await page.getByRole('group', { name: 'Filter leaderboard by category' }).getByRole('button', { name: category, exact: true }).click();
    await expect(rows.filter({ hasText: `Category mix ${category}` })).toHaveCount(1);
    for (const label of await rows.locator('td.category-column').allTextContents()) expect(label).toBe(category);
  }
  await page.getByRole('group', { name: 'Filter leaderboard by category' }).getByRole('button', { name: 'Commuting', exact: true }).click();
  await other.getByRole('link', { name: 'Other curator', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Other curator', exact: true })).toBeVisible();
  expect((await library.db.playlist.findUniqueOrThrow({ where: { id: library.otherId } })).likes).toBe(9000);
});
