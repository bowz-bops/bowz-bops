import { prisma } from './lib/prisma';
import { Role, Visibility } from '@prisma/client';
import { hash } from 'bcrypt';
import * as config from '../config/settings.development.json';

async function main() {
  console.log('Seeding the database');
  // Supply private passwords in the environment where this script runs.
  // Validate every required value before making any database writes.
  const accounts = config.defaultAccounts.map((account) => {
    const passwordKey = account.role === Role.ADMIN
      ? 'SEED_ADMIN_PASSWORD'
      : 'SEED_USER_PASSWORD';
    const rawPassword = process.env[passwordKey];
    if (!rawPassword || !rawPassword.trim()) {
      throw new Error(`Missing required environment variable: ${passwordKey}`);
    }
    return { account, rawPassword };
  });

  let index = 0;
  for (const { account, rawPassword } of accounts) {
    const password = await hash(rawPassword, 10);
    const role = account.role as Role || Role.USER;
    console.log(`  Creating user: ${account.email} with role: ${role}`);
    await prisma.user.upsert({
      where: { email: account.email },
      update: {},
      create: {
        email: account.email,
        password,
        role,
      },
    });

    
    // Note: Default profiles must be in the same order as the default accounts they are associated with because of the index variable used
    const associatedProfile = config.defaultProfiles[index];
    console.log(`  Creating profile: ${associatedProfile.username}`);
    await prisma.profile.upsert({
      where: { profileId: index + 1 },
      update: {},
      create: {
        displayName: associatedProfile.displayName,
        username: associatedProfile.username,
        bio: associatedProfile.bio,
        background: associatedProfile.background,
        profilePicture: associatedProfile.profilePicture,
        User: {
          connect: { email: account.email },
        },
      }
    })
    index++;
  }
  for (const playlist of config.defaultPlaylists) {
    console.log(`  Creating playlist: ${playlist.name}`);
    await prisma.playlist.upsert({
      where: { id: playlist.id },
      update: {},
      create: {
        id: playlist.id,
        name: playlist.name,
        category: playlist.category,
        visibility: Visibility.public,
        numSongs: playlist.numSongs,
        likes: playlist.likes,
        owner: playlist.owner,
      },
    });
  }

  let songIndex = 1;
  for (const song of config.defaultSongs) {
    console.log(`  Creating song: ${song.name}`);
    await prisma.song.upsert({
      where: { songId: songIndex },
      update: {},
      create: {
        songId: songIndex,
        playlistId: song.playlistId,
        order: song.order,
        name: song.name,
        artist: song.artist,
        year: song.year,
        genre: song.genre,
        link: song.link,
        duration: song.duration,
      },
    });
    songIndex++;
  }
}
main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });