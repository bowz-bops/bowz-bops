import 'dotenv/config';
import { test as base, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';

// These fixtures must NEVER run against the shared Neon/production database.
const databaseUrl = process.env.DATABASE_URL || '';
const localDatabase = (() => {
  try {
    const u = new URL(databaseUrl);
    return ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && /test/i.test(u.pathname);
  } catch {
    return false;
  }
})();

export const baseUrl = process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://localhost:3000';

export type DiscoverFixtureData = {
  db: PrismaClient;
  email: string;
  username: string;
  displayName: string;
  primaryCategory: string;
  secondaryCategory: string;
  privateCategory: string;
  topPlaylistId: number;
  topPlaylistTitle: string;
  fourthPlaylistTitle: string;
  privatePlaylistTitle: string;
};

type Fixtures = {
  discoverData: DiscoverFixtureData;
};

export const test = base.extend<Fixtures>({
  discoverData: async ({}, fixtureCallback) => {
    if (!localDatabase || !['localhost', '127.0.0.1'].includes(new URL(baseUrl).hostname)) {
      throw new Error('Discover tests require a disposable localhost database with test in its name and a localhost app.');
    }

    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
    const key = randomUUID().replaceAll('-', '').slice(0, 10);
    const email = `discover-${key}@example.test`;
    const username = `curator_${key}`;
    const displayName = `Curator ${key}`;
    const primaryCategory = `Focus_${key}`;
    const secondaryCategory = `Coast_${key}`;
    const privateCategory = `Secret_${key}`;
    const passwordHash = await bcrypt.hash('DiscoverTest123!', 4);

    const user = await db.user.create({
      data: {
        email,
        password: passwordHash,
        Profile: {
          create: {
            username,
            displayName,
          },
        },
      },
    });

    const topPlaylistTitle = `Top Focus ${key}`;
    const fourthPlaylistTitle = `Quiet Deep ${key}`;
    const privatePlaylistTitle = `Private Vault ${key}`;

    try {
      const topPlaylist = await db.playlist.create({
        data: {
          name: topPlaylistTitle,
          category: primaryCategory,
          owner: email,
          numSongs: 2,
          likes: 45,
          songs: {
            create: [
              {
                name: `Second Track ${key}`,
                artist: 'Artist Two',
                link: 'https://open.spotify.com/track/two',
                duration: 185,
                order: 2,
              },
              {
                name: `First Track ${key}`,
                artist: 'Artist One',
                link: 'https://open.spotify.com/track/one',
                duration: 240,
                order: 1,
              },
            ],
          },
        },
      });

      await db.playlist.create({
        data: {
          name: `Mid Focus ${key}`,
          category: primaryCategory,
          owner: email,
          numSongs: 0,
          likes: 25,
        },
      });

      await db.playlist.create({
        data: {
          name: `Third Focus ${key}`,
          category: primaryCategory,
          owner: email,
          numSongs: 0,
          likes: 10,
        },
      });

      await db.playlist.create({
        data: {
          name: fourthPlaylistTitle,
          category: primaryCategory,
          owner: email,
          numSongs: 0,
          likes: 5,
        },
      });

      await db.playlist.create({
        data: {
          name: `Beach Top ${key}`,
          category: secondaryCategory,
          owner: email,
          numSongs: 0,
          likes: 30,
        },
      });

      await db.playlist.create({
        data: {
          name: `Beach Chill ${key}`,
          category: secondaryCategory,
          owner: email,
          numSongs: 0,
          likes: 12,
        },
      });

      await db.playlist.create({
        data: {
          name: privatePlaylistTitle,
          category: privateCategory,
          owner: email,
          numSongs: 0,
          likes: 99,
          visibility: 'private',
        },
      });

      await fixtureCallback({
        db,
        email,
        username,
        displayName,
        primaryCategory,
        secondaryCategory,
        privateCategory,
        topPlaylistId: topPlaylist.id,
        topPlaylistTitle,
        fourthPlaylistTitle,
        privatePlaylistTitle,
      });
    } finally {
      const playlistIds = (
        await db.playlist.findMany({
          where: { owner: email },
          select: { id: true },
        })
      ).map((p) => p.id);

      await db.song.deleteMany({ where: { playlistId: { in: playlistIds } } });
      await db.comment.deleteMany({ where: { playlistId: { in: playlistIds } } });
      await db.playlist.deleteMany({ where: { id: { in: playlistIds } } });
      await db.profile.deleteMany({ where: { profileId: user.id } });
      await db.user.deleteMany({ where: { id: user.id } });
      await db.$disconnect();
    }
  },
});

export { expect };
