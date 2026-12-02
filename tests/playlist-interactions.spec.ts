import { openAppPage } from './pages/app-pages';
import { test, expect, baseUrl, login } from './library-fixtures';

test('Discover saves and likes persist, update My Playlists, and unlike is idempotent', async ({ page, library }) => {
  await login(page, library.email);
  await openAppPage(page, `${baseUrl}/discover`);
  const card = page.locator('article.playlist-card').filter({ has: page.getByRole('heading', { name: 'Campus shared mix', exact: true }) });
  await expect(card.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  await card.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(card.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  await card.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  await card.getByRole('button', { name: 'Like', exact: true }).click();
  await expect(card.getByRole('button', { name: 'Liked', exact: true })).toBeVisible();
  await expect(card.locator('.card-likes')).toContainText('1');
  await page.reload();
  await expect(card.getByRole('button', { name: 'Liked', exact: true })).toBeVisible();
  await expect(card.locator('.card-likes')).toContainText('1');
  await card.getByRole('button', { name: 'Liked', exact: true }).click();
  await expect(card.getByRole('button', { name: 'Like', exact: true })).toBeVisible();
  for (let i = 0; i < 2; i++) expect((await page.request.delete(`${baseUrl}/api/library/likes`, { data: { playlistId: String(library.otherId) } })).ok()).toBeTruthy();
  expect((await library.db.playlist.findUniqueOrThrow({ where: { id: library.otherId } })).likes).toBe(0);
  await openAppPage(page, `${baseUrl}/my-playlists`);
  await expect(page.getByRole('region', { name: 'Saved Playlists' }).getByRole('heading', { name: 'Campus shared mix' })).toBeVisible();
});

test('likes require sign-in and cannot target another account private playlist', async ({ page, request, library }) => {
  expect((await request.put(`${baseUrl}/api/library/likes`, { data: { playlistId: String(library.otherId) } })).status()).toBe(401);
  await login(page, library.email);
  expect((await page.request.put(`${baseUrl}/api/library/likes`, { data: { playlistId: String(library.privateId) } })).status()).toBe(404);
  for (let i = 0; i < 2; i++) expect((await page.request.put(`${baseUrl}/api/library/likes`, { data: { playlistId: String(library.otherId) } })).ok()).toBeTruthy();
  expect((await library.db.playlist.findUniqueOrThrow({ where: { id: library.otherId } })).likes).toBe(1);
});
