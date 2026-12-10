import { prisma } from './lib/prisma';
import { Role } from '@prisma/client';
import { hash } from 'bcrypt';
import * as config from '../config/settings.development.json';

async function main() {
  // Validate credentials before writing. Existing passwords and profiles are preserved.
  const accounts = await Promise.all(config.defaultAccounts.map(async (account) => {
    const role = 'role' in account && account.role === Role.ADMIN ? Role.ADMIN : Role.USER;
    const key = role === Role.ADMIN ? 'SEED_ADMIN_PASSWORD' : 'SEED_USER_PASSWORD';
    const password = process.env[key];
    if (!password?.trim()) throw new Error(`Missing required environment variable: ${key}`);
    const profile = config.defaultProfiles.find((p) => p.email === account.email);
    if (!profile) throw new Error(`Missing seed profile for ${account.email}`);
    return { email: account.email, role, password: await hash(password, 10), profile };
  }));

  await prisma.$transaction(async (db) => {
    // Repair counters left behind by earlier seed versions with explicit IDs.
    // Subsequent inserts use generated IDs, never fixed IDs from the sample data.
    await db.$executeRawUnsafe('LOCK TABLE "Playlist", "Song" IN SHARE ROW EXCLUSIVE MODE');
    await db.$queryRaw`SELECT setval(pg_get_serial_sequence('"Playlist"', 'id'), COALESCE((SELECT MAX(id) FROM "Playlist"), 0) + 1, false)`;
    await db.$queryRaw`SELECT setval(pg_get_serial_sequence('"Song"', 'songId'), COALESCE((SELECT MAX("songId") FROM "Song"), 0) + 1, false)`;
    for (const account of accounts) {
      const user = await db.user.upsert({ where: { email: account.email }, update: {}, create: { email: account.email, password: account.password, role: account.role } });
      await db.profile.upsert({
        where: { profileId: user.id }, update: {},
        create: { profileId: user.id, displayName: account.profile.displayName, username: account.profile.username, bio: account.profile.bio || null, profilePicture: account.profile.profilePicture || null, background: account.profile.background || null },
      });
    }
    for (const sample of config.defaultPlaylists) {
      const existing = await db.playlist.findFirst({ where: { name: sample.name, owner: sample.owner } });
      const playlist = existing || await db.playlist.create({ data: { name: sample.name, owner: sample.owner, category: sample.category, visibility: 'public', numSongs: sample.numSongs, likes: sample.likes } });
      for (const song of config.defaultSongs.filter((s) => s.playlistId === sample.id)) {
        const exists = await db.song.findFirst({ where: { playlistId: playlist.id, OR: [
          { name: song.name, artist: song.artist },
          ...(song.link.startsWith('https://open.spotify.com/track/') ? [{ link: song.link }] : []),
        ] } });
        if (!exists) {
          const { playlistId: sampleId, ...data } = song;
          void sampleId;
          await db.song.create({ data: { ...data, playlistId: playlist.id } });
        }
      }
      // Existing seed playlists also need their cached count refreshed when tracks are added.
      const numSongs = await db.song.count({ where: { playlistId: playlist.id } });
      await db.playlist.update({ where: { id: playlist.id }, data: { numSongs } });
    }
  }, { timeout: 60000 });
  console.log('Seed accounts, profiles, playlists and songs are ready.');
}
main().then(() => prisma.$disconnect()).catch(async (error) => { console.error(error); await prisma.$disconnect(); process.exit(1); });
