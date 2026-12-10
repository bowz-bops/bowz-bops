import { DiscoverPeoplePage } from './pages/app-pages';
import { baseUrl, expect, login, test } from './library-fixtures';

test('Discover People requires sign-in and can find a matching public profile', async ({ page, library }) => {
  const people = new DiscoverPeoplePage(page);
  const artist = `Campus Artist ${library.username}`;
  const major = 'Computer Science';
  await library.db.profile.updateMany({
    where: { profileId: { in: [library.userId, library.otherUserId] } },
    data: { major, favoriteArtists: artist },
  });

  await people.open();
  await expect(page).toHaveURL(`${baseUrl}/auth/signin?callbackUrl=%2Fdiscover-people`);
  await login(page, library.email);
  await page.getByRole('link', { name: 'Discover People', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Discover People/i })).toBeVisible();

  await people.search(`No match for ${library.username}`, major);
  await expect(people.noMatches).toBeVisible();
  await people.search(artist, major);
  await expect(people.major).toHaveValue(major);
  await expect(page.getByText(`You both listen to ${artist}.`, { exact: true })).toBeVisible();
  await people.openProfile('Other curator');
  await expect(page).toHaveURL(`${baseUrl}/profiles/${library.otherUsername}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Other curator' })).toBeVisible();
});
