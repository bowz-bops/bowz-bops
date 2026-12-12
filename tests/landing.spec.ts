import { LandingPage } from './pages/app-pages';
import { openAppPage } from './pages/app-pages';
import { test, expect } from '@playwright/test';
const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000';

test('signed-out visitors land on Discover Music and can open sign-in and registration', async ({ page }) => {
  const landing = new LandingPage(page);
  await landing.open();
  await expect(page).toHaveURL(`${baseUrl}/discover`);
  await expect(landing.heading).toBeVisible();
  await landing.choose('Sign In');
  await expect(page).toHaveURL(`${baseUrl}/auth/signin`);
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
  await landing.open();
  await landing.choose('Create Account');
  await expect(page).toHaveURL(`${baseUrl}/auth/signup`);
  await expect(page.getByRole('heading', { name: 'Create Account', exact: true })).toBeVisible();
});

test('shared navigation opens public pages and the protected library requests sign-in', async ({ page }) => {
  for (const [name, path] of [['Discover Music', '/discover'], ['Leaderboard', '/leaderboard']]) {
    await openAppPage(page, baseUrl);
    await page.locator('.music-navbar').getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(`${baseUrl}${path}`);
    await expect(page.locator('main')).toBeVisible();
  }
  await openAppPage(page, baseUrl);
  await page.locator('.music-navbar').getByRole('link', { name: 'My Playlists', exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/signin(?:\?|$)/);
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
  const logo = page.locator('.music-navbar').getByRole('link', { name: /Bowz Bops/ });
  await expect(logo).toHaveAttribute('href', '/discover');
  await logo.click();
  await expect(page).toHaveURL(`${baseUrl}/discover`);
});

test('Create Playlist requires sign-in through direct access and Discover navigation', async ({ page }) => {
  await openAppPage(page, `${baseUrl}/create-playlist`);
  await expect(page).toHaveURL(`${baseUrl}/auth/signin?callbackUrl=%2Fcreate-playlist`);
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
  await expect(page.getByLabel('Song Name', { exact: true })).toHaveCount(0);
  await openAppPage(page, baseUrl);
  await page.locator('.music-navbar').getByRole('link', { name: 'Create Playlist', exact: true }).click();
  await expect(page).toHaveURL(`${baseUrl}/auth/signin?callbackUrl=%2Fcreate-playlist`);
  await expect(page.getByRole('heading', { name: 'Sign In', exact: true })).toBeVisible();
  await openAppPage(page, `${baseUrl}/discover`);
  await page.locator('main aside').getByRole('link', { name: 'Create Playlist', exact: true }).click();
  await expect(page).toHaveURL(`${baseUrl}/auth/signin?callbackUrl=%2Fcreate-playlist`);
});
