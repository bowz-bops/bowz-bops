import { test, expect } from '@playwright/test';
const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000';

test('landing page identifies the app and opens sign-in and registration', async ({ page }) => {
  await page.goto(baseUrl);
  await expect(page.getByRole('heading', { name: 'Bowz Bops', exact: true })).toBeVisible();
  await page.locator('main').getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(`${baseUrl}/auth/signin`);
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
  await page.goto(baseUrl);
  await page.locator('main').getByRole('button', { name: 'Create Account', exact: true }).click();
  await expect(page).toHaveURL(`${baseUrl}/auth/signup`);
  await expect(page.getByRole('heading', { name: 'Create Account', exact: true })).toBeVisible();
});

test('shared navigation opens public pages and the protected library requests sign-in', async ({ page }) => {
  for (const [name, path] of [['Discover', '/discover'], ['Leaderboard', '/leaderboard']]) {
    await page.goto(baseUrl);
    await page.locator('.music-navbar').getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(`${baseUrl}${path}`);
    await expect(page.locator('main')).toBeVisible();
  }
  await page.goto(baseUrl);
  await page.locator('.music-navbar').getByRole('link', { name: 'My Playlists', exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/signin(?:\?|$)/);
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
});

test('Create Playlist requires sign-in through direct access and navbar navigation', async ({ page }) => {
  await page.goto(`${baseUrl}/create-playlist`);
  await expect(page).toHaveURL(`${baseUrl}/auth/signin?callbackUrl=%2Fcreate-playlist`);
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
  await expect(page.getByLabel('Song Name', { exact: true })).toHaveCount(0);
  await page.goto(baseUrl);
  await page.locator('.music-navbar').getByRole('link', { name: 'Create Playlist', exact: true }).click();
  await expect(page).toHaveURL(`${baseUrl}/auth/signin?callbackUrl=%2Fcreate-playlist`);
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
});
