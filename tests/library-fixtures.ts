import { test as base, expect, type Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';

// These fixtures must NEVER run against the shared Neon/production database.
const databaseUrl = process.env.DATABASE_URL || '';
const localDatabase = (() => { try { const u = new URL(databaseUrl); return ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && /test/i.test(u.pathname); } catch { return false; } })();
export const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000';
const password = 'LibraryTest123!';
export async function login(page: Page, email: string) {
  await page.goto(`${baseUrl}/auth/signin`);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('form').getByRole('button', { name: /^sign[ -]?in$/i }).click();
  await expect(page.locator('#login-dropdown')).not.toHaveText(/^\s*sign in\s*$/i);
  await expect(page).toHaveURL(`${baseUrl}/my-playlists`);
  await expect(page.getByRole('status', { name: '' }).filter({ hasText: 'Loading your library' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'My Playlists', exact: false })).toBeVisible();
}

type Fixtures = { library: { db: PrismaClient; email: string; otherEmail: string; username: string; otherUsername: string; ownId: number; otherId: number; privateId: number; userId: number; otherUserId: number } };
export const test = base.extend<Fixtures>({
  library: async ({}, fixtureCallback) => {
    if (!localDatabase || !['localhost', '127.0.0.1'].includes(new URL(baseUrl).hostname)) throw new Error('Library tests require a disposable localhost database with test in its name and a localhost app.');
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
    const key = randomUUID().replaceAll('-', '').slice(0, 12);
    const email = `library-${key}@example.test`; const otherEmail = `other-${key}@example.test`;
    const username = `user_${key}`; const otherUsername = `other_${key}`;
    const hash = await bcrypt.hash(password, 4);
    const user = await db.user.create({ data: { email, password: hash, Profile: { create: { username, displayName: 'Library owner' } } } });
    const other = await db.user.create({ data: { email: otherEmail, password: hash, Profile: { create: { username: otherUsername, displayName: 'Other curator' } } } });
    try {
      const own = await db.playlist.create({ data: { name: 'My test mix', category: 'Throwbacks', owner: email, numSongs: 99, songs: { create: [ { name: 'Same title', artist: 'One', link: 'https://open.spotify.com/track/one', duration: 60, order: 2 }, { name: 'Same title', artist: 'Two', link: 'https://open.spotify.com/track/two', duration: 120, order: 1 }, { name: 'Last song', artist: 'Three', link: 'javascript:alert(1)', duration: null, order: 3 } ] } } });
      const publicMix = await db.playlist.create({ data: { name: 'Campus shared mix', category: 'Commuting', owner: otherEmail, numSongs: 0 } });
      const privateMix = await db.playlist.create({ data: { name: 'Hidden mix', category: 'Chill', owner: otherEmail, numSongs: 0, visibility: 'private' } });
      await db.profile.update({ where: { profileId: user.id }, data: { SavedPlaylists: { connect: { id: publicMix.id } } } });
      await fixtureCallback({ db, email, otherEmail, username, otherUsername, ownId: own.id, otherId: publicMix.id, privateId: privateMix.id, userId: user.id, otherUserId: other.id });
    } finally {
      const ids = (await db.playlist.findMany({ where: { owner: { in: [email, otherEmail] } }, select: { id: true } })).map((p) => p.id);
      await db.song.deleteMany({ where: { playlistId: { in: ids } } });
      await db.comment.deleteMany({ where: { playlistId: { in: ids } } });
      await db.playlist.deleteMany({ where: { id: { in: ids } } });
      await db.profile.deleteMany({ where: { profileId: { in: [user.id, other.id] } } });
      await db.user.deleteMany({ where: { id: { in: [user.id, other.id] } } });
      await db.$disconnect();
    }
  },
});
export { expect };
